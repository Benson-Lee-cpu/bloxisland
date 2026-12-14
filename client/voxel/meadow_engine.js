// Bloxisland — Endless Sunlit Voxel World Engine.
// Features:
//  - Multi-biome voxel turf ground shader (clover meadow, sandy shore, misty moss, volcanic basalt w/ glowing magma cracks, snow frost, stone plaza, autumn grove, desert mesa) — 0 extra draw calls, 0 Z-fighting
//  - 6 distinct path styles (asphalt road, winding dirt trail, cobblestone lane, timber boardwalk, volcanic ember trail, stepping flagstones)
//  - Dynamic multi-scale 3D plot stake & construction scaffolding (tiny 1.4m up to colossal 22m+ volcano plots)
//  - Physical 3D Bloxisland Contributor Signboard + optional live API micro-badges
//  - Camera-tracking texel-snapped 4096^2 PCF golden-hour shadows + GTAO + UnrealBloom + ACESFilmic + SMAA

import * as THREE from "three";
import { VillagerAgent, buildBatchedWorldProps, buildWorldPropMesh } from "./villagers.js";
import {
  ROBLOX_AVATAR_PRESETS,
  RemotePlayerManager,
  buildCharacterAvatarRig,
  loadSavedAppearance,
  sanitizeAppearance,
} from "./character_system.js";
import {
  INTERIOR_ORIGIN,
  canEnterCreation,
  createInteriorAndTransitSystem,
} from "./interiors_and_transit.js";
// Must match INTERACTIVE_HIT_LAYER in interactive_games.js (its hit
// meshes are placed on this raycast layer).
const INTERACTIVE_HIT_LAYER = 2;

// Lazy interactive-games module: the minigame controllers (~2.4k lines)
// load as their own chunk after first paint. Entities that want an
// interaction register here; when the module arrives we instantiate
// their controllers (skipping stale/rebuilt/disposed registrations).
let interactiveModule = null;
let interactiveLoadPromise = null;
const pendingInteractive = new Set();
function ensureInteractiveModule() {
  if (interactiveModule || interactiveLoadPromise) return;
  interactiveLoadPromise = import("./interactive_games.js")
    .then((m) => {
      interactiveModule = m;
      for (const entry of pendingInteractive) {
        const ent = entry.ent;
        if (ent.group !== entry.group || ent.interactive || !ent.group?.parent) continue;
        const ctrl = m.createInteractiveController(ent.data, entry.group, entry.onEvent);
        if (ctrl) {
          ent.interactive = ctrl;
          if (ctrl.extraRadius > 0) {
            ent.footprintRadius = Math.max(ent.footprintRadius, ctrl.extraRadius);
          }
        }
      }
      pendingInteractive.clear();
    })
    .catch(() => {});
}
function queueInteractiveController(ent, creation, group) {
  ensureInteractiveModule();
  pendingInteractive.add({
    ent,
    creation,
    group,
    onEvent: (msg) => ent.onInteractiveEvent?.(ent.data, msg),
  });
}
import { createRobloxObbySystem } from "./roblox_obby.js";
// Mirrors GRAVITY in physics_sandbox.js (kept local so the sandbox can
// lazy-load as its own chunk).
const GRAVITY = -9.81;
import { createGta6RobloxSystem } from "./gta6_roblox.js";
import {
  Vox,
  buildCreationGroup,
  buildSplitDualVehicleGroups,
  buildVoxelMesh,
  getCreationFootprintRadius,
  getWorldVoxelSize,
  mergeVoxelMeshInstances,
} from "./vox.js";
import {
  computeProactiveTrafficControl,
  computeVehicleHullExtents,
  createVehiclePhysicsState,
  getBuildingTightBox,
  planVehicleTurnaround,
  pushPointOutOfVehicleOBB,
  stepVehicleTurnaround,
  stepWorldVehiclePhysicsPass,
} from "./vehicle_physics.js";
import {
  BIOME_IDS,
  ISLAND_HALF_EXTENT,
  ISLAND_SUPERELLIPSE_EXP,
  clampPointToIsland,
  distToSeg2D,
  estimatePreviewPlotRadius,
  getIslandCliffFactor,
  getIslandCoastWarp,
  getIslandGroundHeight,
  getIslandInlandMargin,
} from "./island_geo.js";
import {
  TIME_OF_DAY_PRESETS,
  buildFirstPersonSkyDome,
  makeMeadowSkyTexture,
} from "./sky_dome.js";
import {
  CITY_SIGN_POS,
  CITY_SIGN_YAW,
  createContributorSignboard,
  createFloatingSkyBanner,
  roundRectPath,
} from "./signboard.js";

const MAX_SHADER_ZONES = 28;

export {
  ISLAND_HALF_EXTENT,
  ISLAND_SUPERELLIPSE_EXP,
  getIslandCoastWarp,
  getIslandCliffFactor,
  getIslandInlandMargin,
  clampPointToIsland,
  getIslandGroundHeight,
  estimatePreviewPlotRadius,
};



function buildPlotMarkerGroup() {
  const group = new THREE.Group();

  // Unit-radius ring (0.90..1.04) scaled dynamically by plot radius (1.45m tiny -> 9.8m colossal!)
  const ringGeo = new THREE.RingGeometry(0.9, 1.04, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.122;
  group.add(ring);

  // 4 independent corner stakes repositioned dynamically to match plot footprint
  const singleStakeVox = new Vox(931);
  singleStakeVox.box(-1, 0, -1, 1, 5, 1, "woodDark");
  singleStakeVox.box(-1, 5, -1, 1, 6, 1, "gold", 0.45);
  const stakeProto = buildVoxelMesh(singleStakeVox, { scale: 0.24 });
  const stakeCorners = [];
  for (let i = 0; i < 4; i++) {
    const st = stakeProto.clone();
    group.add(st);
    stakeCorners.push(st);
  }

  // Construction scaffolding sub-group (scales with plot radius while queued/sculpting)
  const scaffoldGroup = new THREE.Group();
  const scafVox = new Vox(947);
  for (const [sx, sz] of [[-9, -9], [8, -9], [-9, 8], [8, 8]]) {
    scafVox.box(sx, 0, sz, sx + 2, 16, sz + 2, "wood");
  }
  scafVox.box(-9, 8, -9, 10, 9, -8, "hazard");
  scafVox.box(-9, 8, 9, 10, 9, 10, "hazard");
  scafVox.box(-9, 8, -9, -8, 9, 10, "hazard");
  scafVox.box(9, 8, -9, 10, 9, 10, "hazard");
  scafVox.box(-9, 15, -9, 10, 16, -8, "woodLight");
  scafVox.box(-9, 15, 9, 10, 16, 10, "woodLight");
  const scafFrame = buildVoxelMesh(scafVox, { scale: 0.22 });
  scaffoldGroup.add(scafFrame);

  const floatingCubes = [];
  const cubeCols = ["busYellow", "teal", "terracotta"];
  for (let i = 0; i < 3; i++) {
    const cv = new Vox(960 + i);
    cv.box(-2, -2, -2, 2, 2, 2, cubeCols[i], 0.35);
    const cm = buildVoxelMesh(cv, { scale: 0.2 });
    scaffoldGroup.add(cm);
    floatingCubes.push(cm);
  }
  scaffoldGroup.visible = false;
  group.add(scaffoldGroup);
  group.visible = false;

  let baseRadius = 3.3;
  function setPlotRadius(r) {
    baseRadius = Math.max(1.3, Math.min(12.5, Number(r) || 3.3));
    const corner = baseRadius * 0.7;
    const signs = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      stakeCorners[i].position.set(signs[i][0] * corner, 0, signs[i][1] * corner);
      const stakeScale = Math.max(0.82, Math.min(1.55, 0.78 + baseRadius * 0.08));
      stakeCorners[i].scale.setScalar(stakeScale);
    }
    const scafScaleXZ = Math.max(0.55, Math.min(2.85, baseRadius / 2.75));
    const scafScaleY = Math.max(0.68, Math.min(2.1, 0.7 + baseRadius * 0.14));
    scafFrame.scale.set(scafScaleXZ, scafScaleY, scafScaleXZ);
  }
  setPlotRadius(3.3);

  return {
    group,
    ring,
    ringMat,
    scaffoldGroup,
    floatingCubes,
    setPlotRadius,
    getPlotRadius: () => baseRadius,
  };
}

const FEED_DOT_COLORS = {
  weather: "#f5b82e",
  surf: "#3ca7de",
  wind: "#4eb86e",
  time: "#d99b38",
  moon: "#9370cf",
  iss: "#3ec9bd",
};

function drawFeedBadgeCanvas(canvas, reading) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  roundRectPath(ctx, 6, 6, w - 12, h - 12, 54);
  ctx.fillStyle = "rgba(22, 28, 24, 0.88)";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.stroke();

  const dotCol = FEED_DOT_COLORS[reading.kind] || "#3fb963";
  ctx.fillStyle = dotCol;
  ctx.beginPath();
  ctx.arc(46, h / 2, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 40px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(String(reading.badge || "").slice(0, 20), 74, h / 2 + 2);
}

const ISLAND_GLSL_HELPERS = `
  float islandCoastWarp(float theta) {
    return 9.2 * cos(2.0 * theta + 1.55)
         + 7.8 * sin(3.0 * theta + 0.75)
         + 5.6 * cos(4.0 * theta + 3.08)
         + 4.1 * sin(5.0 * theta - 0.85)
         + 2.6 * cos(7.0 * theta + 0.4);
  }
  float islandCliffFactor(float theta) {
    return clamp(0.48 + 0.58 * sin(3.0 * theta - 0.4) + 0.34 * cos(5.0 * theta + 1.1), 0.0, 1.0);
  }
  float islandInlandMargin(vec2 wp) {
    const float H = 163.5;
    const float P = 3.1;
    float ax = max(1e-5, abs(wp.x) / H);
    float az = max(1e-5, abs(wp.y) / H);
    float superDist = pow(pow(ax, P) + pow(az, P), 1.0 / P) * H;
    float theta = length(wp) > 1e-4 ? atan(wp.y, wp.x) : 0.0;
    return H + islandCoastWarp(theta) - superDist;
  }
`;

function buildEndlessGrassMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.88,
    metalness: 0.0,
    dithering: true,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFocusXZ = uniforms.uFocusXZ;
    shader.uniforms.uHorizonRange = uniforms.uHorizonRange;
    shader.uniforms.uZones = uniforms.uZones;
    shader.uniforms.uZoneCount = uniforms.uZoneCount;
    shader.uniforms.uSeasonSnow = uniforms.uSeasonSnow;
    shader.uniforms.uSeasonTint = uniforms.uSeasonTint;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform vec2 uFocusXZ;
        uniform vec2 uHorizonRange;
        uniform vec4 uZones[${MAX_SHADER_ZONES}];
        uniform int uZoneCount;
        uniform float uSeasonSnow;
        uniform vec3 uSeasonTint;
        varying vec3 vWorldPos;

        vec3 srgb2lin(float r, float g, float b) {
          return pow(vec3(r, g, b) / 255.0, vec3(2.2));
        }
        float mHash(vec2 p) {
          vec2 q = fract(p * vec2(123.34, 456.21));
          q += dot(q, q + 45.32);
          return fract(q.x * q.y);
        }
        float mNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i + vec2(0.0, 0.0)), mHash(i + vec2(1.0, 0.0)), u.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        ${ISLAND_GLSL_HELPERS}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 wp = vWorldPos.xz;
        const float TILE = 0.85;
        vec2 tileCoord = wp / TILE;
        vec2 cell = floor(tileCoord);
        vec2 cellUv = fract(tileCoord);
        vec2 cellCenter = (cell + 0.5) * TILE;

        float tilePx = max(fwidth(tileCoord.x), fwidth(tileCoord.y));
        float tileDetail = 1.0 - smoothstep(0.06, 0.20, tilePx);

        // Classic vibrant Roblox Baseplate green palette
        vec3 turfDeep = srgb2lin(74.0, 158.0, 72.0);
        vec3 turfBase = srgb2lin(86.0, 174.0, 82.0);
        vec3 turfMid  = srgb2lin(96.0, 186.0, 90.0);
        vec3 turfSun  = srgb2lin(110.0, 198.0, 100.0);

        float meadowZone = mNoise(wp * 0.028);
        float subZone = mNoise(wp * 0.085 + vec2(19.4, -11.2));
        float cellH = mHash(cell);
        float cellH2 = mHash(cell + vec2(37.2, -91.7));
        vec2 terraceBlock = floor(cell * 0.25);
        float lawnCheck = mod(terraceBlock.x + terraceBlock.y, 2.0);

        vec3 grassCol = mix(turfDeep, turfBase, smoothstep(0.20, 0.68, meadowZone));
        grassCol = mix(grassCol, turfMid, smoothstep(0.42, 0.85, subZone) * 0.62);
        grassCol = mix(grassCol, turfSun, smoothstep(0.68, 0.96, meadowZone * 0.6 + subZone * 0.4) * 0.35);

        // Town biome zones & crisp Roblox concrete plazas
        float borderWarp = (mNoise(cellCenter * 0.15) - 0.5) * 2.4;
        float volcanicGlowMask = 0.0;

        for (int i = 0; i < ${MAX_SHADER_ZONES}; i++) {
          if (i >= uZoneCount) break;
          vec4 zn = uZones[i];
          float d = length(cellCenter - zn.xy) + borderWarp;
          float w = 1.0 - smoothstep(zn.z * 0.72, zn.z * 1.04, d);
          if (w > 0.01) {
            int bId = int(zn.w + 0.5);
            vec3 bCol = grassCol;
            if (bId == 1) {
              bCol = mix(srgb2lin(72.0, 162.0, 74.0), srgb2lin(102.0, 192.0, 88.0), subZone);
              if (cellH2 > 0.92) {
                bCol = cellH > 0.5 ? srgb2lin(255.0, 214.0, 72.0) : srgb2lin(245.0, 148.0, 192.0);
              }
            } else if (bId == 2) {
              bCol = mix(srgb2lin(224.0, 194.0, 134.0), srgb2lin(242.0, 221.0, 168.0), subZone);
            } else if (bId == 3) {
              bCol = mix(srgb2lin(68.0, 126.0, 69.0), srgb2lin(92.0, 152.0, 82.0), subZone);
            } else if (bId == 4) {
              bCol = mix(srgb2lin(42.0, 44.0, 52.0), srgb2lin(66.0, 64.0, 72.0), subZone);
            } else if (bId == 5) {
              bCol = mix(srgb2lin(222.0, 236.0, 248.0), srgb2lin(247.0, 251.0, 255.0), subZone);
            } else if (bId == 6) {
              // Crisp Roblox light-gray concrete baseplate plaza tiles
              float checker = mod(cell.x + cell.y, 2.0);
              bCol = mix(srgb2lin(192.0, 200.0, 212.0), srgb2lin(212.0, 219.0, 230.0), checker * 0.65 + subZone * 0.2);
            } else if (bId == 7) {
              bCol = mix(srgb2lin(182.0, 124.0, 56.0), srgb2lin(218.0, 158.0, 68.0), subZone);
            } else if (bId == 8) {
              bCol = mix(srgb2lin(198.0, 114.0, 68.0), srgb2lin(224.0, 152.0, 96.0), subZone);
            }
            grassCol = mix(grassCol, bCol, w);
          }
        }

        // Island Coastline Rim: studded grass -> sandy beach & blocky cliffs
        float coastTheta = length(cellCenter) > 1e-4 ? atan(cellCenter.y, cellCenter.x) : 0.0;
        float cliffAmt = islandCliffFactor(coastTheta);
        float coastM = islandInlandMargin(cellCenter) + borderWarp * 0.35;

        float duneBlend = 1.0 - smoothstep(1.2, 5.2, coastM);
        vec3 duneGrass = mix(srgb2lin(120.0, 192.0, 92.0), srgb2lin(168.0, 208.0, 112.0), subZone);
        grassCol = mix(grassCol, duneGrass, duneBlend * 0.65);

        float shoreBlend = 1.0 - smoothstep(-1.2, 1.8, coastM);
        if (shoreBlend > 0.005) {
          vec3 drySand = mix(srgb2lin(234.0, 206.0, 146.0), srgb2lin(249.0, 232.0, 184.0), subZone);
          float wetBand = smoothstep(-0.26, -0.68, vWorldPos.y);
          vec3 wetSand = mix(srgb2lin(182.0, 150.0, 98.0), srgb2lin(146.0, 122.0, 82.0), cellH * 0.5);
          vec3 beachCol = mix(drySand, wetSand, wetBand);

          float strata = fract(vWorldPos.y * -1.8 + cellH * 0.25);
          vec3 cliffRock = mix(srgb2lin(160.0, 166.0, 176.0), srgb2lin(124.0, 130.0, 142.0), smoothstep(0.25, 0.85, strata));
          float rockMask = smoothstep(0.46, 0.78, cliffAmt + (subZone - 0.5) * 0.22);
          vec3 coastCol = mix(beachCol, cliffRock, rockMask);
          grassCol = mix(grassCol, coastCol, shoreBlend);
        }

        float blockTone = (floor(cellH * 4.0) / 3.0 - 0.5) * 0.045 + (lawnCheck - 0.5) * 0.025;
        grassCol *= 1.0 + blockTone * tileDetail;

        vec2 edgeDist = min(cellUv, 1.0 - cellUv);
        float minEdge = min(edgeDist.x, edgeDist.y);
        float seamW = max(0.038, tilePx * 1.3);
        float seam = smoothstep(0.0, seamW, minEdge);
        grassCol *= mix(1.0 - 0.095 * tileDetail, 1.0, seam);

        // Embossed circular Roblox Baseplate Studs on every ground tile!
        vec2 sc = cellUv - 0.5;
        float sr = length(sc);
        float studTop = 1.0 - smoothstep(0.23, 0.29, sr);
        float studShadow = smoothstep(0.25, 0.32, sr) * (1.0 - smoothstep(0.32, 0.40, sr));
        float studDir = clamp(dot(normalize(sc + 1e-4), vec2(-0.62, 0.78)), -1.0, 1.0);
        float studRim = smoothstep(0.20, 0.27, sr) * (1.0 - smoothstep(0.27, 0.33, sr));
        grassCol *= 1.0 - studShadow * 0.12 * tileDetail;
        grassCol += grassCol * (studTop * 0.045 + studRim * studDir * 0.14) * tileDetail;

        vec2 cloudUv = wp * 0.011 + vec2(uTime * 0.008, uTime * 0.0045);
        float cloud = mNoise(cloudUv) * 0.65 + mNoise(cloudUv * 2.0 + 3.7) * 0.35;
        grassCol *= mix(0.94, 1.05, smoothstep(0.32, 0.70, cloud));

        // Four-season ground palette & smooth winter snow-frost cover
        grassCol *= uSeasonTint;
        if (uSeasonSnow > 0.005) {
          float snowPatch = smoothstep(-0.8, 1.8, coastM) * 0.86 + 0.14;
          vec3 frostBase = mix(srgb2lin(228.0, 238.0, 250.0), srgb2lin(246.0, 251.0, 255.0), subZone * 0.6 + cellH * 0.25);
          float sparkle = smoothstep(0.92, 0.99, mHash(cell + floor(uTime * 0.35))) * 0.08 * tileDetail;
          grassCol = mix(grassCol, frostBase + sparkle, clamp(uSeasonSnow * snowPatch, 0.0, 0.92));
        }

        diffuseColor.rgb = grassCol;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.94, uSeasonSnow * 0.65);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if (volcanicGlowMask > 0.01) {
          totalEmissiveRadiance += srgb2lin(255.0, 102.0, 28.0) * (volcanicGlowMask * 0.85);
        }`,
      );
  };
  mat.customProgramCacheKey = () => "bloxisland-baseplate-studs-v2";
  return mat;
}

function buildIslandTerrainGeometry() {
  const size = 408;
  const half = size * 0.5;
  const fineSegs = 256;
  const macroSegs = 32;
  const sub = fineSegs / macroSegs; // 8 fine steps per macro cell
  const step = size / fineSegs;
  const gridStride = fineSegs + 1;

  // Classify each 12.75m x 12.75m macro cell: coastal slope/cliff band gets full 1.59m resolution;
  // strictly flat y=0 interior plateau and deep seabed under the opaque ocean use coarse quads.
  const isFine = new Uint8Array(macroSegs * macroSegs);
  for (let mz = 0; mz < macroSegs; mz++) {
    for (let mx = 0; mx < macroSegs; mx++) {
      let fine = 0;
      for (let sz = 0; sz <= 2 && !fine; sz++) {
        const z = -half + (mz * sub + sz * (sub * 0.5)) * step;
        for (let sx = 0; sx <= 2; sx++) {
          const x = -half + (mx * sub + sx * (sub * 0.5)) * step;
          const m = getIslandInlandMargin(x, z);
          if (m < 5.5 && m > -25.5) {
            fine = 1;
            break;
          }
        }
      }
      isFine[mz * macroSegs + mx] = fine;
    }
  }

  const vertMap = new Int32Array(gridStride * gridStride);
  vertMap.fill(-1);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const getVert = (gx, gz) => {
    const key = gz * gridStride + gx;
    let idx = vertMap[key];
    if (idx !== -1) return idx;
    idx = positions.length / 3;
    vertMap[key] = idx;
    const x = -half + gx * step;
    const z = -half + gz * step;
    const m = getIslandInlandMargin(x, z);
    const y = m >= 0 ? 0 : getIslandGroundHeight(x, z);
    positions.push(x, y, z);
    uvs.push(gx / fineSegs, 1 - gz / fineSegs);
    if (m >= 1.8) {
      normals.push(0, 1, 0);
    } else {
      const yL = getIslandGroundHeight(x - step, z);
      const yR = getIslandGroundHeight(x + step, z);
      const yD = getIslandGroundHeight(x, z - step);
      const yU = getIslandGroundHeight(x, z + step);
      const nx = yL - yR;
      const ny = 2 * step;
      const nz = yD - yU;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen);
    }
    return idx;
  };

  for (let mz = 0; mz < macroSegs; mz++) {
    const gz0 = mz * sub;
    for (let mx = 0; mx < macroSegs; mx++) {
      const gx0 = mx * sub;
      if (isFine[mz * macroSegs + mx]) {
        for (let dz = 0; dz < sub; dz++) {
          const r0 = gz0 + dz;
          const r1 = r0 + 1;
          for (let dx = 0; dx < sub; dx++) {
            const c0 = gx0 + dx;
            const c1 = c0 + 1;
            const nw = getVert(c0, r0);
            const ne = getVert(c1, r0);
            const sw = getVert(c0, r1);
            const se = getVert(c1, r1);
            indices.push(nw, sw, ne, sw, se, ne);
          }
        }
      } else {
        const fineN = mz > 0 && isFine[(mz - 1) * macroSegs + mx] === 1;
        const fineS = mz + 1 < macroSegs && isFine[(mz + 1) * macroSegs + mx] === 1;
        const fineW = mx > 0 && isFine[mz * macroSegs + (mx - 1)] === 1;
        const fineE = mx + 1 < macroSegs && isFine[mz * macroSegs + (mx + 1)] === 1;
        if (!fineN && !fineS && !fineW && !fineE) {
          const nw = getVert(gx0, gz0);
          const ne = getVert(gx0 + sub, gz0);
          const sw = getVert(gx0, gz0 + sub);
          const se = getVert(gx0 + sub, gz0 + sub);
          indices.push(nw, sw, ne, sw, se, ne);
        } else {
          // Crack-free center-fan stitch between coarse interior cells and 8x8 fine coastal cells
          const center = getVert(gx0 + (sub >> 1), gz0 + (sub >> 1));
          if (fineN) {
            for (let i = 0; i < sub; i++) {
              indices.push(center, getVert(gx0 + i + 1, gz0), getVert(gx0 + i, gz0));
            }
          } else {
            indices.push(center, getVert(gx0 + sub, gz0), getVert(gx0, gz0));
          }
          if (fineW) {
            for (let i = 0; i < sub; i++) {
              indices.push(center, getVert(gx0, gz0 + i), getVert(gx0, gz0 + i + 1));
            }
          } else {
            indices.push(center, getVert(gx0, gz0), getVert(gx0, gz0 + sub));
          }
          if (fineS) {
            for (let i = 0; i < sub; i++) {
              indices.push(center, getVert(gx0 + i, gz0 + sub), getVert(gx0 + i + 1, gz0 + sub));
            }
          } else {
            indices.push(center, getVert(gx0, gz0 + sub), getVert(gx0 + sub, gz0 + sub));
          }
          if (fineE) {
            for (let i = 0; i < sub; i++) {
              indices.push(center, getVert(gx0 + sub, gz0 + i + 1), getVert(gx0 + sub, gz0 + i));
            }
          } else {
            indices.push(center, getVert(gx0 + sub, gz0 + sub), getVert(gx0 + sub, gz0));
          }
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(
    positions.length / 3 <= 65535
      ? new THREE.Uint16BufferAttribute(indices, 1)
      : new THREE.Uint32BufferAttribute(indices, 1),
  );
  geo.computeBoundingSphere();
  return geo;
}

function buildIslandOceanMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uFocusXZ: uniforms.uFocusXZ,
      uSunDir: { value: new THREE.Vector3(64, 118, 76).normalize() },
    },
    toneMapped: true,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uFocusXZ;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;

      vec3 srgb2lin(float r, float g, float b) {
        return pow(vec3(r, g, b) / 255.0, vec3(2.2));
      }
      float oHash(vec2 p) {
        vec2 q = fract(p * vec2(127.1, 311.7));
        q += dot(q, q + 34.23);
        return fract(q.x * q.y);
      }
      float oNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(oHash(i), oHash(i + vec2(1.0, 0.0)), u.x),
          mix(oHash(i + vec2(0.0, 1.0)), oHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      ${ISLAND_GLSL_HELPERS}

      void main() {
        vec2 wp = vWorldPos.xz;
        float rawMargin = islandInlandMargin(wp);
        // Cull ocean strictly under the dry interior plateau to save GPU fillrate
        if (rawMargin > 4.0) discard;

        // Voxel-quantized ocean cell for charming blocky surf & caustic shimmer
        const float WTILE = 0.95;
        vec2 wCell = floor(wp / WTILE);
        vec2 wCenter = (wCell + 0.5) * WTILE;
        float cellRand = oHash(wCell);

        float coastM = islandInlandMargin(wCenter) + (oNoise(wCenter * 0.14) - 0.5) * 1.4;
        // Waterline occurs around coastM = -5.6m (where terrain reaches y = -0.56)
        float offshore = max(0.0, -coastM - 5.2);

        // Shallow turquoise lagoon -> sunlit aquamarine shelf -> deep cobalt sea
        vec3 cShallow = srgb2lin(66.0, 208.0, 212.0);
        vec3 cLagoon  = srgb2lin(38.0, 166.0, 204.0);
        vec3 cShelf   = srgb2lin(26.0, 122.0, 184.0);
        vec3 cDeep    = srgb2lin(19.0, 86.0, 152.0);

        vec3 waterCol = mix(cShallow, cLagoon, smoothstep(0.0, 9.5, offshore));
        waterCol = mix(waterCol, cShelf, smoothstep(8.0, 28.0, offshore));
        waterCol = mix(waterCol, cDeep, smoothstep(26.0, 82.0, offshore));

        // Blocky voxel water swell & shallow reef caustics
        float swell1 = oNoise(wCenter * 0.075 + vec2(uTime * 0.22, -uTime * 0.16));
        float swell2 = oNoise(wCenter * 0.16 + vec2(-uTime * 0.18, uTime * 0.24));
        float caustic = smoothstep(0.56, 0.84, swell1 * 0.55 + swell2 * 0.45);
        float shallowMask = 1.0 - smoothstep(2.0, 22.0, offshore);
        waterCol += srgb2lin(125.0, 240.0, 245.0) * (caustic * shallowMask * 0.18);
        waterCol *= 0.94 + 0.12 * smoothstep(0.25, 0.78, swell1);

        // Animated lapping shoreline surf & voxel seafoam bands
        float wavePhase1 = offshore * 0.72 - uTime * 2.15 + swell1 * 2.2;
        float waveBand1 = smoothstep(0.72, 0.96, sin(wavePhase1)) * (1.0 - smoothstep(1.5, 13.5, offshore));
        float shoreLip = 1.0 - smoothstep(0.0, 1.85, offshore);
        float foam = clamp(max(shoreLip * (0.78 + 0.22 * sin(uTime * 2.8 + cellRand * 6.2)), waveBand1 * 0.88), 0.0, 1.0);
        waterCol = mix(waterCol, srgb2lin(246.0, 252.0, 255.0), foam);

        // Sunlit golden-hour ocean sparkles
        float glintNoise = oNoise(wp * 0.42 + vec2(uTime * 0.65, -uTime * 0.48));
        float glint = smoothstep(0.86, 0.97, glintNoise * 0.7 + cellRand * 0.3) * (1.0 - shoreLip * 0.7);
        waterCol += srgb2lin(255.0, 246.0, 214.0) * (glint * 0.34);

        // Seamless atmospheric blend into coastal horizon sky mist
        float distFocus = length(wp - uFocusXZ);
        float horizonMix = smoothstep(240.0, 680.0, distFocus);
        vec3 seaHorizon = srgb2lin(188.0, 224.0, 245.0);
        waterCol = mix(waterCol, seaHorizon, horizonMix);

        gl_FragColor = vec4(waterCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function buildCoastalRockMesh(variant = 0) {
  const v = new Vox(940 + variant * 29);
  const cMain = variant % 2 === 0 ? "stone" : "limestone";
  const cDark = "concrete2";
  v.sphere(0, 1.4, 0, 3.4, 2.2, 2.9, cMain);
  v.sphere(2.4, 0.9, 1.3, 2.3, 1.6, 2.1, cDark);
  if (variant % 3 === 0) {
    v.sphere(-2.1, 1.0, -1.1, 2.0, 1.5, 1.9, "moss");
  }
  v.clear(-7, -4, -7, 7, -1, 7);
  return buildVoxelMesh(v, { scale: 0.32 });
}

const sharedRibbonMatCache = new Map();

function getSharedRibbonMaterial(polyOffset) {
  let mat = sharedRibbonMatCache.get(polyOffset);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: polyOffset,
      polygonOffsetUnits: polyOffset * 1.5,
    });
    sharedRibbonMatCache.set(polyOffset, mat);
  }
  return mat;
}

function buildRibbonSliceData(
  curve,
  sampleCount,
  halfWidth,
  yOffset,
  colorHex,
  roundCaps = true,
) {
  const pts = curve.getSpacedPoints(sampleCount);
  const isClosed = Boolean(curve.closed);
  const ringCount = isClosed ? pts.length - 1 : pts.length;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < pts.length; i++) {
    const p = isClosed && i === pts.length - 1 ? pts[0] : pts[i];
    const prev = isClosed
      ? pts[(i - 1 + ringCount) % ringCount]
      : pts[Math.max(0, i - 1)];
    const next = isClosed
      ? pts[(i + 1) % ringCount]
      : pts[Math.min(pts.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const rx = -tz * halfWidth;
    const rz = tx * halfWidth;

    positions.push(p.x - rx, yOffset, p.z - rz);
    positions.push(p.x + rx, yOffset, p.z + rz);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = i / Math.max(1, pts.length - 1);
    uvs.push(0, v, 1, v);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  }

  for (const side of [-1, 1]) {
    const sideBase = positions.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const p = isClosed && i === pts.length - 1 ? pts[0] : pts[i];
      const prev = isClosed
        ? pts[(i - 1 + ringCount) % ringCount]
        : pts[Math.max(0, i - 1)];
      const next = isClosed
        ? pts[(i + 1) % ringCount]
        : pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const nx = -tz * side;
      const nz = tx * side;
      const ex = p.x + nx * halfWidth;
      const ez = p.z + nz * halfWidth;

      positions.push(ex, yOffset, ez);
      positions.push(ex, 0, ez);
      normals.push(nx, 0.25, nz, nx, 0.25, nz);
      const v = i / Math.max(1, pts.length - 1);
      uvs.push(v, 1, v, 0);

      if (i < pts.length - 1) {
        const b = sideBase + i * 2;
        if (side === 1) {
          indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
        } else {
          indices.push(b, b + 3, b + 1, b, b + 2, b + 3);
        }
      }
    }
  }

  if (!isClosed && roundCaps && pts.length >= 2) {
    const CAP_SEGS = 8;
    const appendCap = (centerPt, outTx, outTz) => {
      const lx = -outTz;
      const lz = outTx;
      const centerIdx = positions.length / 3;
      positions.push(centerPt.x, yOffset, centerPt.z);
      normals.push(0, 1, 0);
      uvs.push(0.5, 0.5);

      const fanStart = positions.length / 3;
      for (let k = 0; k <= CAP_SEGS; k++) {
        const th = (k / CAP_SEGS) * Math.PI;
        const dx = -lx * Math.cos(th) + outTx * Math.sin(th);
        const dz = -lz * Math.cos(th) + outTz * Math.sin(th);
        positions.push(centerPt.x + dx * halfWidth, yOffset, centerPt.z + dz * halfWidth);
        normals.push(0, 1, 0);
        uvs.push(0.5 + dx * 0.5, 0.5 + dz * 0.5);
      }
      for (let k = 0; k < CAP_SEGS; k++) {
        indices.push(centerIdx, fanStart + k + 1, fanStart + k);
      }

      const skirtStart = positions.length / 3;
      for (let k = 0; k <= CAP_SEGS; k++) {
        const th = (k / CAP_SEGS) * Math.PI;
        const dx = -lx * Math.cos(th) + outTx * Math.sin(th);
        const dz = -lz * Math.cos(th) + outTz * Math.sin(th);
        const ex = centerPt.x + dx * halfWidth;
        const ez = centerPt.z + dz * halfWidth;
        positions.push(ex, yOffset, ez);
        positions.push(ex, 0, ez);
        normals.push(dx, 0.25, dz, dx, 0.25, dz);
        uvs.push(k / CAP_SEGS, 1, k / CAP_SEGS, 0);
      }
      for (let k = 0; k < CAP_SEGS; k++) {
        const b = skirtStart + k * 2;
        indices.push(b, b + 2, b + 3, b, b + 3, b + 1);
      }
    };

    const sDx = pts[0].x - pts[1].x;
    const sDz = pts[0].z - pts[1].z;
    const sLen = Math.hypot(sDx, sDz) || 1;
    appendCap(pts[0], sDx / sLen, sDz / sLen);

    const last = pts.length - 1;
    const eDx = pts[last].x - pts[last - 1].x;
    const eDz = pts[last].z - pts[last - 1].z;
    const eLen = Math.hypot(eDx, eDz) || 1;
    appendCap(pts[last], eDx / eLen, eDz / eLen);
  }

  const col = new THREE.Color(colorHex);
  return {
    positions,
    normals,
    uvs,
    indices,
    r: col.r,
    g: col.g,
    b: col.b,
  };
}

function buildMergedRibbonMesh(slices, polyOffset = -1, receiveShadow = true) {
  if (!slices || slices.length === 0) return null;
  let totalVerts = 0;
  let totalIndices = 0;
  for (const s of slices) {
    totalVerts += s.positions.length / 3;
    totalIndices += s.indices.length;
  }
  if (totalVerts === 0 || totalIndices === 0) return null;

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);
  const uvOut = new Float32Array(totalVerts * 2);
  const idxOut =
    totalVerts <= 65535 ? new Uint16Array(totalIndices) : new Uint32Array(totalIndices);

  let vCur = 0;
  let iCur = 0;
  for (const s of slices) {
    const vCount = s.positions.length / 3;
    posOut.set(s.positions, vCur * 3);
    normOut.set(s.normals, vCur * 3);
    uvOut.set(s.uvs, vCur * 2);
    for (let v = 0; v < vCount; v++) {
      const o3 = (vCur + v) * 3;
      colOut[o3] = s.r;
      colOut[o3 + 1] = s.g;
      colOut[o3 + 2] = s.b;
    }
    for (let k = 0; k < s.indices.length; k++) {
      idxOut[iCur + k] = s.indices[k] + vCur;
    }
    vCur += vCount;
    iCur += s.indices.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posOut, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normOut, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colOut, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvOut, 2));
  geo.setIndex(new THREE.BufferAttribute(idxOut, 1));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, getSharedRibbonMaterial(polyOffset));
  mesh.receiveShadow = receiveShadow;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.sharedMaterial = true;
  return mesh;
}

function buildMeadowTreeMesh(variant = 0) {
  const v = new Vox(700 + variant * 19);
  // Classic blocky stacked-brick Roblox town trees!
  v.box(-1, 0, -1, 2, 1, 2, "#6e472b");
  v.box(0, 0, 0, 1, 9, 1, "#7a4e2f");
  if (variant === 3) {
    // Gnarled old oak: leaning trunk, branch stubs, triple canopy, vines
    v.box(-2, 0, -2, 3, 1, 3, "#6e472b");
    v.box(0, 0, 0, 1, 5, 1, "#7a4e2f");
    v.box(1, 5, 0, 2, 8, 1, "#7a4e2f");
    v.box(2, 8, 0, 3, 10, 1, "#7a4e2f");
    v.box(-3, 7, 0, 0, 8, 1, "#8a5a35");
    v.box(0, 9, -3, 1, 10, 0, "#8a5a35");
    v.box(-1, 10, -3, 4, 13, 3, "#3ba348");
    v.box(2, 11, -2, 6, 14, 2, "#4ec257");
    v.box(-4, 11, 1, 0, 14, 4, "#35943f");
    v.box(0, 14, -1, 3, 16, 2, "#62d467");
    v.put(-3, 9, 2, "#2f8a3d");
    v.put(4, 10, 1, "#2f8a3d");
    v.put(1, 12, 3, "#4ec257");
    v.put(-1, 13, -3, "#3ba348");
    v.put(-4, 10, 3, "#35943f");
  } else if (variant % 3 === 0) {
    v.box(-4, 8, -4, 5, 12, 5, "#3ba348");
    v.box(-3, 12, -3, 4, 15, 4, "#4ec257");
    v.box(-2, 15, -2, 3, 17, 3, "#62d467");
  } else if (variant % 3 === 1) {
    // Classic bright pink Roblox cherry blossom tree
    v.box(-4, 8, -4, 5, 12, 5, "#f08db6");
    v.box(-3, 12, -3, 4, 15, 4, "#f9b3cf");
    v.box(-2, 15, -2, 3, 17, 3, "#ffd4e5");
  } else {
    // Blocky tiered Roblox pine tree
    v.box(-4, 6, -4, 5, 9, 5, "#2b7a3d");
    v.box(-3, 9, -3, 4, 12, 4, "#369449");
    v.box(-2, 12, -2, 3, 15, 3, "#45b057");
    v.box(-1, 15, -1, 2, 18, 2, "#56c766");
  }
  return buildVoxelMesh(v, { scale: 0.28 });
}

function buildMeadowBushMesh(variant = 0) {
  const v = new Vox(820 + variant * 23);
  // Crisp blocky Roblox hedge cube with stud flowers
  v.box(-3, 0, -3, 3, 3, 3, variant % 2 === 0 ? "#3ba348" : "#2f8a3d");
  v.box(-2, 3, -2, 2, 4, 2, "#4ec257");
  const flowerCol = variant % 3 === 0 ? "#ffd23f" : variant % 3 === 1 ? "#ff6b9d" : "#00a2ff";
  v.put(-1, 4, 1, flowerCol);
  v.put(1, 4, -1, flowerCol);
  return buildVoxelMesh(v, { scale: 0.24 });
}

function computeBlueprintSignature(bp) {
  if (!bp) return "";
  const opsSig = (bp.ops || []).map((o) => o.op).join(",");
  const partsSig = (bp.parts || [])
    .map((p) => `${p.name}:${p.kind}:${p.phase || 0}:${(p.pivot || []).join(",")}:${(p.ops || []).length}`)
    .join("|");
  return `${bp.category || ""}:${bp.scaleClass || ""}:${bp.interaction?.kind || ""}:${bp.stats?.voxels || 0}:${opsSig}#${partsSig}`;
}

function isDualTransitCreation(creation) {
  if (!creation || creation.behavior?.type !== "vehicle_route") return false;
  if (creation.id === "c-mvpvsf0l-5d0a39") return true;
  const parts = creation.blueprint?.parts || [];
  return parts.some((p) => /^waratah/i.test(p.name)) && parts.some((p) => /^tram/i.test(p.name));
}

function computeRouteBuildingDetour(posX, posZ, rightX, rightZ, baseLane, buildingEntities, selfEnt) {
  let extraOffset = 0;
  for (let i = 0; i < buildingEntities.length; i++) {
    const other = buildingEntities[i];
    if (other === selfEnt) continue;
    if (other.data.category !== "building" && other.data.behavior?.type !== "landmark") continue;
    const box = getBuildingTightBox(other, 0.78);
    const maxHalf = Math.max(box.halfX, box.halfZ);
    const clearPad = 0.88;
    const dx = other.x - posX;
    const dz = other.z - posZ;
    if (Math.abs(dx) > maxHalf + 4.2 || Math.abs(dz) > maxHalf + 4.2) continue;

    const candX = posX + rightX * (baseLane + extraOffset);
    const candZ = posZ + rightZ * (baseLane + extraOffset);
    const bYaw = other.yaw || 0;
    const bFx = Math.sin(bYaw);
    const bFz = Math.cos(bYaw);
    const bRx = -bFz;
    const bRz = bFx;
    const cdx = candX - other.x;
    const cdz = candZ - other.z;
    const lR = Math.abs(cdx * bRx + cdz * bRz) - box.halfX;
    const lF = Math.abs(cdx * bFx + cdz * bFz) - box.halfZ;
    const boxDist = lR > 0 && lF > 0 ? Math.hypot(lR, lF) : Math.max(lR, lF);
    if (boxDist >= clearPad) continue;

    const obsLat = dx * rightX + dz * rightZ;
    const pen = clearPad - boxDist;
    const pushRight = obsLat - baseLane <= 0;
    const needed = Math.max(-1.65, Math.min(1.65, extraOffset + (pushRight ? pen : -pen)));
    if (Math.abs(needed) > Math.abs(extraOffset)) {
      extraOffset = needed;
    }
  }
  return extraOffset;
}

class CreationSimEntity {
  constructor(creation, index = 0, onInteractiveEvent = null, creationsGroup = null) {
    this.id = creation.id;
    this.index = index;
    this.data = creation;
    this.onInteractiveEvent = onInteractiveEvent;
    this.blueprintSig = computeBlueprintSignature(creation.blueprint);
    this.isDualTransit = isDualTransitCreation(creation);
    this.isVegasSphere =
      creation.id === "c-mvoo26uh-4e0810" ||
      /vegas.*sphere|emoji.*sphere/i.test(creation.name || "");
    this.secondaryVehicle = null;

    const splitGroups = this.isDualTransit
      ? buildSplitDualVehicleGroups(creation.blueprint, {
          seed: 17 + index * 13,
          useWorldScale: true,
        })
      : null;

    if (splitGroups) {
      this.group = splitGroups.leftGroup;
      this.secondaryVehicle = this.createSecondaryVehicleState(splitGroups.rightGroup);
      if (creationsGroup) {
        creationsGroup.add(this.secondaryVehicle.group);
      }
    } else {
      this.group = buildCreationGroup(creation.blueprint, {
        seed: 17 + index * 13,
        useWorldScale: true,
      });
    }
    this.group.rotation.order = "YXZ";
    this.group.userData.creationId = this.id;

    const canShatter = this.group.children.length > 0;
    this.shatterParts = canShatter
      ? this.group.children.map((obj) => ({
          obj,
          basePos: obj.position.clone(),
          baseRot: obj.rotation.clone(),
          vx: 0,
          vy: 0,
          vz: 0,
          wx: 0,
          wy: 0,
          wz: 0,
        }))
      : null;
    this.shatterState = {
      active: false,
      elapsed: 0,
      cooldown: 0,
      bricks: null,
      brickGeo: null,
      brickMats: null,
    };

    this.x = creation.x;
    this.y = 0.004;
    this.z = creation.z;
    this.yaw = creation.yaw || 0;
    this.wheelAngle = 0;
    this.moveFactor = 0;
    this.spawnScale = creation.isSeed ? 1.0 : 0.05;

    const worldUnit = getWorldVoxelSize(creation.scaleClass);
    this.footprintRadius = splitGroups
      ? 3.1
      : getCreationFootprintRadius(
          creation.scaleClass,
          creation.blueprint?.stats?.footprintX ?? 14,
          creation.blueprint?.stats?.footprintZ ?? 14,
        );
    this.topY = Math.max(1.8, (creation.blueprint?.stats?.maxY || 14) * worldUnit);
    this.feedReading = null;
    this.feedBadgeText = "";
    this.feedCanvas = null;
    this.feedTex = null;
    this.feedMesh = null;

    this.routeCurve = null;
    this.routeSignature = "";
    this.routeClosed = true;
    this.routeDir = 1;
    this.routeLength = 1;
    this.routeDist = (index * 37.3) % 120;
    this.effectiveSpeed = splitGroups ? 5.45 : null;
    this.deBunchedOnce = false;
    this.hasSteppedOnce = false;
    this.stopArcPositions = [];
    this.dwellingStop = null;
    this.dwellTimer = 0;
    this.lastStoppedId = null;
    this.currentLaneOffset = splitGroups ? 0.68 : 1.12;
    this.buildingDetourOffset = 0;
    this.smoothVelX = Math.sin(this.yaw);
    this.smoothVelZ = Math.cos(this.yaw);
    this.yieldTimer = 0;
    this.doorX = this.x;
    this.doorZ = this.z;
    this.phys = createVehiclePhysicsState(index);
    const initHull = computeVehicleHullExtents(creation, worldUnit, false, this.isDualTransit);
    this.phys.hw = initHull.hw;
    this.phys.hl = initHull.hl;
    this.phys.mass = initHull.mass;

    this.flightCurve = null;
    this.flightLength = 1;
    this.flightDist = (index * 19.3) % 60;
    this.bankRoll = 0;

    this.wanderIdx = 0;
    this.wanderPause = (index * 1.3) % 2.5;
    this.wanderStuckSec = 0;
    this.wanderCheckX = this.x;
    this.wanderCheckZ = this.z;
    this.wanderAvoidSide = index % 2 === 0 ? 1 : -1;
    this.wanderDirX = Math.sin(this.yaw);
    this.wanderDirZ = Math.cos(this.yaw);
    this.hopPhase = 0;

    this.orbitAngle = (index * 1.9) % (Math.PI * 2);
    this.interactive = null;
    this.staticRootFrozen = false;

    // Las Vegas Emoji Sphere eye-tracking & playful spin state
    this.eyeGazeX = 0;
    this.eyeGazeY = 0;
    this.eyeSpinFlourishTimer = 1.35;
    this.lastTrackedCarId = null;
    this.nextAutoSpinAt = 8.5 + (index % 4);

    this.rebuildBehavior(creation, creationsGroup);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
    this.group.scale.setScalar(this.spawnScale);
  }

  unfreezeStaticRoot() {
    if (!this.staticRootFrozen) return;
    this.staticRootFrozen = false;
    if (this.group) {
      this.group.matrixAutoUpdate = true;
      for (const ch of this.group.children) {
        if (ch.isMesh) ch.matrixAutoUpdate = true;
      }
    }
  }

  createSecondaryVehicleState(secGroup) {
    secGroup.rotation.order = "YXZ";
    secGroup.userData.creationId = this.id;
    const secPhys = createVehiclePhysicsState(this.index + 31);
    const secHull = computeVehicleHullExtents(
      this.data,
      getWorldVoxelSize(this.data?.scaleClass),
      true,
      true,
    );
    secPhys.hw = secHull.hw;
    secPhys.hl = secHull.hl;
    secPhys.mass = secHull.mass;
    return {
      group: secGroup,
      x: this.data?.x || 0,
      y: 0.092,
      z: this.data?.z || 0,
      yaw: this.data?.yaw || 0,
      speed: 4.35,
      routeDist: 0,
      routeDir: -1,
      initializedDist: false,
      currentLaneOffset: 1.24,
      buildingDetourOffset: 0,
      wheelAngle: 0,
      moveFactor: 1,
      dwellingStop: null,
      dwellTimer: 0,
      lastStoppedId: null,
      phys: secPhys,
    };
  }

  triggerEyeSpinFlourish() {
    if (this.isVegasSphere) {
      this.eyeSpinFlourishTimer = 1.65;
    }
  }

  setLiveFeedReading(reading, maxAniso = 4) {
    this.feedReading = reading || null;
    if (!reading || !reading.badge) {
      if (this.feedMesh) this.feedMesh.visible = false;
      return;
    }
    if (!this.feedMesh) {
      this.unfreezeStaticRoot();
      this.feedCanvas = document.createElement("canvas");
      this.feedCanvas.width = 512;
      this.feedCanvas.height = 116;
      this.feedTex = new THREE.CanvasTexture(this.feedCanvas);
      this.feedTex.colorSpace = THREE.SRGBColorSpace;
      this.feedTex.anisotropy = Math.min(8, maxAniso);
      const geo = new THREE.PlaneGeometry(4.2, 0.95);
      const mat = new THREE.MeshBasicMaterial({
        map: this.feedTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.feedMesh = new THREE.Mesh(geo, mat);
      this.feedMesh.position.set(0, this.topY + 1.15, 0);
      this.group.add(this.feedMesh);
    }
    this.feedMesh.visible = true;
    const key = `${reading.kind}:${reading.badge}`;
    if (key !== this.feedBadgeText) {
      this.feedBadgeText = key;
      drawFeedBadgeCanvas(this.feedCanvas, reading);
      this.feedTex.needsUpdate = true;
    }
  }

  rebuildBehavior(creation, creationsGroup = null) {
    this.unfreezeStaticRoot();
    const wasStationary = this.data?.behavior?.type === "landmark";
    this.data = creation;
    this.isDualTransit = isDualTransitCreation(creation);
    this.isVegasSphere =
      creation.id === "c-mvoo26uh-4e0810" ||
      /vegas.*sphere|emoji.*sphere/i.test(creation.name || "");
    this.footprintRadius = this.isDualTransit
      ? 3.1
      : getCreationFootprintRadius(
          creation.scaleClass,
          creation.blueprint?.stats?.footprintX ?? 14,
          creation.blueprint?.stats?.footprintZ ?? 14,
        );
    if (wasStationary && creation.behavior?.type === "landmark") {
      this.x = creation.x;
      this.z = creation.z;
      this.yaw =
        typeof creation.behavior.facingYaw === "number"
          ? creation.behavior.facingYaw
          : creation.yaw || 0;
    }
    const nextSig = computeBlueprintSignature(creation.blueprint);
    let rebuiltGroup = false;
    if (creationsGroup && nextSig && nextSig !== this.blueprintSig) {
      rebuiltGroup = true;
      this.blueprintSig = nextSig;
      this.interactive?.dispose?.();
      this.interactive = null;
      if (this.feedMesh) {
        this.group.remove(this.feedMesh);
      }
      creationsGroup.remove(this.group);
      this.group.userData.dispose?.();
      if (this.secondaryVehicle) {
        creationsGroup.remove(this.secondaryVehicle.group);
        this.secondaryVehicle.group.userData.dispose?.();
        this.secondaryVehicle = null;
      }
      const splitGroups = this.isDualTransit
        ? buildSplitDualVehicleGroups(creation.blueprint, {
            seed: 17 + this.index * 13,
            useWorldScale: true,
          })
        : null;
      if (splitGroups) {
        this.group = splitGroups.leftGroup;
        this.effectiveSpeed = 5.45;
        this.secondaryVehicle = this.createSecondaryVehicleState(splitGroups.rightGroup);
        creationsGroup.add(this.secondaryVehicle.group);
      } else {
        this.group = buildCreationGroup(creation.blueprint, {
          seed: 17 + this.index * 13,
          useWorldScale: true,
        });
      }
      this.group.rotation.order = "YXZ";
      this.group.userData.creationId = this.id;
      const worldUnit = getWorldVoxelSize(creation.scaleClass);
      this.topY = Math.max(1.8, (creation.blueprint?.stats?.maxY || 14) * worldUnit);
      if (this.feedMesh) {
        this.feedMesh.position.set(0, this.topY + 1.15, 0);
        this.group.add(this.feedMesh);
      }
      this.group.position.set(this.x, this.y, this.z);
      this.group.rotation.y = this.yaw;
      creationsGroup.add(this.group);
    } else if (creationsGroup && this.secondaryVehicle && !this.secondaryVehicle.group.parent) {
      creationsGroup.add(this.secondaryVehicle.group);
    }
    const desiredInteractionKind = creation.blueprint?.interaction?.kind || null;
    if (!this.interactive || rebuiltGroup || this.interactive.kind !== desiredInteractionKind) {
      this.interactive?.dispose?.();
      this.interactive = null;
      if (desiredInteractionKind) {
        if (interactiveModule) {
          this.interactive = interactiveModule.createInteractiveController(creation, this.group, (msg) => {
            this.onInteractiveEvent?.(this.data, msg);
          });
        } else {
          queueInteractiveController(this, creation, this.group);
        }
      }
    }
    if (this.interactive?.extraRadius > 0) {
      this.footprintRadius = Math.max(this.footprintRadius, this.interactive.extraRadius);
    }
    const b = creation.behavior;
    const rebuildVoxUnit = getWorldVoxelSize(creation.scaleClass);
    const nextHull = computeVehicleHullExtents(creation, rebuildVoxUnit, false, this.isDualTransit);
    this.phys.hw = nextHull.hw;
    this.phys.hl = nextHull.hl;
    this.phys.mass = nextHull.mass;
    if (this.secondaryVehicle?.phys) {
      const secHull = computeVehicleHullExtents(creation, rebuildVoxUnit, true, true);
      this.secondaryVehicle.phys.hw = secHull.hw;
      this.secondaryVehicle.phys.hl = secHull.hl;
      this.secondaryVehicle.phys.mass = secHull.mass;
    }

    const hadRoute = Boolean(this.routeCurve);
    const isPingPong = b?.loopMode === "pingpong";
    const minRouteWps = isPingPong ? 2 : 3;
    if (b?.type === "vehicle_route" && Array.isArray(b.waypoints) && b.waypoints.length >= minRouteWps) {
      const nextRouteSig = JSON.stringify({
        loopMode: b.loopMode || "loop",
        waypoints: b.waypoints,
        stops: b.stops || [],
      });

      // Preserve active driving pose, routeDist, and any ongoing turnaround untouched if route geometry did not change!
      if (!hadRoute || nextRouteSig !== this.routeSignature) {
        this.routeSignature = nextRouteSig;
        const vecs = b.waypoints.map(([wx, wz]) => new THREE.Vector3(wx, 0, wz));
        this.routeClosed = !isPingPong;
        this.routeCurve = new THREE.CatmullRomCurve3(vecs, this.routeClosed, "centripetal", 0.5);
        this.routeLength = Math.max(4, this.routeCurve.getLength());

        const samples = 160;
        this.stopArcPositions = (b.stops || []).map((stop) => {
          let bestU = 0;
          let bestD = Infinity;
          for (let i = 0; i <= samples; i++) {
            const u = i / samples;
            const pt = this.routeCurve.getPointAt(u);
            const d = Math.hypot(pt.x - stop.x, pt.z - stop.z);
            if (d < bestD) {
              bestD = d;
              bestU = u;
            }
          }
          return { stop, distOnCurve: bestU * this.routeLength };
        });

        if (hadRoute) {
          // Grounded local re-projection onto updated nearby curve — NEVER teleport (x, z, yaw)!
          let bestU = 0;
          let bestD = Infinity;
          for (let s = 0; s <= 160; s++) {
            const u = s / 160;
            const pt = this.routeCurve.getPointAt(u);
            const d = Math.hypot(pt.x - this.x, pt.z - this.z);
            if (d < bestD) {
              bestD = d;
              bestU = u;
            }
          }
          const targetDist = this.routeClosed
            ? bestU * this.routeLength
            : Math.max(0.8, Math.min(this.routeLength - 0.8, bestU * this.routeLength));
          this.routeDist = targetDist;
          if (!this.routeClosed) {
            const tan = this.routeCurve.getTangentAt(bestU);
            const curFx = Math.sin(this.yaw);
            const curFz = Math.cos(this.yaw);
            this.routeDir = curFx * tan.x + curFz * tan.z >= 0 ? 1 : -1;
          }
          this.y = 0.092;
        } else {
          this.routeDist = this.routeClosed
            ? this.routeDist % this.routeLength
            : Math.max(0.8, Math.min(this.routeLength - 0.8, this.routeDist % this.routeLength));
          if (this.secondaryVehicle && !this.secondaryVehicle.initializedDist) {
            this.secondaryVehicle.routeDist = this.routeClosed
              ? (this.routeDist + this.routeLength * 0.5) % this.routeLength
              : Math.max(0.8, this.routeLength * 0.82);
            this.secondaryVehicle.routeDir = -1;
            this.secondaryVehicle.initializedDist = true;
          }
          this.syncVehiclePoseToRoute();
        }
      }
    } else {
      this.routeCurve = null;
      this.routeSignature = "";
      this.dwellingStop = null;
      this.phys.turnState = null;
      this.phys.pendingTurnAtEnd = null;
    }

    if (b?.type === "fly_circle" && Array.isArray(b.waypoints) && b.waypoints.length >= 3) {
      const defaultAlt = b.altitude || 14.0;
      const vecs = b.waypoints.map((wp) =>
        wp.length >= 3
          ? new THREE.Vector3(wp[0], wp[1], wp[2])
          : new THREE.Vector3(wp[0], defaultAlt, wp[1]),
      );
      this.flightCurve = new THREE.CatmullRomCurve3(vecs, true, "centripetal", 0.5);
      this.flightLength = Math.max(12, this.flightCurve.getLength());
      this.flightDist = this.flightDist % this.flightLength;
    } else {
      this.flightCurve = null;
    }
  }

  sanitizeWanderTarget(rawX, rawZ, selfPad, isGlide, ponds, allEntities) {
    let [tx, tz] = clampPointToIsland(rawX, rawZ, selfPad + 2.4);
    for (let pass = 0; pass < 2; pass++) {
      // Town signboard
      {
        const clearR = 2.95 + selfPad;
        const dx = tx - CITY_SIGN_POS[0];
        const dz = tz - CITY_SIGN_POS[1];
        const d = Math.hypot(dx, dz);
        if (d < clearR) {
          const ang = d > 0.01 ? Math.atan2(dz, dx) : (this.index * 2.399) % (Math.PI * 2);
          tx = CITY_SIGN_POS[0] + Math.cos(ang) * clearR;
          tz = CITY_SIGN_POS[1] + Math.sin(ang) * clearR;
        }
      }
      if (!isGlide) {
        for (const pond of ponds) {
          const pr = (pond.radius || 6.4) + selfPad * 0.6 + 1.05;
          const dx = tx - pond.x;
          const dz = tz - pond.z;
          const d = Math.hypot(dx, dz);
          if (d < pr) {
            const ang = d > 0.01 ? Math.atan2(dz, dx) : (this.index * 2.399) % (Math.PI * 2);
            tx = pond.x + Math.cos(ang) * pr;
            tz = pond.z + Math.sin(ang) * pr;
          }
        }
      }
      for (const other of allEntities) {
        if (other === this) continue;
        if (other.data.category !== "building" && other.data.behavior?.type !== "landmark") continue;
        const br = (other.footprintRadius || 3.4) * 0.76 + selfPad + 0.65;
        const dx = tx - other.x;
        const dz = tz - other.z;
        const d = Math.hypot(dx, dz);
        if (d < br) {
          const ang = d > 0.01 ? Math.atan2(dz, dx) : (this.index * 2.399) % (Math.PI * 2);
          tx = other.x + Math.cos(ang) * br;
          tz = other.z + Math.sin(ang) * br;
        }
      }
      [tx, tz] = clampPointToIsland(tx, tz, selfPad + 2.0);
    }
    return [tx, tz];
  }

  syncVehiclePoseToRoute() {
    if (!this.routeCurve) return;
    const syncUnit = (veh, baseLane) => {
      const u = this.routeClosed
        ? (((veh.routeDist % this.routeLength) + this.routeLength) % this.routeLength) /
          this.routeLength
        : Math.max(0.004, Math.min(0.996, veh.routeDist / this.routeLength));
      const pos = this.routeCurve.getPointAt(u);
      const tan = this.routeCurve.getTangentAt(u);
      const dirSign = this.routeClosed ? 1 : veh.routeDir || 1;
      const yaw = Math.atan2(tan.x * dirSign, tan.z * dirSign);
      const rightX = -Math.cos(yaw);
      const rightZ = Math.sin(yaw);
      veh.currentLaneOffset = baseLane;
      veh.x = pos.x + rightX * baseLane;
      veh.z = pos.z + rightZ * baseLane;
      veh.y = 0.092;
      veh.yaw = yaw;
      if (veh === this) {
        this.smoothVelX = Math.sin(yaw);
        this.smoothVelZ = Math.cos(yaw);
      }
      if (veh.phys) {
        veh.phys.turnState = null;
        veh.phys.pendingTurnAtEnd = null;
        veh.phys.currentSpeed = 0;
        veh.phys.frameStartX = veh.x;
        veh.phys.frameStartZ = veh.z;
        veh.phys.anchorX = veh.x;
        veh.phys.anchorZ = veh.z;
      }
    };
    syncUnit(this, this.isDualTransit ? 0.68 : 1.12);
    if (this.secondaryVehicle) {
      syncUnit(this.secondaryVehicle, 1.24);
    }
  }

  stepVehicleUnitKinematics(veh, isSecondary, dt, t, vehiclePeers, buildingPeers, ponds) {
    if (!this.routeCurve) return;
    this.hasSteppedOnce = true;

    const safeDt = Math.max(0.001, Math.min(0.05, dt || 0.016));
    const phys = veh.phys;
    const prevX = veh.x;
    const prevZ = veh.z;
    phys.frameStartX = prevX;
    phys.frameStartZ = prevZ;

    const unitId = isSecondary ? `${this.id}#sec` : this.id;
    const cruiseLane = isSecondary ? 1.24 : this.isDualTransit ? 0.68 : 1.12;
    const baseSpeed = isSecondary
      ? veh.speed || 4.35
      : this.effectiveSpeed || this.data?.behavior?.speed || 5.5;

    // 1. Active Smooth End-of-Route Turnaround (U-turn or 3-point K-turn — strictly <= 0.65 * baseSpeed!)
    if (phys.turnState) {
      const advice = computeProactiveTrafficControl({
        selfUnitId: unitId,
        x: veh.x,
        z: veh.z,
        yaw: veh.yaw,
        cruiseLane,
        hw: phys.hw,
        hl: phys.hl,
        speed: baseSpeed * 0.5,
        pullingOver: false,
        isSeed: Boolean(this.data?.isSeed),
        phys,
        vehicleEntities: vehiclePeers,
        buildingPeers,
        ponds,
        selfEnt: this,
        citySignPos: CITY_SIGN_POS,
        clampPointToIslandFn: clampPointToIsland,
        dt: safeDt,
      });
      const dtTurn = safeDt * Math.max(0.15, Math.min(1.0, advice.speedScale));
      const tp = stepVehicleTurnaround(phys.turnState, dtTurn);
      let nx = tp.x;
      let nz = tp.z;
      const maxTurnStep = baseSpeed * 0.68 * safeDt;
      const rawStep = Math.hypot(nx - prevX, nz - prevZ);
      if (rawStep > maxTurnStep && rawStep > 1e-6) {
        const s = maxTurnStep / rawStep;
        nx = prevX + (nx - prevX) * s;
        nz = prevZ + (nz - prevZ) * s;
      }
      veh.x = nx;
      veh.z = nz;
      veh.y = 0.092;
      let dTurnYaw = tp.yaw - veh.yaw;
      while (dTurnYaw > Math.PI) dTurnYaw -= Math.PI * 2;
      while (dTurnYaw < -Math.PI) dTurnYaw += Math.PI * 2;
      const maxTurnYawStep = safeDt * 2.45;
      veh.yaw += Math.max(-maxTurnYawStep, Math.min(maxTurnYawStep, dTurnYaw));
      const stepArc = Math.hypot(veh.x - prevX, veh.z - prevZ);
      phys.currentSpeed = stepArc / safeDt;
      veh.wheelAngle += (tp.gear * stepArc) / 0.62;
      veh.moveFactor = tp.speedFactor;
      phys.turnBankRoll = tp.steerRoll;

      if (veh === this) {
        this.smoothVelX = Math.sin(veh.yaw);
        this.smoothVelZ = Math.cos(veh.yaw);
      }

      if (tp.done && Math.abs(dTurnYaw) <= 0.18) {
        veh.routeDir = phys.turnState.nextDir;
        veh.routeDist = phys.turnState.nextRouteDist;
        veh.currentLaneOffset = phys.turnState.nextLaneOffset;
        veh.buildingDetourOffset = 0;
        phys.currentSpeed = Math.min(baseSpeed * 0.35, phys.currentSpeed);
        phys.turnBankRoll = 0;
        phys.turnState = null;
      }
      return;
    }

    phys.turnBankRoll *= Math.exp(-safeDt * 8.0);

    // 2. Scheduled Stop Dwell (stays facing arrival direction; launches turnaround AFTER dwell if at terminus!)
    if (veh.dwellingStop) {
      veh.dwellTimer -= safeDt;
      veh.moveFactor = 0;
      phys.currentSpeed = 0;
      phys.vx = 0;
      phys.vz = 0;
      if (veh === this) this.yieldTimer = 0;
      if (veh.dwellTimer <= 0) {
        veh.lastStoppedId = veh.dwellingStop.id;
        veh.dwellingStop = null;
        if (phys.pendingTurnAtEnd && !this.routeClosed) {
          const whichEnd = phys.pendingTurnAtEnd;
          phys.pendingTurnAtEnd = null;
          phys.turnState = planVehicleTurnaround({
            routeCurve: this.routeCurve,
            routeLength: this.routeLength,
            whichEnd,
            curX: veh.x,
            curZ: veh.z,
            curYaw: veh.yaw,
            curLaneOffset: veh.currentLaneOffset,
            targetReturnLane: cruiseLane,
            hw: phys.hw,
            hl: phys.hl,
            speed: baseSpeed,
            buildingPeers,
            ponds,
            selfEnt: this,
            citySignPos: CITY_SIGN_POS,
            clampPointToIslandFn: clampPointToIsland,
          });
          return;
        }
      } else {
        veh.y = 0.092;
        return;
      }
    }

    // 3. Position-Authoritative Pure-Pursuit Follower (NEVER speeds up above baseSpeed!)
    let targetLane = cruiseLane;
    let speedScale = 1.0;
    let pullingOver = false;

    for (let i = 0; i < this.stopArcPositions.length; i++) {
      const sp = this.stopArcPositions[i];
      let ahead = this.routeClosed
        ? sp.distOnCurve - veh.routeDist
        : (sp.distOnCurve - veh.routeDist) * veh.routeDir;
      if (this.routeClosed) {
        if (ahead < -this.routeLength * 0.5) ahead += this.routeLength;
        if (ahead > this.routeLength * 0.5) ahead -= this.routeLength;
      }

      if (Math.abs(ahead) > 5.0 && veh.lastStoppedId === sp.stop.id) {
        veh.lastStoppedId = null;
      }
      const worldDistToStop = Math.hypot(sp.stop.x - veh.x, sp.stop.z - veh.z);
      if (
        sp.stop.id !== veh.lastStoppedId &&
        ahead >= -0.6 &&
        ahead < 5.2 &&
        worldDistToStop < 7.5
      ) {
        pullingOver = true;
        speedScale = Math.min(speedScale, Math.max(0.22, ahead / 5.2));
        if (ahead <= 0.55 || worldDistToStop <= 1.65) {
          veh.routeDist = sp.distOnCurve;
          veh.dwellingStop = sp.stop;
          veh.dwellTimer = Math.min(2.2, sp.stop.dwellSec || 1.7);
          if (!this.routeClosed) {
            if (veh.routeDir > 0 && sp.distOnCurve >= this.routeLength - 2.8) {
              phys.pendingTurnAtEnd = "end";
            } else if (veh.routeDir < 0 && sp.distOnCurve <= 2.8) {
              phys.pendingTurnAtEnd = "start";
            }
          }
          veh.moveFactor = 0;
          phys.currentSpeed = 0;
          phys.vx = 0;
          phys.vz = 0;
          return;
        }
      }
    }

    if (pullingOver) {
      targetLane = 1.62;
    } else if (this.secondaryVehicle) {
      const sv = this.secondaryVehicle;
      const sameDir = this.routeClosed || sv.routeDir === this.routeDir;
      if (sameDir && Math.hypot(sv.x - this.x, sv.z - this.z) < 13.5) {
        targetLane = isSecondary ? 1.6 : 0.16;
      }
    }

    const advice = computeProactiveTrafficControl({
      selfUnitId: unitId,
      x: veh.x,
      z: veh.z,
      yaw: veh.yaw,
      cruiseLane,
      hw: phys.hw,
      hl: phys.hl,
      speed: baseSpeed,
      pullingOver,
      isSeed: Boolean(this.data?.isSeed),
      phys,
      vehicleEntities: vehiclePeers,
      buildingPeers,
      ponds,
      selfEnt: this,
      citySignPos: CITY_SIGN_POS,
      clampPointToIslandFn: clampPointToIsland,
      dt: safeDt,
    });

    speedScale = Math.max(0, Math.min(1.0, Math.min(speedScale, advice.speedScale)));
    targetLane = Math.max(-2.25, Math.min(2.65, targetLane + advice.extraLaneOffset));

    if (veh === this) {
      this.yieldTimer = advice.yielding
        ? this.yieldTimer + safeDt
        : Math.max(0, this.yieldTimer - safeDt * 2.0);
    }

    // Smoothly accelerate (<= 4.2 m/s²) and brake (<= 9.2 m/s²), strictly capped at baseSpeed!
    const desiredSpeed = baseSpeed * speedScale;
    const prevSpd = Number.isFinite(phys.currentSpeed) ? phys.currentSpeed : 0;
    if (desiredSpeed >= prevSpd) {
      phys.currentSpeed = Math.min(baseSpeed, Math.min(desiredSpeed, prevSpd + 4.2 * safeDt));
    } else {
      phys.currentSpeed = Math.max(0, Math.max(desiredSpeed, prevSpd - 9.2 * safeDt));
    }

    // Calm rate-limited lane change (<= 1.65 m/s lateral shift rate)
    const laneErr = targetLane - veh.currentLaneOffset;
    const maxLaneStep = 1.65 * safeDt;
    veh.currentLaneOffset += Math.max(-maxLaneStep, Math.min(maxLaneStep, laneErr * Math.min(1, safeDt * 4.2)));

    // Pure-pursuit carrot target 2.85m ahead along the route curve
    const endStopMargin = 0.75;
    const carrotLookAhead = 2.85;
    const dirSign = this.routeClosed ? 1 : veh.routeDir || 1;
    let carrotDist = veh.routeDist + dirSign * carrotLookAhead;
    let carrotAtTerminus = false;
    if (this.routeClosed) {
      carrotDist = (((carrotDist % this.routeLength) + this.routeLength) % this.routeLength);
    } else {
      if (dirSign > 0 && carrotDist >= this.routeLength - endStopMargin) {
        carrotDist = this.routeLength - endStopMargin;
        carrotAtTerminus = true;
      } else if (dirSign < 0 && carrotDist <= endStopMargin) {
        carrotDist = endStopMargin;
        carrotAtTerminus = true;
      } else {
        carrotDist = Math.max(endStopMargin, Math.min(this.routeLength - endStopMargin, carrotDist));
      }
    }

    const uCarrot = this.routeClosed
      ? carrotDist / this.routeLength
      : Math.max(0.002, Math.min(0.998, carrotDist / this.routeLength));
    const carrotPt = this.routeCurve.getPointAt(uCarrot);
    const carrotTan = this.routeCurve.getTangentAt(uCarrot);
    const carrotYaw = Math.atan2(carrotTan.x * dirSign, carrotTan.z * dirSign);
    const carrotRx = -Math.cos(carrotYaw);
    const carrotRz = Math.sin(carrotYaw);

    const detourTarget = computeRouteBuildingDetour(
      carrotPt.x,
      carrotPt.z,
      carrotRx,
      carrotRz,
      veh.currentLaneOffset,
      buildingPeers,
      this,
    );
    const detErr = detourTarget - veh.buildingDetourOffset;
    veh.buildingDetourOffset += Math.max(
      -maxLaneStep,
      Math.min(maxLaneStep, detErr * Math.min(1, safeDt * 4.2)),
    );
    const totalLane = Math.max(-3.0, Math.min(3.0, veh.currentLaneOffset + veh.buildingDetourOffset));

    const goalX = carrotPt.x + carrotRx * totalLane;
    const goalZ = carrotPt.z + carrotRz * totalLane;
    const gx = goalX - veh.x;
    const gz = goalZ - veh.z;
    const gDist = Math.hypot(gx, gz);

    // Smooth steering toward carrot goal (NEVER computed from post-collision rebound!)
    const desiredYaw = gDist > 0.22 ? Math.atan2(gx, gz) : carrotYaw;
    let dYaw = desiredYaw - veh.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const speedRatio = baseSpeed > 0.1 ? phys.currentSpeed / baseSpeed : 0;
    const maxYawStep = safeDt * 2.35 * (0.18 + 0.82 * speedRatio);
    veh.yaw += Math.max(-maxYawStep, Math.min(maxYawStep, dYaw * Math.min(1, safeDt * 6.5)));

    // Step world position strictly <= phys.currentSpeed * safeDt <= baseSpeed * safeDt
    const stepLen = gDist > 1e-4 ? Math.min(gDist, phys.currentSpeed * safeDt) : 0;
    if (stepLen > 1e-6 && gDist > 1e-4) {
      const hdgX = Math.sin(veh.yaw);
      const hdgZ = Math.cos(veh.yaw);
      const cUx = gx / gDist;
      const cUz = gz / gDist;
      let moveUx = hdgX * 0.65 + cUx * 0.35;
      let moveUz = hdgZ * 0.65 + cUz * 0.35;
      const mLen = Math.hypot(moveUx, moveUz) || 1;
      moveUx /= mLen;
      moveUz /= mLen;
      veh.x += moveUx * stepLen;
      veh.z += moveUz * stepLen;
    }
    veh.y = 0.092;

    if (veh === this) {
      this.smoothVelX = Math.sin(veh.yaw);
      this.smoothVelZ = Math.cos(veh.yaw);
    }

    veh.wheelAngle += stepLen / 0.62;
    veh.moveFactor = speedRatio;

    // Advance routeDist locally ONLY as (veh.x, veh.z) actually progresses past refPt (zero wind-up / slingshot!)
    const uRef = this.routeClosed
      ? (((veh.routeDist % this.routeLength) + this.routeLength) % this.routeLength) / this.routeLength
      : Math.max(0.002, Math.min(0.998, veh.routeDist / this.routeLength));
    const refPt = this.routeCurve.getPointAt(uRef);
    const refTan = this.routeCurve.getTangentAt(uRef);
    const refFx = refTan.x * dirSign;
    const refFz = refTan.z * dirSign;
    const alongRef = (veh.x - refPt.x) * refFx + (veh.z - refPt.z) * refFz;
    if (alongRef > 0) {
      const ds = Math.min(alongRef, baseSpeed * safeDt * 1.32);
      if (this.routeClosed) {
        veh.routeDist = (((veh.routeDist + ds) % this.routeLength) + this.routeLength) % this.routeLength;
      } else {
        veh.routeDist = Math.max(
          endStopMargin,
          Math.min(this.routeLength - endStopMargin, veh.routeDist + dirSign * ds),
        );
      }
    }

    // Check smooth arrival at open-route terminus
    let reachedTerminus = null;
    if (!this.routeClosed && carrotAtTerminus && gDist <= 0.6) {
      if (dirSign > 0) {
        veh.routeDist = this.routeLength - endStopMargin;
        reachedTerminus = "end";
      } else {
        veh.routeDist = endStopMargin;
        reachedTerminus = "start";
      }
    }

    if (reachedTerminus) {
      const termStop =
        reachedTerminus === "end"
          ? this.stopArcPositions.find((s) => s.distOnCurve >= this.routeLength - 3.0)
          : this.stopArcPositions.find((s) => s.distOnCurve <= 3.0);
      if (termStop && termStop.stop.id !== veh.lastStoppedId) {
        veh.dwellingStop = {
          ...termStop.stop,
          dwellSec: Math.min(2.0, termStop.stop.dwellSec || 1.5),
        };
        veh.dwellTimer = veh.dwellingStop.dwellSec || 1.5;
        veh.moveFactor = 0;
        phys.currentSpeed = 0;
        phys.pendingTurnAtEnd = reachedTerminus;
      } else {
        phys.turnState = planVehicleTurnaround({
          routeCurve: this.routeCurve,
          routeLength: this.routeLength,
          whichEnd: reachedTerminus,
          curX: veh.x,
          curZ: veh.z,
          curYaw: veh.yaw,
          curLaneOffset: totalLane,
          targetReturnLane: cruiseLane,
          hw: phys.hw,
          hl: phys.hl,
          speed: baseSpeed,
          buildingPeers,
          ponds,
          selfEnt: this,
          citySignPos: CITY_SIGN_POS,
          clampPointToIslandFn: clampPointToIsland,
        });
      }
    }
  }

  stepSecondaryVehicle(dt, t, buildingPeers, vehiclePeers, ponds, popEase) {
    const sv = this.secondaryVehicle;
    if (!sv || !this.routeCurve) return;
    this.stepVehicleUnitKinematics(sv, true, dt, t, vehiclePeers, buildingPeers, ponds);
    const secPitch =
      (sv.dwellingStop && !sv.phys?.turnState ? 0 : Math.sin(t * 13 + 1.4) * 0.007 * Math.abs(sv.moveFactor || 0)) +
      (sv.phys?.clashPitch || 0);
    const secRoll = (sv.phys?.turnBankRoll || 0) + (sv.phys?.clashRoll || 0);
    sv.group.position.set(sv.x, sv.y, sv.z);
    sv.group.rotation.set(secPitch, sv.yaw, secRoll);
    sv.group.scale.setScalar(popEase);
    sv.group.userData.animate?.(t, {
      wheelAngle: sv.wheelAngle,
      moveFactor: sv.moveFactor,
    });
  }

  updateVegasSphereEyes(dt, t, allEntities) {
    const pivots = this.group.userData?.partPivots;
    const leftEye = pivots?.["pupil-left"];
    const rightEye = pivots?.["pupil-right"];
    if (!leftEye || !rightEye) return;

    const voxScale = leftEye.voxScale || 0.43;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const eyeWorldY = this.y + 21.8 * voxScale;

    // Gather all active road vehicles (including split secondary transit vehicles)
    let bestCar = null;
    let bestScore = Infinity;
    for (const ent of allEntities) {
      if (ent === this || ent.data.behavior?.type !== "vehicle_route") continue;
      const candidates = [{ id: ent.id, x: ent.x, y: ent.y || 0.5, z: ent.z, move: ent.moveFactor ?? 1 }];
      if (ent.secondaryVehicle) {
        candidates.push({
          id: `${ent.id}#tram`,
          x: ent.secondaryVehicle.x,
          y: ent.secondaryVehicle.y || 0.5,
          z: ent.secondaryVehicle.z,
          move: ent.secondaryVehicle.moveFactor ?? 1,
        });
      }
      for (const c of candidates) {
        const dx = c.x - this.x;
        const dz = c.z - this.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 102 || dist < 1) continue;
        // Convert world offset into Sphere local coordinates (+Z = front face, +X = Sphere's right/North)
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;
        if (lz < -8) continue;
        const movingBonus = c.move > 0.08 ? 0.68 : 1.18;
        const frontBonus = lz > 8 ? 0.85 : 1.15;
        const score = dist * movingBonus * frontBonus;
        if (score < bestScore) {
          bestScore = score;
          bestCar = { ...c, dist, lx, lz };
        }
      }
    }

    // Trigger a playful 360° eye-roll flourish when switching tracked cars or every ~10.5s
    if (bestCar && bestCar.id !== this.lastTrackedCarId) {
      if (this.lastTrackedCarId !== null && this.eyeSpinFlourishTimer <= 0) {
        this.eyeSpinFlourishTimer = 0.95;
      }
      this.lastTrackedCarId = bestCar.id;
    }
    if (t >= this.nextAutoSpinAt) {
      this.eyeSpinFlourishTimer = Math.max(this.eyeSpinFlourishTimer, 1.15);
      this.nextAutoSpinAt = t + 9.5 + Math.sin(t * 0.7) * 2.0;
    }
    if (this.eyeSpinFlourishTimer > 0) {
      this.eyeSpinFlourishTimer = Math.max(0, this.eyeSpinFlourishTimer - dt);
    }

    // Playful spinning / looking-around gaze vector
    const spinAngle = t * 3.85;
    const wanderGx = Math.cos(t * 1.45) * 0.72 + Math.sin(t * 3.1) * 0.28;
    const wanderGy = Math.sin(t * 1.85) * 0.62 + Math.cos(t * 2.7) * 0.25;
    const flourishSpinGx = Math.cos(spinAngle) * 0.95;
    const flourishSpinGy = Math.sin(spinAngle) * 0.92;

    let targetGx = wanderGx;
    let targetGy = wanderGy;
    let pupilRollZ = Math.sin(t * 2.4) * 0.28;

    if (bestCar && bestCar.dist < 88) {
      const carHoriz = Math.max(11.0, Math.abs(bestCar.lz) * 0.68 + 4.0);
      const carGx = Math.max(-1, Math.min(1, (bestCar.lx / carHoriz) * 1.22));
      const carVert = (bestCar.y + 1.2 - eyeWorldY) / Math.max(14.0, bestCar.dist * 0.48);
      const carGy = Math.max(-0.92, Math.min(0.82, carVert * 1.35 + 0.08));

      // Blend smoothly: close moving road cars command crisp tracking; distant/stopped cars mix in curious eye rolls
      const trackWeight =
        bestCar.move > 0.05
          ? Math.max(0.25, Math.min(1.0, 1.0 - Math.max(0, bestCar.dist - 58) / 30))
          : 0.55;
      targetGx = wanderGx * (1 - trackWeight) + carGx * trackWeight;
      targetGy = wanderGy * (1 - trackWeight) + carGy * trackWeight;
      pupilRollZ = carGx * -0.22;
    }

    if (this.eyeSpinFlourishTimer > 0) {
      const w = Math.min(1, this.eyeSpinFlourishTimer / 0.35);
      targetGx = targetGx * (1 - w) + flourishSpinGx * w;
      targetGy = targetGy * (1 - w) + flourishSpinGy * w;
      pupilRollZ = spinAngle;
    }

    const damp = Math.min(1, dt * (this.eyeSpinFlourishTimer > 0 ? 14.0 : 8.2));
    this.eyeGazeX += (targetGx - this.eyeGazeX) * damp;
    this.eyeGazeY += (targetGy - this.eyeGazeY) * damp;

    // Position left & right pupils cleanly across the curved sclera (`eyeWhite` spheres at cx=-5.5 / +4.5, cy=21.9, cz=14.8..17.8)
    const applyEye = (eyeInfo, scleraCx, scleraCy, rxMax, ryMax, convergeSign) => {
      const gx = Math.max(-1.02, Math.min(1.02, this.eyeGazeX + convergeSign * 0.06));
      const gy = Math.max(-1.0, Math.min(1.0, this.eyeGazeY));
      const r2 = Math.min(1.35, gx * gx + gy * gy);
      const vx = scleraCx + gx * rxMax;
      const vy = scleraCy + gy * ryMax;
      const vz = 19.48 - 0.82 * r2;
      eyeInfo.pivot.position.set(vx * voxScale, vy * voxScale, vz * voxScale);
      eyeInfo.pivot.rotation.set(-gy * 0.38, gx * 0.44, pupilRollZ);
    };

    applyEye(leftEye, -5.5, 21.85, 2.32, 2.72, 1);
    applyEye(rightEye, 4.5, 21.85, 2.48, 2.85, -1);
  }

  step(dt, t, allEntities = [], ponds = [], camAz = 0.62, viewerPos = null, simCtx = null) {
    if (this.shatterState?.cooldown > 0) {
      this.shatterState.cooldown = Math.max(0, this.shatterState.cooldown - dt);
    }
    if (this.shatterState?.active) {
      this.stepShatter(dt);
      return;
    }

    const b = this.data.behavior;
    const bType = b?.type;
    const isStationaryLandmark =
      bType !== "vehicle_route" &&
      bType !== "wander" &&
      bType !== "water_float" &&
      bType !== "fly_circle";

    if (isStationaryLandmark && this.staticRootFrozen) {
      const animFn = this.group.userData?.animate;
      const hasFeed = Boolean(this.feedMesh && this.feedMesh.visible);
      if (!this.interactive && !this.isVegasSphere && !hasFeed && !animFn) {
        return;
      }
      if (this.feedReading?.kind === "wind" && typeof this.feedReading.value === "number") {
        this.moveFactor = Math.max(0.45, Math.min(2.1, this.feedReading.value / 15));
      } else {
        this.moveFactor = 1.0;
      }
      this.interactive?.step?.(dt, t, {
        viewerPos,
        entX: this.x,
        entZ: this.z,
        entYaw: this.yaw,
      });
      if (hasFeed) {
        this.feedMesh.position.y = this.topY + 1.15 + Math.sin(t * 2.1) * 0.05;
        const targetAz = viewerPos
          ? Math.atan2(viewerPos.x - this.x, viewerPos.z - this.z)
          : camAz;
        this.feedMesh.rotation.y = targetAz - this.yaw;
      }
      if (animFn) {
        const dxF = simCtx ? this.x - simCtx.focusX : 0;
        const dzF = simCtx ? this.z - simCtx.focusZ : 0;
        const farAway = simCtx && dxF * dxF + dzF * dzF > 95 * 95;
        if (!farAway || ((simCtx.frameTick + this.index) & 1) === 0) {
          animFn(t, { wheelAngle: 0, moveFactor: this.moveFactor });
        }
      }
      if (this.isVegasSphere) {
        this.updateVegasSphereEyes(dt, t, simCtx?.vehicles || allEntities);
      }
      return;
    }

    if (this.spawnScale < 1.0) {
      this.spawnScale = Math.min(1.0, this.spawnScale + dt * 3.2);
    }

    const vehiclePeers = simCtx?.vehicles || allEntities;
    const buildingPeers = simCtx?.buildings || allEntities;
    this.moveFactor = 0;
    let pitchX = 0;
    let rollZ = 0;

    if (bType === "vehicle_route" && this.routeCurve) {
      this.stepVehicleUnitKinematics(this, false, dt, t, vehiclePeers, buildingPeers, ponds);
      const rightX = -Math.cos(this.yaw);
      const rightZ = Math.sin(this.yaw);
      this.doorX = this.x + rightX * 1.9 + Math.sin(this.yaw) * 0.9;
      this.doorZ = this.z + rightZ * 1.9 + Math.cos(this.yaw) * 0.9;
      pitchX =
        (this.dwellingStop && !this.phys?.turnState ? 0 : Math.sin(t * 14) * 0.008 * Math.abs(this.moveFactor || 0)) +
        (this.phys?.clashPitch || 0);
      rollZ = (this.phys?.turnBankRoll || 0) + (this.phys?.clashRoll || 0);
    } else if (b?.type === "wander") {
      const isGlide = b.style === "glide";
      const glideBaseY = b.hoverHeight || 1.9;
      const selfPad = Math.min(3.8, Math.max(0.85, (this.footprintRadius || 1.5) * 0.48));
      if (!this._wanderTargets) {
        if (b.targets && b.targets.length) {
          this._wanderTargets = b.targets;
        } else {
          // Wide roaming: mix of close favourites + far-flung haunts around home.
          // sanitizeWanderTarget keeps every pick out of ponds/buildings/water.
          const reach = isGlide ? 82 : 48;
          const list = [
            [b.homeX + 12, b.homeZ + 8],
            [b.homeX - 11, b.homeZ + 9],
            [b.homeX + 4, b.homeZ - 14],
          ];
          for (let k = 0; k < 9; k++) {
            const ang = this.index * 2.399963 + k * 2.399963 + (k % 3) * 0.7;
            const dist = 16 + ((k * 29 + this.index * 13) % Math.max(8, reach - 16));
            list.push([b.homeX + Math.cos(ang) * dist, b.homeZ + Math.sin(ang) * dist]);
          }
          this._wanderTargets = list;
        }
      }
      const rawTargets = this._wanderTargets;
      if (this.wanderPause > 0) {
        this.wanderPause -= dt;
        this.y = isGlide ? glideBaseY + Math.sin(t * 2.2 + this.index) * 0.22 : 0;
        this.moveFactor = isGlide ? 0.5 : 0;
        this.wanderStuckSec = 0;
        this.wanderCheckX = this.x;
        this.wanderCheckZ = this.z;
      } else {
        const candRaw = rawTargets[this.wanderIdx % rawTargets.length];
        const [tgtX, tgtZ] = this.sanitizeWanderTarget(
          candRaw[0],
          candRaw[1],
          selfPad,
          isGlide,
          ponds,
          buildingPeers,
        );
        const dx = tgtX - this.x;
        const dz = tgtZ - this.z;
        const dist = Math.hypot(dx, dz);
        const reachTol = Math.max(0.8, selfPad * 0.42);
        if (dist < reachTol) {
          this.wanderIdx =
            (this.wanderIdx + 1 + ((Math.random() * Math.max(1, rawTargets.length - 1)) | 0)) %
            rawTargets.length;
          this.wanderPause = isGlide
            ? 0.4 + Math.random() * 0.8
            : Math.random() < 0.12
              ? 4 + Math.random() * 3
              : 0.8 + Math.random() * 2.2;
          this.wanderStuckSec = 0;
          this.wanderCheckX = this.x;
          this.wanderCheckZ = this.z;
          this.y = isGlide ? glideBaseY + Math.sin(t * 2.2 + this.index) * 0.22 : 0;
        } else {
          const prevX = this.x;
          const prevZ = this.z;
          const ux = dx / dist;
          const uz = dz / dist;

          // Proactive tangential steering with hysteretic passing side (no 60Hz yaw flip!)
          let steerX = ux;
          let steerZ = uz;
          const lookAhead = Math.min(dist, Math.max(6.5, selfPad * 2.4 + 4.8));

          const applyAvoidance = (obsX, obsZ, clearR) => {
            const ox = obsX - this.x;
            const oz = obsZ - this.z;
            const od = Math.hypot(ox, oz);
            if (od < 0.01 || od > lookAhead + clearR) return;
            const fwd = ox * ux + oz * uz;
            const lat = ox * -uz + oz * ux;
            const corridor = clearR + 1.65;
            if (fwd > -clearR * 0.35 && Math.abs(lat) < corridor) {
              if (Math.abs(lat) > 0.85 && od > clearR + 0.5) {
                this.wanderAvoidSide = lat > 0 ? -1 : 1;
              }
              const side = Math.abs(lat) > 1.15 ? (lat > 0 ? -1 : 1) : this.wanderAvoidSide;
              const urgency = Math.max(
                0,
                Math.min(
                  1.75,
                  ((corridor - Math.abs(lat)) / corridor) *
                    (1.3 - Math.max(0, od - clearR) / lookAhead),
                ),
              );
              const outUx = -ox / od;
              const outUz = -oz / od;
              steerX += -uz * side * urgency * 1.6 + outUx * urgency * 0.65;
              steerZ += ux * side * urgency * 1.6 + outUz * urgency * 0.65;
            }
          };

          applyAvoidance(CITY_SIGN_POS[0], CITY_SIGN_POS[1], 2.95 + selfPad);
          if (!isGlide) {
            for (const pond of ponds) {
              applyAvoidance(pond.x, pond.z, (pond.radius || 6.4) + selfPad * 0.6 + 0.85);
            }
          }
          for (const other of buildingPeers) {
            if (other === this) continue;
            if (other.data.category !== "building" && other.data.behavior?.type !== "landmark") continue;
            applyAvoidance(other.x, other.z, (other.footprintRadius || 4.0) + selfPad + 0.95);
          }

          const steerLen = Math.hypot(steerX, steerZ) || 1;
          steerX /= steerLen;
          steerZ /= steerLen;

          const speed = b.speed || 2.8;
          const stepLen = Math.min(dist, speed * dt);
          this.x += steerX * stepLen;
          this.z += steerZ * stepLen;

          // Two-pass hard non-penetration resolution (including town signboard + island coastline)
          for (let pass = 0; pass < 2; pass++) {
            {
              const sr = 2.95 + selfPad;
              const sdx = this.x - CITY_SIGN_POS[0];
              const sdz = this.z - CITY_SIGN_POS[1];
              const sd = Math.hypot(sdx, sdz);
              if (sd < sr && sd > 0.01) {
                this.x = CITY_SIGN_POS[0] + (sdx / sd) * sr;
                this.z = CITY_SIGN_POS[1] + (sdz / sd) * sr;
              }
            }
            if (!isGlide) {
              for (const pond of ponds) {
                const pr = (pond.radius || 6.4) + selfPad * 0.6 + 0.85;
                const pdx = this.x - pond.x;
                const pdz = this.z - pond.z;
                const pd = Math.hypot(pdx, pdz);
                if (pd < pr && pd > 0.01) {
                  this.x = pond.x + (pdx / pd) * pr;
                  this.z = pond.z + (pdz / pd) * pr;
                }
              }
            }
            for (const other of buildingPeers) {
              if (other === this) continue;
              if (other.data.category !== "building" && other.data.behavior?.type !== "landmark") continue;
              const br = (other.footprintRadius || 4.0) + selfPad + 0.95;
              const bdx = this.x - other.x;
              const bdz = this.z - other.z;
              const bd = Math.hypot(bdx, bdz);
              if (bd < br && bd > 0.01) {
                this.x = other.x + (bdx / bd) * br;
                this.z = other.z + (bdz / bd) * br;
              }
            }
            const [ix, iz] = clampPointToIsland(this.x, this.z, selfPad + 2.0);
            this.x = ix;
            this.z = iz;
          }

          const actualDx = this.x - prevX;
          const actualDz = this.z - prevZ;
          const actualMove = Math.hypot(actualDx, actualDz);
          const fwdProg = actualDx * steerX + actualDz * steerZ;
          const progressRatio =
            stepLen > 1e-4
              ? Math.max(0, Math.min(1, (fwdProg > -0.002 ? actualMove : 0) / stepLen))
              : 0;

          // Fast stuck watchdog: smoothly advance target instead of twitching against a wall
          if (progressRatio < 0.32) {
            this.wanderStuckSec += dt;
            if (this.wanderStuckSec >= 0.55) {
              this.wanderStuckSec = 0;
              this.wanderAvoidSide *= -1;
              this.wanderIdx =
                (this.wanderIdx + 1 + ((Math.random() * Math.max(1, rawTargets.length - 1)) | 0)) %
                rawTargets.length;
              this.wanderPause = 0.35;
            }
          } else {
            this.wanderStuckSec = Math.max(0, this.wanderStuckSec - dt * 1.5);
          }

          this.wheelAngle += actualMove / 0.45;
          this.moveFactor = isGlide ? 0.85 : Math.max(0.05, progressRatio);

          // Smooth heading along intended steer direction (never snap 180° to collision rebound!)
          const dirBlend = Math.min(1, dt * 6.5);
          this.wanderDirX += (steerX - this.wanderDirX) * dirBlend;
          this.wanderDirZ += (steerZ - this.wanderDirZ) * dirBlend;
          const wdLen = Math.hypot(this.wanderDirX, this.wanderDirZ) || 1;
          this.wanderDirX /= wdLen;
          this.wanderDirZ /= wdLen;

          let dyaw = 0;
          if (progressRatio > 0.14 || isGlide) {
            const desiredYaw = Math.atan2(this.wanderDirX, this.wanderDirZ);
            dyaw = desiredYaw - this.yaw;
            while (dyaw > Math.PI) dyaw -= Math.PI * 2;
            while (dyaw < -Math.PI) dyaw += Math.PI * 2;
            const maxTurn = dt * 4.8;
            this.yaw += Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.min(1, dt * 6.2)));
          }

          if (isGlide) {
            this.y = glideBaseY + Math.sin(t * 2.5 + this.index) * 0.26;
            pitchX = 0.06;
            rollZ = Math.max(-0.22, Math.min(0.22, -dyaw * 0.35));
          } else if (b.style === "hop") {
            this.hopPhase = (this.hopPhase + dt * 3.4 * Math.max(0.15, progressRatio)) % 1;
            const u = this.hopPhase;
            this.y = 4 * 0.58 * u * (1 - u) * progressRatio;
            pitchX = (0.5 - u) * 0.22 * progressRatio;
          } else if (b.style === "trot") {
            this.y = Math.abs(Math.sin(t * 9.0)) * 0.12 * progressRatio;
            rollZ = Math.sin(t * 9.0) * 0.04 * progressRatio;
          } else {
            this.y = Math.abs(Math.sin(t * 6.5)) * 0.06 * progressRatio;
          }
        }
      }
    } else if (b?.type === "water_float") {
      this.orbitAngle += ((b.speed || 1.4) / Math.max(2.2, b.radius || 4.0)) * dt;
      const r = b.radius || 4.0;
      const nx = b.pondX + Math.cos(this.orbitAngle) * r;
      const nz = b.pondZ + Math.sin(this.orbitAngle) * r * 0.82;
      const dx = nx - this.x;
      const dz = nz - this.z;
      this.x = nx;
      this.z = nz;
      this.y = 0.14 + Math.sin(t * 2.4 + this.orbitAngle) * 0.045;
      if (Math.hypot(dx, dz) > 0.0005) {
        this.yaw = Math.atan2(dx, dz);
      }
      const surfBoost =
        this.feedReading?.kind === "surf" && typeof this.feedReading.value === "number"
          ? Math.max(0.7, Math.min(2.2, this.feedReading.value))
          : 1.0;
      rollZ = Math.sin(t * 2.1) * 0.05 * surfBoost;
      pitchX = Math.cos(t * 1.8) * 0.035 * surfBoost;
      this.moveFactor = 0.7;
    } else if (b?.type === "fly_circle") {
      if (this.flightCurve) {
        this.flightDist = (this.flightDist + (b.speed || 6.4) * dt) % this.flightLength;
        const u = (((this.flightDist % this.flightLength) + this.flightLength) % this.flightLength) / this.flightLength;
        const pos = this.flightCurve.getPointAt(u);
        const tan = this.flightCurve.getTangentAt(u);
        const tanAhead = this.flightCurve.getTangentAt((u + 0.022) % 1);

        this.x = pos.x;
        this.z = pos.z;
        this.y = pos.y + Math.sin(t * 2.6 + this.index) * 0.36;
        this.yaw = Math.atan2(tan.x, tan.z);

        const yawAhead = Math.atan2(tanAhead.x, tanAhead.z);
        let dTurn = yawAhead - this.yaw;
        while (dTurn > Math.PI) dTurn -= Math.PI * 2;
        while (dTurn < -Math.PI) dTurn += Math.PI * 2;

        const targetBank = Math.max(-0.46, Math.min(0.46, -dTurn * 1.55));
        this.bankRoll += (targetBank - this.bankRoll) * Math.min(1, dt * 5.2);
        rollZ = this.bankRoll;
        pitchX = Math.max(-0.36, Math.min(0.36, -tan.y * 0.78));
        this.moveFactor = 1.0;
      } else {
        this.orbitAngle += ((b.speed || 5.6) / Math.max(10, b.radius || 24)) * dt;
        const r = b.radius || 24;
        const nx = b.centerX + Math.cos(this.orbitAngle) * r;
        const nz = b.centerZ + Math.sin(this.orbitAngle) * r * 0.86;
        const ny = (b.altitude || 14.0) + Math.sin(this.orbitAngle * 2.0 + t * 0.6) * 2.1;
        const dx = nx - this.x;
        const dy = ny - this.y;
        const dz = nz - this.z;
        const hDist = Math.hypot(dx, dz);
        this.x = nx;
        this.z = nz;
        this.y = ny;
        if (hDist > 0.001) {
          this.yaw = Math.atan2(dx, dz);
          pitchX = Math.max(-0.32, Math.min(0.32, -Math.atan2(dy, hDist) * 0.75));
        }
        rollZ = -0.24;
        this.moveFactor = 1.0;
      }
    } else {
      this.y = 0.004;
      if (typeof b?.facingYaw === "number") {
        this.yaw = b.facingYaw;
      } else if (typeof this.data?.yaw === "number") {
        this.yaw = this.data.yaw;
      }
      if (this.feedReading?.kind === "wind" && typeof this.feedReading.value === "number") {
        this.moveFactor = Math.max(0.45, Math.min(2.1, this.feedReading.value / 15));
      } else {
        this.moveFactor = 1.0;
      }
    }

    this.interactive?.step?.(dt, t, {
      viewerPos,
      entX: this.x,
      entZ: this.z,
      entYaw: this.yaw,
    });
    const poseOff = this.interactive?.getPoseOffset?.(t) || null;
    const finalY = this.y + (poseOff?.liftY || 0);
    const finalRollZ = rollZ + (poseOff?.rollZ || 0);

    this.group.position.set(this.x, finalY, this.z);
    this.group.rotation.set(pitchX, this.yaw, finalRollZ);
    const popEase = this.spawnScale < 1 ? 1 - (1 - this.spawnScale) ** 3 : 1;
    this.group.scale.setScalar(popEase);

    if (
      isStationaryLandmark &&
      this.spawnScale >= 1.0 &&
      !this.interactive?.getPoseOffset &&
      !this.staticRootFrozen
    ) {
      this.group.updateMatrixWorld(true);
      this.group.matrixAutoUpdate = false;
      for (const ch of this.group.children) {
        if (ch.isMesh && ch !== this.feedMesh) {
          ch.matrixAutoUpdate = false;
        }
      }
      this.staticRootFrozen = true;
    }

    if (this.secondaryVehicle) {
      this.stepSecondaryVehicle(dt, t, buildingPeers, vehiclePeers, ponds, popEase);
    }

    if (this.feedMesh && this.feedMesh.visible) {
      this.feedMesh.position.y = this.topY + 1.15 + Math.sin(t * 2.1) * 0.05;
      const targetAz = viewerPos
        ? Math.atan2(viewerPos.x - this.x, viewerPos.z - this.z)
        : camAz;
      this.feedMesh.rotation.y = targetAz - this.yaw;
    }

    this.group.userData.animate?.(t, {
      wheelAngle: this.wheelAngle,
      moveFactor: this.moveFactor,
    });

    if (this.isVegasSphere) {
      this.updateVegasSphereEyes(dt, t, vehiclePeers);
    }
  }

  ensureShatterBricks() {
    if (this.shatterState.bricks) return;
    const palVals = Object.values(this.data?.blueprint?.palette || {}).filter(
      (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v),
    );
    const colors = palVals.length > 0 ? palVals : ["#00a2ff", "#ff4b3e", "#ffd23f", "#ffffff"];
    const isLarge = (this.footprintRadius || 1.4) > 2.4;
    const brickSize = isLarge ? 0.42 : 0.24;
    const brickCount = isLarge ? 18 : 12;
    const spread = isLarge ? 1.4 : 0.28;
    const brickGeo = new THREE.BoxGeometry(brickSize, brickSize, brickSize);
    const brickMats = colors.slice(0, 6).map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0.08 }),
    );
    const bricks = [];
    for (let i = 0; i < brickCount; i++) {
      const m = new THREE.Mesh(brickGeo, brickMats[i % brickMats.length]);
      m.visible = false;
      m.castShadow = true;
      this.group.add(m);
      bricks.push({
        mesh: m,
        baseX: ((i % 3) - 1) * spread,
        baseY: 0.45 + ((i * 0.23) % (isLarge ? 2.4 : 0.9)),
        baseZ: (((i >> 1) % 3) - 1) * spread,
        vx: 0,
        vy: 0,
        vz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
      });
    }
    this.shatterState.brickGeo = brickGeo;
    this.shatterState.brickMats = brickMats;
    this.shatterState.bricks = bricks;
  }

  triggerShatter(impVx = 0, impVy = 5.4, impVz = 0, allowDynamic = false) {
    if (!this.shatterParts?.length) return false;
    if (
      !allowDynamic &&
      (this.data.behavior?.type === "vehicle_route" || this.data.behavior?.type === "fly_circle")
    ) {
      return false;
    }
    if (this.shatterState.active || this.shatterState.cooldown > 0) return false;
    this.unfreezeStaticRoot();
    this.ensureShatterBricks();

    const cosY = Math.cos(-this.yaw);
    const sinY = Math.sin(-this.yaw);
    const localImpX = impVx * cosY - impVz * sinY;
    const localImpZ = impVx * sinY + impVz * cosY;

    this.shatterState.active = true;
    this.shatterState.elapsed = 0;

    for (let i = 0; i < this.shatterParts.length; i++) {
      const p = this.shatterParts[i];
      p.obj.position.copy(p.basePos);
      p.obj.rotation.copy(p.baseRot);
      const ang = (i / Math.max(1, this.shatterParts.length)) * Math.PI * 2 + Math.random() * 0.8;
      const radial = 3.0 + Math.random() * 3.2;
      p.vx = localImpX * 0.45 + Math.cos(ang) * radial;
      p.vy = Math.max(4.0, impVy * 0.72) + Math.random() * 3.4;
      p.vz = localImpZ * 0.45 + Math.sin(ang) * radial;
      p.wx = (Math.random() - 0.5) * 12;
      p.wy = (Math.random() - 0.5) * 12;
      p.wz = (Math.random() - 0.5) * 12;
    }

    const totalBricks = this.shatterState.bricks.length;
    for (let i = 0; i < totalBricks; i++) {
      const br = this.shatterState.bricks[i];
      br.mesh.position.set(br.baseX, br.baseY, br.baseZ);
      br.mesh.rotation.set(0, 0, 0);
      br.mesh.scale.setScalar(1);
      br.mesh.visible = true;
      const ang = (i / totalBricks) * Math.PI * 2 + Math.random() * 0.5;
      const radial = 3.6 + Math.random() * 3.8;
      br.vx = localImpX * 0.5 + Math.cos(ang) * radial;
      br.vy = Math.max(4.4, impVy * 0.78) + Math.random() * 3.6;
      br.vz = localImpZ * 0.5 + Math.sin(ang) * radial;
      br.wx = (Math.random() - 0.5) * 18;
      br.wy = (Math.random() - 0.5) * 18;
      br.wz = (Math.random() - 0.5) * 18;
    }
    return true;
  }

  stepShatter(dt) {
    const st = this.shatterState;
    st.elapsed += dt;
    const SHATTER_TOTAL_SEC = 5.0;
    const REASSEMBLE_START_SEC = 3.75;

    const bType = this.data.behavior?.type;
    const baseY = bType === "fly_circle" || bType === "water_float" ? this.y : 0;
    this.group.position.set(this.x, baseY, this.z);
    this.group.rotation.set(0, this.yaw, 0);

    if (st.elapsed >= SHATTER_TOTAL_SEC) {
      st.active = false;
      st.elapsed = 0;
      st.cooldown = 0.55;
      for (const p of this.shatterParts) {
        p.obj.position.copy(p.basePos);
        p.obj.rotation.copy(p.baseRot);
      }
      if (st.bricks) {
        for (const br of st.bricks) {
          br.mesh.visible = false;
        }
      }
      return;
    }

    if (st.elapsed < REASSEMBLE_START_SEC) {
      const g = 18.0;
      for (const p of this.shatterParts) {
        p.vy -= g * dt;
        p.obj.position.x += p.vx * dt;
        p.obj.position.y += p.vy * dt;
        p.obj.position.z += p.vz * dt;
        p.obj.rotation.x += p.wx * dt;
        p.obj.rotation.y += p.wy * dt;
        p.obj.rotation.z += p.wz * dt;
        const floorY = Math.min(0.18, p.basePos.y);
        if (p.obj.position.y < floorY) {
          p.obj.position.y = floorY;
          if (p.vy < -1.2) p.vy = -p.vy * 0.42;
          else p.vy = 0;
          const fric = Math.exp(-dt * 5.2);
          p.vx *= fric;
          p.vz *= fric;
          p.wx *= fric;
          p.wy *= fric;
          p.wz *= fric;
        }
      }
      if (st.bricks) {
        for (const br of st.bricks) {
          br.vy -= g * dt;
          br.mesh.position.x += br.vx * dt;
          br.mesh.position.y += br.vy * dt;
          br.mesh.position.z += br.vz * dt;
          br.mesh.rotation.x += br.wx * dt;
          br.mesh.rotation.y += br.wy * dt;
          br.mesh.rotation.z += br.wz * dt;
          if (br.mesh.position.y < 0.14) {
            br.mesh.position.y = 0.14;
            if (br.vy < -1.2) br.vy = -br.vy * 0.45;
            else br.vy = 0;
            const fric = Math.exp(-dt * 4.8);
            br.vx *= fric;
            br.vz *= fric;
            br.wx *= fric;
            br.wy *= fric;
            br.wz *= fric;
          }
        }
      }
    } else {
      // Smooth magnetic reassembly back to intact pose over final 1.25s (completing at 5.0s)
      const u = Math.min(1, (st.elapsed - REASSEMBLE_START_SEC) / (SHATTER_TOTAL_SEC - REASSEMBLE_START_SEC));
      const pull = 1 - Math.exp(-dt * (6.5 + u * 14.0));
      for (const p of this.shatterParts) {
        p.obj.position.lerp(p.basePos, pull);
        p.obj.rotation.x += (p.baseRot.x - p.obj.rotation.x) * pull;
        p.obj.rotation.y += (p.baseRot.y - p.obj.rotation.y) * pull;
        p.obj.rotation.z += (p.baseRot.z - p.obj.rotation.z) * pull;
      }
      if (st.bricks) {
        const s = Math.max(0.05, 1 - u);
        for (const br of st.bricks) {
          br.mesh.position.x += (br.baseX - br.mesh.position.x) * pull;
          br.mesh.position.y += (br.baseY - br.mesh.position.y) * pull;
          br.mesh.position.z += (br.baseZ - br.mesh.position.z) * pull;
          br.mesh.scale.setScalar(s);
        }
      }
    }
  }

  dispose(creationsGroup = null) {
    if (this.shatterState?.brickGeo) {
      this.shatterState.brickGeo.dispose();
      this.shatterState.brickGeo = null;
    }
    if (this.shatterState?.brickMats) {
      this.shatterState.brickMats.forEach((m) => m.dispose());
      this.shatterState.brickMats = null;
    }
    this.interactive?.dispose?.();
    this.interactive = null;
    if (this.feedMesh) {
      this.feedMesh.geometry.dispose();
      this.feedMesh.material.dispose();
      this.feedTex?.dispose();
    }
    if (this.secondaryVehicle) {
      if (creationsGroup) {
        creationsGroup.remove(this.secondaryVehicle.group);
      } else {
        this.secondaryVehicle.group.parent?.remove(this.secondaryVehicle.group);
      }
      this.secondaryVehicle.group.userData.dispose?.();
      this.secondaryVehicle = null;
    }
    this.group.userData.dispose?.();
  }
}

/**
 * Ensures vehicles sharing any road corridor (especially Sunnyvale School Bus + Sweet Swirl Ice Cream Van
 * on `path-main-loop`) start maximally spaced in world coordinates and run at clearly distinct speeds
 * so two buses/vans never cruise side-by-side at the same pace.
 */
function deBunchVehicleRoutes(creationEntities) {
  const vehicles = [];
  for (const ent of creationEntities.values()) {
    if (ent.data?.behavior?.type === "vehicle_route" && ent.routeCurve) {
      const samples = [];
      for (let i = 0; i < 32; i++) {
        samples.push(ent.routeCurve.getPointAt(i / 32));
      }
      vehicles.push({ ent, samples });
    }
  }
  if (vehicles.length < 2) return;

  const visited = new Set();
  const corridorFactors = [1.0, 0.86, 0.93];

  for (let i = 0; i < vehicles.length; i++) {
    if (visited.has(i)) continue;
    const cluster = [vehicles[i]];
    visited.add(i);

    for (let j = i + 1; j < vehicles.length; j++) {
      if (visited.has(j)) continue;
      let sharedCount = 0;
      for (const pa of vehicles[i].samples) {
        for (const pb of vehicles[j].samples) {
          if (Math.hypot(pa.x - pb.x, pa.z - pb.z) < 4.8) {
            sharedCount++;
            break;
          }
        }
      }
      if (sharedCount >= 8) {
        cluster.push(vehicles[j]);
        visited.add(j);
      }
    }

    if (cluster.length < 2) continue;
    cluster.sort((a, b) => {
      if (Boolean(a.ent.data.isSeed) !== Boolean(b.ent.data.isSeed)) {
        return a.ent.data.isSeed ? -1 : 1;
      }
      return a.ent.id.localeCompare(b.ent.id);
    });

    const anchor = cluster[0].ent;
    const u0 = anchor.routeClosed
      ? (((anchor.routeDist % anchor.routeLength) + anchor.routeLength) % anchor.routeLength) /
        anchor.routeLength
      : 0.16;
    if (!anchor.deBunchedOnce && !anchor.hasSteppedOnce && !anchor.routeClosed) {
      anchor.routeDist = anchor.routeLength * 0.16;
      anchor.routeDir = 1;
    }
    const anchorPos = anchor.routeCurve.getPointAt(u0);
    const anchorTan = anchor.routeCurve.getTangentAt(u0);

    for (let k = 0; k < cluster.length; k++) {
      const v = cluster[k].ent;
      if (!v.isDualTransit) {
        const authored = v.data?.behavior?.speed || 5.4;
        const factor = corridorFactors[k % corridorFactors.length];
        // NEVER speed up a vehicle above its authored cruise speed!
        v.effectiveSpeed = Math.max(3.6, Math.min(authored, authored * factor));
      }
      const canPlaceInitial = !v.deBunchedOnce && !v.hasSteppedOnce;
      if (k > 0 && canPlaceInitial) {
        if (v.routeClosed) {
          let bestU = 0;
          let bestD = Infinity;
          for (let s = 0; s < 64; s++) {
            const u = s / 64;
            const pt = v.routeCurve.getPointAt(u);
            const d = Math.hypot(pt.x - anchorPos.x, pt.z - anchorPos.z);
            if (d < bestD) {
              bestD = d;
              bestU = u;
            }
          }
          const vTan = v.routeCurve.getTangentAt(bestU);
          const dirSign = anchorTan.x * vTan.x + anchorTan.z * vTan.z >= 0 ? 1 : -1;
          const targetU = (((bestU + dirSign * (k / cluster.length)) % 1) + 1) % 1;
          v.routeDist = targetU * v.routeLength;
        } else {
          const frac = k % 2 === 1 ? 0.84 : 0.48;
          v.routeDist = v.routeLength * frac;
          v.routeDir = k % 2 === 1 ? -1 : 1;
        }
      }
      v.deBunchedOnce = true;
      if (canPlaceInitial) {
        v.syncVehiclePoseToRoute?.();
      }
    }
  }
}

export function createMeadowWorldEngine(canvas, callbacks = {}, options = {}) {
  const ogMode = Boolean(options.ogMode);
  const scene = new THREE.Scene();
  let currentTimeOfDay = "huss";
  const initLightCfg = TIME_OF_DAY_PRESETS[currentTimeOfDay];
  scene.background = makeMeadowSkyTexture("huss");
  scene.fog = new THREE.FogExp2(initLightCfg.fogColor, initLightCfg.fogDensity);

  const w0 = Math.max(320, window.innerWidth);
  const h0 = Math.max(240, window.innerHeight);

  const probeCanvas = document.createElement("canvas");
  const probeGl =
    probeCanvas.getContext("webgl2", { powerPreference: "high-performance" }) ||
    probeCanvas.getContext("webgl", { powerPreference: "high-performance" });
  const probeDbg = probeGl?.getExtension?.("WEBGL_debug_renderer_info") || null;
  const probeGpuName =
    probeGl && probeDbg ? String(probeGl.getParameter(probeDbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const isSoftwareProbe = /swiftshader|llvmpipe|software|basic render/i.test(probeGpuName);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareProbe,
    powerPreference: "high-performance",
    preserveDrawingBuffer: ogMode,
  });
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : probeGpuName;
  const isSoftwareGpu =
    isSoftwareProbe || /swiftshader|llvmpipe|software|basic render/i.test(gpuName);
  const isTouchDevice =
    !ogMode &&
    (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
      Boolean(window.matchMedia?.("(pointer: coarse)")?.matches && Math.min(w0, h0) < 1024));
  const isLowTierGpu =
    !ogMode &&
    (isSoftwareGpu ||
      isTouchDevice ||
      /Mali-G[357]|Adreno \(TM\) [2-6]|PowerVR|Intel\(R\) (HD|UHD) Graphics [456]/i.test(gpuName));
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 4);

  // Performance-tuned DPR cap: crisp native sharpness without 4x Retina fill-rate burn
  let activeMaxDpr = isSoftwareGpu ? 1 : isTouchDevice || isLowTierGpu ? 1.25 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, activeMaxDpr));
  renderer.setSize(w0, h0, false);
  renderer.shadowMap.enabled = !isSoftwareGpu;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initLightCfg.exposure;

  const BASE_FRUSTUM = 34;
  const aspect0 = w0 / h0;
  const camera = new THREE.OrthographicCamera(
    -BASE_FRUSTUM * aspect0,
    BASE_FRUSTUM * aspect0,
    BASE_FRUSTUM,
    -BASE_FRUSTUM,
    12,
    980,
  );
  const fpCamera = new THREE.PerspectiveCamera(aspect0 < 0.8 ? 72 : 62, aspect0, 0.14, 820);
  fpCamera.rotation.order = "YXZ";
  scene.add(fpCamera);

  // Direct hardware MSAA rendering (skipping heavy 5-pass GTAO+Bloom+SMAA composer cuts GPU time ~65%)
  const usePostProcessing = false;
  function syncComposerCamera() {}

  // Directional Key Light with Camera-Tracking Texel-Snapped Shadows (optimized 2048^2 / 1024^2)
  const SUN_OFFSET = new THREE.Vector3(...initLightCfg.sunOffset);
  const SHADOW_HALF = 66;
  const SHADOW_RES = isSoftwareGpu || isLowTierGpu ? 1024 : 2048;
  const sun = new THREE.DirectionalLight(initLightCfg.sunColor, initLightCfg.sunIntensity);
  sun.position.copy(SUN_OFFSET);
  sun.castShadow = !isSoftwareGpu;
  sun.shadow.mapSize.set(SHADOW_RES, SHADOW_RES);
  sun.shadow.camera.left = -SHADOW_HALF;
  sun.shadow.camera.right = SHADOW_HALF;
  sun.shadow.camera.top = SHADOW_HALF;
  sun.shadow.camera.bottom = -SHADOW_HALF;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 1.6;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(
    initLightCfg.hemiSky,
    initLightCfg.hemiGround,
    initLightCfg.hemiIntensity,
  );
  scene.add(hemi);

  const rim = new THREE.DirectionalLight(initLightCfg.rimColor, initLightCfg.rimIntensity);
  rim.position.set(-85, 70, -90);
  scene.add(rim);

  function applyOutdoorLightIntensities() {
    const cfg = TIME_OF_DAY_PRESETS[currentTimeOfDay] || TIME_OF_DAY_PRESETS.huss;
    sun.intensity = cfg.sunIntensity;
    hemi.intensity = cfg.hemiIntensity;
  }

  // Sculpted 3D Bloxisland Plateau + Beaches/Cliffs + Sunlit Surrounding Ocean
  const grassUniforms = {
    uTime: { value: 0 },
    uFocusXZ: { value: new THREE.Vector2(0, 0) },
    uHorizonRange: { value: new THREE.Vector2(145, 295) },
    uZones: { value: Array.from({ length: MAX_SHADER_ZONES }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uZoneCount: { value: 0 },
    uSeasonSnow: { value: 0.0 },
    uSeasonTint: { value: new THREE.Vector3(1.04, 1.07, 0.96) },
  };
  const groundGeo = buildIslandTerrainGeometry();
  const groundMesh = new THREE.Mesh(groundGeo, buildEndlessGrassMaterial(grassUniforms));
  groundMesh.receiveShadow = true;
  groundMesh.matrixAutoUpdate = false;
  groundMesh.updateMatrix();
  scene.add(groundMesh);

  const oceanGeo = new THREE.PlaneGeometry(4600, 4600, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, buildIslandOceanMaterial(grassUniforms));
  oceanMesh.position.set(0, -0.56, 0);
  oceanMesh.raycast = () => {};
  scene.add(oceanMesh);

  const skyDome = buildFirstPersonSkyDome(grassUniforms.uTime);
  scene.add(skyDome);

  const citySignboard = createContributorSignboard(maxAniso);
  citySignboard.group.updateMatrixWorld(true);
  citySignboard.group.matrixAutoUpdate = false;
  scene.add(citySignboard.group);

  const floatingSkyBanner = createFloatingSkyBanner();
  scene.add(floatingSkyBanner.group);

  // Playable 7-Stage Roblox Mega Obby Park in South Green
  const obbySystem = createRobloxObbySystem(scene, maxAniso);
  // 4 Additional Popular Playable Roblox Games (Pet Simulator 99, DOORS, Natural Disaster Survival, Blox Fruits)
  // Lazy Roblox games suite (pet sim / DOORS / disaster / blox fruits):
  // same proxy pattern as audio/huss/weapons/gta. The zone props pop in
  // during the intro sweep, long before the player can reach a game park.
  const gamesSystem = (() => {
    let impl = null;
    import("./roblox_games.js")
      .then((m) => {
        impl = m.createRobloxGamesSystem(scene, maxAniso);
      })
      .catch(() => {});
    const idleStep = {
      activeZoneId: null,
      surfaceY: -Infinity,
      climbing: false,
      respawnPos: null,
      speedMult: 1,
      jumpMult: 1,
    };
    // Mirror of GAME_ZONES clearance rects in roblox_games.js (keep in
    // sync): perimeter scenery placement runs synchronously at init,
    // before the lazy module arrives, and must still respect park zones.
    const gameClearanceRects = [
      { cx: 88, cz: 0, rx: 20, rz: 20 },
      { cx: -88, cz: 0, rx: 16, rz: 24 },
      { cx: -46, cz: -82, rx: 19, rz: 19 },
      { cx: 46, cz: -82, rx: 19, rz: 19 },
    ];
    const stubDefaults = {
      stepPlayer: () => idleStep,
      getGameSpawn: () => null,
      getStats: () => ({
        coins: 60,
        bounty: 0,
        survivals: 0,
        doorsEscapes: 0,
        equippedFruit: null,
        petNames: [],
      }),
      isPointInAnyGameClearance: (x, z) =>
        gameClearanceRects.some((r) => Math.abs(x - r.cx) <= r.rx && Math.abs(z - r.cz) <= r.rz),
      triggerQuickAction: () => null,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();
  // Viral AI Roblox "HUSS! HUSS! HUSS!" Scene (Streetball Grind Court + Mayor's Goldfish Party + Meme Billboards)
  // Lazy HUSS scene (same pattern as the audio engine): loads as its own
  // chunk after first paint; pre-load calls are safe no-ops.
  const hussSystem = (() => {
    let impl = null;
    import("./huss_scene.js")
      .then((m) => {
        impl = m.createHussSceneSystem(scene, maxAniso);
      })
      .catch(() => {});
    const stubDefaults = {
      COURT_POS: { x: 10.6, z: 8.6 },
      isHussActive: () => false,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();
  // Four-Season Dynamic Atmosphere & Global GPU Air Particle System (THREE.Points)
  // Lazy-loaded like the other subsystems. A season chosen before the
  // module arrives is remembered in pendingSeason and handed to the real
  // factory as initialSeason; tint stubs mirror SEASON_CONFIGS in
  // seasons_system.js (keep in sync).
  const seasonsSystem = (() => {
    let impl = null;
    let pendingSeason = "spring";
    const seasonTints = {
      spring: { sunTint: new THREE.Color(0xfff1dc), hemiTint: new THREE.Color(0xfce7f3), fogTint: new THREE.Color(0xd8c9df) },
      summer: { sunTint: new THREE.Color(0xfff6d8), hemiTint: new THREE.Color(0xdcf0ff), fogTint: new THREE.Color(0xa6d8f5) },
      autumn: { sunTint: new THREE.Color(0xffbe7b), hemiTint: new THREE.Color(0xfcd5b0), fogTint: new THREE.Color(0xc48b6c) },
      winter: { sunTint: new THREE.Color(0xdceeff), hemiTint: new THREE.Color(0xcbe2ff), fogTint: new THREE.Color(0xc8dcf0) },
    };
    import("./seasons_system.js")
      .then((m) => {
        impl = m.createSeasonsAtmosphereSystem(scene, {
          isSoftwareGpu,
          isLowTierGpu,
          initialSeason: pendingSeason,
        });
      })
      .catch(() => {});
    const stubDefaults = {
      setSeason: (id) => {
        pendingSeason = seasonTints[id] ? id : "spring";
        return pendingSeason;
      },
      getSeason: () => pendingSeason,
      getSeasonConfig: () => seasonTints[pendingSeason] || seasonTints.spring,
      getSnowAmount: () => (pendingSeason === "winter" ? 1 : 0),
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();
  // Real-World Rigid-Body Physics Sandbox & Classic Roblox Meme Landmarks (Oof Spawn, Stud Towers, Bloxy Cola, Epic Face, NDS Tower, Pizza Place, Brookhaven Cars, Classic Noobs)
  // Lazy-loaded like the other subsystems: traffic/noobs/landmark meshes
  // pop in during the intro sweep. Pre-load stubs must be passthrough-safe
  // because walk physics calls resolveStaticColliders every frame.
  const physicsSandbox = (() => {
    let impl = null;
    import("./physics_sandbox.js")
      .then((m) => {
        impl = m.createPhysicsSandboxSystem(scene, {
          maxAniso,
          getGroundHeight: getIslandGroundHeight,
        });
      })
      .catch(() => {});
    const stubDefaults = {
      getKinematicVehicles: () => [],
      getNoobNpcs: () => [],
      getStaticColliders: () => [],
      resolveStaticColliders: (x, z) => [x, z],
      getNearbyInteraction: () => null,
      handleClickPoint: () => null,
      triggerInteractionAt: () => null,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();
  // Lazy audio: the engine (~100KB) loads as its own chunk after first
  // paint instead of blocking the entry bundle. Until it arrives, calls
  // are safe no-ops (or stub defaults for the audio-menu getters, which
  // re-render on every menu open once the real engine is in).
  const audioEngine = (() => {
    let impl = null;
    import("./audio_engine.js")
      .then((m) => {
        impl = m.createTownAudioEngine();
      })
      .catch(() => {});
    const stubReturns = {
      getBgmTracks: () => [],
      getBgmTrack: () => null,
      isMuted: () => false,
      getVolume: () => 0.65,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubReturns) return stubReturns[prop];
          return () => undefined;
        },
      },
    );
  })();
  // Lazy GTA vehicle system (same proxy pattern as audio/huss/weapons):
  // cars/plane/airboat meshes pop in during the intro sweep, well before
  // the player can reach a vehicle prompt. Value-returning methods have
  // explicit pre-load stubs so per-frame callers stay safe meanwhile.
  const gtaVehicles = (() => {
    let impl = null;
    import("./gta_vehicles.js")
      .then((m) => {
        impl = m.createGtaVehicleSystem({
          scene,
          physicsSandbox,
          getIslandGroundHeight,
          getWalkSurfaceHeight,
          resolveWalkPosition,
          audioEngine,
        });
      })
      .catch(() => {});
    const stubDefaults = {
      isDriving: () => false,
      getActiveDrive: () => null,
      getVehicleMarkers: () => [],
      getDestructibleVehicles: () => [],
      getVehicleLocation: () => null,
      summonVehicleNear: () => null,
      resetActiveVehicle: () => false,
      findNearestInteractableVehicle: () => null,
      pickVehicleByRaycaster: () => null,
      enterVehicle: () => null,
      exitVehicle: () => null,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();
  const gta6System = createGta6RobloxSystem({
    scene,
    getIslandGroundHeight,
    audioEngine,
    maxAniso,
  });
  gta6System.setOnChange((st) => callbacks.onGta6StateChange?.(st));

  // Lazy weapons system (same split pattern as audio/huss/interactive):
  // pedestals pop in a frame or two after first paint, during the intro
  // sweep, well before the player can reach them.
  const weaponsSystem = (() => {
    let impl = null;
    import("./weapons_system.js")
      .then((m) => {
        impl = m.createWeaponsSystem(scene, {
          getGroundHeight: getIslandGroundHeight,
          onGameEvent: callbacks.onGameEvent,
          audioEngine,
          onWeaponStateChange: (st) => callbacks.onWeaponStateChange?.(st),
          onWeaponHit: (hit) => {
            callbacks.onGameEvent?.(`${hit.weaponName} hit ${hit.targetName} (-${hit.damage})!`);
          },
        });
      })
      .catch(() => {});
    const stubDefaults = {
      hasEquippedWeapon: () => false,
      isGunEquipped: () => false,
      getHudState: () => null,
      getPedestals: () => [],
      getNearbyInteraction: () => null,
      triggerInteractionAt: () => null,
    };
    return new Proxy(
      {},
      {
        get(_target, prop) {
          if (impl) {
            const v = impl[prop];
            return typeof v === "function" ? v.bind(impl) : v;
          }
          if (prop in stubDefaults) return stubDefaults[prop];
          return () => undefined;
        },
      },
    );
  })();

  // Scattered scenic perimeter Meadow Groves + Coastal Shoreline Boulders (batched into 1 static mesh)
  const perimeterTreesGroup = new THREE.Group();
  scene.add(perimeterTreesGroup);
  const treeProtos = [buildMeadowTreeMesh(0), buildMeadowTreeMesh(1), buildMeadowTreeMesh(2), buildMeadowTreeMesh(3)];
  const bushProtos = [buildMeadowBushMesh(0), buildMeadowBushMesh(1), buildMeadowBushMesh(2)];
  const rockProtos = [buildCoastalRockMesh(0), buildCoastalRockMesh(1), buildCoastalRockMesh(2)];
  const perimeterScenery = [];
  for (let i = 0; i < 46; i++) {
    const r = 44 + ((i * 19) % 92);
    const ang = i * 2.399963 + 0.4;
    const tx = Math.cos(ang) * r;
    const tz = Math.sin(ang) * r;
    if (
      getIslandInlandMargin(tx, tz) >= 6.5 &&
      !obbySystem.isPointInParkClearance(tx, tz) &&
      !gamesSystem.isPointInAnyGameClearance(tx, tz)
    ) {
      perimeterScenery.push({
        mesh: treeProtos[i % 4],
        x: tx,
        y: 0,
        z: tz,
        rotY: (i * 1.7) % (Math.PI * 2),
        scale: 0.85 + (i % 4) * 0.14,
        isTree: true,
        isCoastalRock: false,
        blocked: false,
      });
    }

    if (i % 2 === 0) {
      const bAng = ang + 0.05;
      const bx = tx + Math.cos(bAng * 7) * 2.4;
      const bz = tz + Math.sin(bAng * 5) * 2.4;
      if (
        getIslandInlandMargin(bx, bz) >= 6.0 &&
        !obbySystem.isPointInParkClearance(bx, bz) &&
        !gamesSystem.isPointInAnyGameClearance(bx, bz)
      ) {
        perimeterScenery.push({
          mesh: bushProtos[i % 3],
          x: bx,
          y: 0,
          z: bz,
          rotY: (i * 2.3) % (Math.PI * 2),
          scale: 1,
          isTree: false,
          isCoastalRock: false,
          blocked: false,
        });
      }
    }
  }
  for (let k = 0; k < 28; k++) {
    const ang = (k / 28) * Math.PI * 2 + ((k % 3) - 1) * 0.042;
    const shoreMargin = -3.3 + (k % 4) * 0.85;
    const [rx, rz] = clampPointToIsland(Math.cos(ang) * 260, Math.sin(ang) * 260, shoreMargin);
    const ry = getIslandGroundHeight(rx, rz) - 0.12;
    perimeterScenery.push({
      mesh: rockProtos[k % 3],
      x: rx,
      y: ry,
      z: rz,
      rotY: (k * 2.17) % (Math.PI * 2),
      scale: 0.88 + (k % 4) * 0.18,
      isTree: false,
      isCoastalRock: true,
      blocked: false,
    });
  }
  const initialPerimeterMesh = mergeVoxelMeshInstances(perimeterScenery, {
    depthLayer: 0,
    castShadow: true,
    receiveShadow: true,
  });
  if (initialPerimeterMesh) perimeterTreesGroup.add(initialPerimeterMesh);

  // =========================================================================
  // TOWN ATTRACTIONS — campfire, dance floor, fishing pier, picnic grove,
  // playground swings, trampoline park, drifting balloons, lamp ring,
  // flower patches and random confetti celebrations.
  // =========================================================================
  const attractionsGroup = new THREE.Group();
  scene.add(attractionsGroup);
  const attrMat = (color, opts = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02, ...opts });
  const attrBox = (w, h, d, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    attractionsGroup.add(m);
    return m;
  };
  const attrSpan = (a, b, r, mat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    return m;
  };
  const woodMat = attrMat(0x9a6a3f);
  const darkWoodMat = attrMat(0x6f4a2a);
  const stoneMat = attrMat(0x8d99ae, { roughness: 0.95 });

  // --- Campfire circle (west meadow, between Pizza Diner and Happy Home) ---
  const CAMP = [-44, -14];
  const campY = getIslandGroundHeight(CAMP[0], CAMP[1]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    attrBox(0.55, 0.42, 0.5, stoneMat, CAMP[0] + Math.cos(a) * 1.5, campY + 0.21, CAMP[1] + Math.sin(a) * 1.5, a);
  }
  for (let i = 0; i < 3; i++) {
    const lg = attrBox(1.5, 0.28, 0.3, darkWoodMat, CAMP[0], campY + 0.18, CAMP[1], (i * Math.PI) / 3);
    lg.rotation.z = 0.1;
  }
  const fireOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 1.5, 10),
    new THREE.MeshBasicMaterial({ color: 0xff7b24, transparent: true, opacity: 0.85 }),
  );
  fireOuter.position.set(CAMP[0], campY + 1.0, CAMP[1]);
  const fireInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.95, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }),
  );
  fireInner.position.set(CAMP[0], campY + 0.82, CAMP[1]);
  attractionsGroup.add(fireOuter, fireInner);
  const campLight = new THREE.PointLight(0xff9a3d, 16, 17, 1.7);
  campLight.position.set(CAMP[0], campY + 1.7, CAMP[1]);
  attractionsGroup.add(campLight);
  // Rising embers
  const EMBER_N = 36;
  const emberPos = new Float32Array(EMBER_N * 3);
  const emberSeed = new Float32Array(EMBER_N * 2);
  for (let i = 0; i < EMBER_N; i++) {
    emberSeed[i * 2] = Math.random() * Math.PI * 2;
    emberSeed[i * 2 + 1] = Math.random();
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xffb703, size: 0.1, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  embers.frustumCulled = false;
  attractionsGroup.add(embers);
  // Log benches + tents
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    attrBox(2.3, 0.34, 0.52, woodMat, CAMP[0] + Math.cos(a) * 3.1, campY + 0.42, CAMP[1] + Math.sin(a) * 3.1, -(a + Math.PI / 2));
  }
  const tentCols = [0xef8354, 0x4cc9f0];
  [[-47.5, -10.5], [-40.5, -18]].forEach(([tx2, tz2], ti) => {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.7, 4), attrMat(tentCols[ti]));
    tent.position.set(tx2, getIslandGroundHeight(tx2, tz2) + 0.85, tz2);
    tent.rotation.y = Math.PI / 4 + ti * 0.5;
    tent.castShadow = true;
    attractionsGroup.add(tent);
  });
  // --- Campfire detail pass: inner stone ring, kettle tripod, lantern, guitar ---
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    attrBox(0.34, 0.3, 0.32, stoneMat, CAMP[0] + Math.cos(a) * 1.05, campY + 0.32, CAMP[1] + Math.sin(a) * 1.05, a + 0.4);
  }
  {
    const apex = new THREE.Vector3(CAMP[0], campY + 2.0, CAMP[1]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const foot = new THREE.Vector3(CAMP[0] + Math.cos(a) * 1.35, campY + 0.05, CAMP[1] + Math.sin(a) * 1.35);
      attractionsGroup.add(attrSpan(foot, apex, 0.045, darkWoodMat));
    }
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), attrMat(0x343a40, { metalness: 0.5 }));
    chain.position.set(CAMP[0], campY + 1.72, CAMP[1]);
    attractionsGroup.add(chain);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9), attrMat(0x212529, { metalness: 0.55, roughness: 0.45 }));
    pot.scale.y = 0.78;
    pot.position.set(CAMP[0], campY + 1.32, CAMP[1]);
    pot.castShadow = true;
    attractionsGroup.add(pot);
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 7), darkWoodMat);
    lanternPost.position.set(CAMP[0] + 2.6, campY + 0.75, CAMP[1] + 1.2);
    lanternPost.castShadow = true;
    attractionsGroup.add(lanternPost);
    attrBox(0.3, 0.36, 0.3, attrMat(0xffe8a3, { emissive: 0xffd76a, emissiveIntensity: 1.3 }), CAMP[0] + 2.6, campY + 1.62, CAMP[1] + 1.2);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), darkWoodMat);
    stick.position.set(CAMP[0] + 2.2, campY + 0.75, CAMP[1] + 2.0);
    stick.rotation.set(0.9, 0, 0.5);
    attractionsGroup.add(stick);
    attrBox(0.16, 0.16, 0.2, attrMat(0xfff6e0), CAMP[0] + 1.85, campY + 1.08, CAMP[1] + 2.35);
    const guitarBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.14), attrMat(0xc97b3d, { roughness: 0.6 }));
    guitarBody.position.set(CAMP[0] - 2.9, campY + 0.62, CAMP[1] + 1.4);
    guitarBody.rotation.set(0, 0.6, -0.35);
    guitarBody.castShadow = true;
    attractionsGroup.add(guitarBody);
    const guitarNeck = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.85, 0.09), darkWoodMat);
    guitarNeck.position.set(CAMP[0] - 2.72, campY + 1.28, CAMP[1] + 1.32);
    guitarNeck.rotation.set(0, 0.6, -0.35);
    attractionsGroup.add(guitarNeck);
  }

  // --- Dance floor (south-east plaza corner) ---
  const DANCE = [10, 12];
  const danceY = getIslandGroundHeight(DANCE[0], DANCE[1]);
  const danceTiles = [];
  for (let ix = 0; ix < 6; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      const phase = ((ix + iz) % 2) * 0.5;
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1b1e28,
        roughness: 0.35,
        metalness: 0.1,
        emissive: new THREE.Color().setHSL(phase, 0.85, 0.5),
        emissiveIntensity: 0.25,
      });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.98), mat);
      tile.position.set(DANCE[0] + (ix - 2.5) * 1.02, danceY + 0.07, DANCE[1] + (iz - 2.5) * 1.02);
      tile.receiveShadow = true;
      attractionsGroup.add(tile);
      danceTiles.push({ mat, phase });
    }
  }
  // Dance floor detail: edge trim, speaker stacks, rotating disco ball
  const discoBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xdfe6f2, metalness: 1, roughness: 0.18, emissive: 0x8899bb, emissiveIntensity: 0.25 }),
  );
  let discoBallRef = discoBall;
  {
    const trimMat = attrMat(0xf8f9fa, { roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.12 });
    attrBox(6.5, 0.1, 0.22, trimMat, DANCE[0], danceY + 0.05, DANCE[1] - 3.25);
    attrBox(6.5, 0.1, 0.22, trimMat, DANCE[0], danceY + 0.05, DANCE[1] + 3.25);
    attrBox(0.22, 0.1, 6.5, trimMat, DANCE[0] - 3.25, danceY + 0.05, DANCE[1]);
    attrBox(0.22, 0.1, 6.5, trimMat, DANCE[0] + 3.25, danceY + 0.05, DANCE[1]);
    const spkMat = attrMat(0x212529, { roughness: 0.55 });
    for (const [sx, sz] of [[-1, -1], [1, -1]]) {
      const cxp = DANCE[0] + sx * 3.9;
      const czp = DANCE[1] + sz * 3.9;
      const stack = new THREE.Group();
      stack.position.set(cxp, danceY, czp);
      stack.lookAt(DANCE[0], danceY, DANCE[1]);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.8), spkMat);
      cab.position.y = 0.62;
      cab.castShadow = true;
      stack.add(cab);
      const cab2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, 0.68), spkMat);
      cab2.position.y = 1.66;
      cab2.castShadow = true;
      stack.add(cab2);
      for (const [cy, cr] of [[1.66, 0.26], [0.78, 0.34], [0.38, 0.2]]) {
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(cr * 0.45, cr, 0.1, 14), attrMat(0x495057, { roughness: 0.6 }));
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, cy, 0.42);
        stack.add(cone);
      }
      attractionsGroup.add(stack);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.3, 8), attrMat(0x868e96, { metalness: 0.6, roughness: 0.4 }));
    pole.position.set(DANCE[0] - 3.9, danceY + 1.65, DANCE[1] + 3.9);
    pole.castShadow = true;
    attractionsGroup.add(pole);
    discoBall.position.set(DANCE[0] - 3.9, danceY + 3.55, DANCE[1] + 3.9);
    discoBall.castShadow = true;
    attractionsGroup.add(discoBall);
    const discoLight = new THREE.PointLight(0xbfd4ff, 5, 13, 1.8);
    discoLight.position.copy(discoBall.position);
    attractionsGroup.add(discoLight);
  }
  let danceActive = false;

  // --- Fishing pier off Vice Blox Beach (68, 41), extends seaward ---
  const pierDir = (() => {
    const l = Math.hypot(68, 41);
    return [68 / l, 41 / l];
  })();
  let pierStartD = 6;
  let pierEndD = 40;
  for (let d = 6; d <= 115; d += 2) {
    const px = 68 + pierDir[0] * d;
    const pz = 41 + pierDir[1] * d;
    if (getIslandGroundHeight(px, pz) < -0.9) {
      pierStartD = Math.max(3, d - 8);
      pierEndD = d + 10;
      break;
    }
  }
  const pierY = 0.95;
  const pierPerp = [-pierDir[1], pierDir[0]];
  const pierYaw = Math.atan2(pierDir[0], pierDir[1]);
  const plankMat = attrMat(0xb08954);
  const postMat = attrMat(0x6f4a2a);
  const pierPoint = (d, side = 0) => [
    68 + pierDir[0] * d + pierPerp[0] * side,
    41 + pierDir[1] * d + pierPerp[1] * side,
  ];
  for (let d = pierStartD; d <= pierEndD; d += 1.7) {
    const [px, pz] = pierPoint(d);
    attrBox(3.4, 0.18, 1.55, plankMat, px, pierY, pz, pierYaw);
    if (Math.round((d - pierStartD) / 1.7) % 2 === 0) {
      for (const s of [-1.5, 1.5]) {
        const [qx, qz] = pierPoint(d, s);
        const gy = getIslandGroundHeight(qx, qz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, pierY - gy + 0.7, 7), postMat);
        post.position.set(qx, (pierY + gy - 0.7) / 2 + 0.35, qz);
        post.castShadow = true;
        attractionsGroup.add(post);
      }
    }
  }
  // Side rails (posts + top bars) along the pier
  for (const s of [-1.62, 1.62]) {
    const [ax, az] = pierPoint(pierStartD + 1, s);
    const [bx, bz] = pierPoint(pierEndD - 1, s);
    const a3 = new THREE.Vector3(ax, pierY + 0.92, az);
    const b3 = new THREE.Vector3(bx, pierY + 0.92, bz);
    attractionsGroup.add(attrSpan(a3, b3, 0.055, postMat));
    for (let d = pierStartD + 1; d <= pierEndD - 1; d += 3.4) {
      const [qx, qz] = pierPoint(d, s);
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.92, 7), postMat);
      rp.position.set(qx, pierY + 0.46, qz);
      attractionsGroup.add(rp);
    }
  }
  // Entry steps down to the sand
  for (let i = 0; i < 3; i++) {
    const [px, pz] = pierPoint(pierStartD - 0.9 - i * 0.85);
    attrBox(3.0, 0.16, 0.8, plankMat, px, pierY - 0.28 - i * 0.28, pz, pierYaw);
  }
  // Non-slip grip strips along the deck (also grant a deck speed boost)
  for (let d = pierStartD + 2; d <= pierEndD - 2; d += 3.4) {
    const [px, pz] = pierPoint(d);
    attrBox(3.1, 0.05, 0.55, attrMat(0x1d7874, { roughness: 0.95 }), px, pierY + 0.115, pz, pierYaw);
  }
  // Fishing spots at the pier end + bobbers
  const fishingSpots = [];
  for (let dd = pierEndD - 9; dd <= pierEndD - 0.4; dd += 2.9) {
    for (const s of [-1.15, 0, 1.15]) fishingSpots.push(pierPoint(dd, s));
  }
  const bobbers = fishingSpots.map(([px, pz], i) => {
    const [wx, wz] = pierPoint(pierEndD + 2.6, (i - 1) * 1.15);
    const bob = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), attrMat(0xe03131));
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), attrMat(0xf8f9fa));
    bob.add(top, bot);
    bob.position.set(wx, 0.02, wz);
    bob.userData.dip = 0;
    attractionsGroup.add(bob);
    return bob;
  });
  // Pier lanterns
  for (const d of [pierStartD + 5, pierEndD - 2]) {
    const [px, pz] = pierPoint(d, 1.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 7), postMat);
    pole.position.set(px, pierY + 1.05, pz);
    attractionsGroup.add(pole);
    attrBox(0.3, 0.34, 0.3, attrMat(0xffe8a3, { emissive: 0xffd76a, emissiveIntensity: 1.4 }), px, pierY + 2.2, pz);
  }
  const pierEndPos = pierPoint(pierEndD - 0.4);
  // Main pier detail pass: barrels, rope coils, crates, spare life rings
  {
    const barrelMat2 = attrMat(0x9a6a3f, { roughness: 0.85 });
    const bandMat2 = attrMat(0x343a40, { metalness: 0.5, roughness: 0.5 });
    const barrelAt = (bd, bs) => {
      const [bx3, bz3] = pierPoint(bd, bs);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12), barrelMat2);
      barrel.position.set(bx3, pierY + 0.1 + 0.46, bz3);
      barrel.castShadow = true;
      attractionsGroup.add(barrel);
      for (const bo of [-0.26, 0.26]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.035, 6, 18), bandMat2);
        band.rotation.x = Math.PI / 2;
        band.position.set(bx3, pierY + 0.56 + bo, bz3);
        attractionsGroup.add(band);
      }
    };
    barrelAt(pierStartD + 3, 1.15);
    barrelAt(pierStartD + 3, -1.15);
    barrelAt(pierEndD - 4, 1.15);
    const ropeMat2 = attrMat(0xc9a86a, { roughness: 1 });
    for (const [rd, rs] of [[pierStartD + 7, -1.0], [pierEndD - 7, 1.05]]) {
      const [rx4, rz4] = pierPoint(rd, rs);
      for (let ri = 0; ri < 3; ri++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.4 - ri * 0.05, 0.1, 8, 20), ropeMat2);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(rx4, pierY + 0.2 + ri * 0.17, rz4);
        coil.castShadow = true;
        attractionsGroup.add(coil);
      }
    }
    const [cx5, cz5] = pierPoint(pierStartD + 1.5, -1.05);
    attrBox(0.85, 0.62, 0.85, attrMat(0xb08954), cx5, pierY + 0.41, cz5, 0.3);
    attrBox(0.66, 0.5, 0.66, attrMat(0x9a6a3f), cx5 + 0.1, pierY + 0.97, cz5, -0.2);
    for (const [ld, ls] of [[pierStartD + 12, -1.52], [pierEndD - 10, -1.52]]) {
      const [lrx2, lrz2] = pierPoint(ld, ls);
      const lring2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), attrMat(0xff7b24));
      lring2.position.set(lrx2, pierY + 0.72, lrz2);
      lring2.rotation.y = pierYaw;
      attractionsGroup.add(lring2);
    }
  }

  // --- Picnic grove (east of High School) ---
  const PICNIC = [-10, 34];
  const picnicTable = (tx, tz, ry) => {
    const g = new THREE.Group();
    g.position.set(tx, getIslandGroundHeight(tx, tz), tz);
    g.rotation.y = ry;
    const mk = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    mk(2.4, 0.12, 1.1, woodMat, 0, 0.78, 0);
    mk(2.4, 0.1, 0.34, woodMat, 0, 0.45, 0.88);
    mk(2.4, 0.1, 0.34, woodMat, 0, 0.45, -0.88);
    for (const sx of [-0.95, 0.95]) for (const sz of [-0.4, 0.4]) mk(0.12, 0.78, 0.12, darkWoodMat, sx, 0.39, sz);
    attractionsGroup.add(g);
  };
  picnicTable(PICNIC[0] - 3, PICNIC[1], 0.4);
  picnicTable(PICNIC[0] + 2.5, PICNIC[1] + 2, -0.7);
  picnicTable(PICNIC[0] - 1, PICNIC[1] + 4.5, 1.2);
  [[PICNIC[0] - 3.9, PICNIC[1] - 1.2, 0xe03131], [PICNIC[0] + 2.2, PICNIC[1] + 3.4, 0x1971c2]].forEach(([ux, uz, col]) => {
    const uy = getIslandGroundHeight(ux, uz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 7), darkWoodMat);
    pole.position.set(ux, uy + 1.15, uz);
    attractionsGroup.add(pole);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.55, 8), attrMat(col));
    canopy.position.set(ux, uy + 2.2, uz);
    canopy.castShadow = true;
    attractionsGroup.add(canopy);
  });
  // --- Picnic detail pass: tableware, cooler, blanket ---
  {
    const plateMat = attrMat(0xf8f9fa, { roughness: 0.35 });
    const cupCols = [0xef476f, 0x118ab2, 0xffd166, 0x06d6a0];
    const tableSpots = [
      [PICNIC[0] - 3, PICNIC[1]],
      [PICNIC[0] + 2.5, PICNIC[1] + 2],
      [PICNIC[0] - 1, PICNIC[1] + 4.5],
    ];
    tableSpots.forEach(([tx3, tz3], ti) => {
      const ty = getIslandGroundHeight(tx3, tz3) + 0.86;
      for (const ox of [-0.55, 0.55]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.035, 14), plateMat);
        plate.position.set(tx3 + ox, ty, tz3);
        attractionsGroup.add(plate);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.13, 10), attrMat(cupCols[(ti + (ox > 0 ? 1 : 0)) % 4]));
        cup.position.set(tx3 + ox * 1.35, ty + 0.07, tz3 + 0.28);
        attractionsGroup.add(cup);
      }
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), attrMat(0x118ab2, { roughness: 0.4 }));
      bowl.scale.y = 0.55;
      bowl.position.set(tx3, ty + 0.05, tz3);
      attractionsGroup.add(bowl);
      for (let fi = 0; fi < 3; fi++) {
        const fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 10, 8),
          attrMat(fi === 1 ? 0x80ed99 : 0xe03131, { roughness: 0.35 }),
        );
        fruit.position.set(tx3 + (fi - 1) * 0.13, ty + 0.16, tz3 + (fi % 2 ? 0.08 : -0.06));
        attractionsGroup.add(fruit);
      }
    });
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.42), attrMat(0xf8f9fa, { roughness: 0.5 }));
    cooler.position.set(PICNIC[0] - 4.4, getIslandGroundHeight(PICNIC[0] - 4.4, PICNIC[1] + 0.8) + 0.21, PICNIC[1] + 0.8);
    cooler.castShadow = true;
    attractionsGroup.add(cooler);
    attrBox(0.66, 0.09, 0.46, attrMat(0x1971c2), PICNIC[0] - 4.4, cooler.position.y + 0.26, PICNIC[1] + 0.8);
    const bx = PICNIC[0] + 3.4;
    const bz = PICNIC[1] - 2.4;
    const by = getIslandGroundHeight(bx, bz);
    attrBox(2.4, 0.06, 1.8, attrMat(0xef476f, { roughness: 0.95 }), bx, by + 0.04, bz, 0.5);
    attrBox(1.9, 0.07, 1.35, attrMat(0xfff1f2, { roughness: 0.95 }), bx, by + 0.045, bz, 0.5);
    const bplate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.035, 14), plateMat);
    bplate.position.set(bx - 0.5, by + 0.1, bz + 0.3);
    attractionsGroup.add(bplate);
    attrBox(0.34, 0.07, 0.48, attrMat(0x118ab2), bx + 0.55, by + 0.11, bz - 0.25, 0.9);
  }

  // --- Playground: swings + merry-go-round + sandbox (near Happy Home) ---
  const PLAY = [-52, -8];
  const playY = getIslandGroundHeight(PLAY[0], PLAY[1]);
  const steelMat = attrMat(0x868e96, { metalness: 0.55, roughness: 0.45 });
  const swingGroups = [];
  {
    const frame = new THREE.Group();
    frame.position.set(PLAY[0], playY, PLAY[1]);
    attractionsGroup.add(frame);
    for (const sx of [-2.2, 2.2]) {
      for (const sz of [-0.9, 0.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 7), steelMat);
        leg.position.set(sx, 1.45, sz * 0.55);
        leg.rotation.x = sz > 0 ? 0.32 : -0.32;
        frame.add(leg);
      }
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.8, 8), steelMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 2.85;
    frame.add(bar);
    for (const off of [-1.25, 1.25]) {
      const pivot = new THREE.Group();
      pivot.position.set(off, 2.85, 0);
      for (const cx of [-0.28, 0.28]) {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 5), steelMat);
        chain.position.set(cx, -0.92, 0);
        pivot.add(chain);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.09, 0.34), attrMat(0xe03131));
      seat.position.y = -1.86;
      seat.castShadow = true;
      pivot.add(seat);
      frame.add(pivot);
      swingGroups.push(pivot);
    }
  }
  const merry = new THREE.Group();
  merry.position.set(PLAY[0] + 4.6, getIslandGroundHeight(PLAY[0] + 4.6, PLAY[1] + 1.5), PLAY[1] + 1.5);
  {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.16, 20), attrMat(0x1971c2));
    disc.position.y = 0.32;
    disc.castShadow = true;
    disc.receiveShadow = true;
    merry.add(disc);
    const poleC = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), steelMat);
    poleC.position.y = 0.85;
    merry.add(poleC);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6), steelMat);
      grip.position.set(Math.cos(a) * 1.35, 0.78, Math.sin(a) * 1.35);
      merry.add(grip);
    }
  }
  attractionsGroup.add(merry);
  attrBox(3.2, 0.42, 3.2, attrMat(0xe9d8a6, { roughness: 1 }), PLAY[0] - 0.5, playY + 0.21, PLAY[1] + 4.6);
  attrBox(3.6, 0.5, 0.22, woodMat, PLAY[0] - 0.5, playY + 0.25, PLAY[1] + 3.1);
  attrBox(3.6, 0.5, 0.22, woodMat, PLAY[0] - 0.5, playY + 0.25, PLAY[1] + 6.1);
  attrBox(0.22, 0.5, 3.4, woodMat, PLAY[0] - 2.2, playY + 0.25, PLAY[1] + 4.6);
  attrBox(0.22, 0.5, 3.4, woodMat, PLAY[0] + 1.2, playY + 0.25, PLAY[1] + 4.6);
  // --- Playground detail pass: climbing dome + sandbox toys ---
  {
    const domeC = [PLAY[0] + 4.8, PLAY[1] - 3.4];
    const domeY = getIslandGroundHeight(domeC[0], domeC[1]);
    const domeMat = attrMat(0x495057, { metalness: 0.6, roughness: 0.4 });
    const ringDefs = [
      { r: 1.6, y: 0.55 },
      { r: 1.15, y: 1.15 },
      { r: 0.62, y: 1.62 },
    ];
    const ringPts = ringDefs.map(({ r, y }) => {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        pts.push(new THREE.Vector3(domeC[0] + Math.cos(a) * r, domeY + y, domeC[1] + Math.sin(a) * r));
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 8, 28), domeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(domeC[0], domeY + y, domeC[1]);
      ring.castShadow = true;
      attractionsGroup.add(ring);
      return pts;
    });
    for (let i = 0; i < 6; i++) {
      attractionsGroup.add(attrSpan(ringPts[0][i], ringPts[1][i], 0.045, domeMat));
      attractionsGroup.add(attrSpan(ringPts[1][i], ringPts[2][i], 0.045, domeMat));
      attractionsGroup.add(attrSpan(ringPts[1][i], ringPts[0][(i + 1) % 6], 0.04, domeMat));
    }
    const domeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12), attrMat(0xffd23f));
    domeCap.position.set(domeC[0], domeY + 1.68, domeC[1]);
    attractionsGroup.add(domeCap);
    // sandbox toys: bucket, shovel, sand mound, stray ball
    const sbx = PLAY[0] - 0.5;
    const sbz = PLAY[1] + 4.6;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 12), attrMat(0xe03131, { roughness: 0.5 }));
    bucket.position.set(sbx - 0.9, playY + 0.55, sbz + 0.7);
    bucket.rotation.z = 0.25;
    bucket.castShadow = true;
    attractionsGroup.add(bucket);
    const shovelStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), attrMat(0xffd23f));
    shovelStick.position.set(sbx + 0.8, playY + 0.55, sbz - 0.6);
    shovelStick.rotation.set(0.8, 0, -0.5);
    attractionsGroup.add(shovelStick);
    attrBox(0.24, 0.06, 0.3, attrMat(0xffd23f), sbx + 0.62, playY + 0.42, sbz - 0.78, 0.5);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), attrMat(0xe9d8a6, { roughness: 1 }));
    mound.scale.y = 0.45;
    mound.position.set(sbx + 0.3, playY + 0.42, sbz + 0.5);
    attractionsGroup.add(mound);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), attrMat(0xff9770, { roughness: 0.45 }));
    ball.position.set(PLAY[0] + 2.6, playY + 0.3, PLAY[1] + 5.6);
    ball.castShadow = true;
    attractionsGroup.add(ball);
  }

  // --- Trampoline park (beside the Skate Park) ---
  const trampolines = [];
  [[-11.5, -53, 8.5, 0x3b82f6], [-7.5, -57.5, 10.5, 0xe03131], [-12.5, -60, 12.5, 0x2f9e44]].forEach(([tx2, tz2, power, col]) => {
    const gy = getIslandGroundHeight(tx2, tz2);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.34, 20), attrMat(0x22242e, { roughness: 0.6 }));
    base.position.set(tx2, gy + 0.17, tz2);
    base.castShadow = true;
    base.receiveShadow = true;
    attractionsGroup.add(base);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.1, 20), attrMat(col, { roughness: 0.45 }));
    pad.position.set(tx2, gy + 0.36, tz2);
    attractionsGroup.add(pad);
    // radial padding stripes + centre target ring + rim handles
    const stripeMat = attrMat(0xf8f9fa, { roughness: 0.7 });
    for (let si = 0; si < 6; si++) {
      const sa = (si / 6) * Math.PI * 2;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.035, 0.17), stripeMat);
      stripe.position.set(tx2 + Math.cos(sa) * 1.05, gy + 0.425, tz2 + Math.sin(sa) * 1.05);
      stripe.rotation.y = -sa;
      attractionsGroup.add(stripe);
    }
    const targetRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 24), stripeMat);
    targetRing.rotation.x = Math.PI / 2;
    targetRing.position.set(tx2, gy + 0.425, tz2);
    attractionsGroup.add(targetRing);
    for (const ha of [0.6, Math.PI + 0.6]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.16), stripeMat);
      handle.position.set(tx2 + Math.cos(ha) * 1.78, gy + 0.3, tz2 + Math.sin(ha) * 1.78);
      handle.rotation.y = -ha;
      attractionsGroup.add(handle);
    }
    trampolines.push({ x: tx2, z: tz2, r: 1.8, topY: gy + 0.41, power });
  });
  let trampToastShown = false;

  // --- Lamp ring around the town ring road ---
  const lampHeadMat = attrMat(0xfff1c2, { emissive: 0xffdf8a, emissiveIntensity: 1.5 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    const lx = Math.cos(a) * 24.5;
    const lz = Math.sin(a) * 24.5;
    if (obbySystem.isPointInParkClearance(lx, lz) || gamesSystem.isPointInAnyGameClearance(lx, lz)) continue;
    const ly = getIslandGroundHeight(lx, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.4, 7), attrMat(0x343a40, { metalness: 0.4 }));
    pole.position.set(lx, ly + 1.7, lz);
    pole.castShadow = true;
    attractionsGroup.add(pole);
    attrBox(0.34, 0.26, 0.34, lampHeadMat, lx, ly + 3.5, lz);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 12), attrMat(0x343a40, { metalness: 0.5 }));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(lx, ly + 1.15, lz);
    attractionsGroup.add(collar);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 10), attrMat(0x343a40, { metalness: 0.4 }));
    baseRing.position.set(lx, ly + 0.11, lz);
    attractionsGroup.add(baseRing);
    const glowBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85, depthWrite: false, fog: false }),
    );
    glowBall.position.set(lx, ly + 3.5, lz);
    attractionsGroup.add(glowBall);
  }

  // --- Flower patches (instanced stems + coloured heads) ---
  {
    const flowerSpots = [];
    for (let i = 0; i < 260 && flowerSpots.length < 90; i++) {
      const ang = (i * 2.399963) % (Math.PI * 2);
      const rr = 27 + ((i * 37) % 95);
      const fx = Math.cos(ang) * rr;
      const fz = Math.sin(ang) * rr;
      if (
        getIslandInlandMargin(fx, fz) < 5 ||
        obbySystem.isPointInParkClearance(fx, fz) ||
        gamesSystem.isPointInAnyGameClearance(fx, fz)
      ) {
        continue;
      }
      flowerSpots.push([fx, fz, i % 5]);
    }
    const dummy = new THREE.Object3D();
    const stemMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 5), attrMat(0x2f9e44), flowerSpots.length);
    flowerSpots.forEach(([fx, fz], idx) => {
      dummy.position.set(fx, getIslandGroundHeight(fx, fz) + 0.21, fz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      stemMesh.setMatrixAt(idx, dummy.matrix);
    });
    attractionsGroup.add(stemMesh);
    const headCols = [0xff5d8f, 0xffd23f, 0x8ecae6, 0xff9770, 0xc77dff];
    for (let c = 0; c < 5; c++) {
      const subset = flowerSpots.filter((s) => s[2] === c);
      if (!subset.length) continue;
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), attrMat(headCols[c]), subset.length);
      subset.forEach(([fx, fz], idx) => {
        dummy.position.set(fx, getIslandGroundHeight(fx, fz) + 0.46, fz);
        dummy.updateMatrix();
        heads.setMatrixAt(idx, dummy.matrix);
      });
      attractionsGroup.add(heads);
    }
  }

  // --- Drifting hot-air balloons ---
  const makeBalloon = (color) => {
    const g = new THREE.Group();
    const envelope = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 16), attrMat(color, { roughness: 0.5 }));
    envelope.scale.y = 1.15;
    envelope.position.y = 4.4;
    envelope.castShadow = true;
    g.add(envelope);
    const band = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.16, 8, 28), attrMat(0xf8f9fa));
    band.rotation.x = Math.PI / 2;
    band.position.y = 4.4;
    g.add(band);
    for (const dy of [-1.8, 1.8]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(2.79, 0.07, 8, 28), attrMat(0x495057, { roughness: 0.6 }));
      seam.rotation.x = Math.PI / 2;
      seam.position.y = 4.4 + dy;
      g.add(seam);
    }
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 0.35, 12), attrMat(0xf8f9fa));
    capTop.position.y = 7.85;
    g.add(capTop);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.5), attrMat(0x9a6a3f));
    basket.position.y = 0;
    basket.castShadow = true;
    g.add(basket);
    for (const wy2 of [-0.38, 0, 0.38]) {
      const weave = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.1, 1.58), attrMat(0x7a4a21, { roughness: 0.9 }));
      weave.position.y = wy2;
      g.add(weave);
    }
    const rimTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 1.62), attrMat(0x6f4a2a));
    rimTop.position.y = 0.6;
    g.add(rimTop);
    const ropeMat = attrMat(0x343a40);
    for (const sx of [-0.65, 0.65]) {
      for (const sz of [-0.65, 0.65]) {
        const rope = attrSpan(
          new THREE.Vector3(sx, 0.55, sz),
          new THREE.Vector3(sx * 1.7, 2.1, sz * 1.7),
          0.04,
          ropeMat,
        );
        g.add(rope);
      }
    }
    attractionsGroup.add(g);
    return g;
  };
  const balloonCols = [0xef476f, 0x118ab2, 0xffd166, 0x06d6a0, 0x9b5de5];
  const balloons = [
    { mesh: makeBalloon(balloonCols[(Math.random() * balloonCols.length) | 0]), r: 98, h: 30, speed: 0.02, phase: Math.random() * 6 },
    { mesh: makeBalloon(balloonCols[(Math.random() * balloonCols.length) | 0]), r: 63, h: 25, speed: -0.028, phase: Math.random() * 6 },
    { mesh: makeBalloon(balloonCols[(Math.random() * balloonCols.length) | 0]), r: 44, h: 21, speed: 0.037, phase: Math.random() * 6 },
  ];

  // --- Confetti celebrations ---
  const CONF_N = 260;
  const confPos = new Float32Array(CONF_N * 3);
  const confVel = new Float32Array(CONF_N * 3);
  const confCol = new Float32Array(CONF_N * 3);
  const confGeo = new THREE.BufferGeometry();
  confGeo.setAttribute("position", new THREE.BufferAttribute(confPos, 3));
  confGeo.setAttribute("color", new THREE.BufferAttribute(confCol, 3));
  const confetti = new THREE.Points(
    confGeo,
    new THREE.PointsMaterial({ size: 0.18, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }),
  );
  confetti.frustumCulled = false;
  attractionsGroup.add(confetti);
  let confettiLife = 0;
  const confPalette = [0xff5d8f, 0xffd23f, 0x4cc9f0, 0x80ed99, 0xc77dff, 0xff9770].map((h) => new THREE.Color(h));
  const burstConfetti = (x, y, z) => {
    for (let i = 0; i < CONF_N; i++) {
      confPos[i * 3] = x + (Math.random() - 0.5) * 1.4;
      confPos[i * 3 + 1] = y + Math.random() * 0.6;
      confPos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.4;
      const a = Math.random() * Math.PI * 2;
      const out = 1 + Math.random() * 4.5;
      confVel[i * 3] = Math.cos(a) * out;
      confVel[i * 3 + 1] = 6 + Math.random() * 7;
      confVel[i * 3 + 2] = Math.sin(a) * out;
      const c = confPalette[(Math.random() * confPalette.length) | 0];
      confCol[i * 3] = c.r;
      confCol[i * 3 + 1] = c.g;
      confCol[i * 3 + 2] = c.b;
    }
    confGeo.attributes.position.needsUpdate = true;
    confGeo.attributes.color.needsUpdate = true;
    confettiLife = 2.8;
  };
  const celebrationSpots = [
    { x: 0, z: 5, msg: "🎉 Plaza party! Confetti everywhere!" },
    { x: pierEndPos[0], z: pierEndPos[1], msg: "🎉 Pier celebration at Vice Blox Beach!" },
    { x: CAMP[0], z: CAMP[1], msg: "🎉 Campfire confetti night!" },
    { x: DANCE[0], z: DANCE[1], msg: "🎉 Dance floor confetti drop!" },
    { x: -8, z: -56, msg: "🎉 Skate park confetti jam!" },
  ];
  let nextCelebrationT = 22 + Math.random() * 25;

  // --- Per-frame attraction behaviour ---
  const seenAttrSpots = new Set();
  const toastOnce = (key, dist, maxDist, msg) => {
    if (!seenAttrSpots.has(key) && dist < maxDist) {
      seenAttrSpots.add(key);
      callbacks?.onGameEvent?.(msg);
    }
  };
  const FISH_TABLE = [
    ["a shiny Boot", 2],
    ["a Rubber Duck", 8],
    ["a Sunfish", 6],
    ["a Rainbow Trout", 12],
    ["a Golden Koi", 25],
    ["an Old Sneaker", 1],
    ["a Pufferfish", 10],
    ["a Glowing Jellyfish", 18],
  ];
  let fishTimer = 0;
  let fishDelay = 6 + Math.random() * 4;
  const stepAttractions = (dt, t, px, pz) => {
    // Campfire life
    campLight.intensity = 15 + Math.sin(t * 11) * 2.2 + Math.sin(t * 23 + 1.7) * 1.6;
    fireOuter.scale.set(1, 1 + Math.sin(t * 9) * 0.14, 1);
    fireOuter.rotation.y += dt * 1.6;
    fireInner.rotation.y -= dt * 2.2;
    for (let i = 0; i < EMBER_N; i++) {
      const ang = emberSeed[i * 2];
      const rise = ((t * (0.5 + emberSeed[i * 2 + 1] * 0.7) + emberSeed[i * 2 + 1] * 3) % 1) * 2.3;
      emberPos[i * 3] = CAMP[0] + Math.cos(ang + rise * 0.7) * (0.25 + rise * 0.16);
      emberPos[i * 3 + 1] = campY + 0.45 + rise;
      emberPos[i * 3 + 2] = CAMP[1] + Math.sin(ang + rise * 0.7) * (0.25 + rise * 0.16);
    }
    emberGeo.attributes.position.needsUpdate = true;
    // Dance floor glow
    discoBallRef.rotation.y += dt * 0.9;
    const danceDist = Math.hypot(px - DANCE[0], pz - DANCE[1]);
    const shouldDance = danceDist < 9;
    if (shouldDance !== danceActive) {
      danceActive = shouldDance;
      for (const tile of danceTiles) tile.mat.emissiveIntensity = danceActive ? 1.5 : 0.25;
    }
    if (danceActive) {
      for (const tile of danceTiles) {
        tile.mat.emissive.setHSL((t * 0.22 + tile.phase) % 1, 0.85, 0.52);
      }
    }
    // Playground motion
    swingGroups[0].rotation.x = Math.sin(t * 1.35) * 0.48;
    swingGroups[1].rotation.x = Math.sin(t * 1.35 + 2.1) * 0.48;
    merry.rotation.y += dt * 0.55;
    // Balloons drift
    for (const b of balloons) {
      const a = t * b.speed + b.phase;
      b.mesh.position.set(Math.cos(a) * b.r, b.h + Math.sin(t * 0.45 + b.phase) * 1.6, Math.sin(a) * b.r);
      b.mesh.rotation.y = -a + (b.speed > 0 ? 0 : Math.PI);
    }
    // Fishing bobbers + catch timer
    let nearSpot = -1;
    fishingSpots.forEach(([sx, sz], i) => {
      if (Math.hypot(px - sx, pz - sz) < 3.5) nearSpot = i;
    });
    bobbers.forEach((bob, i) => {
      bob.userData.dip *= 0.94;
      bob.position.y = 0.02 + Math.sin(t * 2.1 + i * 2) * 0.07 - (i === nearSpot ? bob.userData.dip * 0.35 : 0);
    });
    if (nearSpot >= 0) {
      fishTimer += dt;
      if (fishTimer >= fishDelay) {
        fishTimer = 0;
        fishDelay = 6 + Math.random() * 5;
        bobbers[nearSpot % bobbers.length].userData.dip = 1;
        const [name, coins] = FISH_TABLE[(Math.random() * FISH_TABLE.length) | 0];
        callbacks?.onGameEvent?.(`🎣 You caught ${name}! (+${coins} coins)`);
      }
    } else {
      fishTimer = 0;
    }
    // Confetti bursts + celebrations
    if (confettiLife > 0) {
      confettiLife -= dt;
      confetti.material.opacity = Math.min(0.95, Math.max(0, confettiLife));
      for (let i = 0; i < CONF_N; i++) {
        confVel[i * 3 + 1] -= 5.2 * dt;
        confVel[i * 3] *= 1 - dt * 0.7;
        confVel[i * 3 + 2] *= 1 - dt * 0.7;
        confPos[i * 3] += confVel[i * 3] * dt;
        confPos[i * 3 + 1] += confVel[i * 3 + 1] * dt;
        confPos[i * 3 + 2] += confVel[i * 3 + 2] * dt;
      }
      confGeo.attributes.position.needsUpdate = true;
    } else {
      confetti.material.opacity = 0;
    }
    if (t > nextCelebrationT) {
      nextCelebrationT = t + 50 + Math.random() * 55;
      const spot = celebrationSpots[(Math.random() * celebrationSpots.length) | 0];
      burstConfetti(spot.x, getIslandGroundHeight(spot.x, spot.z) + 6.5, spot.z);
      callbacks?.onGameEvent?.(spot.msg);
    }
    // First-visit toasts
    toastOnce("campfire", Math.hypot(px - CAMP[0], pz - CAMP[1]), 6, "🔥 Campfire — grab a seat and warm up!");
    toastOnce("dance", danceDist, 5, "🕺 Dance floor — bust a move!");
    toastOnce("pier", Math.hypot(px - pierEndPos[0], pz - pierEndPos[1]), 4.5, "🎣 Fishing pier — hang out at the end to catch fish!");
    toastOnce("westdock", Math.hypot(px - westPierEndPos[0], pz - westPierEndPos[1]), 4.5, "🚤 West Dock rentals — sailboats bobbing by the pier!");
    toastOnce("lighthouse", Math.hypot(px - lighthousePos[0], pz - lighthousePos[1]), 8, "🗼 Vice Blox Lighthouse — its beam sweeps the bay at night!");
    toastOnce("ferris", Math.hypot(px - FERRIS_POS[0], pz - FERRIS_POS[1]), 10, "🎡 Vice Blox Wheel — gondolas turning over the beach!");
    toastOnce("picnic", Math.hypot(px - PICNIC[0], pz - PICNIC[1]), 6, "🧺 Picnic grove — perfect lunch spot!");
    toastOnce("playground", Math.hypot(px - PLAY[0], pz - PLAY[1]), 6, "🛝 Playground — swings are warmed up!");
    if (trampToastShown === false && trampolines.some((tp) => Math.hypot(px - tp.x, pz - tp.z) < 2.4)) {
      trampToastShown = true;
      callbacks?.onGameEvent?.("🤸 Trampoline park — boing!");
    }
  };
  const attractionsBounceVy = (px, feetY, pz, vy) => {
    if (vy > 0.8) return 0;
    for (const tp of trampolines) {
      if (Math.hypot(px - tp.x, pz - tp.z) < tp.r && feetY <= tp.topY + 0.3 && feetY > tp.topY - 1.4) {
        return tp.power;
      }
    }
    return 0;
  };
  // Walkable tops for pier deck/steps, dance floor and trampoline pads.
  // One-way step-up tolerance: never pops the player up from underneath.
  const attractionsSurfaceY = (px, pz, curFeetY) => {
    let best = -Infinity;
    {
      const relX = px - 68;
      const relZ = pz - 41;
      const along = relX * pierDir[0] + relZ * pierDir[1];
      const across = relX * pierPerp[0] + relZ * pierPerp[1];
      const latTol = along < pierStartD ? 2.6 : 2.3;
      if (Math.abs(across) < latTol && along >= pierStartD - 3.6 && along <= pierEndD + 0.4) {
        let surfY = pierY + 0.09;
        if (along < pierStartD) {
          const t = Math.max(0, Math.min(1, (along - (pierStartD - 3.6)) / 3.6));
          surfY = 0.12 + (pierY + 0.09 - 0.12) * t;
        }
        if (curFeetY >= surfY - 0.6) best = Math.max(best, surfY);
      }
    }
    {
      const relX = px + 58;
      const relZ = pz + 16;
      const along = relX * westDir[0] + relZ * westDir[1];
      const across = relX * westPerp[0] + relZ * westPerp[1];
      const latTol = along < westStartD ? 2.6 : 2.3;
      if (Math.abs(across) < latTol && along >= westStartD - 3.6 && along <= westEndD + 0.4) {
        let surfY = pierY + 0.09;
        if (along < westStartD) {
          const tt = Math.max(0, Math.min(1, (along - (westStartD - 3.6)) / 3.6));
          surfY = 0.12 + (pierY + 0.09 - 0.12) * tt;
        }
        if (curFeetY >= surfY - 0.6) best = Math.max(best, surfY);
      }
    }
    if (Math.abs(px - DANCE[0]) < 3.15 && Math.abs(pz - DANCE[1]) < 3.15) {
      const surfY = danceY + 0.14;
      if (curFeetY >= surfY - 0.6) best = Math.max(best, surfY);
    }
    for (const tp of trampolines) {
      if (Math.hypot(px - tp.x, pz - tp.z) < tp.r && curFeetY >= tp.topY - 0.6) {
        best = Math.max(best, tp.topY);
      }
    }
    return best;
  };

  const isOnPierDeck = (px, pz, curFeetY) => {
    const relX = px - 68;
    const relZ = pz - 41;
    const along = relX * pierDir[0] + relZ * pierDir[1];
    const across = relX * pierPerp[0] + relZ * pierPerp[1];
    if (Math.abs(across) < 2.3 && along >= pierStartD && along <= pierEndD && curFeetY >= pierY - 0.35) return true;
    const wRelX = px + 58;
    const wRelZ = pz + 16;
    const wAlong = wRelX * westDir[0] + wRelZ * westDir[1];
    const wAcross = wRelX * westPerp[0] + wRelZ * westPerp[1];
    return Math.abs(wAcross) < 2.3 && wAlong >= westStartD && wAlong <= westEndD && curFeetY >= pierY - 0.35;
  };

  // --- Extra life: star hunt, villager greetings, passing drizzle ---
  const STAR_SPOTS = [
    [3, 8],
    [10, 12],
    [-44, -14],
    [-10, 34],
    [-52, -8],
    [-7, -56],
    [68, 41],
    [9, 2],
    [38, 0],
    [0, -40],
    [-30, -12],
    pierPoint(70),
  ];
  const starMat = attrMat(0xffcf3f, { emissive: 0xffb703, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.4 });
  const starGeo = new THREE.OctahedronGeometry(0.55);
  const stars = STAR_SPOTS.map(([sx, sz], i) => {
    const mesh = new THREE.Mesh(starGeo, starMat);
    const sy = getIslandGroundHeight(sx, sz) + 1.5;
    mesh.position.set(sx, sy, sz);
    mesh.castShadow = true;
    attractionsGroup.add(mesh);
    return { mesh, x: sx, z: sz, y: sy, phase: i * 1.3, active: true, respawnT: 0 };
  });
  const STAR_TOTAL = stars.length;
  let starsCollected = 0;
  const MISSION_TARGET = 5;
  let missionProgress = 0;
  let missionAnnounced = false;
  let missionComplete = false;
  const readLocalStreak = () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const raw = JSON.parse(localStorage.getItem("bloxisland_daily_streak_v1") || "null") || {};
      return {
        streak: typeof raw.streak === "number" ? raw.streak : 0,
        claimedToday: raw.lastDay === today,
        lastDay: raw.lastDay || "",
        today,
      };
    } catch {
      return { streak: 0, claimedToday: false, lastDay: "", today: "" };
    }
  };
  const syncDailyStreak = async () => {
    if (window.__bloxStaticMode) {
      const local = readLocalStreak();
      const hudEl = document.getElementById("obby-hud");
      if (hudEl) {
        hudEl.dataset.dailyStreak = String(local.streak);
        hudEl.dataset.streakClaimedToday = local.claimedToday ? "1" : "0";
      }
      return local;
    }
    try {
      const res = await fetch("/api/daily-streak", { credentials: "same-origin" });
      if (!res.ok) return null;
      const data = await res.json();
      const hudEl = document.getElementById("obby-hud");
      if (hudEl && typeof data?.streak === "number") {
        hudEl.dataset.dailyStreak = String(data.streak);
        hudEl.dataset.streakClaimedToday = data.claimedToday ? "1" : "0";
      }
      return data;
    } catch {
      return null;
    }
  };
  const claimDailyStreak = async () => {
    if (window.__bloxStaticMode) {
      const local = readLocalStreak();
      if (!local.claimedToday) {
        const yest = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
        local.streak = local.lastDay === yest ? local.streak + 1 : 1;
        local.claimedToday = true;
        try {
          localStorage.setItem(
            "bloxisland_daily_streak_v1",
            JSON.stringify({ streak: local.streak, lastDay: local.today }),
          );
        } catch {
          // ignore
        }
      }
      const hudEl = document.getElementById("obby-hud");
      if (hudEl) {
        hudEl.dataset.dailyStreak = String(local.streak);
        hudEl.dataset.streakClaimedToday = "1";
      }
      return local;
    }
    try {
      const res = await fetch("/api/daily-streak", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", "x-meadow-client": "1" },
        body: "{}",
      });
      if (!res.ok) return null;
      const data = await res.json();
      const hudEl = document.getElementById("obby-hud");
      if (hudEl && typeof data?.streak === "number") {
        hudEl.dataset.dailyStreak = String(data.streak);
        hudEl.dataset.streakClaimedToday = "1";
      }
      return data;
    } catch {
      return null;
    }
  };
  const randomStarSpot = () => {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 24 + Math.random() * 85;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      if (getIslandInlandMargin(sx, sz) < 6) continue;
      if (obbySystem.isPointInParkClearance(sx, sz) || gamesSystem.isPointInAnyGameClearance(sx, sz)) continue;
      return [sx, sz];
    }
    return STAR_SPOTS[(Math.random() * STAR_SPOTS.length) | 0];
  };
  const DRIZZLE_N = 260;
  const drizzlePos = new Float32Array(DRIZZLE_N * 3);
  const drizzleGeo = new THREE.BufferGeometry();
  drizzleGeo.setAttribute("position", new THREE.BufferAttribute(drizzlePos, 3));
  const drizzle = new THREE.Points(
    drizzleGeo,
    new THREE.PointsMaterial({ color: 0xa5d8ff, size: 0.08, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  drizzle.frustumCulled = false;
  drizzle.visible = false;
  attractionsGroup.add(drizzle);
  let drizzleUntil = 0;
  let nextDrizzleT = 38;
  let drizzleCx = 0;
  let drizzleCz = 0;
  const GREETINGS = [
    "Hi there!",
    "Hey! Nice day, huh?",
    "Hello, friend!",
    "Great day for a stroll!",
    "Have you seen the new balloons?",
    "Boing means boing!",
    "Lovely weather we're having!",
    "Oof! …I mean, hello!",
  ];
  let greetCooldownUntil = 0;
  let greetScanAcc = 0;
  const stepExtraLife = (dt, t, px, pz) => {
    // Daily star mission announcement (once, shortly after arrival)
    if (!missionAnnounced && t > 8) {
      missionAnnounced = true;
      callbacks?.onGameEvent?.(`⭐ Daily Mission: collect ${MISSION_TARGET} stars hidden around town!`);
      const hudEl0 = document.getElementById("obby-hud");
      if (hudEl0) hudEl0.dataset.dailyMission = `0/${MISSION_TARGET}`;
      void syncDailyStreak().then((d) => {
        if (d && d.streak > 0) {
          callbacks?.onGameEvent?.(
            d.claimedToday
              ? `🔥 ${d.streak}-day streak — today's mission already claimed, come back tomorrow!`
              : `🔥 ${d.streak}-day star streak — complete today's mission to extend it!`,
          );
        }
      });
    }
    // Stars: spin, bob, collect, respawn somewhere new
    for (const st of stars) {
      if (!st.active) {
        st.respawnT -= dt;
        if (st.respawnT <= 0) {
          const [sx, sz] =
            Math.random() < 0.5
              ? STAR_SPOTS[(Math.random() * STAR_SPOTS.length) | 0]
              : randomStarSpot();
          st.x = sx;
          st.z = sz;
          st.y = getIslandGroundHeight(sx, sz) + 1.5;
          st.mesh.position.set(sx, st.y, sz);
          st.mesh.visible = true;
          st.active = true;
        }
        continue;
      }
      st.mesh.rotation.y += dt * 2.4;
      st.mesh.position.y = st.y + Math.sin(t * 2 + st.phase) * 0.25;
      if (Math.hypot(px - st.x, pz - st.z) < 2.6) {
        st.active = false;
        st.mesh.visible = false;
        st.respawnT = 60 + Math.random() * 45;
        starsCollected++;
        burstConfetti(st.x, st.y + 1.2, st.z);
        callbacks?.onGameEvent?.(
          `⭐ Star collected! (${starsCollected} total — ${STAR_TOTAL} hidden around town)`,
        );
        const hudEl = document.getElementById("obby-hud");
        if (hudEl) hudEl.dataset.starsCollected = String(starsCollected);
        if (!missionComplete) {
          missionProgress = Math.min(MISSION_TARGET, missionProgress + 1);
          if (hudEl) hudEl.dataset.dailyMission = `${missionProgress}/${MISSION_TARGET}`;
          if (missionProgress >= MISSION_TARGET) {
            missionComplete = true;
            burstConfetti(px, getIslandGroundHeight(px, pz) + 3.2, pz);
            callbacks?.onGameEvent?.("🎁 Daily Mission Complete! (+50 coins)");
            void claimDailyStreak().then((d) => {
              if (d && !d.alreadyClaimed && d.streak > 0) {
                callbacks?.onGameEvent?.(`🔥 Daily streak claimed: Day ${d.streak}!`);
                const milestones = { 3: 30, 5: 75, 7: 150 };
                const bonus = milestones[d.streak];
                if (bonus) {
                  burstConfetti(px, getIslandGroundHeight(px, pz) + 3.4, pz);
                  callbacks?.onGameEvent?.(`🎁 ${d.streak}-day milestone reward! (+${bonus} coins)`);
                }
              }
            });
          }
        }
      }
    }
    // Villager greetings when strolling close (throttled)
    greetScanAcc += dt;
    if (greetScanAcc > 3 && t > greetCooldownUntil) {
      greetScanAcc = 0;
      let bestName = "";
      let bestD = 3.4;
      for (const ag of villagerAgents.values()) {
        if (typeof ag.x !== "number" || typeof ag.z !== "number") continue;
        const d = Math.hypot(px - ag.x, pz - ag.z);
        if (d < bestD) {
          bestD = d;
          bestName = ag.data?.name || ag.name || "Villager";
        }
      }
      if (bestName) {
        greetCooldownUntil = t + 16 + Math.random() * 14;
        callbacks?.onGameEvent?.(
          `👋 ${bestName}: ${GREETINGS[(Math.random() * GREETINGS.length) | 0]}`,
        );
      }
    }
    // Passing drizzle showers that follow the player for a while
    if (t > nextDrizzleT && t > drizzleUntil) {
      drizzleUntil = t + 26;
      nextDrizzleT = t + 150 + Math.random() * 160;
      drizzle.visible = true;
      drizzleCx = px;
      drizzleCz = pz;
      for (let i = 0; i < DRIZZLE_N; i++) {
        drizzlePos[i * 3] = px + (Math.random() - 0.5) * 34;
        drizzlePos[i * 3 + 1] = 9 + Math.random() * 4;
        drizzlePos[i * 3 + 2] = pz + (Math.random() - 0.5) * 34;
      }
      drizzleGeo.attributes.position.needsUpdate = true;
      callbacks?.onGameEvent?.("🌦 A light shower passes over Bloxisland!");
    }
    if (drizzle.visible) {
      if (t > drizzleUntil) {
        drizzle.visible = false;
      } else {
        if (Math.hypot(px - drizzleCx, pz - drizzleCz) > 14) {
          drizzleCx = px;
          drizzleCz = pz;
        }
        const span = 34;
        for (let i = 0; i < DRIZZLE_N; i++) {
          let ry = drizzlePos[i * 3 + 1] - 9.5 * dt;
          let rx = drizzlePos[i * 3] + dt * 1.2;
          let rz = drizzlePos[i * 3 + 2];
          if (rx - px > span / 2) rx -= span;
          else if (rx - px < -span / 2) rx += span;
          if (rz - pz > span / 2) rz -= span;
          else if (rz - pz < -span / 2) rz += span;
          const gy = getIslandGroundHeight(rx, rz);
          if (ry < gy + 0.1) ry = gy + 9 + Math.random() * 3;
          drizzlePos[i * 3] = rx;
          drizzlePos[i * 3 + 1] = ry;
          drizzlePos[i * 3 + 2] = rz;
        }
        drizzleGeo.attributes.position.needsUpdate = true;
      }
    }
  };

  // --- Landmarks: windmill + coastal sailboat ---
  const windmill = new THREE.Group();
  const windmillBlades = new THREE.Group();
  {
    const wx = 34;
    const wz = -26;
    const wy = getIslandGroundHeight(wx, wz);
    windmill.position.set(wx, wy, wz);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, 7.6, 10), attrMat(0xb8a88f, { roughness: 0.95 }));
    tower.position.y = 3.8;
    tower.castShadow = true;
    tower.receiveShadow = true;
    windmill.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.1, 10), attrMat(0x6f4a2a));
    roof.position.y = 8.6;
    roof.castShadow = true;
    windmill.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.14), darkWoodMat);
    door.position.set(0, 0.95, 2.42);
    windmill.add(door);
    const bladeMat = attrMat(0xf1e3c3, { roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 0.08), bladeMat);
      bl.position.y = 1.9;
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI) / 2 + 0.4;
      holder.add(bl);
      windmillBlades.add(holder);
    }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), attrMat(0x343a40, { metalness: 0.4 }));
    windmillBlades.add(hub);
    windmillBlades.position.set(0, 6.6, 1.95);
    windmill.add(windmillBlades);
    const hut = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.9, 2.4), attrMat(0xd9c39a));
    hut.position.set(3.6, 0.95, 1.2);
    hut.castShadow = true;
    windmill.add(hut);
    const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.3, 4), attrMat(0x8a3324));
    hutRoof.position.set(3.6, 2.55, 1.2);
    hutRoof.rotation.y = Math.PI / 4;
    windmill.add(hutRoof);
    attractionsGroup.add(windmill);
    // --- Detail pass: lattice blade bars, tail fin, window, fence ---
    for (const holder of windmillBlades.children) {
      for (const by of [1.2, 2.05, 2.9]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.06), attrMat(0x6f4a2a));
        bar.position.set(0, by, 0.09);
        holder.add(bar);
      }
      const tipBar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.06), attrMat(0x6f4a2a));
      tipBar.position.set(0, 3.55, 0.09);
      holder.add(tipBar);
    }
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.0, 7), attrMat(0x6f4a2a));
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 6.9, -3.1);
    windmill.add(tailBoom);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 1.9), attrMat(0xef476f));
    tailFin.position.set(0, 6.9, -4.7);
    tailFin.castShadow = true;
    windmill.add(tailFin);
    const winGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.7, 0.1),
      attrMat(0xffe9a8, { emissive: 0xffd76a, emissiveIntensity: 0.9 }),
    );
    winGlow.position.set(0, 3.6, 2.18);
    windmill.add(winGlow);
    const doorStepW = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.8), attrMat(0x8d99ae, { roughness: 0.95 }));
    doorStepW.position.set(0, 0.15, 2.6);
    windmill.add(doorStepW);
    const fencePts = [];
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI / 3 + (i / 6) * ((Math.PI * 2) / 3);
      const fx2 = 34 + Math.sin(a) * 5.2;
      const fz2 = -26 + Math.cos(a) * 5.2;
      const fy2 = getIslandGroundHeight(fx2, fz2);
      const fp2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), darkWoodMat);
      fp2.position.set(fx2, fy2 + 0.5, fz2);
      fp2.castShadow = true;
      attractionsGroup.add(fp2);
      fencePts.push(new THREE.Vector3(fx2, fy2 + 0.92, fz2));
    }
    for (let i = 0; i < fencePts.length - 1; i++) {
      attractionsGroup.add(attrSpan(fencePts[i], fencePts[i + 1], 0.045, darkWoodMat));
    }
  }
  const sailPoints = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    sailPoints.push(clampPointToIsland(Math.cos(a) * 320, Math.sin(a) * 320, -9));
  }
  const makeSailboat = () => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.95, 1.8), attrMat(0x7a4a21));
    hull.position.y = 0.45;
    hull.castShadow = true;
    g.add(hull);
    const bow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.1), attrMat(0x7a4a21));
    bow.position.set(3.0, 0.42, 0);
    bow.rotation.y = Math.PI / 4;
    g.add(bow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 1.3), attrMat(0xf8f9fa));
    cabin.position.set(-1.3, 1.3, 0);
    g.add(cabin);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 7), darkWoodMat);
    mast.position.set(0.5, 2.9, 0);
    g.add(mast);
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 3.5);
    sailShape.lineTo(2.5, 0.25);
    sailShape.closePath();
    const sail = new THREE.Mesh(
      new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: 0xfff6e0, side: THREE.DoubleSide, roughness: 0.6 }),
    );
    sail.position.set(0.56, 1.05, 0);
    g.add(sail);
    const jibShape = new THREE.Shape();
    jibShape.moveTo(0, 0);
    jibShape.lineTo(0, 2.6);
    jibShape.lineTo(-1.9, 0.15);
    jibShape.closePath();
    const jib = new THREE.Mesh(
      new THREE.ShapeGeometry(jibShape),
      new THREE.MeshStandardMaterial({ color: 0xffd23f, side: THREE.DoubleSide, roughness: 0.6 }),
    );
    jib.position.set(0.44, 1.05, 0);
    g.add(jib);
    attractionsGroup.add(g);
    return g;
  };
  const sailboat = makeSailboat();
  const sailboat2 = makeSailboat();
  // Moored rental sailboat beside the pier end, with sign + life ring
  const rentalBoat = makeSailboat();
  rentalBoat.scale.setScalar(0.85);
  {
    const [rx, rz] = pierPoint(pierEndD + 2.2, 3.6);
    rentalBoat.position.set(rx, 0.1, rz);
    rentalBoat.rotation.y = pierYaw + Math.PI / 2 + 0.18;
    rentalBoat.userData.home = [rx, rz];
    const [sgx, sgz] = pierPoint(pierEndD - 0.8, 1.95);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 7), postMat);
    post.position.set(sgx, pierY + 0.95, sgz);
    post.castShadow = true;
    attractionsGroup.add(post);
    attrBox(1.5, 0.55, 0.09, attrMat(0x1d7874, { emissive: 0x1d7874, emissiveIntensity: 0.5 }), sgx, pierY + 1.95, sgz, pierYaw);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), attrMat(0xff7b24));
    ring.position.set(sgx, pierY + 1.35, sgz);
    ring.rotation.y = pierYaw;
    attractionsGroup.add(ring);
  }
  // Second rental dock on the west shore off Happy Home, with its own boat
  const westDir = (() => {
    const l = Math.hypot(-58, -16);
    return [-58 / l, -16 / l];
  })();
  let westStartD = 6;
  let westEndD = 40;
  for (let d = 6; d <= 115; d += 2) {
    const px = -58 + westDir[0] * d;
    const pz = -16 + westDir[1] * d;
    if (getIslandGroundHeight(px, pz) < -0.9) {
      westStartD = Math.max(3, d - 8);
      westEndD = d + 10;
      break;
    }
  }
  const westPerp = [-westDir[1], westDir[0]];
  const westYaw = Math.atan2(westDir[0], westDir[1]);
  const westPoint = (d, side = 0) => [
    -58 + westDir[0] * d + westPerp[0] * side,
    -16 + westDir[1] * d + westPerp[1] * side,
  ];
  for (let d = westStartD; d <= westEndD; d += 1.7) {
    const [px, pz] = westPoint(d);
    attrBox(3.2, 0.18, 1.55, plankMat, px, pierY, pz, westYaw);
    if (Math.round((d - westStartD) / 1.7) % 2 === 0) {
      for (const s of [-1.4, 1.4]) {
        const [qx, qz] = westPoint(d, s);
        const gy = getIslandGroundHeight(qx, qz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, pierY - gy + 0.7, 7), postMat);
        post.position.set(qx, (pierY + gy - 0.7) / 2 + 0.35, qz);
        post.castShadow = true;
        attractionsGroup.add(post);
      }
    }
  }
  for (const s of [-1.52, 1.52]) {
    const [ax, az] = westPoint(westStartD + 1, s);
    const [bx, bz] = westPoint(westEndD - 1, s);
    attractionsGroup.add(
      attrSpan(new THREE.Vector3(ax, pierY + 0.92, az), new THREE.Vector3(bx, pierY + 0.92, bz), 0.055, postMat),
    );
    for (let d = westStartD + 1; d <= westEndD - 1; d += 3.4) {
      const [qx, qz] = westPoint(d, s);
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.92, 7), postMat);
      rp.position.set(qx, pierY + 0.46, qz);
      attractionsGroup.add(rp);
    }
  }
  for (let i = 0; i < 3; i++) {
    const [px, pz] = westPoint(westStartD - 0.9 - i * 0.85);
    attrBox(2.8, 0.16, 0.8, plankMat, px, pierY - 0.28 - i * 0.28, pz, westYaw);
  }
  for (const d of [westStartD + 5, westEndD - 2]) {
    const [px, pz] = westPoint(d, 1.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 7), postMat);
    pole.position.set(px, pierY + 1.05, pz);
    attractionsGroup.add(pole);
    attrBox(0.3, 0.34, 0.3, attrMat(0xffe8a3, { emissive: 0xffd76a, emissiveIntensity: 1.4 }), px, pierY + 2.2, pz);
  }
  const rentalBoat2 = makeSailboat();
  rentalBoat2.scale.setScalar(0.85);
  {
    const [rx, rz] = westPoint(westEndD + 2.2, -3.4);
    rentalBoat2.position.set(rx, 0.1, rz);
    rentalBoat2.rotation.y = westYaw - Math.PI / 2 - 0.15;
    rentalBoat2.userData.home = [rx, rz];
    const [sgx, sgz] = westPoint(westEndD - 0.8, -1.85);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 7), postMat);
    post.position.set(sgx, pierY + 0.95, sgz);
    post.castShadow = true;
    attractionsGroup.add(post);
    attrBox(1.5, 0.55, 0.09, attrMat(0x1d7874, { emissive: 0x1d7874, emissiveIntensity: 0.5 }), sgx, pierY + 1.95, sgz, westYaw);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), attrMat(0xff7b24));
    ring.position.set(sgx, pierY + 1.35, sgz);
    ring.rotation.y = westYaw;
    attractionsGroup.add(ring);
  }
  const westPierEndPos = westPoint(westEndD - 0.4);
  // West dock detail pass: barrels, rope coils, crates, spare life ring
  {
    const barrelMat = attrMat(0x9a6a3f, { roughness: 0.85 });
    const bandMat = attrMat(0x343a40, { metalness: 0.5, roughness: 0.5 });
    const barrelAt = (bd, bs) => {
      const [bx2, bz2] = westPoint(bd, bs);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12), barrelMat);
      barrel.position.set(bx2, pierY + 0.1 + 0.46, bz2);
      barrel.castShadow = true;
      attractionsGroup.add(barrel);
      for (const bo of [-0.26, 0.26]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.035, 6, 18), bandMat);
        band.rotation.x = Math.PI / 2;
        band.position.set(bx2, pierY + 0.56 + bo, bz2);
        attractionsGroup.add(band);
      }
    };
    barrelAt(westStartD + 3, 1.15);
    barrelAt(westStartD + 3, -1.15);
    barrelAt(westEndD - 4, 1.15);
    const ropeMat = attrMat(0xc9a86a, { roughness: 1 });
    for (const [rd, rs] of [[westStartD + 7, -1.0], [westEndD - 7, 1.05]]) {
      const [rx3, rz3] = westPoint(rd, rs);
      for (let ri = 0; ri < 3; ri++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.4 - ri * 0.05, 0.1, 8, 20), ropeMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.set(rx3, pierY + 0.2 + ri * 0.17, rz3);
        coil.castShadow = true;
        attractionsGroup.add(coil);
      }
    }
    const [cx4, cz4] = westPoint(westStartD + 1.5, -1.05);
    attrBox(0.85, 0.62, 0.85, attrMat(0xb08954), cx4, pierY + 0.41, cz4, 0.3);
    attrBox(0.66, 0.5, 0.66, attrMat(0x9a6a3f), cx4 + 0.1, pierY + 0.97, cz4, -0.2);
    const [lrx, lrz] = westPoint(westStartD + 12, -1.52);
    const lring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 8, 18), attrMat(0xff7b24));
    lring.position.set(lrx, pierY + 0.72, lrz);
    lring.rotation.y = westYaw;
    attractionsGroup.add(lring);
  }

  // Vice Blox Lighthouse on the rocky point past the pier (rotating night beam)
  const lighthouseBase = (() => {
    for (let d = 20; d <= 140; d += 2) {
      const px = 68 + pierDir[0] * d;
      const pz = 41 + pierDir[1] * d;
      if (getIslandGroundHeight(px, pz) < -0.3) return [px, pz];
    }
    return pierPoint(112);
  })();
  const lighthousePos = lighthouseBase;
  const lighthouseBeamMats = [];
  let lighthouseLampMat = null;
  const lighthouseBeamGroup = new THREE.Group();
  {
    const [lx, lz] = lighthouseBase;
    const baseY = getIslandGroundHeight(lx, lz);
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 3.2, 9), attrMat(0x8d99ae, { roughness: 1 }));
    rock.position.set(lx, baseY + 0.9, lz);
    rock.castShadow = true;
    attractionsGroup.add(rock);
    const bandCols = [0xf8f9fa, 0xe03131, 0xf8f9fa, 0xe03131];
    bandCols.forEach((col, i) => {
      const r0 = 2.25 - i * 0.18;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.18, r0, 2.6, 12), attrMat(col, { roughness: 0.55 }));
      seg.position.set(lx, baseY + 2.2 + i * 2.6 + 1.3, lz);
      seg.castShadow = true;
      seg.receiveShadow = true;
      attractionsGroup.add(seg);
    });
    const towerTopY = baseY + 2.2 + 4 * 2.6;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.32, 14), attrMat(0x343a40, { metalness: 0.4, roughness: 0.5 }));
    gallery.position.set(lx, towerTopY + 0.16, lz);
    gallery.castShadow = true;
    attractionsGroup.add(gallery);
    lighthouseLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3bf,
      emissive: 0xffd76a,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.5, 10), lighthouseLampMat);
    lampRoom.position.set(lx, towerTopY + 1.05, lz);
    attractionsGroup.add(lampRoom);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.7, 12), attrMat(0x8a3324));
    roof.position.set(lx, towerTopY + 2.65, lz);
    roof.castShadow = true;
    attractionsGroup.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.14), darkWoodMat);
    door.position.set(lx, baseY + 3.1, lz + 2.28);
    attractionsGroup.add(door);
    // Twin rotating beam cones (additive, opacity driven by nightMix)
    lighthouseBeamGroup.position.set(lx, towerTopY + 1.05, lz);
    for (const sgn of [1, -1]) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfff2b0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      lighthouseBeamMats.push(beamMat);
      const beamGeo = new THREE.ConeGeometry(3.4, 46, 18, 1, true);
      beamGeo.translate(0, -23, 0);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.z = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
      lighthouseBeamGroup.add(beam);
    }
    attractionsGroup.add(lighthouseBeamGroup);
    // --- Detail pass: gallery railing, fog horn, window slits, rocks ---
    const railRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.05, 6, 28), attrMat(0x343a40, { metalness: 0.5, roughness: 0.4 }));
    railRing.rotation.x = Math.PI / 2;
    railRing.position.set(lx, towerTopY + 0.85, lz);
    attractionsGroup.add(railRing);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 6), attrMat(0x343a40, { metalness: 0.5 }));
      post.position.set(lx + Math.cos(a) * 2.25, towerTopY + 0.55, lz + Math.sin(a) * 2.25);
      attractionsGroup.add(post);
    }
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.3, 10), attrMat(0xffd23f, { metalness: 0.3, roughness: 0.45 }));
    horn.position.set(lx + 1.85, towerTopY + 0.75, lz - 0.6);
    horn.rotation.z = -Math.PI / 2.3;
    horn.castShadow = true;
    attractionsGroup.add(horn);
    const winMat = attrMat(0xffe9a8, { emissive: 0xffd76a, emissiveIntensity: 0.8 });
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.55, 0.36), winMat);
      const wy = baseY + 4.4 + i * 2.7;
      win.position.set(lx, wy, lz + (2.05 - i * 0.18));
      attractionsGroup.add(win);
    }
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.9), attrMat(0x8d99ae, { roughness: 0.95 }));
    doorStep.position.set(lx, baseY + 1.95, lz + 2.85);
    doorStep.receiveShadow = true;
    attractionsGroup.add(doorStep);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    [[-3.2, 1.8, 1.3], [3.0, 2.4, 1.0], [-1.5, -3.4, 1.6], [2.6, -3.0, 0.85]].forEach(([ox, oz, s], ri) => {
      const rk = new THREE.Mesh(rockGeo, attrMat(0x7d8aa0, { roughness: 1, flatShading: true }));
      rk.position.set(lx + ox, baseY + 0.7 * s, lz + oz);
      rk.scale.set(s, s * 0.75, s);
      rk.rotation.set(ri * 0.7, ri * 1.3, ri * 0.4);
      rk.castShadow = true;
      attractionsGroup.add(rk);
    });
  }

  // Vice Blox Wheel: ferris wheel on the beach flats SE of the venue
  const FERRIS_POS = [89, 54];
  const ferrisWheel = new THREE.Group();
  const ferrisGondolas = [];
  let ferrisAngle = 0;
  {
    const [fx, fz] = FERRIS_POS;
    const fy = getIslandGroundHeight(fx, fz);
    const base = new THREE.Group();
    base.position.set(fx, fy, fz);
    base.rotation.y = pierYaw;
    attractionsGroup.add(base);
    const steel = attrMat(0x9aa5b1, { metalness: 0.55, roughness: 0.45 });
    const paintMat = attrMat(0xef476f, { roughness: 0.45, metalness: 0.15 });
    for (const sgn of [-1, 1]) {
      for (const zo of [-1.6, 1.6]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 10.2, 8), steel);
        leg.position.set(sgn * 2.1, 4.9, zo * 0.62);
        leg.rotation.x = zo > 0 ? 0.18 : -0.18;
        leg.rotation.z = sgn > 0 ? -0.21 : 0.21;
        leg.castShadow = true;
        base.add(leg);
      }
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 0.22), steel);
    brace.position.set(0, 2.2, 0);
    base.add(brace);
    const HUB_Y = 9.6;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 4.4, 10), paintMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.y = HUB_Y;
    axle.castShadow = true;
    base.add(axle);
    ferrisWheel.position.y = HUB_Y;
    base.add(ferrisWheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.17, 10, 48), paintMat);
    rim.castShadow = true;
    ferrisWheel.add(rim);
    const rimInner = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.11, 8, 40), steel);
    ferrisWheel.add(rimInner);
    for (let i = 0; i < 8; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 7.5, 6), steel);
      const a = (i / 8) * Math.PI * 2;
      spoke.position.set(Math.cos(a) * 3.75, Math.sin(a) * 3.75, 0);
      spoke.rotation.z = a - Math.PI / 2;
      ferrisWheel.add(spoke);
    }
    const hubCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 10),
      attrMat(0xffd23f, { emissive: 0xffb703, emissiveIntensity: 0.7 }),
    );
    ferrisWheel.add(hubCap);
    const lightMat = attrMat(0xfff3bf, { emissive: 0xffe9a8, emissiveIntensity: 1.1 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lightMat);
      bulb.position.set(Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0.22);
      ferrisWheel.add(bulb);
    }
    const gondolaCols = [0xef476f, 0xffd166, 0x06d6a0, 0x118ab2, 0x9b5de5, 0xff9770, 0x4cc9f0, 0x80ed99];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), steel);
      arm.position.y = -0.45;
      pivot.add(arm);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 1.15), attrMat(gondolaCols[i], { roughness: 0.5 }));
      cabin.position.y = -1.25;
      cabin.castShadow = true;
      pivot.add(cabin);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.55, 4), attrMat(0xf8f9fa));
      canopy.position.y = -0.55;
      canopy.rotation.y = Math.PI / 4;
      pivot.add(canopy);
      ferrisWheel.add(pivot);
      ferrisGondolas.push(pivot);
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 2.6), attrMat(0xb08954));
    plat.position.set(0, 0.25, 2.6);
    plat.receiveShadow = true;
    base.add(plat);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 1.4), attrMat(0x118ab2));
    booth.position.set(3.4, 1.1, 2.2);
    booth.castShadow = true;
    base.add(booth);
    const boothRoof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.8, 4), attrMat(0xef476f));
    boothRoof.position.set(3.4, 2.6, 2.2);
    boothRoof.rotation.y = Math.PI / 4;
    base.add(boothRoof);
    // --- Detail pass: braces, queue rails, sign, flag, leg pads ---
    for (const zo of [-1.0, 1.0]) {
      const braceD = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.4, 7), steel);
      braceD.position.set(0, 4.6, zo);
      braceD.rotation.z = 0.72;
      base.add(braceD);
      const braceD2 = braceD.clone();
      braceD2.rotation.z = -0.72;
      base.add(braceD2);
    }
    for (const sgn of [-1, 1]) {
      for (const zo of [-1.6, 1.6]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 10), attrMat(0xb8bec9, { roughness: 0.9 }));
        pad.position.set(sgn * 2.35, 0.15, zo * 0.85);
        pad.receiveShadow = true;
        base.add(pad);
      }
    }
    const railMat = attrMat(0xffd23f, { roughness: 0.4, metalness: 0.3 });
    for (const sx of [-1.7, 1.7]) {
      for (const sz of [2.2, 4.6]) {
        const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 7), railMat);
        rp.position.set(sx, 0.5, sz);
        base.add(rp);
      }
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.5), railMat);
      sideRail.position.set(sx, 0.98, 3.4);
      base.add(sideRail);
    }
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.08), railMat);
    frontRail.position.set(0, 0.98, 4.6);
    base.add(frontRail);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.8, 0.1),
      attrMat(0xfff6e0, { emissive: 0xffedb5, emissiveIntensity: 0.35 }),
    );
    signBoard.position.set(3.4, 1.75, 2.95);
    signBoard.rotation.y = 0.4;
    base.add(signBoard);
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), steel);
    flagPole.position.set(3.4, 3.9, 2.2);
    base.add(flagPole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.04), attrMat(0xef476f, { side: THREE.DoubleSide }));
    flag.position.set(3.95, 4.7, 2.2);
    base.add(flag);
    const motorBox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.1), attrMat(0x495057, { metalness: 0.4, roughness: 0.5 }));
    motorBox.position.set(-3.2, 0.45, -0.6);
    motorBox.castShadow = true;
    base.add(motorBox);
  }

  // Wayfinding signposts with canvas-texture boards at key forks
  const makeSignTexture = (text, bg = "#2b2118", fg = "#ffe9a8") => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(9, 9, 494, 110);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    let fontPx = 54;
    g.font = `bold ${fontPx}px sans-serif`;
    while (g.measureText(text).width > 460 && fontPx > 20) {
      fontPx -= 4;
      g.font = `bold ${fontPx}px sans-serif`;
    }
    g.fillText(text, 256, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  const makeWaySign = (x, z, yaw, lines) => {
    const gy = getIslandGroundHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    grp.rotation.y = yaw;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.9, 8), darkWoodMat);
    post.position.y = 1.45;
    post.castShadow = true;
    grp.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), attrMat(0xffd23f, { metalness: 0.4, roughness: 0.4 }));
    cap.position.y = 2.98;
    grp.add(cap);
    lines.forEach((line, i) => {
      const tex = makeSignTexture(line);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.46, 0.07),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }),
      );
      board.position.set(0, 2.45 - i * 0.56, 0.12);
      board.castShadow = true;
      grp.add(board);
    });
    attractionsGroup.add(grp);
  };
  makeWaySign(3, -4, 0.35, ["VICE BLOX BEACH >", "MEGA OBBY >", "< SKATE PARK"]);
  makeWaySign(62, 36, -0.9, ["FISHING PIER >", "LIGHTHOUSE >", "< PLAZA"]);
  makeWaySign(0, -50, 0.15, ["TRAMPOLINES >", "< PLAZA", "OBBY >"]);
  makeWaySign(-14, 14, 2.4, ["CAMPFIRE >", "PIZZA DINER >", "< PLAZA"]);

  // Game-zone entrance gates: twin posts, beam, double-sided name sign,
  // plus small themed props per zone.
  const makeZoneGate = (gx, gz, yaw, title, bg, fg, postMat) => {
    const gy = getIslandGroundHeight(gx, gz);
    const grp = new THREE.Group();
    grp.position.set(gx, gy, gz);
    grp.rotation.y = yaw;
    attractionsGroup.add(grp);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 4.2, 8), postMat);
      post.position.set(s * 2.2, 2.1, 0);
      post.castShadow = true;
      grp.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.22, 10), attrMat(0x8d99ae, { roughness: 0.95 }));
      foot.position.set(s * 2.2, 0.11, 0);
      foot.receiveShadow = true;
      grp.add(foot);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.34, 0.3), postMat);
    beam.position.y = 4.05;
    beam.castShadow = true;
    grp.add(beam);
    const tex = makeSignTexture(title, bg, fg);
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 });
    for (const s of [1, -1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.08), faceMat);
      board.position.set(0, 3.3, s * 0.1);
      if (s < 0) board.rotation.y = Math.PI;
      board.castShadow = true;
      grp.add(board);
    }
    return grp;
  };
  // DOORS Hotel: dark gate + orange lanterns + dead bushes
  {
    const gate = makeZoneGate(-88, 18, Math.PI / 2, "DOORS HOTEL", "#17110d", "#ffd9a0", darkWoodMat);
    const lantMat = attrMat(0xffb703, { emissive: 0xff9500, emissiveIntensity: 1.4 });
    for (const s of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), lantMat);
      lamp.position.set(s * 2.2, 3.1, 0.3);
      gate.add(lamp);
      const bush = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.3, 7), attrMat(0x3a3348, { roughness: 1, flatShading: true }));
      bush.position.set(s * 3.1, 0.6, 0.9);
      bush.castShadow = true;
      gate.add(bush);
    }
  }
  // Pet Simulator: rainbow-striped posts + paw-print stones + bone prop
  {
    const rainbow = [0xef476f, 0xffd166, 0x06d6a0, 0x118ab2, 0x9b5de5];
    const gate = makeZoneGate(74, 0, -Math.PI / 2, "PET SIMULATOR", "#123a5c", "#bfe9ff", attrMat(0xf8f9fa, { roughness: 0.5 }));
    rainbow.forEach((col, i) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.5, 8), attrMat(col, { roughness: 0.5 }));
      band.position.set(2.2, 0.9 + i * 0.62, 0);
      gate.add(band);
      const band2 = band.clone();
      band2.position.x = -2.2;
      gate.add(band2);
    });
    const pawMat = attrMat(0xf8f9fa, { roughness: 0.8 });
    for (const [ox2, oz2] of [[-0.7, 1.6], [0.15, 2.3], [-0.5, 3.0]]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), pawMat);
      pad.scale.set(1, 0.35, 1.25);
      pad.position.set(ox2, 0.08, oz2);
      gate.add(pad);
      for (let ti = -1; ti <= 1; ti++) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), pawMat);
        toe.scale.y = 0.5;
        toe.position.set(ox2 + ti * 0.26, 0.09, oz2 + 0.38);
        gate.add(toe);
      }
    }
    const boneGrp = new THREE.Group();
    boneGrp.position.set(2.9, 0.35, 1.4);
    boneGrp.rotation.set(0, 0.7, 0.5);
    const boneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), pawMat);
    boneShaft.rotation.z = Math.PI / 2;
    boneGrp.add(boneShaft);
    for (const e of [-0.55, 0.55]) {
      for (const eo of [-0.13, 0.13]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), pawMat);
        knob.position.set(e, eo, 0);
        boneGrp.add(knob);
      }
    }
    gate.add(boneGrp);
  }
  // Pet Sim zone detail: kennel row west of the machines + gold coin trail
  {
    const kennelCols = [0xef476f, 0xffd166, 0x06d6a0];
    [-4.5, 0, 4.5].forEach((kz, ki) => {
      const kx = 66.5;
      const ky = getIslandGroundHeight(kx, kz);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.6), attrMat(0xf8f9fa, { roughness: 0.7 }));
      body.position.set(kx, ky + 0.65, kz);
      body.castShadow = true;
      attractionsGroup.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.85, 4), attrMat(kennelCols[ki], { roughness: 0.6 }));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.82);
      roof.position.set(kx, ky + 1.72, kz);
      roof.castShadow = true;
      attractionsGroup.add(roof);
      const doorHole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.85), attrMat(0x212529, { roughness: 0.9 }));
      doorHole.position.set(kx + 0.86, ky + 0.55, kz);
      attractionsGroup.add(doorHole);
      const boneTop = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), attrMat(0xf8f9fa, { roughness: 0.6 }));
      boneTop.scale.set(1.6, 0.7, 0.7);
      boneTop.position.set(kx, ky + 2.22, kz);
      attractionsGroup.add(boneTop);
    });
    const coinMat = attrMat(0xffd23f, { metalness: 0.65, roughness: 0.3, emissive: 0xcc8800, emissiveIntensity: 0.35 });
    for (let ci = 0; ci < 9; ci++) {
      const cx6 = 74.5 - ci * 0.55;
      const cz6 = 1.5 - ci * 0.8 + (ci % 2 ? 0.5 : -0.3);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), coinMat);
      coin.position.set(cx6, getIslandGroundHeight(cx6, cz6) + 0.06, cz6);
      coin.rotation.y = ci * 0.7;
      attractionsGroup.add(coin);
    }
  }
  // Disaster Survival: hazard-striped posts + traffic cones
  {
    const gate = makeZoneGate(-46, -67, 0.4, "DISASTER SURVIVAL", "#3a2a00", "#ffe066", attrMat(0xf8f9fa, { roughness: 0.55 }));
    for (const s of [-1, 1]) {
      for (let bi = 0; bi < 4; bi++) {
        const stripe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.45, 8),
          attrMat(bi % 2 ? 0x212529 : 0xffd23f, { roughness: 0.55 }),
        );
        stripe.position.set(s * 2.2, 0.7 + bi * 0.85, 0);
        gate.add(stripe);
      }
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 12), attrMat(0xff7b24, { roughness: 0.55 }));
      cone.position.set(s * 1.7, 0.43, 1.5);
      cone.castShadow = true;
      gate.add(cone);
      const coneBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 12), attrMat(0xf8f9fa));
      coneBand.position.set(s * 1.7, 0.5, 1.5);
      gate.add(coneBand);
    }
  }
  // Blox Fruits Dojo: red gate + paper lanterns + planter bushes
  {
    const gate = makeZoneGate(46, -67, -0.4, "BLOX FRUITS DOJO", "#5c1210", "#ffe9a8", attrMat(0xc92a2a, { roughness: 0.6 }));
    const paperMat = attrMat(0xffd9a0, { emissive: 0xff9f43, emissiveIntensity: 0.9 });
    for (const s of [-1, 1]) {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), paperMat);
      lantern.scale.y = 0.8;
      lantern.position.set(s * 2.2, 3.55, 0.35);
      gate.add(lantern);
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.55, 10), attrMat(0x9a6a3f, { roughness: 0.85 }));
      planter.position.set(s * 2.9, 0.28, 0.8);
      planter.castShadow = true;
      gate.add(planter);
      const bushTop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), attrMat(0x3ba348, { roughness: 0.9, flatShading: true }));
      bushTop.position.set(s * 2.9, 0.95, 0.8);
      bushTop.castShadow = true;
      gate.add(bushTop);
    }
  }
  // Weather Tower gate + windsock
  {
    const gate = makeZoneGate(55, 50, 2.6, "WEATHER TOWER", "#12333d", "#a5e8ff", attrMat(0x868e96, { metalness: 0.5, roughness: 0.45 }));
    const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 7), attrMat(0x868e96, { metalness: 0.5 }));
    sockPole.position.set(3.1, 1.8, 0.6);
    gate.add(sockPole);
    const sockCols = [0xff7b24, 0xf8f9fa, 0xff7b24];
    sockCols.forEach((col, i) => {
      const seg = new THREE.Mesh(new THREE.ConeGeometry(0.3 - i * 0.07, 0.65, 10), attrMat(col, { roughness: 0.7 }));
      seg.rotation.z = Math.PI / 2 + (i === 1 ? 0.12 : i === 2 ? 0.24 : 0);
      seg.position.set(3.1 + 0.35 + i * 0.62, 3.55 - i * 0.1, 0.6);
      gate.add(seg);
    });
  }

  const stepAttractions3 = (dt, t) => {
    windmillBlades.rotation.z -= dt * 0.75;
    ferrisAngle = (ferrisAngle + dt * 0.14) % (Math.PI * 2);
    ferrisWheel.rotation.z = ferrisAngle;
    for (const gp of ferrisGondolas) gp.rotation.z = -ferrisAngle;
    lighthouseBeamGroup.rotation.y += dt * 0.45;
    const lhNight = TIME_OF_DAY_PRESETS[currentTimeOfDay]?.nightMix ?? 0.42;
    for (const bm of lighthouseBeamMats) bm.opacity = lhNight * 0.16;
    if (lighthouseLampMat) lighthouseLampMat.emissiveIntensity = 0.35 + lhNight * 1.7;
    const sailOnLoop = (boat, u, phase) => {
      const ft = u * sailPoints.length;
      const i0 = Math.floor(ft) % sailPoints.length;
      const i1 = (i0 + 1) % sailPoints.length;
      const fr = ft - Math.floor(ft);
      const [ax, az] = sailPoints[i0];
      const [bx, bz] = sailPoints[i1];
      const sx = ax + (bx - ax) * fr;
      const sz = az + (bz - az) * fr;
      boat.position.set(sx, 0.12 + Math.sin(t * 0.9 + sx * 0.05 + phase) * 0.14, sz);
      boat.rotation.y = Math.atan2(-(bz - az), bx - ax);
      boat.rotation.z = Math.sin(t * 0.7 + sz * 0.04 + phase) * 0.045;
    };
    const u = (t * 0.007 + 0.561) % 1;
    sailOnLoop(sailboat, u, 0);
    sailOnLoop(sailboat2, (t * 0.0035 + 0.5) % 1, 2.4);
    // Throttled telemetry for HUD/tests: sailboat positions "x,z|x,z"
    stepAttractions3._n = (stepAttractions3._n || 0) + 1;
    if (stepAttractions3._n % 45 === 0) {
      const hudEl = document.getElementById("obby-hud");
      if (hudEl) {
        hudEl.dataset.sailboat = `${Math.round(sailboat.position.x)},${Math.round(sailboat.position.z)}|${Math.round(sailboat2.position.x)},${Math.round(sailboat2.position.z)}`;
      }
    }
    // Rental boat bobs at its mooring by the pier end
    const [hrx, hrz] = rentalBoat.userData.home;
    rentalBoat.position.y = 0.1 + Math.sin(t * 1.15) * 0.13;
    rentalBoat.rotation.z = Math.sin(t * 0.85) * 0.05;
    rentalBoat.rotation.y = pierYaw + Math.PI / 2 + 0.18 + Math.sin(t * 0.3) * 0.03;
    rentalBoat2.position.y = 0.1 + Math.sin(t * 1.05 + 2.1) * 0.13;
    rentalBoat2.rotation.z = Math.sin(t * 0.78 + 1.3) * 0.05;
    rentalBoat2.rotation.y = westYaw - Math.PI / 2 - 0.15 + Math.sin(t * 0.26 + 1.0) * 0.03;
    void hrx;
    void hrz;
  };

  // --- Night sky: starfield + moon that fade in with the time-of-day nightMix ---
  const STARFIELD_N = 700;
  const starfieldPos = new Float32Array(STARFIELD_N * 3);
  for (let i = 0; i < STARFIELD_N; i++) {
    const az = Math.random() * Math.PI * 2;
    const el = Math.asin(0.06 + Math.random() * 0.94);
    starfieldPos[i * 3] = Math.cos(el) * Math.cos(az) * 400;
    starfieldPos[i * 3 + 1] = Math.sin(el) * 400;
    starfieldPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * 400;
  }
  const starfieldGeo = new THREE.BufferGeometry();
  starfieldGeo.setAttribute("position", new THREE.BufferAttribute(starfieldPos, 3));
  const starfieldMat = new THREE.PointsMaterial({
    color: 0xdceaff,
    size: 1.7,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const starfield = new THREE.Points(starfieldGeo, starfieldMat);
  starfield.frustumCulled = false;
  attractionsGroup.add(starfield);
  const moonGroup = new THREE.Group();
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7ff,
    transparent: true,
    opacity: 0,
    fog: false,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 32), moonMat);
  moonGroup.add(moonDisc);
  const moonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xbfd4ff,
    transparent: true,
    opacity: 0,
    fog: false,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(31, 32), moonGlowMat);
  moonGlow.position.z = -0.6;
  moonGroup.add(moonGlow);
  attractionsGroup.add(moonGroup);
  const MOON_DIR = new THREE.Vector3(-56, 52, -64).normalize();
  let nightSkyTick = 0;
  // Meteors: occasional additive streaks across the night dome
  const meteorGroup = new THREE.Group();
  attractionsGroup.add(meteorGroup);
  const METEOR_TRAIL = 12;
  const meteorHeadPos = new Float32Array(3 * 3);
  const meteorHeadCol = new Float32Array(3 * 3);
  const meteorHeadGeo = new THREE.BufferGeometry();
  meteorHeadGeo.setAttribute("position", new THREE.BufferAttribute(meteorHeadPos, 3).setUsage(THREE.DynamicDrawUsage));
  meteorHeadGeo.setAttribute("color", new THREE.BufferAttribute(meteorHeadCol, 3).setUsage(THREE.DynamicDrawUsage));
  const meteorHeads = new THREE.Points(
    meteorHeadGeo,
    new THREE.PointsMaterial({
      size: 9,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  meteorHeads.frustumCulled = false;
  meteorGroup.add(meteorHeads);
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 64;
  const glowCtx = glowCanvas.getContext("2d");
  const glowGrad = glowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glowGrad.addColorStop(0, "rgba(255,255,255,1)");
  glowGrad.addColorStop(0.35, "rgba(190,215,255,0.55)");
  glowGrad.addColorStop(1, "rgba(160,190,255,0)");
  glowCtx.fillStyle = glowGrad;
  glowCtx.fillRect(0, 0, 64, 64);
  const meteorGlowTex = new THREE.CanvasTexture(glowCanvas);
  const meteors = [];
  for (let i = 0; i < 3; i++) {
    const trailPos = new Float32Array(METEOR_TRAIL * 3);
    const trailCol = new Float32Array(METEOR_TRAIL * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
    trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    line.frustumCulled = false;
    line.visible = false;
    meteorGroup.add(line);
    const sprMat = new THREE.SpriteMaterial({
      map: meteorGlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const spr = new THREE.Sprite(sprMat);
    spr.scale.setScalar(17);
    spr.visible = false;
    meteorGroup.add(spr);
    meteors.push({
      active: false,
      life: 0,
      maxLife: 1,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      hist: [],
      line,
      trailPos,
      trailCol,
      trailGeo,
      spr,
      sprMat,
    });
  }
  let meteorTimer = 1.2;
  const spawnMeteor = (m) => {
    // Bias spawns toward where the player is looking so stargazers see them
    const fwdAz = Math.atan2(-Math.cos(fp.yaw), -Math.sin(fp.yaw));
    const az = fwdAz + (Math.random() - 0.5) * 1.7;
    const el = 0.42 + Math.random() * 0.3;
    const r = 385;
    m.pos.set(Math.cos(el) * Math.cos(az) * r, Math.sin(el) * r, Math.cos(el) * Math.sin(az) * r);
    const dirSign = Math.random() < 0.5 ? 1 : -1;
    m.vel
      .set(-Math.sin(az) * dirSign, -0.5, Math.cos(az) * dirSign)
      .normalize()
      .multiplyScalar(115 + Math.random() * 45);
    m.maxLife = 3.2 + Math.random() * 1.2;
    m.life = m.maxLife;
    m.hist.length = 0;
    m.active = true;
    m.line.visible = true;
    m.spr.visible = true;
  };
  const stepNightSky = (dt, t) => {
    const nightMix = TIME_OF_DAY_PRESETS[currentTimeOfDay]?.nightMix ?? 0.42;
    starfield.position.set(fp.x, 0, fp.z);
    starfieldMat.opacity = nightMix * (0.82 + 0.18 * Math.sin(t * 1.7));
    starfield.visible = nightMix > 0.03;
    moonGroup.position.set(fp.x + MOON_DIR.x * 400, MOON_DIR.y * 400, fp.z + MOON_DIR.z * 400);
    moonGroup.lookAt(fp.x, 0, fp.z);
    moonMat.opacity = nightMix * 0.95;
    moonGlowMat.opacity = nightMix * 0.22;
    moonGroup.visible = nightMix > 0.03;
    nightSkyTick = (nightSkyTick + 1) % 30;
    if (nightSkyTick === 0) {
      const hudEl = document.getElementById("obby-hud");
      if (hudEl) {
        hudEl.dataset.nightMix = nightMix.toFixed(2);
        hudEl.dataset.meteor = String(meteors.filter((m) => m.active).length);
        const act = meteors.find((m) => m.active);
        hudEl.dataset.meteorAz = act
          ? String(Math.round((((Math.atan2(act.pos.z, act.pos.x) * 180) / Math.PI) % 360 + 360) % 360))
          : "";
      }
    }
    // Meteor streaks (only when the sky is dark enough)
    meteorGroup.position.set(fp.x, 0, fp.z);
    meteorTimer -= dt;
    if (nightMix > 0.45 && meteorTimer <= 0) {
      const free = meteors.find((mm) => !mm.active);
      if (free) spawnMeteor(free);
      meteorTimer = 5 + Math.random() * 13;
    }
    let headsDirty = false;
    meteors.forEach((m, mi) => {
      if (!m.active) {
        meteorHeadPos[mi * 3 + 1] = -999;
        return;
      }
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        m.line.visible = false;
        m.spr.visible = false;
        meteorHeadPos[mi * 3 + 1] = -999;
        headsDirty = true;
        return;
      }
      m.pos.addScaledVector(m.vel, dt);
      m.hist.push(m.pos.x, m.pos.y, m.pos.z);
      while (m.hist.length > METEOR_TRAIL * 3) m.hist.splice(0, 3);
      const age = m.maxLife - m.life;
      const fade = Math.max(0, Math.min(1, Math.min(age / 0.25, m.life / 0.5)));
      const n = Math.min(METEOR_TRAIL, Math.floor(m.hist.length / 3));
      for (let i = 0; i < METEOR_TRAIL; i++) {
        const hi = Math.max(0, n - 1 - i);
        m.trailPos[i * 3] = m.hist[hi * 3] ?? m.pos.x;
        m.trailPos[i * 3 + 1] = m.hist[hi * 3 + 1] ?? m.pos.y;
        m.trailPos[i * 3 + 2] = m.hist[hi * 3 + 2] ?? m.pos.z;
        const b = fade * (1 - (i / METEOR_TRAIL) * 0.82);
        m.trailCol[i * 3] = 1.25 * b;
        m.trailCol[i * 3 + 1] = 1.4 * b;
        m.trailCol[i * 3 + 2] = 1.65 * b;
      }
      m.trailGeo.attributes.position.needsUpdate = true;
      m.trailGeo.attributes.color.needsUpdate = true;
      meteorHeadPos[mi * 3] = m.pos.x;
      meteorHeadPos[mi * 3 + 1] = m.pos.y;
      meteorHeadPos[mi * 3 + 2] = m.pos.z;
      meteorHeadCol[mi * 3] = 1.2 * fade;
      meteorHeadCol[mi * 3 + 1] = 1.3 * fade;
      meteorHeadCol[mi * 3 + 2] = 1.5 * fade;
      m.spr.position.copy(m.pos);
      m.sprMat.opacity = fade * 0.9;
      headsDirty = true;
    });
    if (headsDirty) {
      meteorHeadGeo.attributes.position.needsUpdate = true;
      meteorHeadGeo.attributes.color.needsUpdate = true;
    }
  };

  // --- More life: fireflies, photo frames, beach treasure digs ---
  const FLY_N = 110;
  const flyPos = new Float32Array(FLY_N * 3);
  const flyAnchors = [];
  for (let i = 0; i < FLY_N; i++) {
    const a = (i * 2.399963) % (Math.PI * 2);
    const rr = 26 + ((i * 41) % 95);
    const fx = Math.cos(a) * rr;
    const fz = Math.sin(a) * rr;
    flyAnchors.push({ x: fx, z: fz, y: getIslandGroundHeight(fx, fz), phase: i * 1.71 });
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  const fireflies = new THREE.Points(
    flyGeo,
    new THREE.PointsMaterial({
      color: 0xd9f99d,
      size: 0.11,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  fireflies.frustumCulled = false;
  attractionsGroup.add(fireflies);

  const makePhotoFrame = (fx, fz, ry, accentCol) => {
    const g = new THREE.Group();
    const gy = getIslandGroundHeight(fx, fz);
    g.position.set(fx, gy, fz);
    g.rotation.y = ry;
    const frameMat = attrMat(accentCol, { roughness: 0.5 });
    const postGeo = new THREE.BoxGeometry(0.28, 2.7, 0.28);
    for (const sx of [-1.35, 1.35]) {
      const post = new THREE.Mesh(postGeo, frameMat);
      post.position.set(sx, 1.35, 0);
      post.castShadow = true;
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.42, 0.3), frameMat);
    beam.position.y = 2.72;
    beam.castShadow = true;
    g.add(beam);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.3, 0.34),
      attrMat(0xf8f9fa, { emissive: 0xffffff, emissiveIntensity: 0.35 }),
    );
    sign.position.y = 2.72;
    g.add(sign);
    const stepTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 1.1), woodMat);
    stepTop.position.set(0, 0.11, 0.35);
    stepTop.receiveShadow = true;
    g.add(stepTop);
    attractionsGroup.add(g);
    return g;
  };
  makePhotoFrame(pierEndPos[0] - pierDir[0] * 1.2, pierEndPos[1] - pierDir[1] * 1.2, pierYaw, 0xef476f);
  makePhotoFrame(CAMP[0] + 3.2, CAMP[1] + 2.6, Math.atan2(CAMP[0] - (CAMP[0] + 3.2), CAMP[1] - (CAMP[1] + 2.6)), 0x118ab2);
  makePhotoFrame(74, 35, Math.atan2(pierDir[0], pierDir[1]), 0x06d6a0);

  const DIG_LOOT = [
    ["a pirate coin", 15],
    ["a message in a bottle", 8],
    ["a shiny shell", 5],
    ["an ancient doubloon", 30],
    ["a sun-bleached old key", 12],
    ["a very old boot", 2],
  ];
  const makeDigSpot = (dx2, dz2) => {
    const g = new THREE.Group();
    const gy = getIslandGroundHeight(dx2, dz2);
    g.position.set(dx2, gy, dz2);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), attrMat(0xd6b656, { roughness: 1 }));
    mound.scale.y = 0.38;
    mound.position.y = 0.05;
    mound.receiveShadow = true;
    g.add(mound);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 7), darkWoodMat);
    handle.position.set(0.42, 0.62, 0.1);
    handle.rotation.z = -0.6;
    handle.castShadow = true;
    g.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.06), steelMat);
    blade.position.set(0.72, 0.28, 0.1);
    blade.rotation.z = -0.6;
    g.add(blade);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), starMat);
    spark.position.y = 1.15;
    spark.userData.isSpark = true;
    g.add(spark);
    g.userData.mound = mound;
    attractionsGroup.add(g);
    return g;
  };
  const digSpots = [
    [62, 34],
    [76, 48],
    [58, 44],
    [84, 38],
    [70, 26],
  ].map(([dx2, dz2]) => ({ x: dx2, z: dz2, group: makeDigSpot(dx2, dz2), acc: 0, active: true, respawnT: 0 }));
  const randomDigSpot = () => {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 7 + Math.random() * 20;
      const sx = 68 + Math.cos(a) * r;
      const sz = 41 + Math.sin(a) * r;
      if (getIslandGroundHeight(sx, sz) < -0.4) continue;
      return [sx, sz];
    }
    return [62, 34];
  };
  const stepAttractions2 = (dt, t, px, pz) => {
    // Fireflies drift in lazy loops over the meadow
    for (let i = 0; i < FLY_N; i++) {
      const fh = flyAnchors[i];
      flyPos[i * 3] = fh.x + Math.sin(t * 0.37 + fh.phase) * 3.4 + Math.sin(t * 1.6 + fh.phase * 2) * 0.7;
      flyPos[i * 3 + 1] = fh.y + 0.9 + Math.sin(t * 0.9 + fh.phase * 3) * 0.55;
      flyPos[i * 3 + 2] = fh.z + Math.cos(t * 0.31 + fh.phase) * 3.4 + Math.cos(t * 1.4 + fh.phase) * 0.7;
    }
    flyGeo.attributes.position.needsUpdate = true;
    // Photo-frame sparkle markers inside frames spin slowly (subtle life cue)
    // Beach treasure: stand and dig for 3s
    for (const ds of digSpots) {
      if (!ds.active) {
        ds.respawnT -= dt;
        if (ds.respawnT <= 0) {
          const [sx, sz] = randomDigSpot();
          ds.x = sx;
          ds.z = sz;
          ds.group.position.set(sx, getIslandGroundHeight(sx, sz), sz);
          ds.group.visible = true;
          ds.acc = 0;
          ds.active = true;
        }
        continue;
      }
      const spark = ds.group.children.find((c) => c.userData.isSpark);
      if (spark) {
        spark.rotation.y += dt * 3;
        spark.position.y = 1.15 + Math.sin(t * 2.4 + ds.x) * 0.12;
      }
      const d = Math.hypot(px - ds.x, pz - ds.z);
      if (d < 2.3) {
        ds.acc += dt;
        const mound = ds.group.userData.mound;
        if (mound) mound.scale.y = 0.38 * Math.max(0.25, 1 - ds.acc / 6);
        if (ds.acc >= 3) {
          ds.active = false;
          ds.group.visible = false;
          ds.respawnT = 75 + Math.random() * 40;
          const [loot, coins] = DIG_LOOT[(Math.random() * DIG_LOOT.length) | 0];
          burstConfetti(ds.x, getIslandGroundHeight(ds.x, ds.z) + 1.4, ds.z);
          callbacks?.onGameEvent?.(`🏴‍☠️ You dug up ${loot}! (+${coins} coins)`);
        }
      } else {
        ds.acc = Math.max(0, ds.acc - dt * 1.5);
        const mound = ds.group.userData.mound;
        if (mound) mound.scale.y = 0.38 * Math.max(0.25, 1 - ds.acc / 6);
      }
    }
  };

  // Shared voxel prototypes for the 6 path styles
  const flagstoneProtos = [0, 1, 2].map((variant) => {
    const fv = new Vox(410 + variant * 17);
    const cMain = variant === 0 ? "limestone" : variant === 1 ? "path" : "cream";
    const cEdge = variant === 1 ? "path2" : "concrete";
    fv.box(-2, 0, -2, 2, 1, 2, cMain);
    fv.put(-2, 0, -2, cEdge);
    fv.put(1, 0, 1, cEdge);
    return buildVoxelMesh(fv, { scale: 0.21, castShadow: false, depthLayer: 1 });
  });

  const dirtPebbleProtos = [0, 1, 2].map((variant) => {
    const pv = new Vox(450 + variant * 13);
    pv.box(-1, 0, -1, 1, 1, 1, variant === 0 ? "stone" : variant === 1 ? "path2" : "moss");
    if (variant === 0) pv.put(1, 0, 0, "concrete2");
    return buildVoxelMesh(pv, { scale: 0.16, castShadow: false, depthLayer: 1 });
  });

  const cobbleProtos = [0, 1, 2].map((variant) => {
    const cv = new Vox(490 + variant * 19);
    const cA = variant === 0 ? "limestone" : variant === 1 ? "path" : "cream";
    const cB = variant === 0 ? "concrete" : variant === 1 ? "path2" : "stone";
    cv.box(-2, 0, -2, 0, 1, 0, cA);
    cv.box(1, 0, -1, 3, 1, 1, cB);
    cv.box(-1, 0, 1, 1, 1, 2, cB);
    return buildVoxelMesh(cv, { scale: 0.17, castShadow: false, depthLayer: 2 });
  });

  const boardwalkPlankProtos = [0, 1].map((variant) => {
    const bv = new Vox(530 + variant * 11);
    const plankCol = variant === 0 ? "oak" : "woodLight";
    bv.box(-4, 1, -1, 4, 2, 2, plankCol);
    bv.box(-4, 0, -1, -3, 1, 2, "woodDark");
    bv.box(3, 0, -1, 4, 1, 2, "woodDark");
    return buildVoxelMesh(bv, { scale: 0.19, castShadow: true, depthLayer: 2 });
  });

  const volcanicStepProtos = [0, 1].map((variant) => {
    const vv = new Vox(570 + variant * 17);
    vv.box(-2, 0, -2, 2, 1, 2, "basalt");
    vv.put(variant === 0 ? -2 : 1, 0, 0, "ash");
    vv.put(0, 0, variant === 0 ? 1 : -1, "lava", 1.15);
    return buildVoxelMesh(vv, { scale: 0.2, castShadow: false, depthLayer: 2 });
  });

  const cottageBorderProtos = [0, 1, 2].map((variant) => {
    const gv = new Vox(610 + variant * 15);
    const stoneCol = variant === 0 ? "limestone" : variant === 1 ? "path" : "stone";
    gv.box(-2, 0, -1, 1, 1, 1, stoneCol);
    gv.put(1, 0, 0, variant === 1 ? "cream" : "concrete");
    if (variant === 2) {
      gv.put(-1, 1, 0, "leaf");
      gv.put(0, 1, 0, "#f6d55c");
    }
    return buildVoxelMesh(gv, { scale: 0.16, castShadow: false, depthLayer: 1 });
  });

  const pathsGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const creationsGroup = new THREE.Group();
  const villagersGroup = new THREE.Group();
  scene.add(pathsGroup, propsGroup, creationsGroup, villagersGroup);

  let localAppearance = loadSavedAppearance();
  const localAvatarRig = buildCharacterAvatarRig(localAppearance, {
    isLocalPlayer: true,
    castShadow: true,
  });
  localAvatarRig.root.visible = !ogMode;
  scene.add(localAvatarRig.root);
  let waveTimer = 0;

  const remotePlayers = new RemotePlayerManager();
  remotePlayers.group.visible = !ogMode;
  scene.add(remotePlayers.group);

  let interiorSystem = null;
  let activeInteractionTarget = null;
  let lastInteractionPromptKey = "";
  let hasWalkedOnce = false;
  let lastExitCamTarget = null;

  // Unit-radius Highlight Halo (scaled dynamically to match tiny vs colossal creation footprints!)
  const haloGeo = new THREE.RingGeometry(0.92, 1.06, 64);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfff7c2,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const selectionHalo = new THREE.Mesh(haloGeo, haloMat);
  selectionHalo.position.y = 0.122;
  selectionHalo.visible = false;
  scene.add(selectionHalo);

  const plotMarker = buildPlotMarkerGroup();
  scene.add(plotMarker.group);

  let spotState = { mode: "hidden", x: 16, z: 10 };
  let previewPlotRadius = 3.3;
  let liveFeedsById = {};

  const creationEntities = new Map();
  const villagerAgents = new Map();
  let currentWorld = null;
  let highlightedId = null;
  let ogSettledFrames = 0;

  const HOME_TX = 0;
  const HOME_TZ = -2;
  const HOME_AZ = 0.62;
  const HOME_EL = 0.66;
  const MIN_EL = 0.135;
  const MAX_EL = 1.24;

  function getHomeZoom() {
    const w = canvas.clientWidth || window.innerWidth || 1280;
    const h = Math.max(1, canvas.clientHeight || window.innerHeight || 800);
    return w / h < 0.78 ? 0.82 : 1.02;
  }

  function getBaseFpFov() {
    const w = canvas.clientWidth || window.innerWidth || 1280;
    const h = Math.max(1, canvas.clientHeight || window.innerHeight || 800);
    return w / h < 0.8 ? 72 : 62;
  }

  function smootherstep01(raw) {
    const u = Math.max(0, Math.min(1, raw));
    return u * u * u * (u * (u * 6 - 15) + 10);
  }

  function wrapPi(rad) {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lowAngleTargetY(el) {
    return el < 0.32 ? (0.32 - el) * 14.0 : 0;
  }

  const prefersReducedMotion = Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
  );
  const runIntroOnBoot = !ogMode && !prefersReducedMotion;
  const initialHomeZoom = getHomeZoom();

  const sessionSpawnAng = Math.random() * Math.PI * 2;
  const sessionSpawnRad = 1.4 + Math.random() * 2.4;
  const [initialSpawnX, initialSpawnZ] = clampPointToIsland(
    10.6 + Math.cos(sessionSpawnAng) * sessionSpawnRad,
    -0.6 + Math.sin(sessionSpawnAng) * sessionSpawnRad,
    4.0,
  );
  // Face the open plaza to the south instead of the signboard/crate stacks
  // to the north — walking straight ahead at spawn used to hit clutter.
  const initialSpawnYaw = Math.atan2(-(1.5 - initialSpawnX), -(14.0 - initialSpawnZ));

  const introSweep = {
    active: runIntroOnBoot,
    elapsed: 0,
    holdSec: 0.55,
    panDurSec: 1.9,
    orbitDurSec: 3.7,
    walkDurSec: 2.05,
    fromTx: CITY_SIGN_POS[0],
    fromTy: 2.38,
    fromTz: CITY_SIGN_POS[1],
    fromZoom: 2.95,
    fromAz: HOME_AZ - 0.12,
    fromEl: 0.155,
    firedPan: false,
    firedOrbit: false,
    firedWalk: false,
    usingFpCam: false,
    walkX: initialSpawnX,
    walkZ: initialSpawnZ,
    walkYaw: initialSpawnYaw,
    walkPitch: -0.26,
  };

  const cam = {
    tx: runIntroOnBoot ? introSweep.fromTx : HOME_TX,
    ty: runIntroOnBoot ? introSweep.fromTy : 0,
    tz: runIntroOnBoot ? introSweep.fromTz : HOME_TZ,
    goalTx: HOME_TX,
    goalTy: 0,
    goalTz: HOME_TZ,
    zoom: runIntroOnBoot ? introSweep.fromZoom : initialHomeZoom,
    goalZoom: initialHomeZoom,
    az: runIntroOnBoot ? introSweep.fromAz : HOME_AZ,
    goalAz: HOME_AZ,
    el: runIntroOnBoot ? introSweep.fromEl : HOME_EL,
    goalEl: HOME_EL,
  };

  function cancelIntroSweep(requestedMode = null) {
    if (!introSweep.active) return;
    const wasFpSwoop = introSweep.usingFpCam;
    introSweep.active = false;
    introSweep.usingFpCam = false;
    fpCamera.fov = getBaseFpFov();
    fpCamera.near = 0.14;
    fpCamera.far = 820;
    fpCamera.updateProjectionMatrix();

    if (wasFpSwoop) {
      if (requestedMode === "pan" || requestedMode === "orbit") {
        skyDome.visible = false;
        syncComposerCamera(camera);
        cam.az = cam.goalAz = HOME_AZ;
        cam.el = cam.goalEl = HOME_EL;
        cam.tx = cam.goalTx = HOME_TX;
        cam.ty = cam.goalTy = 0;
        cam.tz = cam.goalTz = HOME_TZ;
        cam.zoom = cam.goalZoom = getHomeZoom();
      } else {
        const [rx, rz] = resolveWalkPosition(introSweep.walkX, introSweep.walkZ);
        fp.x = rx;
        fp.z = rz;
        const gY = getIslandGroundHeight(rx, rz);
        fp.feetY = gY;
        fp.y = gY + FP_EYE_HEIGHT;
        fp.yaw = fp.goalYaw = introSweep.walkYaw;
        fp.charYaw = introSweep.walkYaw;
        fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
        fp.vx = 0;
        fp.vz = 0;
        fp.jumpY = 0;
        fp.jumpVy = 0;
        fp.settleT = 1;
        fp.active = true;
        hasWalkedOnce = true;
        dragMode = "walk";
        localAvatarRig.setFirstPersonMode(false);
        skyDome.visible = true;
        skyDome.position.set(fp.x, 0, fp.z);
        positionThirdPersonCamera(fp.x, gY + 1.52, fp.z, 1.0, gY, 0.016);
        syncComposerCamera(fpCamera);
        canvas.style.cursor = idleCursor();
        callbacks.onDragModeChange?.("walk");
      }
      return;
    }

    cam.az = HOME_AZ + wrapPi(cam.az - HOME_AZ);
    cam.goalTx = cam.tx;
    cam.goalTy = lowAngleTargetY(cam.el);
    cam.goalTz = cam.tz;
    cam.goalZoom = cam.zoom;
    cam.goalAz = cam.az;
    cam.goalEl = cam.el;
  }

  const CLAMP_BOUND = 185;
  function clampTarget() {
    cam.goalTx = Math.max(-CLAMP_BOUND, Math.min(CLAMP_BOUND, cam.goalTx));
    cam.goalTz = Math.max(-CLAMP_BOUND, Math.min(CLAMP_BOUND, cam.goalTz));
  }

  function isClientSpotClear(x, z, candidateRadius = previewPlotRadius) {
    const rNew = Math.max(1.3, Number(candidateRadius) || 3.3);
    if (getIslandInlandMargin(x, z) < rNew + 2.2) return false;
    if (Math.hypot(x - CITY_SIGN_POS[0], z - CITY_SIGN_POS[1]) < rNew + 2.2) return false;
    if (!currentWorld) return true;
    for (const c of currentWorld.creations || []) {
      if (c.category === "aircraft" || c.behavior?.type === "fly_circle") continue;
      if (c.category === "watercraft" || c.behavior?.type === "water_float") continue;
      const otherR = getCreationFootprintRadius(
        c.scaleClass,
        c.blueprint?.stats?.footprintX ?? 14,
        c.blueprint?.stats?.footprintZ ?? 14,
      );
      if (Math.hypot(x - c.x, z - c.z) < rNew + otherR + 0.85) return false;
    }
    for (const pr of currentWorld.props || []) {
      if (pr.kind === "pond" && Math.hypot(x - pr.x, z - pr.z) < (pr.radius || 6.5) + rNew + 0.9) {
        return false;
      }
    }
    for (const p of currentWorld.paths || []) {
      if (p.kind !== "road" || !p.points) continue;
      for (let i = 0; i < p.points.length; i++) {
        const a = p.points[i];
        const b = p.points[(i + 1) % p.points.length];
        if (!p.closed && i === p.points.length - 1) break;
        if (distToSeg2D(x, z, a[0], a[1], b[0], b[1]) < rNew + 2.15) return false;
      }
    }
    return true;
  }

  function snapToClearMeadowSpot(rawX, rawZ, candidateRadius = previewPlotRadius) {
    const rNew = Math.max(1.3, Number(candidateRadius) || 3.3);
    const [cx, cz] = clampPointToIsland(rawX, rawZ, rNew + 2.6);
    if (isClientSpotClear(cx, cz, candidateRadius)) {
      return [Number(cx.toFixed(1)), Number(cz.toFixed(1))];
    }
    const baseAng = Math.atan2(cz, cx);
    for (let r = 2.5; r <= 78; r += 2.6) {
      for (let k = 0; k < 20; k++) {
        const ang = baseAng + (k / 20) * Math.PI * 2;
        const tx = cx + Math.cos(ang) * r;
        const tz = cz + Math.sin(ang) * r;
        if (isClientSpotClear(tx, tz, candidateRadius)) {
          return [Number(tx.toFixed(1)), Number(tz.toFixed(1))];
        }
      }
    }
    return [Number(cx.toFixed(1)), Number(cz.toFixed(1))];
  }

  function setPreviewPrompt(promptText) {
    const nextR = estimatePreviewPlotRadius(promptText);
    previewPlotRadius = nextR;
    plotMarker.setPlotRadius(nextR);
    if (spotState.mode === "staked" || spotState.mode === "picking") {
      if (!isClientSpotClear(spotState.x, spotState.z, nextR)) {
        const [sx, sz] = snapToClearMeadowSpot(spotState.x, spotState.z, nextR);
        spotState.x = sx;
        spotState.z = sz;
        plotMarker.group.position.set(sx, 0, sz);
        callbacks.onAutoNudgeSpot?.(sx, sz);
      }
    }
  }

  let sceneListsDirty = true;
  let cachedAllEntities = [];
  let cachedVehicles = [];
  let cachedBuildings = [];
  let cachedCreatures = [];
  let cachedNonHumanoidTargets = [];
  let cachedInteractiveEntities = [];
  let cachedPonds = [];
  let cachedVillagers = [];
  let cachedVillagerObstacles = [{ ent: null, x: CITY_SIGN_POS[0], z: CITY_SIGN_POS[1], r: 2.9 }];

  function markSceneListsDirty() {
    sceneListsDirty = true;
  }

  function rebuildSceneListsIfNeeded() {
    if (!sceneListsDirty) return;
    sceneListsDirty = false;
    cachedAllEntities = Array.from(creationEntities.values());
    cachedVehicles = [];
    cachedBuildings = [];
    cachedCreatures = [];
    cachedNonHumanoidTargets = [];
    cachedInteractiveEntities = [];
    cachedVillagerObstacles = [{ ent: null, x: CITY_SIGN_POS[0], z: CITY_SIGN_POS[1], r: 2.9 }];

    for (const ent of cachedAllEntities) {
      if (ent.interactive?.hitMeshes?.length) {
        cachedInteractiveEntities.push(ent);
      }
      if (ent.data.behavior?.type === "vehicle_route") {
        cachedVehicles.push(ent);
      } else if (ent.data.category === "creature") {
        cachedCreatures.push(ent);
        cachedNonHumanoidTargets.push(ent);
      } else if (ent.data.behavior?.type === "fly_circle") {
        cachedNonHumanoidTargets.push(ent);
      } else if (ent.data.category === "building" || ent.data.behavior?.type === "landmark") {
        cachedBuildings.push(ent);
        cachedVillagerObstacles.push({
          ent,
          x: ent.x,
          z: ent.z,
          r: (ent.footprintRadius || 3.8) + 0.8,
        });
      }
    }

    cachedPonds = (currentWorld?.props || []).filter((p) => p.kind === "pond");
    cachedVillagers = Array.from(villagerAgents.values());
  }

  const raycaster = new THREE.Raycaster();
  const interactiveRaycaster = new THREE.Raycaster();
  interactiveRaycaster.layers.set(INTERACTIVE_HIT_LAYER);
  let hoveredInteractiveEnt = null;
  let pendingHover = null;
  const groundPlaneMath = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmpHit = new THREE.Vector3();

  function clearInteractiveHover() {
    pendingHover = null;
    if (hoveredInteractiveEnt) {
      hoveredInteractiveEnt.interactive?.setHovered?.(null);
      hoveredInteractiveEnt = null;
    }
  }

  function pickInteractiveAt(clientX, clientY) {
    if (fp.active && interiorSystem?.isInside?.()) return null;
    rebuildSceneListsIfNeeded();
    if (cachedInteractiveEntities.length === 0) return null;

    const hitTargets = [];
    for (const ent of cachedInteractiveEntities) {
      if (fp.active) {
        const maxD = 44 + (ent.footprintRadius || 4.0);
        const dx = ent.x - fp.x;
        const dz = ent.z - fp.z;
        if (dx * dx + dz * dz > maxD * maxD) continue;
      }
      for (const m of ent.interactive.hitMeshes) {
        hitTargets.push(m);
      }
    }
    if (hitTargets.length === 0) return null;

    const rect = canvas.getBoundingClientRect();
    const locked = fp.active && document.pointerLockElement === canvas;
    const ndcX = locked ? 0 : ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = locked ? 0 : -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    interactiveRaycaster.setFromCamera({ x: ndcX, y: ndcY }, fp.active ? fpCamera : camera);
    interactiveRaycaster.far = fp.active ? 42 : 620;
    const hits = interactiveRaycaster.intersectObjects(hitTargets, false);
    if (!hits.length) return null;
    const top = hits[0].object;
    const cid = top.userData?.creationId;
    const ent = cid ? creationEntities.get(cid) : null;
    if (!ent || !ent.interactive) return null;
    return {
      ent,
      action: top.userData?.interactiveAction || null,
      point: hits[0].point,
    };
  }

  const FP_EYE_HEIGHT = 1.65;
  const TP_MIN_PITCH = -1.08;
  const TP_MAX_PITCH = 0.36;
  const TP_DEFAULT_PITCH = -0.26;
  const TP_MIN_DIST = 3.2;
  const TP_MAX_DIST = 12.5;
  const TP_DEFAULT_DIST = 6.2;
  const FP_MIN_PITCH = TP_MIN_PITCH;
  const FP_MAX_PITCH = TP_MAX_PITCH;
  const FP_MAX_RADIUS = 148;
  const initialSpawnFeetY = getIslandGroundHeight(initialSpawnX, initialSpawnZ);
  const fp = {
    active: false,
    x: initialSpawnX,
    y: initialSpawnFeetY + FP_EYE_HEIGHT,
    z: initialSpawnZ,
    localX: 0,
    localY: 0,
    localZ: 1.6,
    feetY: initialSpawnFeetY,
    horizSpeed: 0,
    sprinting: false,
    yaw: initialSpawnYaw,
    goalYaw: initialSpawnYaw,
    charYaw: initialSpawnYaw,
    pitch: TP_DEFAULT_PITCH,
    goalPitch: TP_DEFAULT_PITCH,
    tpDist: TP_DEFAULT_DIST,
    goalTpDist: TP_DEFAULT_DIST,
    jumpMult: 1.0,
    vx: 0,
    vz: 0,
    jumpY: 0,
    jumpVy: 0,
    coyoteTimer: 0,
    bobPhase: 0,
    settleT: 1,
    parachuting: false,
    knockState: "normal", // "normal" | "tumble" | "getup"
    knockTimer: 0,
    hitCooldown: 0,
    tumblePitch: 0,
    tumbleRoll: 0,
    spinX: 0,
    spinZ: 0,
  };

  function positionThirdPersonCamera(pivotX, pivotY, pivotZ, distScale = 1, minGroundY = -999, dt = 0.016) {
    const distDamp = 1 - Math.exp(-Math.max(0.001, dt) * 14);
    fp.tpDist += (fp.goalTpDist - fp.tpDist) * distDamp;
    // Cap camera distance inside pocket interiors so it cannot clip
    // through room walls (rooms are only ~10m across).
    const interiorCap = interiorSystem.isInside() ? 2.4 : Infinity;
    const d = Math.max(1.8, Math.min(fp.tpDist * distScale, interiorCap));
    const cosP = Math.cos(fp.pitch);
    const sinP = Math.sin(fp.pitch);
    // Over-the-shoulder aim offset: with a gun equipped the centred camera puts
    // the reticle on the avatar's own head and the weapon behind the torso.
    // Shift both camera and look target right so the crosshair sees past the
    // player and the gun sits next to the reticle.
    const shoulder =
      fp.active &&
      weaponsSystem.isGunEquipped() &&
      !interiorSystem.isInside() &&
      !gtaVehicles.isDriving() &&
      !interiorSystem.isRiding() &&
      fp.knockState === "normal"
        ? 0.3
        : 0;
    const rightX = Math.cos(fp.yaw);
    const rightZ = -Math.sin(fp.yaw);
    let camX = pivotX + Math.sin(fp.yaw) * cosP * d + rightX * shoulder;
    let camZ = pivotZ + Math.cos(fp.yaw) * cosP * d + rightZ * shoulder;
    // Camera collision pull-in: shorten the boom when a building OBB
    // blocks the segment from the player to the desired camera spot, so
    // backing against a wall (or exiting a doorway) can't bury the
    // camera inside the building mesh.
    if (!interiorSystem.isInside()) {
      const segX = camX - pivotX;
      const segZ = camZ - pivotZ;
      const segLen = Math.hypot(segX, segZ);
      if (segLen > 0.01) {
        const ux = segX / segLen;
        const uz = segZ / segLen;
        const desiredCamY = Math.max(minGroundY + 0.55, pivotY - sinP * d);
        const segObbHit = (cx, cz, yaw, halfX, halfZ) => {
          const fX = Math.sin(yaw);
          const fZ = Math.cos(yaw);
          const rX = -fZ;
          const rZ = fX;
          const pdx = pivotX - cx;
          const pdz = pivotZ - cz;
          const pr0 = pdx * rX + pdz * rZ;
          const pf0 = pdx * fX + pdz * fZ;
          if (Math.abs(pr0) > halfX + segLen + 1 || Math.abs(pf0) > halfZ + segLen + 1) return null;
          const dr = segX * rX + segZ * rZ;
          const df = segX * fX + segZ * fZ;
          const m = 0.25;
          let tmin = 0;
          let tmax = 1;
          if (Math.abs(dr) < 1e-8) {
            if (pr0 < -halfX - m || pr0 > halfX + m) return null;
          } else {
            let t1 = (-halfX - m - pr0) / dr;
            let t2 = (halfX + m - pr0) / dr;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
          }
          if (Math.abs(df) < 1e-8) {
            if (pf0 < -halfZ - m || pf0 > halfZ + m) return null;
          } else {
            let t1 = (-halfZ - m - pf0) / df;
            let t2 = (halfZ + m - pf0) / df;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
          }
          if (tmax < tmin || tmin <= 0.02 || tmin >= 1) return null;
          return tmin * segLen;
        };
        const segCircleHit = (cx, cz, r) => {
          const relX = cx - pivotX;
          const relZ = cz - pivotZ;
          const proj = relX * ux + relZ * uz;
          if (proj < 0.4 || proj > segLen) return null;
          const perpSq = relX * relX + relZ * relZ - proj * proj;
          if (perpSq >= r * r) return null;
          const hit = proj - Math.sqrt(r * r - perpSq);
          return hit > 0.4 ? hit : null;
        };
        let hitD = segLen;
        const consider = (hit) => {
          if (hit !== null && hit > 0.5 && hit < hitD) hitD = Math.max(1.1, hit - 0.3);
        };
        // Buildings (skip when the desired camera height clears the roof)
        for (let i = 0; i < cachedBuildings.length; i++) {
          const ent = cachedBuildings[i];
          if (desiredCamY > (ent.y || 0) + (ent.topY || 6) + 0.3) continue;
          if (!ent._camTightBox) ent._camTightBox = getBuildingTightBox(ent, 0.85);
          const { halfX, halfZ } = ent._camTightBox;
          consider(segObbHit(ent.x, ent.z, ent.yaw || 0, halfX, halfZ));
        }
        // Static creation props (hoop poles, crates, statues…): same OBB
        // test as buildings. Moving kinds (vehicles/creatures) are skipped.
        for (let i = 0; i < cachedAllEntities.length; i++) {
          const ent = cachedAllEntities[i];
          if (ent.data?.category !== "prop") continue;
          if (desiredCamY > (ent.y || 0) + (ent.topY ?? 4) + 0.3) continue;
          if (!ent._camTightBox) ent._camTightBox = getBuildingTightBox(ent, 0.85);
          const { halfX, halfZ } = ent._camTightBox;
          consider(segObbHit(ent.x, ent.z, ent.yaw || 0, halfX, halfZ));
        }
        // Sandbox static colliders: landmark props, weather tower, pizza place...
        const scColliders = physicsSandbox.getStaticColliders?.() || [];
        for (let i = 0; i < scColliders.length; i++) {
          const c = scColliders[i];
          if (desiredCamY > (c.maxY ?? 3) + 0.4) continue;
          if (c.type === "obb") consider(segObbHit(c.x, c.z, c.yaw || 0, c.hx, c.hz));
          else consider(segCircleHit(c.x, c.z, c.r || 0.5));
        }
        // Perimeter trees / bushes / coastal rocks (trunk circles)
        for (let i = 0; i < perimeterScenery.length; i++) {
          const sc = perimeterScenery[i];
          if (sc.blocked) continue;
          const s = sc.scale || 1;
          const topY = sc.y + (sc.isTree ? 6.2 : sc.isCoastalRock ? 1.7 : 1.3) * s;
          if (desiredCamY > topY) continue;
          consider(segCircleHit(sc.x, sc.z, (sc.isTree ? 0.55 : sc.isCoastalRock ? 1.1 : 0.7) * s));
        }
        // Obby tower platforms (steps/bridges the orbit camera can clip).
        // Use each mesh's LIVE rotation.y (converting mesh yaw to our OBB
        // convention: right axis (-cosY, sinY) must align with the mesh's
        // local +X after rotY, i.e. Y = rotY + PI; the box is symmetric so
        // the flipped forward axis is equivalent). Moving platforms also
        // expose live x/z the same way.
        const obbyPlats = obbySystem.getPlatforms?.() || [];
        for (let i = 0; i < obbyPlats.length; i++) {
          const p = obbyPlats[i];
          if (desiredCamY > p.yTop + 0.25) continue;
          const meshYaw = p.mesh?.rotation?.y || 0;
          consider(segObbHit(p.x, p.z, meshYaw + Math.PI, p.hw, p.hd));
        }
        // Stage 4 rotating sweeper beam: OBB along the beam's live angle
        // (beam local +X maps to world (cosA, -sinA) = right axis at yaw A+PI).
        const obbySweepers = obbySystem.getSweepers?.() || [];
        for (let i = 0; i < obbySweepers.length; i++) {
          const sw = obbySweepers[i];
          if (Math.abs(desiredCamY - sw.cy) > 0.55) continue;
          consider(segObbHit(sw.cx, sw.cz, sw.angle + Math.PI, sw.halfLength, sw.radius + 0.15));
        }
        // Stage 5 truss ladder tower: axis-aligned box within its Y span
        const obbyTrusses = obbySystem.getTrusses?.() || [];
        for (let i = 0; i < obbyTrusses.length; i++) {
          const tr = obbyTrusses[i];
          if (desiredCamY > tr.yMax || desiredCamY < tr.yMin) continue;
          consider(segObbHit(tr.x, tr.z, 0, tr.hw, tr.hd));
        }
        if (hitD < segLen) {
          camX = pivotX + ux * hitD;
          camZ = pivotZ + uz * hitD;
        }
      }
    }
    const rawCamY = pivotY - sinP * d;
    const camY = Math.max(minGroundY + 0.55, rawCamY);
    fpCamera.position.set(camX, camY, camZ);
    fpCamera.lookAt(pivotX + rightX * shoulder, pivotY, pivotZ + rightZ * shoulder);
    fpCamera.updateMatrixWorld();
  }

  function screenToGround(clientX, clientY) {
    if (fp.active && interiorSystem?.isInside?.()) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, fp.active ? fpCamera : camera);
    if (fp.active && raycaster.ray.direction.y >= -0.015) {
      return null;
    }
    if (raycaster.ray.intersectPlane(groundPlaneMath, tmpHit)) {
      return [tmpHit.x, tmpHit.z];
    }
    return null;
  }

  function getCitySignHoverItem() {
    const n =
      typeof currentWorld?.contributionCount === "number"
        ? currentWorld.contributionCount
        : (currentWorld?.creations || []).filter((c) => !c.isSeed && !c.isCompanion).length;
    const total = currentWorld?.creations?.length ?? 0;
    return {
      id: "__city_sign__",
      x: CITY_SIGN_POS[0],
      z: CITY_SIGN_POS[1],
      data: {
        id: "__city_sign__",
        name: "Bloxisland Sign",
        description: `Timber town signboard displaying ${n} ${n === 1 ? "contribution" : "contributions"} (${total} total builds on the island).`,
        behavior: {
          statusLine: `${n} ${n === 1 ? "contribution" : "contributions"} · ${total} creations`,
        },
      },
    };
  }

  function pickCreationAt(clientX, clientY) {
    if (fp.active && interiorSystem?.isInside?.()) return null;
    rebuildSceneListsIfNeeded();
    if (fp.active) {
      const rect = canvas.getBoundingClientRect();
      const locked = document.pointerLockElement === canvas;
      const ndcX = locked ? 0 : ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ndcY = locked ? 0 : -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, fpCamera);

      const candidates = [];
      const sdx = CITY_SIGN_POS[0] - fp.x;
      const sdz = CITY_SIGN_POS[1] - fp.z;
      if (sdx * sdx + sdz * sdz <= 78 * 78) {
        candidates.push(citySignboard.group);
      }
      const camFwdX = -Math.sin(fp.yaw);
      const camFwdZ = -Math.cos(fp.yaw);
      for (const ent of cachedAllEntities) {
        const r = (ent.footprintRadius || 3.8) + 3.5;
        const maxD = 75 + r;
        const dx = ent.x - fp.x;
        const dz = ent.z - fp.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= maxD * maxD && (d2 <= r * r || dx * camFwdX + dz * camFwdZ > -r)) {
          candidates.push(ent.group);
        }
        if (ent.secondaryVehicle) {
          const sv = ent.secondaryVehicle;
          const svDx = sv.x - fp.x;
          const svDz = sv.z - fp.z;
          const svD2 = svDx * svDx + svDz * svDz;
          if (svD2 <= 80 * 80 && (svD2 <= 25 || svDx * camFwdX + svDz * camFwdZ > -5)) {
            candidates.push(sv.group);
          }
        }
      }
      if (candidates.length === 0) return null;

      const prevFar = raycaster.far;
      raycaster.far = 75;
      const hits = raycaster.intersectObjects(candidates, true);
      raycaster.far = prevFar;
      for (const hit of hits) {
        let cur = hit.object;
        while (cur) {
          const cid = cur.userData?.creationId;
          if (cid === "__city_sign__") return getCitySignHoverItem();
          if (cid && creationEntities.has(cid)) return creationEntities.get(cid);
          cur = cur.parent;
        }
      }
      return null;
    }

    const g = screenToGround(clientX, clientY);
    if (!g) return null;

    if (Math.hypot(g[0] - CITY_SIGN_POS[0], g[1] - CITY_SIGN_POS[1]) < 3.4) {
      return getCitySignHoverItem();
    }

    let best = null;
    let bestScore = Infinity;
    for (const ent of cachedAllEntities) {
      const hitRadius = Math.max(4.4, (ent.footprintRadius || 3.5) + 1.2);
      const d = Math.hypot(ent.x - g[0], ent.z - g[1]);
      if (d < hitRadius && d < bestScore) {
        bestScore = d;
        best = ent;
      }
    }
    return best;
  }

  function updateBiomeShaderUniforms(zones) {
    const list = Array.isArray(zones) ? zones.slice(0, MAX_SHADER_ZONES) : [];
    let count = 0;
    for (let i = 0; i < MAX_SHADER_ZONES; i++) {
      const vec = grassUniforms.uZones.value[i];
      const zItem = list[i];
      if (zItem && BIOME_IDS[zItem.biome]) {
        vec.set(
          Number(zItem.x) || 0,
          Number(zItem.z) || 0,
          Math.max(4.0, Number(zItem.radius) || 9.0),
          BIOME_IDS[zItem.biome],
        );
        count++;
      } else {
        vec.set(0, 0, 0, 0);
      }
    }
    grassUniforms.uZoneCount.value = count;
  }

  function disposeStaticBatchGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop();
      ch.traverse((o) => {
        if (o.userData?.sharedProto) return;
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.userData?.sharedGeo) {
          o.geometry.dispose();
        }
      });
    }
  }

  let lastClearanceSig = "";
  let lastPerimeterVisMask = "1".repeat(perimeterScenery.length);

  function updatePerimeterTreeClearance(world) {
    const creations = world?.creations || [];
    const paths = world?.paths || [];
    let sig = `${creations.length}:${paths.length}`;
    for (let i = 0; i < creations.length; i++) {
      const c = creations[i];
      sig += `|${c.id}:${Math.round((c.x || 0) * 10)}:${Math.round((c.z || 0) * 10)}:${c.scaleClass || ""}`;
    }
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      const pts = p.points || [];
      const p0 = pts[0];
      const pN = pts[pts.length - 1];
      sig += `;${p.id}:${p.kind}:${pts.length}:${p0 ? `${p0[0]},${p0[1]}` : ""}:${pN ? `${pN[0]},${pN[1]}` : ""}`;
    }
    if (sig === lastClearanceSig) return;
    lastClearanceSig = sig;

    const sampledPaths = paths
      .filter((p) => Array.isArray(p.points) && p.points.length >= 2)
      .map((p) => {
        const vecs = p.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
        const curve = new THREE.CatmullRomCurve3(vecs, Boolean(p.closed), "centripetal", 0.5);
        const len = Math.max(3, curve.getLength());
        return {
          clearance: p.kind === "road" ? 3.8 : p.kind === "cottage_road" ? 2.75 : 2.35,
          pts: curve.getSpacedPoints(Math.min(120, Math.max(12, Math.round(len * 0.6)))),
        };
      });

    let visMask = "";
    const visibleEntries = [];
    for (const item of perimeterScenery) {
      let blocked =
        obbySystem.isPointInParkClearance(item.x, item.z) ||
        gamesSystem.isPointInAnyGameClearance(item.x, item.z);
      for (const c of creations) {
        if (c.category === "aircraft" || c.behavior?.type === "fly_circle") continue;
        const fr = getCreationFootprintRadius(
          c.scaleClass,
          c.blueprint?.stats?.footprintX ?? 14,
          c.blueprint?.stats?.footprintZ ?? 14,
        );
        if (Math.hypot(item.x - c.x, item.z - c.z) < fr + 3.0) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const sp of sampledPaths) {
          for (let i = 0; i + 1 < sp.pts.length; i++) {
            const a = sp.pts[i];
            const b = sp.pts[i + 1];
            if (distToSeg2D(item.x, item.z, a.x, a.z, b.x, b.z) < sp.clearance) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;
        }
      }
      item.blocked = blocked;
      visMask += blocked ? "0" : "1";
      if (!blocked) visibleEntries.push(item);
    }

    if (visMask !== lastPerimeterVisMask) {
      lastPerimeterVisMask = visMask;
      rebuildActivePerimeterMesh();
    }
  }

  function rebuildActivePerimeterMesh(nowMs = performance.now()) {
    const activeEntries = perimeterScenery.filter(
      (item) => !item.blocked && !(item.shatteredUntil > nowMs),
    );
    disposeStaticBatchGroup(perimeterTreesGroup);
    const merged = mergeVoxelMeshInstances(activeEntries, {
      depthLayer: 0,
      castShadow: true,
      receiveShadow: true,
    });
    if (merged) perimeterTreesGroup.add(merged);
  }

  function rebuildActiveWorldPropsMesh(nowMs = performance.now()) {
    const allProps = currentWorld?.props || [];
    const activeProps = allProps.filter((pr) => !(pr.shatteredUntil > nowMs));
    disposeStaticBatchGroup(propsGroup);
    buildBatchedWorldProps(activeProps, propsGroup);
  }

  // ---------------- 5-Second Static Prop / Tree / Signboard Shatter Debris System ----------------
  let citySignShatteredUntil = 0;
  let perimeterNeedsRestore = false;
  let worldPropsNeedRestore = false;
  const propDebrisGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  const propDebrisMatCache = new Map();
  const propDebrisBursts = [];

  function getPropDebrisMat(hex) {
    const key = String(hex || "#ffffff").toLowerCase();
    if (!propDebrisMatCache.has(key)) {
      propDebrisMatCache.set(
        key,
        new THREE.MeshStandardMaterial({ color: key, roughness: 0.5, metalness: 0.08 }),
      );
    }
    return propDebrisMatCache.get(key);
  }

  function spawnStaticShatterBurst(cx, cz, colors, impVx = 0, impVy = 5.5, impVz = 0, scale = 1.0) {
    const pieces = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(propDebrisGeo, getPropDebrisMat(colors[i % colors.length]));
      const bx = cx + ((i % 3) - 1) * 0.26 * scale;
      const by = 0.4 + ((i * 0.21) % (1.4 * scale));
      const bz = cz + (((i >> 1) % 3) - 1) * 0.26 * scale;
      m.position.set(bx, by, bz);
      m.scale.setScalar(scale);
      m.castShadow = true;
      scene.add(m);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const radial = (2.8 + Math.random() * 3.0) * scale;
      pieces.push({
        mesh: m,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        vx: impVx * 0.45 + Math.cos(ang) * radial,
        vy: Math.max(3.8, impVy * 0.7) + Math.random() * 3.2,
        vz: impVz * 0.45 + Math.sin(ang) * radial,
        wx: (Math.random() - 0.5) * 16,
        wy: (Math.random() - 0.5) * 16,
        wz: (Math.random() - 0.5) * 16,
      });
    }
    propDebrisBursts.push({ elapsed: 0, baseScale: scale, pieces });
  }

  function stepStaticShatterBursts(dt) {
    const nowMs = performance.now();
    if (citySignShatteredUntil > 0 && nowMs >= citySignShatteredUntil) {
      citySignShatteredUntil = 0;
      citySignboard.group.visible = true;
    }
    if (perimeterNeedsRestore) {
      let anyStillShattered = false;
      let anyExpired = false;
      for (const sc of perimeterScenery) {
        if (sc.shatteredUntil > 0) {
          if (nowMs >= sc.shatteredUntil) {
            sc.shatteredUntil = 0;
            anyExpired = true;
          } else {
            anyStillShattered = true;
          }
        }
      }
      if (anyExpired) rebuildActivePerimeterMesh(nowMs);
      if (!anyStillShattered) perimeterNeedsRestore = false;
    }
    if (worldPropsNeedRestore && currentWorld?.props) {
      let anyStillShattered = false;
      let anyExpired = false;
      for (const pr of currentWorld.props) {
        if (pr.shatteredUntil > 0) {
          if (nowMs >= pr.shatteredUntil) {
            pr.shatteredUntil = 0;
            anyExpired = true;
          } else {
            anyStillShattered = true;
          }
        }
      }
      if (anyExpired) rebuildActiveWorldPropsMesh(nowMs);
      if (!anyStillShattered) worldPropsNeedRestore = false;
    }

    const TOTAL = 5.0;
    const REASSEMBLE = 3.75;
    for (let b = propDebrisBursts.length - 1; b >= 0; b--) {
      const burst = propDebrisBursts[b];
      burst.elapsed += dt;
      if (burst.elapsed >= TOTAL) {
        for (const p of burst.pieces) scene.remove(p.mesh);
        propDebrisBursts.splice(b, 1);
        continue;
      }
      if (burst.elapsed < REASSEMBLE) {
        for (const p of burst.pieces) {
          p.vy -= 18.0 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.x += p.wx * dt;
          p.mesh.rotation.y += p.wy * dt;
          p.mesh.rotation.z += p.wz * dt;
          if (p.mesh.position.y < 0.14) {
            p.mesh.position.y = 0.14;
            if (p.vy < -1.2) p.vy = -p.vy * 0.44;
            else p.vy = 0;
            const fric = Math.exp(-dt * 5.0);
            p.vx *= fric;
            p.vz *= fric;
            p.wx *= fric;
            p.wy *= fric;
            p.wz *= fric;
          }
        }
      } else {
        const u = Math.min(1, (burst.elapsed - REASSEMBLE) / (TOTAL - REASSEMBLE));
        const pull = 1 - Math.exp(-dt * (6.5 + u * 14.0));
        const s = Math.max(0.05, burst.baseScale * (1 - u));
        for (const p of burst.pieces) {
          p.mesh.position.x += (p.baseX - p.mesh.position.x) * pull;
          p.mesh.position.y += (p.baseY - p.mesh.position.y) * pull;
          p.mesh.position.z += (p.baseZ - p.mesh.position.z) * pull;
          p.mesh.scale.setScalar(s);
        }
      }
    }
  }

  function smashObjectsAt(px, pz, impVx = 0, impVz = 0, speed = 7.0, reachPad = 0.65, creditPlayer = false) {
    const nowMs = performance.now();
    let smashedCount = 0;
    let hitBuilding = false;
    const impVy = 4.8 + Math.min(4.5, speed * 0.25);

    // 1. All CreationSimEntity objects (buildings, landmarks, props, flora, creatures, user builds)
    for (const ent of cachedAllEntities) {
      if (!ent || !ent.shatterParts?.length) continue;
      if (ent.shatterState?.active || ent.shatterState?.cooldown > 0) continue;
      const bType = ent.data?.behavior?.type;
      if (bType === "vehicle_route" || bType === "fly_circle") continue;

      const isBld = ent.data?.category === "building" || bType === "landmark";
      let hit = false;
      if (isBld) {
        const box = getBuildingTightBox(ent, 0.85);
        hit = Boolean(
          pushPointOutOfVehicleOBB(
            px,
            pz,
            0.45 + reachPad,
            ent.x,
            ent.z,
            ent.yaw || 0,
            box.halfX,
            box.halfZ,
          ),
        );
      } else {
        const rad = Math.min(2.6, Math.max(0.7, (ent.footprintRadius || 1.3) * 0.54)) + reachPad;
        hit = Math.hypot(px - ent.x, pz - ent.z) < rad;
      }
      if (hit) {
        const dx = ent.x - px;
        const dz = ent.z - pz;
        const d = Math.hypot(dx, dz) || 1;
        const pushVx = (dx / d) * Math.max(5.5, speed * 0.85) + impVx * 0.35;
        const pushVz = (dz / d) * Math.max(5.5, speed * 0.85) + impVz * 0.35;
        if (ent.triggerShatter(pushVx, impVy, pushVz)) {
          smashedCount++;
          if (isBld) hitBuilding = true;
          // Only player-caused shatters pay out / toast. Ambient traffic
          // (route cars, NPCs) shattering things every few seconds was
          // raining free cash on idle players and spamming the toast.
          if (creditPlayer) {
            if (ent.data?.category === "creature") {
              gta6System.recordShatter(ent.data?.name);
            } else {
              gta6System.addCash(20);
            }
            callbacks.onGameEvent?.(`Shattered ${ent.data?.name || "object"}! (Rebuilds in 5s)`);
          }
        }
      }
    }

    // 2. City Signboard
    if (citySignShatteredUntil <= nowMs && Math.hypot(px - CITY_SIGN_POS[0], pz - CITY_SIGN_POS[1]) < 2.0 + reachPad) {
      citySignShatteredUntil = nowMs + 5000;
      citySignboard.group.visible = false;
      spawnStaticShatterBurst(
        CITY_SIGN_POS[0],
        CITY_SIGN_POS[1],
        ["#c9935b", "#8f5e36", "#ffffff", "#00a2ff"],
        impVx,
        impVy,
        impVz,
        1.25,
      );
      smashedCount++;
    }

    // 3. World Street Props (benches, lamps, bus stops, signposts, flowers)
    if (currentWorld?.props) {
      let propChanged = false;
      for (const pr of currentWorld.props) {
        if (pr.kind === "pond" || pr.shatteredUntil > nowMs) continue;
        if (Math.hypot(px - pr.x, pz - pr.z) < 0.85 + reachPad) {
          pr.shatteredUntil = nowMs + 5000;
          worldPropsNeedRestore = true;
          propChanged = true;
          const cols =
            pr.kind === "lamp_post"
              ? ["#3b4048", "#ffe29a", "#59636e"]
              : pr.kind === "bench"
                ? ["#c9935b", "#8f5e36", "#3b4048"]
                : pr.kind === "flower_patch"
                  ? ["#ec8db0", "#f6d55c", "#58ad52"]
                  : ["#00a2ff", "#eef2f7", "#59636e"];
          spawnStaticShatterBurst(pr.x, pr.z, cols, impVx, impVy, impVz, 0.9);
          smashedCount++;
        }
      }
      if (propChanged) rebuildActiveWorldPropsMesh(nowMs);
    }

    // 4. Perimeter Trees, Bushes & Coastal Rocks
    let treeChanged = false;
    for (const sc of perimeterScenery) {
      if (sc.blocked || sc.shatteredUntil > nowMs) continue;
      const rad = (sc.isCoastalRock ? 0.95 : 0.65) + reachPad;
      if (Math.hypot(px - sc.x, pz - sc.z) < rad) {
        sc.shatteredUntil = nowMs + 5000;
        perimeterNeedsRestore = true;
        treeChanged = true;
        const cols = sc.isCoastalRock
          ? ["#7a7e85", "#9aa5b5", "#59636e"]
          : ["#58ad52", "#3e853b", "#8b5e3c"];
        spawnStaticShatterBurst(sc.x, sc.z, cols, impVx, impVy, impVz, sc.isBush ? 0.8 : 1.15);
        smashedCount++;
      }
    }
    if (treeChanged) rebuildActivePerimeterMesh(nowMs);

    // Crash audio only when the impact is near the player — town traffic
    // shatters things constantly across the island and shouldn't be
    // audible (or alarming) from the other side of the map.
    if (smashedCount > 0 && Math.hypot(px - fp.x, pz - fp.z) < 30) {
      audioEngine.playBlockCrash(0.85);
    }
    return { smashedCount, hitBuilding };
  }

  const sharedDashGeo = new THREE.BoxGeometry(0.22, 0.026, 1.35);
  const sharedDashMat = new THREE.MeshBasicMaterial({
    color: "#f7c93b",
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -4,
  });
  const tmpDashMatrix = new THREE.Matrix4();
  const tmpDashPos = new THREE.Vector3();
  const tmpDashQuat = new THREE.Quaternion();
  const tmpDashScale = new THREE.Vector3(1, 1, 1);
  const dashAxisY = new THREE.Vector3(0, 1, 0);
  let lastPathsPropsSig = "";

  function rebuildPathsAndProps(world) {
    const allPaths = world.paths || [];
    const allProps = world.props || [];
    let sig = `${allPaths.length}:${allProps.length}`;
    for (let i = 0; i < allPaths.length; i++) {
      const p = allPaths[i];
      sig += `|${p.id}:${p.kind}:${p.closed ? 1 : 0}:`;
      const pts = p.points || [];
      for (let j = 0; j < pts.length; j++) {
        sig += `${pts[j][0]},${pts[j][1]};`;
      }
    }
    for (let i = 0; i < allProps.length; i++) {
      const pr = allProps[i];
      sig += `|${pr.id || pr.kind}:${pr.x}:${pr.z}:${pr.yaw || 0}:${pr.radius || 0}:${pr.variant || 0}`;
    }
    if (sig === lastPathsPropsSig) return;
    lastPathsPropsSig = sig;

    disposeStaticBatchGroup(pathsGroup);
    disposeStaticBatchGroup(propsGroup);

    const ribbonBuckets = new Map();
    const pushRibbon = (polyOffset, slice) => {
      let arr = ribbonBuckets.get(polyOffset);
      if (!arr) {
        arr = [];
        ribbonBuckets.set(polyOffset, arr);
      }
      arr.push(slice);
    };
    const dashTransforms = [];
    const pathVoxLayer1NoShadow = [];
    const pathVoxLayer2NoShadow = [];
    const pathVoxLayer2PlankShadow = [];

    const roadSamples = allPaths
      .filter((rp) => rp.kind === "road" && rp.points && rp.points.length >= 2)
      .map((rp, rIdx) => {
        const rVecs = rp.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
        const rCurve = new THREE.CatmullRomCurve3(rVecs, Boolean(rp.closed), "centripetal", 0.5);
        const rLen = Math.max(4, rCurve.getLength());
        return {
          id: rp.id,
          rank: rp.id === "path-main-loop" ? 0 : rp.closed ? 1 : 2 + rIdx,
          pts: rCurve.getSpacedPoints(Math.min(180, Math.max(28, Math.round(rLen * 1.5)))),
        };
      });

    const snapRoadTJunctionEnd = (endVec, selfId) => {
      let bestCp = null;
      let bestDist = Infinity;
      for (const rc of roadSamples) {
        if (rc.id === selfId) continue;
        for (let i = 0; i < rc.pts.length - 1; i++) {
          const a = rc.pts[i];
          const b = rc.pts[i + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const l2 = dx * dx + dz * dz;
          const t =
            l2 > 1e-6
              ? Math.max(0, Math.min(1, ((endVec.x - a.x) * dx + (endVec.z - a.z) * dz) / l2))
              : 0;
          const cx = a.x + dx * t;
          const cz = a.z + dz * t;
          const d = Math.hypot(endVec.x - cx, endVec.z - cz);
          if (d < bestDist) {
            bestDist = d;
            bestCp = { x: cx, z: cz };
          }
        }
      }
      if (!bestCp || bestDist > 3.35) return null;
      return new THREE.Vector3(bestCp.x, 0, bestCp.z);
    };

    const nearOtherRoadCenter = (px, pz, selfId) => {
      for (const rc of roadSamples) {
        if (rc.id === selfId) continue;
        for (let i = 0; i < rc.pts.length; i++) {
          if (Math.hypot(px - rc.pts[i].x, pz - rc.pts[i].z) < 2.85) return true;
        }
      }
      return false;
    };

    for (let pIdx = 0; pIdx < allPaths.length; pIdx++) {
      const p = allPaths[pIdx];
      if (!p.points || p.points.length < 2) continue;
      const vecs = p.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
      let tJunctionStart = false;
      let tJunctionEnd = false;
      if (p.kind === "road" && !p.closed) {
        const extStart = snapRoadTJunctionEnd(vecs[0], p.id);
        if (extStart) {
          vecs[0] = extStart;
          tJunctionStart = true;
        }
        const extEnd = snapRoadTJunctionEnd(vecs[vecs.length - 1], p.id);
        if (extEnd) {
          vecs[vecs.length - 1] = extEnd;
          tJunctionEnd = true;
        }
      }
      const curve = new THREE.CatmullRomCurve3(vecs, Boolean(p.closed), "centripetal", 0.5);
      const len = Math.max(2.5, curve.getLength());
      const samples = Math.min(200, Math.max(28, Math.round(len * 1.45)));

      if (p.kind === "road") {
        const isPrimaryRoad = p.id === "path-main-loop" || Boolean(p.closed);
        const asphaltY = isPrimaryRoad ? 0.091 : Math.max(0.084, 0.089 - Math.min(5, pIdx) * 0.001);
        const asphaltPoly = isPrimaryRoad ? -2.3 : -2.0;
        // Crisp light-gray Roblox concrete sidewalks + dark asphalt roadway
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 2.72, 0.054, "#d4dbe4", true));
        pushRibbon(asphaltPoly, buildRibbonSliceData(curve, samples, 2.08, asphaltY, "#343944", true));

        const dashCount = Math.floor(len / 3.4);
        for (let i = 0; i < dashCount; i++) {
          const u = (i + 0.5) / dashCount;
          const distFromStart = u * len;
          const distFromEnd = (1 - u) * len;
          if ((tJunctionStart && distFromStart < 2.8) || (tJunctionEnd && distFromEnd < 2.8)) {
            continue;
          }
          const pt = curve.getPointAt(u);
          if (!isPrimaryRoad && nearOtherRoadCenter(pt.x, pt.z, p.id)) continue;
          const tan = curve.getTangentAt(u);
          dashTransforms.push(pt.x, 0.106, pt.z, Math.atan2(tan.x, tan.z));
        }
      } else if (p.kind === "cottage_road") {
        // Warm country honey-gravel cottage lane with twin wheel tracks, sandy-clover center crown & fieldstone border stones
        const zBias = Math.min(28, pIdx) * 0.00022;
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 1.24, 0.032 - zBias, "#c5b089", true));
        pushRibbon(-2, buildRibbonSliceData(curve, samples, 0.90, 0.048 - zBias, "#e6d8b9", true));
        pushRibbon(-2.5, buildRibbonSliceData(curve, samples, 0.24, 0.056 - zBias, "#bda67b", true));

        const borderCount = Math.max(2, Math.floor(len / 2.2));
        for (let i = 1; i < borderCount; i++) {
          const u = i / borderCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          const side = i % 2 === 0 ? 1 : -1;
          const nx = -tan.z * side;
          const nz = tan.x * side;
          pathVoxLayer1NoShadow.push({
            mesh: cottageBorderProtos[i % cottageBorderProtos.length],
            x: pt.x + nx * 1.14,
            y: -0.11,
            z: pt.z + nz * 1.14,
            rotY: Math.atan2(tan.x, tan.z) + (((i * 3) % 5) - 2) * 0.12,
          });
        }
      } else if (p.kind === "dirt_trail") {
        // Gentle country dirt path with rounded ends, soft sandy-loam edge & subtle border stones
        const zBias = Math.min(28, pIdx) * 0.00022;
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 0.98, 0.03 - zBias, "#bfa074", true));
        pushRibbon(-2, buildRibbonSliceData(curve, samples, 0.68, 0.045 - zBias, "#9b7248", true));

        const pebbleCount = Math.max(2, Math.floor(len / 2.8));
        for (let i = 1; i < pebbleCount; i++) {
          const u = i / pebbleCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          const side = i % 2 === 0 ? 1 : -1;
          const nx = -tan.z * side;
          const nz = tan.x * side;
          pathVoxLayer1NoShadow.push({
            mesh: dirtPebbleProtos[i % dirtPebbleProtos.length],
            x: pt.x + nx * 0.88,
            y: -0.115,
            z: pt.z + nz * 0.88,
            rotY: (i * 1.9) % (Math.PI * 2),
          });
        }
      } else if (p.kind === "cobblestone") {
        // Refined warm stone cobble walkway with rounded limestone bed & staggered low-profile pavers
        const zBias = Math.min(28, pIdx) * 0.00022;
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 0.88, 0.036 - zBias, "#c4baa6", true));
        const cobbleCount = Math.max(3, Math.floor(len / 0.95));
        for (let i = 0; i <= cobbleCount; i++) {
          const u = i / cobbleCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          const side = ((i % 3) - 1) * 0.16;
          const nx = -tan.z * side;
          const nz = tan.x * side;
          pathVoxLayer2NoShadow.push({
            mesh: cobbleProtos[i % cobbleProtos.length],
            x: pt.x + nx,
            y: -0.115,
            z: pt.z + nz,
            rotY: Math.atan2(tan.x, tan.z) + (((i * 5) % 7) - 3) * 0.14,
          });
        }
      } else if (p.kind === "boardwalk") {
        // Cohesive timber plank boardwalk over continuous dark-oak stringer rails
        const zBias = Math.min(28, pIdx) * 0.00022;
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 0.62, 0.032 - zBias, "#6b4b30", true));
        const plankCount = Math.max(4, Math.floor(len / 0.78));
        for (let i = 0; i <= plankCount; i++) {
          const u = i / plankCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          pathVoxLayer2PlankShadow.push({
            mesh: boardwalkPlankProtos[i % boardwalkPlankProtos.length],
            x: pt.x,
            y: -0.145,
            z: pt.z,
            rotY: Math.atan2(tan.x, tan.z),
          });
        }
      } else if (p.kind === "volcanic_trail") {
        // Charred obsidian basalt path with staggered ember stones
        const zBias = Math.min(28, pIdx) * 0.00022;
        pushRibbon(-1, buildRibbonSliceData(curve, samples, 0.92, 0.038 - zBias, "#2b2d36", true));
        const stepCount = Math.max(3, Math.floor(len / 1.35));
        for (let i = 0; i <= stepCount; i++) {
          const u = i / stepCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          pathVoxLayer2NoShadow.push({
            mesh: volcanicStepProtos[i % volcanicStepProtos.length],
            x: pt.x,
            y: -0.135,
            z: pt.z,
            rotY: Math.atan2(tan.x, tan.z) + (((i % 3) - 1) * 0.15),
          });
        }
      } else {
        // Airy garden stepping flagstones with gentle left/right walking rhythm
        const stoneCount = Math.max(2, Math.floor(len / 1.22));
        for (let i = 0; i <= stoneCount; i++) {
          const u = stoneCount === 0 ? 0.5 : i / stoneCount;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          const sway = (i % 2 === 0 ? 1 : -1) * 0.1;
          const nx = -tan.z * sway;
          const nz = tan.x * sway;
          pathVoxLayer1NoShadow.push({
            mesh: flagstoneProtos[i % flagstoneProtos.length],
            x: pt.x + nx,
            y: -0.155,
            z: pt.z + nz,
            rotY: Math.atan2(tan.x, tan.z) + (((i % 3) - 1) * 0.08),
            scaleX: 1.0 + (i % 2) * 0.1,
            scaleY: 1,
            scaleZ: 0.92 + ((i + 1) % 2) * 0.1,
          });
        }
      }
    }

    for (const [polyOffset, slices] of ribbonBuckets.entries()) {
      const mergedRibbon = buildMergedRibbonMesh(slices, polyOffset, true);
      if (mergedRibbon) pathsGroup.add(mergedRibbon);
    }

    const totalDashes = dashTransforms.length >> 2;
    if (totalDashes > 0) {
      const dashInstanced = new THREE.InstancedMesh(sharedDashGeo, sharedDashMat, totalDashes);
      for (let i = 0; i < totalDashes; i++) {
        const b4 = i * 4;
        tmpDashPos.set(dashTransforms[b4], dashTransforms[b4 + 1], dashTransforms[b4 + 2]);
        tmpDashQuat.setFromAxisAngle(dashAxisY, dashTransforms[b4 + 3]);
        tmpDashMatrix.compose(tmpDashPos, tmpDashQuat, tmpDashScale);
        dashInstanced.setMatrixAt(i, tmpDashMatrix);
      }
      dashInstanced.instanceMatrix.needsUpdate = true;
      dashInstanced.frustumCulled = false;
      dashInstanced.matrixAutoUpdate = false;
      dashInstanced.updateMatrix();
      dashInstanced.userData.sharedGeo = true;
      dashInstanced.userData.sharedMaterial = true;
      pathsGroup.add(dashInstanced);
    }

    const mergedPathL1 = mergeVoxelMeshInstances(pathVoxLayer1NoShadow, {
      depthLayer: 1,
      castShadow: false,
      receiveShadow: true,
    });
    if (mergedPathL1) pathsGroup.add(mergedPathL1);

    const mergedPathL2 = mergeVoxelMeshInstances(pathVoxLayer2NoShadow, {
      depthLayer: 2,
      castShadow: false,
      receiveShadow: true,
    });
    if (mergedPathL2) pathsGroup.add(mergedPathL2);

    const mergedPlanks = mergeVoxelMeshInstances(pathVoxLayer2PlankShadow, {
      depthLayer: 2,
      castShadow: true,
      receiveShadow: true,
    });
    if (mergedPlanks) pathsGroup.add(mergedPlanks);

    buildBatchedWorldProps(allProps, propsGroup);
  }

  function frameActiveWorldForOg() {
    if (!currentWorld) return;
    const creations = currentWorld.creations || [];
    const userLandmarks = creations.filter((c) => !c.isSeed && c.behavior?.type === "landmark");
    const aspect = Math.max(0.5, window.innerWidth / Math.max(1, window.innerHeight));
    const blend = aspect < 0.75 ? 0.16 : aspect < 1.15 ? 0.26 : 0.38;
    let cx = 0;
    let cz = -3;
    if (userLandmarks.length > 0) {
      const latest = userLandmarks[userLandmarks.length - 1];
      cx = Math.max(-18, Math.min(18, latest.x * blend));
      cz = Math.max(-18, Math.min(18, latest.z * blend - 2));
    }
    const zoom = aspect < 0.75 ? 0.64 : aspect < 1.15 ? 0.82 : 0.94;
    introSweep.active = false;
    cam.tx = cam.goalTx = cx;
    cam.ty = cam.goalTy = 0;
    cam.tz = cam.goalTz = cz;
    cam.zoom = cam.goalZoom = zoom;
    cam.az = cam.goalAz = 0.64;
    cam.el = cam.goalEl = 0.64;
    highlightedId = null;
    for (const ent of creationEntities.values()) {
      ent.spawnScale = 1.0;
    }
  }

  function applyLiveFeeds(feedsMap) {
    liveFeedsById = feedsMap || {};
    for (const [id, ent] of creationEntities.entries()) {
      ent.setLiveFeedReading(liveFeedsById[id] || null, maxAniso);
    }
  }

  let worldSnapshotGen = 0;
  let isStreamingCreations = false;
  const pendingCreationSpecs = new Map();

  // Exterior trim pass for seed buildings: plinth skirt, corner bushes,
  // entrance lanterns, stepping stones, and a name sign board.
  const trimmedBuildings = new Set();
  function applyBuildingTrim(ent) {
    const id = ent.data?.id;
    if (!id || trimmedBuildings.has(id)) return;
    trimmedBuildings.add(id);
    if (ent.data?.category !== "building") return;
    const bx = ent.x;
    const bz = ent.z;
    const yaw = ent.yaw || 0;
    const r = Math.max(2.2, Math.min(9, ent.footprintRadius || 3.4));
    const gy = getIslandGroundHeight(bx, bz);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(r * 1.72, 0.22, r * 1.72),
      attrMat(0x9aa5b1, { roughness: 0.9 }),
    );
    skirt.position.set(bx, gy + 0.08, bz);
    skirt.rotation.y = yaw;
    skirt.receiveShadow = true;
    attractionsGroup.add(skirt);
    const bushMat = attrMat(0x3ba348, { roughness: 0.9, flatShading: true });
    for (const s of [-1, 1]) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), bushMat);
      const ox = bx + fwdX * (r + 0.5) + rightX * s * r * 0.8;
      const oz = bz + fwdZ * (r + 0.5) + rightZ * s * r * 0.8;
      bush.position.set(ox, getIslandGroundHeight(ox, oz) + 0.42, oz);
      bush.castShadow = true;
      attractionsGroup.add(bush);
    }
    const lampPostMat = attrMat(0x343a40, { metalness: 0.5, roughness: 0.45 });
    const lampHeadMat2 = attrMat(0xfff3bf, { emissive: 0xffe9a8, emissiveIntensity: 1.2 });
    for (const s of [-1, 1]) {
      const lx2 = bx + fwdX * (r + 0.7) + rightX * s * (r * 0.55);
      const lz2 = bz + fwdZ * (r + 0.7) + rightZ * s * (r * 0.55);
      const ly2 = getIslandGroundHeight(lx2, lz2);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 8), lampPostMat);
      post.position.set(lx2, ly2 + 0.75, lz2);
      post.castShadow = true;
      attractionsGroup.add(post);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), lampHeadMat2);
      head.position.set(lx2, ly2 + 1.62, lz2);
      attractionsGroup.add(head);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.5, depthWrite: false, fog: false }),
      );
      glow.position.copy(head.position);
      attractionsGroup.add(glow);
    }
    for (let i = 0; i < 3; i++) {
      const side = i % 2 === 0 ? -0.18 : 0.18;
      const sx2 = bx + fwdX * (r + 1.1 + i * 1.05) + rightX * side;
      const sz2 = bz + fwdZ * (r + 1.1 + i * 1.05) + rightZ * side;
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.1, 10),
        attrMat(0xb8bec9, { roughness: 0.95 }),
      );
      stone.position.set(sx2, getIslandGroundHeight(sx2, sz2) + 0.05, sz2);
      stone.receiveShadow = true;
      attractionsGroup.add(stone);
    }
    const name = (ent.data?.name || "Bloxisland").toString().slice(0, 22);
    const signTex = makeSignTexture(name, "#3a2a1a", "#ffe9a8");
    const signGrp = new THREE.Group();
    const sox = bx + fwdX * (r + 0.9) - rightX * r * 0.75;
    const soz = bz + fwdZ * (r + 0.9) - rightZ * r * 0.75;
    signGrp.position.set(sox, getIslandGroundHeight(sox, soz), soz);
    signGrp.rotation.y = yaw;
    const spost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.5, 7), darkWoodMat);
    spost.position.y = 0.75;
    spost.castShadow = true;
    signGrp.add(spost);
    const sboard = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.42, 0.07),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.75 }),
    );
    sboard.position.set(0, 1.35, 0.08);
    sboard.castShadow = true;
    signGrp.add(sboard);
    attractionsGroup.add(signGrp);
    // Geometry-level pass from measured world AABB: parapet ring, cornice
    // band, door canopy with porch light, front window shutters.
    const worldBox = new THREE.Box3().setFromObject(ent.group);
    const H = worldBox.max.y - gy;
    if (H > 2.5 && H < 40) {
      const acx = (worldBox.min.x + worldBox.max.x) * 0.5;
      const acz = (worldBox.min.z + worldBox.max.z) * 0.5;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      let hx = 0.5;
      let hz = 0.5;
      for (const [wx, wz] of [
        [worldBox.min.x, worldBox.min.z],
        [worldBox.min.x, worldBox.max.z],
        [worldBox.max.x, worldBox.min.z],
        [worldBox.max.x, worldBox.max.z],
      ]) {
        const dx = wx - acx;
        const dz = wz - acz;
        hx = Math.max(hx, Math.abs(dx * cosY - dz * sinY));
        hz = Math.max(hz, Math.abs(dx * sinY + dz * cosY));
      }
      const trimGrp = new THREE.Group();
      trimGrp.position.set(acx, gy, acz);
      trimGrp.rotation.y = yaw;
      attractionsGroup.add(trimGrp);
      const trimMat = attrMat(0xe8e2d4, { roughness: 0.6 });
      const accentMat2 = attrMat(0x6f4a2a, { roughness: 0.7 });
      const parapetY = H * 0.92;
      for (const s of [-1, 1]) {
        const pFront = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.24, 0.34, 0.18), trimMat);
        pFront.position.set(0, parapetY, s * hz);
        pFront.castShadow = true;
        trimGrp.add(pFront);
        const pSide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, hz * 2 + 0.24), trimMat);
        pSide.position.set(s * hx, parapetY, 0);
        pSide.castShadow = true;
        trimGrp.add(pSide);
        for (const cs of [-1, 1]) {
          const finial = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), accentMat2);
          finial.position.set(cs * hx, parapetY + 0.26, s * hz);
          trimGrp.add(finial);
        }
      }
      const corniceY = H * 0.64;
      for (const s of [-1, 1]) {
        const cFront = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.3, 0.16, 0.14), accentMat2);
        cFront.position.set(0, corniceY, s * (hz + 0.04));
        trimGrp.add(cFront);
        const cSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, hz * 2 + 0.3), accentMat2);
        cSide.position.set(s * (hx + 0.04), corniceY, 0);
        trimGrp.add(cSide);
      }
      // Door canopy with porch light (front face, local +Z)
      const canopyGrp = new THREE.Group();
      canopyGrp.position.set(0, 2.55, hz + 0.5);
      canopyGrp.rotation.x = -0.38;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.2), accentMat2);
      canopy.castShadow = true;
      canopyGrp.add(canopy);
      const porchLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.14, 0.5),
        attrMat(0xffe9a8, { emissive: 0xffd76a, emissiveIntensity: 1.1 }),
      );
      porchLight.position.y = -0.12;
      canopyGrp.add(porchLight);
      trimGrp.add(canopyGrp);
      for (const s of [-1, 1]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), accentMat2);
        bracket.position.set(s * 1.05, 2.25, hz + 0.28);
        bracket.rotation.x = 0.5;
        trimGrp.add(bracket);
      }
      // Front windows with shutters
      const winGlowMat = attrMat(0xffe9a8, { emissive: 0xffd76a, emissiveIntensity: 0.65, roughness: 0.4 });
      for (const s of [-1, 1]) {
        const wxp = s * hx * 0.45;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.08), winGlowMat);
        win.position.set(wxp, 1.95, hz + 0.05);
        trimGrp.add(win);
        for (const so of [-0.62, 0.62]) {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.06), accentMat2);
          shutter.position.set(wxp + so, 1.95, hz + 0.06);
          trimGrp.add(shutter);
        }
      }
      // Roof-level remodel: ridge beam, chimney, dormers, corner quoins, side windows
      const ridgeY = H * 0.92;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(hx * 1.7, 0.22, 0.34), accentMat2);
      ridge.position.set(0, ridgeY + 0.1, 0);
      ridge.castShadow = true;
      trimGrp.add(ridge);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, 0.55), attrMat(0x9c4a3c, { roughness: 0.85 }));
      chimney.position.set(hx * 0.42, ridgeY + 0.55, -hz * 0.22);
      chimney.castShadow = true;
      trimGrp.add(chimney);
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.78), trimMat);
      chimCap.position.set(hx * 0.42, ridgeY + 1.25, -hz * 0.22);
      trimGrp.add(chimCap);
      for (const s of [-1, 1]) {
        const dormer = new THREE.Group();
        dormer.position.set(s * hx * 0.48, ridgeY - 0.55, hz * 0.72);
        const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.8), trimMat);
        dBody.castShadow = true;
        dormer.add(dBody);
        const dRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.72, 0.55, 4), accentMat2);
        dRoof.rotation.y = Math.PI / 4;
        dRoof.scale.set(1, 1, 0.62);
        dRoof.position.y = 0.78;
        dormer.add(dRoof);
        const dWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.06), winGlowMat);
        dWin.position.set(0, 0.05, 0.42);
        dormer.add(dWin);
        trimGrp.add(dormer);
      }
      for (const [qx3, qz3] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) {
        const nQ = Math.max(2, Math.floor(corniceY / 0.85));
        for (let qi = 0; qi < nQ; qi++) {
          const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), trimMat);
          quoin.position.set(qx3, 0.45 + qi * 0.85, qz3);
          trimGrp.add(quoin);
        }
      }
      for (const s of [-1, 1]) {
        const swin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.85), winGlowMat);
        swin.position.set(s * (hx + 0.05), 2.0, 0);
        trimGrp.add(swin);
        for (const so of [-0.6, 0.6]) {
          const ssh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.32), accentMat2);
          ssh.position.set(s * (hx + 0.06), 2.0, so);
          trimGrp.add(ssh);
        }
      }
    }
  }

  function instantiateCreationSpec(spec) {
    const { c, idx } = spec;
    if (creationEntities.has(c.id)) return creationEntities.get(c.id);
    const ent = new CreationSimEntity(
      c,
      idx,
      callbacks.onInteractiveEvent || null,
      creationsGroup,
    );
    if (ogMode) ent.spawnScale = 1.0;
    ent.setLiveFeedReading(liveFeedsById[c.id] || null, maxAniso);
    creationEntities.set(c.id, ent);
    creationsGroup.add(ent.group);
    applyBuildingTrim(ent);
    markSceneListsDirty();
    return ent;
  }

  function ensureCreationBuilt(id) {
    if (!id || creationEntities.has(id)) return creationEntities.get(id) || null;
    const spec = pendingCreationSpecs.get(id);
    if (!spec) return null;
    pendingCreationSpecs.delete(id);
    const ent = instantiateCreationSpec(spec);
    if (ent.data.behavior?.type === "vehicle_route") {
      deBunchVehicleRoutes(creationEntities);
    }
    return ent;
  }

  const yieldToNextFrame = () =>
    typeof requestAnimationFrame === "function" &&
    typeof document !== "undefined" &&
    document.visibilityState === "visible"
      ? new Promise((resolve) => requestAnimationFrame(() => resolve()))
      : new Promise((resolve) => setTimeout(resolve, 0));

  async function streamRemainingCreations(gen) {
    isStreamingCreations = true;
    while (gen === worldSnapshotGen && pendingCreationSpecs.size > 0) {
      await yieldToNextFrame();
      if (gen !== worldSnapshotGen || pendingCreationSpecs.size === 0) break;
      const sliceStart = performance.now();
      let builtVehicle = false;
      for (const [id, spec] of pendingCreationSpecs) {
        pendingCreationSpecs.delete(id);
        const ent = instantiateCreationSpec(spec);
        if (ent.data.behavior?.type === "vehicle_route") builtVehicle = true;
        if (performance.now() - sliceStart >= 6.5) break;
      }
      if (builtVehicle) {
        deBunchVehicleRoutes(creationEntities);
      }
    }
    if (gen === worldSnapshotGen) {
      isStreamingCreations = false;
      deBunchVehicleRoutes(creationEntities);
      markSceneListsDirty();
      if (!ogMode && !hasWalkedOnce && !fp.active && !introSweep.firedWalk) {
        const [rx, rz] = resolveWalkPosition(fp.x, fp.z);
        fp.x = rx;
        fp.z = rz;
        fp.feetY = getIslandGroundHeight(rx, rz);
        fp.y = fp.feetY + FP_EYE_HEIGHT;
        introSweep.walkX = rx;
        introSweep.walkZ = rz;
        const nextYaw = Math.atan2(-(2.4 - rx), -(-18.5 - rz));
        introSweep.walkYaw = nextYaw;
        fp.yaw = fp.goalYaw = nextYaw;
      }
    }
  }

  function applyWorldSnapshot(world) {
    const myGen = ++worldSnapshotGen;
    pendingCreationSpecs.clear();
    isStreamingCreations = false;

    currentWorld = world;
    const contribCount =
      typeof world.contributionCount === "number"
        ? world.contributionCount
        : (world.creations || []).filter((c) => !c.isSeed && !c.isCompanion).length;
    citySignboard.setTargetCount(contribCount, ogMode || prefersReducedMotion);
    updateBiomeShaderUniforms(world.terrainZones || []);
    updatePerimeterTreeClearance(world);
    rebuildPathsAndProps(world);

    const seenIds = new Set();
    const newSpecs = [];
    world.creations.forEach((c, idx) => {
      seenIds.add(c.id);
      const existing = creationEntities.get(c.id);
      if (existing) {
        existing.onInteractiveEvent = callbacks.onInteractiveEvent || null;
        existing.rebuildBehavior(c, creationsGroup);
        existing.setLiveFeedReading(liveFeedsById[c.id] || null, maxAniso);
      } else {
        newSpecs.push({ c, idx });
      }
    });
    for (const [id, ent] of creationEntities.entries()) {
      if (!seenIds.has(id)) {
        creationsGroup.remove(ent.group);
        ent.dispose(creationsGroup);
        creationEntities.delete(id);
      }
    }

    if (ogMode || newSpecs.length <= 8) {
      for (const spec of newSpecs) {
        instantiateCreationSpec(spec);
      }
    } else {
      const refX = fp.active ? fp.x : cam.tx;
      const refZ = fp.active ? fp.z : cam.tz;
      newSpecs.sort((a, b) => {
        const pa = a.c.id === world.myCreationId || a.c.id === highlightedId ? 0 : 1;
        const pb = b.c.id === world.myCreationId || b.c.id === highlightedId ? 0 : 1;
        if (pa !== pb) return pa - pb;
        const va = a.c.behavior?.type === "vehicle_route" ? 0 : 1;
        const vb = b.c.behavior?.type === "vehicle_route" ? 0 : 1;
        if (va !== vb) return va - vb;
        const da = (a.c.x - refX) ** 2 + (a.c.z - refZ) ** 2;
        const db = (b.c.x - refX) ** 2 + (b.c.z - refZ) ** 2;
        return da - db;
      });

      const syncStart = performance.now();
      let cursor = 0;
      while (cursor < newSpecs.length) {
        const spec = newSpecs[cursor];
        const mustBuildNow =
          cursor < 4 ||
          spec.c.id === world.myCreationId ||
          spec.c.id === highlightedId ||
          spec.c.behavior?.type === "vehicle_route";
        if (!mustBuildNow && performance.now() - syncStart >= 6.5) {
          break;
        }
        instantiateCreationSpec(spec);
        cursor++;
      }

      if (cursor < newSpecs.length) {
        for (let i = cursor; i < newSpecs.length; i++) {
          pendingCreationSpecs.set(newSpecs[i].c.id, newSpecs[i]);
        }
        void streamRemainingCreations(myGen);
      }
    }

    deBunchVehicleRoutes(creationEntities);

    const seenVillagers = new Set();
    world.villagers.forEach((v, idx) => {
      seenVillagers.add(v.id);
      const existing = villagerAgents.get(v.id);
      if (existing) {
        existing.updateFromServer(v);
      } else {
        const agent = new VillagerAgent(v, idx);
        villagerAgents.set(v.id, agent);
        villagersGroup.add(agent.group);
      }
    });
    for (const [id, ag] of villagerAgents.entries()) {
      if (!seenVillagers.has(id)) {
        villagersGroup.remove(ag.group);
        ag.dispose();
        villagerAgents.delete(id);
      }
    }
    markSceneListsDirty();

    if (interiorSystem?.isInside?.()) {
      const curRoomId = interiorSystem.getCurrentRoomId();
      if (curRoomId && !seenIds.has(curRoomId)) {
        exitCurrentBuilding();
      }
    }
    if (interiorSystem?.isRiding?.()) {
      const rState = interiorSystem.getRidingState();
      const baseRideId = rState?.rideId ? String(rState.rideId).replace(/#(?:sec|tram)$/, "") : "";
      if (baseRideId && !seenIds.has(baseRideId)) {
        hopOffCurrentVehicle();
      }
    }
    if (!ogMode && !hasWalkedOnce && !fp.active) {
      const [rx, rz] = resolveWalkPosition(fp.x, fp.z);
      fp.x = rx;
      fp.z = rz;
      fp.feetY = getIslandGroundHeight(rx, rz);
      fp.y = fp.feetY + FP_EYE_HEIGHT;
      introSweep.walkX = rx;
      introSweep.walkZ = rz;
      const nextYaw = Math.atan2(-(2.4 - rx), -(-18.5 - rz));
      introSweep.walkYaw = nextYaw;
      fp.yaw = fp.goalYaw = nextYaw;
    }

    if (ogMode) {
      frameActiveWorldForOg();
      ogSettledFrames = 0;
    } else if (world.myCreationId && !highlightedId) {
      highlightedId = world.myCreationId;
    }
  }

  function setSpotPickerState(next) {
    const mode = next?.mode || "hidden";
    if (mode !== "hidden") {
      cancelIntroSweep("pan");
    }
    let nx = typeof next?.x === "number" ? next.x : spotState.x;
    let nz = typeof next?.z === "number" ? next.z : spotState.z;
    if (mode === "picking" && typeof next?.x !== "number") {
      const def = snapToClearMeadowSpot(cam.goalTx + 14, cam.goalTz + 8, previewPlotRadius);
      nx = def[0];
      nz = def[1];
    }
    spotState = { mode, x: nx, z: nz };

    if (mode === "hidden") {
      plotMarker.group.visible = false;
      plotMarker.scaffoldGroup.visible = false;
      canvas.style.cursor = "grab";
    } else if (mode === "picking") {
      plotMarker.group.visible = true;
      plotMarker.scaffoldGroup.visible = false;
      plotMarker.ringMat.color.setHex(0xffffff);
      plotMarker.group.position.set(nx, 0, nz);
      canvas.style.cursor = "crosshair";
    } else if (mode === "staked") {
      plotMarker.group.visible = true;
      plotMarker.scaffoldGroup.visible = false;
      plotMarker.ringMat.color.setHex(0xffe57f);
      plotMarker.group.position.set(nx, 0, nz);
      canvas.style.cursor = "grab";
    } else if (mode === "building") {
      plotMarker.group.visible = true;
      plotMarker.scaffoldGroup.visible = true;
      plotMarker.ringMat.color.setHex(0xffe57f);
      plotMarker.group.position.set(nx, 0, nz);
      canvas.style.cursor = "grab";
    }
  }

  let dragMode = "pan";
  const pressedKeys = new Set();
  const fpJoystick = { right: 0, fwd: 0 };
  let fpTouchLook = null;
  let suppressPointerUnlockExit = false;
  let lastUnlockedFpMouse = null;

  function requestWalkPointerLock() {
    if (!fp.active || ogMode) return;
    if (typeof document !== "undefined" && document.querySelector("dialog[open]")) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches) return;
    if (document.pointerLockElement === canvas) return;
    try {
      const maybePromise = canvas.requestPointerLock?.({ unadjustedMovement: true });
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
          try {
            const fallback = canvas.requestPointerLock?.();
            if (fallback && typeof fallback.catch === "function") {
              fallback.catch(() => {});
            }
          } catch {
            // Unclicked free-mouse look handles non-gesture entry seamlessly
          }
        });
      }
    } catch {
      try {
        const fallback = canvas.requestPointerLock?.();
        if (fallback && typeof fallback.catch === "function") {
          fallback.catch(() => {});
        }
      } catch {
        // Ignore unsupported environments
      }
    }
  }

  function releaseWalkPointerLock() {
    if (document.pointerLockElement === canvas) {
      suppressPointerUnlockExit = true;
      try {
        document.exitPointerLock();
      } catch {
        suppressPointerUnlockExit = false;
      }
      setTimeout(() => {
        suppressPointerUnlockExit = false;
      }, 120);
    }
  }

  function setJoystickInput(right, fwd) {
    const rx = Number.isFinite(right) ? right : 0;
    const fy = Number.isFinite(fwd) ? fwd : 0;
    const mag = Math.hypot(rx, fy);
    if (mag > 1) {
      fpJoystick.right = rx / mag;
      fpJoystick.fwd = fy / mag;
    } else {
      fpJoystick.right = rx;
      fpJoystick.fwd = fy;
    }
  }

  function idleCursor() {
    if (fp.active) {
      if (weaponsSystem?.isGunEquipped?.() && !interiorSystem.isInside() && !gtaVehicles.isDriving()) {
        return "none";
      }
      return "grab";
    }
    if (spotState.mode === "picking" || spotState.mode === "staked") return "crosshair";
    return "grab";
  }

  function isSkateHalfpipeEntity(ent) {
    if (!ent?.data) return false;
    if (ent.id === "c-mvne3zub-216636") return true;
    const name = ent.data.name || "";
    return /\b(half\s*pipe|half-pipe|skate\s*ramp|skatepark\s*halfpipe)\b/i.test(name);
  }

  function getSkateHalfpipeSpec(ent) {
    if (ent._halfpipeSpec) return ent._halfpipeSpec;
    const sc = ent.data?.scaleClass || ent.data?.blueprint?.scaleClass || "medium";
    const voxSize = getWorldVoxelSize(sc);
    const stats = ent.data?.blueprint?.stats || {};
    const halfVoxX = Math.max(6, (Number(stats.footprintX) || 28) * 0.5);
    const halfVoxZ = Math.max(6, (Number(stats.footprintZ) || 20) * 0.5);
    const ops = ent.data?.blueprint?.ops || [];
    const carveCyl = ops.find((op) => op.op === "cylinder" && op.carve);
    const troughAxis = carveCyl?.axis === "x" ? "x" : "z";
    const halfAlongVox = troughAxis === "z" ? halfVoxZ : halfVoxX;
    const halfAcrossVox = troughAxis === "z" ? halfVoxX : halfVoxZ;
    const deckVoxY = Number(carveCyl?.cy) > 2 ? Number(carveCyl.cy) : 9.0;
    const pipeRadiusVox =
      Number(carveCyl?.radius) > 2
        ? Number(carveCyl.radius)
        : Math.max(4.5, halfAcrossVox - 5.0);
    const spec = {
      voxSize,
      troughAxis,
      halfAlongVox,
      halfAcrossVox,
      deckVoxY,
      pipeRadiusVox,
      floorVoxY: 1.0,
    };
    ent._halfpipeSpec = spec;
    return spec;
  }

  function resolveHalfpipeCollision(ent, px, pz, curFeetY) {
    const spec = getSkateHalfpipeSpec(ent);
    const yaw = ent.yaw || 0;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const dx = px - ent.x;
    const dz = pz - ent.z;
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const voxX = lx / spec.voxSize;
    const voxZ = lz / spec.voxSize;
    let alongVox = spec.troughAxis === "z" ? voxZ : voxX;
    let acrossVox = spec.troughAxis === "z" ? voxX : voxZ;

    const padVox = 0.28 / spec.voxSize;
    const maxAlong = spec.halfAlongVox + padVox;
    const maxAcross = spec.halfAcrossVox + padVox;
    if (Math.abs(alongVox) >= maxAlong || Math.abs(acrossVox) >= maxAcross) {
      return [px, pz];
    }

    const openMouthHalfVox = Math.max(2.5, spec.pipeRadiusVox - 0.65);
    // Open middle U-trough: walk freely in from either open end, right through the middle, and up/down the curved walls!
    if (Math.abs(acrossVox) <= openMouthHalfVox) {
      return [px, pz];
    }
    if (
      Math.abs(alongVox) <= spec.halfAlongVox - 0.55 &&
      Math.abs(acrossVox) <= spec.pipeRadiusVox + 0.15
    ) {
      return [px, pz];
    }

    const deckWorldY = (ent.y || 0) + spec.deckVoxY * spec.voxSize;
    const onElevatedLevel = (curFeetY ?? 0) >= deckWorldY - 0.65;
    if (onElevatedLevel) {
      // Standing on elevated skate deck: allow walking on the deck, bounded by outer safety railings (unless jumping over)
      if ((curFeetY ?? 0) < deckWorldY + 0.55) {
        const railAcross = Math.max(spec.pipeRadiusVox, spec.halfAcrossVox - 1.35);
        const railAlong = Math.max(1.0, spec.halfAlongVox - 1.25);
        acrossVox = Math.max(-railAcross, Math.min(railAcross, acrossVox));
        if (Math.abs(acrossVox) > openMouthHalfVox) {
          alongVox = Math.max(-railAlong, Math.min(railAlong, alongVox));
        }
      }
    } else {
      // Ground-level approach against solid side back-walls or deck end-wings: push/slide along nearest clear face
      const penOuterSide = maxAcross - Math.abs(acrossVox);
      const penOuterEnd = maxAlong - Math.abs(alongVox);
      const penInnerMouth = Math.abs(acrossVox) - openMouthHalfVox;

      if (penInnerMouth <= penOuterSide && penInnerMouth <= penOuterEnd) {
        acrossVox = (acrossVox >= 0 ? 1 : -1) * openMouthHalfVox;
      } else if (penOuterSide <= penOuterEnd) {
        acrossVox = (acrossVox >= 0 ? 1 : -1) * maxAcross;
      } else {
        alongVox = (alongVox >= 0 ? 1 : -1) * maxAlong;
      }
    }

    const outVoxX = spec.troughAxis === "z" ? acrossVox : alongVox;
    const outVoxZ = spec.troughAxis === "z" ? alongVox : acrossVox;
    const outLx = outVoxX * spec.voxSize;
    const outLz = outVoxZ * spec.voxSize;
    return [
      ent.x + outLx * cosY + outLz * sinY,
      ent.z - outLx * sinY + outLz * cosY,
    ];
  }

  function getWalkSurfaceHeight(px, pz, curFeetY) {
    let bestY = getIslandGroundHeight(px, pz);
    bestY = Math.max(bestY, attractionsSurfaceY(px, pz, curFeetY));
    for (const ent of creationEntities.values()) {
      if (!isSkateHalfpipeEntity(ent)) continue;
      const spec = getSkateHalfpipeSpec(ent);
      const yaw = ent.yaw || 0;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const dx = px - ent.x;
      const dz = pz - ent.z;
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;
      const voxX = lx / spec.voxSize;
      const voxZ = lz / spec.voxSize;
      const alongVox = spec.troughAxis === "z" ? voxZ : voxX;
      const acrossVox = spec.troughAxis === "z" ? voxX : voxZ;

      if (
        Math.abs(alongVox) > spec.halfAlongVox + 0.4 ||
        Math.abs(acrossVox) > spec.halfAcrossVox + 0.2
      ) {
        continue;
      }

      const endRampT = Math.max(
        0,
        Math.min(1, (spec.halfAlongVox + 0.4 - Math.abs(alongVox)) / 0.8),
      );
      const endBlend = endRampT * endRampT * (3 - 2 * endRampT);

      if (Math.abs(acrossVox) <= spec.pipeRadiusVox + 0.15) {
        const r = spec.pipeRadiusVox;
        const ax = Math.min(r, Math.abs(acrossVox));
        const rampVoxY = Math.max(
          spec.floorVoxY,
          spec.deckVoxY - Math.sqrt(Math.max(0, r * r - ax * ax)),
        );
        const rawPipeY = Math.max(bestY, (ent.y || 0) + rampVoxY * spec.voxSize);
        const blendedY = bestY + (rawPipeY - bestY) * endBlend;
        if (blendedY > bestY) bestY = blendedY;
      } else {
        const deckY = (ent.y || 0) + spec.deckVoxY * spec.voxSize;
        if ((curFeetY ?? bestY) >= deckY - 0.75 && deckY > bestY) {
          bestY = deckY;
        }
      }
    }
    return bestY;
  }

  function isWalkPointClear(x, z, extraMargin = 0) {
    if (getIslandInlandMargin(x, z) < -5.0 + extraMargin) return false;
    if (Math.hypot(x - CITY_SIGN_POS[0], z - CITY_SIGN_POS[1]) < 1.85 + extraMargin) return false;
    for (const pr of currentWorld?.props || []) {
      if (pr.kind === "pond") {
        if (Math.hypot(x - pr.x, z - pr.z) < (pr.radius || 6.6) + 0.25 + extraMargin) return false;
      } else if (pr.kind === "bus_stop" || pr.kind === "bench" || pr.kind === "lamp_post") {
        if (Math.hypot(x - pr.x, z - pr.z) < 0.48 + extraMargin) return false;
      }
    }
    const baseFeetY = getIslandGroundHeight(x, z);
    for (const ent of creationEntities.values()) {
      if (ent.interactive?.allowWalkOver) continue;
      if (isSkateHalfpipeEntity(ent)) {
        const [hx, hz] = resolveHalfpipeCollision(ent, x, z, baseFeetY);
        if (Math.hypot(hx - x, hz - z) > 0.02) return false;
        continue;
      }
      if (ent.data.category === "building" || ent.data.behavior?.type === "landmark") {
        const box = getBuildingTightBox(ent, 0.8);
        const pushed = pushPointOutOfVehicleOBB(
          x,
          z,
          0.34 + extraMargin,
          ent.x,
          ent.z,
          ent.yaw || 0,
          box.halfX,
          box.halfZ,
        );
        if (pushed) return false;
      }
    }
    return true;
  }

  function resolveWalkPosition(rawX, rawZ, curFeetY = fp.feetY, ignoreCreatures = false) {
    let x = rawX;
    let z = rawZ;

    const pushOut = (ox, oz, minR) => {
      const dx = x - ox;
      const dz = z - oz;
      const d = Math.hypot(dx, dz);
      if (d < minR) {
        if (d > 1e-4) {
          x = ox + (dx / d) * minR;
          z = oz + (dz / d) * minR;
        } else {
          x = ox + minR;
        }
      }
    };

    for (let pass = 0; pass < 2; pass++) {
      const nowMs = performance.now();
      if (!(citySignShatteredUntil > nowMs)) {
        pushOut(CITY_SIGN_POS[0], CITY_SIGN_POS[1], 1.85);
      }
      for (const pr of currentWorld?.props || []) {
        if (pr.shatteredUntil > nowMs) continue;
        if (pr.kind === "pond") {
          pushOut(pr.x, pr.z, (pr.radius || 6.6) + 0.25);
        } else if (
          pr.kind === "bus_stop" ||
          pr.kind === "bench" ||
          pr.kind === "lamp_post" ||
          pr.kind === "signpost"
        ) {
          pushOut(pr.x, pr.z, 0.55);
        } else if (pr.kind === "flower_patch") {
          pushOut(pr.x, pr.z, 0.42);
        }
      }
      for (const ent of creationEntities.values()) {
        if (ent.shatterState?.active) continue;
        if (ent.interactive?.allowWalkOver) continue;
        if (ent.data.behavior?.type === "fly_circle" || ent.data.category === "aircraft") continue;
        if (isSkateHalfpipeEntity(ent)) {
          [x, z] = resolveHalfpipeCollision(ent, x, z, curFeetY);
        } else if (ent.data.category === "building" || ent.data.behavior?.type === "landmark") {
          if (ignoreCreatures) continue;
          const box = getBuildingTightBox(ent, 0.85);
          const pushedBld = pushPointOutOfVehicleOBB(
            x,
            z,
            0.36,
            ent.x,
            ent.z,
            ent.yaw || 0,
            box.halfX,
            box.halfZ,
          );
          if (pushedBld) {
            x = pushedBld[0];
            z = pushedBld[1];
          }
        } else if (ent.data.behavior?.type === "vehicle_route") {
          const pushedMain = pushPointOutOfVehicleOBB(
            x,
            z,
            0.38,
            ent.x,
            ent.z,
            ent.yaw || 0,
            ent.phys?.hw || 0.92,
            ent.phys?.hl || 2.1,
          );
          if (pushedMain) {
            x = pushedMain[0];
            z = pushedMain[1];
          }
          if (ent.secondaryVehicle) {
            const sv = ent.secondaryVehicle;
            const pushedSec = pushPointOutOfVehicleOBB(
              x,
              z,
              0.38,
              sv.x,
              sv.z,
              sv.yaw || 0,
              sv.phys?.hw || 0.84,
              sv.phys?.hl || 2.32,
            );
            if (pushedSec) {
              x = pushedSec[0];
              z = pushedSec[1];
            }
          }
        } else {
          // All other non-humanoid objects: creatures, props, flora, sculptures, watercraft, user builds!
          if (!ignoreCreatures && Math.abs(curFeetY - (ent.y || 0)) < 2.2) {
            const cRad = Math.min(2.6, Math.max(0.6, (ent.footprintRadius || 1.3) * 0.52));
            pushOut(ent.x, ent.z, cRad);
          }
        }
      }
      for (const sc of perimeterScenery) {
        if ((sc.isTree || sc.isBush || sc.isCoastalRock) && !sc.blocked && !(sc.shatteredUntil > nowMs)) {
          pushOut(sc.x, sc.z, sc.isCoastalRock ? 0.92 : sc.isBush ? 0.52 : 0.62);
        }
      }
      // Zero-clipping static colliders for Roblox landmarks, vending machine, monolith, pizzeria & weather tower
      [x, z] = physicsSandbox.resolveStaticColliders(x, z, curFeetY, 0.36);
      // Zero-clipping personal-space push-out against standing town villagers when walking
      if (!fp.sprinting && fp.knockState === "normal") {
        for (let i = 0; i < cachedVillagers.length; i++) {
          const v = cachedVillagers[i];
          if (!v || !v.group?.visible || v.knockedState !== "normal") continue;
          if (Math.abs(curFeetY - (v.y || 0)) < 1.55) {
            pushOut(v.x, v.z, 0.68);
          }
        }
      }
      [x, z] = clampPointToIsland(x, z, -5.0);
    }
    return [x, z];
  }

  {
    const [bootX, bootZ] = resolveWalkPosition(fp.x, fp.z, 0);
    fp.x = bootX;
    fp.z = bootZ;
    fp.walkSurfaceY = getWalkSurfaceHeight(bootX, bootZ, 0);
    fp.feetY = fp.walkSurfaceY;
    fp.y = fp.feetY + FP_EYE_HEIGHT;
    introSweep.walkX = bootX;
    introSweep.walkZ = bootZ;
    const bootYaw = Math.atan2(-(2.4 - bootX), -(-18.5 - bootZ));
    introSweep.walkYaw = bootYaw;
    fp.yaw = fp.goalYaw = bootYaw;
  }

  interiorSystem = createInteriorAndTransitSystem({
    scene,
    getCreationEntities: () => creationEntities,
    getWorld: () => currentWorld,
    resolveExteriorWalkPosition: resolveWalkPosition,
  });

  function setLocalAppearance(nextAppearance) {
    localAppearance = sanitizeAppearance(nextAppearance);
    localAvatarRig.setAppearance(localAppearance);
    return { ...localAppearance };
  }

  function getLocalAppearance() {
    return { ...localAppearance };
  }

  function triggerLocalWave() {
    waveTimer = 1.85;
    callbacks.onLocalEmote?.("wave");
    return true;
  }

  function getLocalMultiplayerPose() {
    const room = interiorSystem.getCurrentRoomId();
    const rideState = interiorSystem.getRidingState();
    const seatPose = interiorSystem.isSitting() ? interiorSystem.getSeatPose() : null;
    const mode = fp.active ? "walk" : "aerial";

    if (room) {
      const lx = seatPose ? seatPose.x : fp.localX;
      const ly = seatPose ? seatPose.y : fp.localY;
      const lz = seatPose ? seatPose.z : fp.localZ;
      const anim = seatPose
        ? "sit"
        : fp.jumpY > 0.03
          ? "jump"
          : fp.horizSpeed > 5.8
            ? "run"
            : fp.horizSpeed > 0.35
              ? "walk"
              : waveTimer > 0
                ? "wave"
                : "idle";
      return {
        mode: "walk",
        x: lx,
        y: ly,
        z: lz,
        yaw: fp.yaw,
        pitch: fp.pitch,
        vx: seatPose ? 0 : fp.vx,
        vz: seatPose ? 0 : fp.vz,
        anim,
        ride: null,
        seat: 0,
        room,
      };
    }

    if (fp.active && rideState) {
      return {
        mode: "walk",
        x: fp.x,
        y: fp.feetY,
        z: fp.z,
        yaw: fp.yaw,
        pitch: fp.pitch,
        vx: 0,
        vz: 0,
        anim: "ride",
        ride: rideState.rideId,
        seat: rideState.seat,
        room: null,
      };
    }

    if (fp.active && seatPose) {
      const groundY = getIslandGroundHeight(seatPose.x, seatPose.z);
      return {
        mode: "walk",
        x: seatPose.x,
        y: groundY + seatPose.y,
        z: seatPose.z,
        yaw: fp.yaw,
        pitch: fp.pitch,
        vx: 0,
        vz: 0,
        anim: "sit",
        ride: null,
        seat: 0,
        room: null,
      };
    }

    if (fp.active) {
      const anim =
        fp.jumpY > 0.03
          ? "jump"
          : fp.horizSpeed > 6.4
            ? "run"
            : fp.horizSpeed > 0.35
              ? "walk"
              : waveTimer > 0
                ? "wave"
                : "idle";
      return {
        mode: "walk",
        x: fp.x,
        y: fp.feetY,
        z: fp.z,
        yaw: fp.yaw,
        pitch: fp.pitch,
        vx: fp.vx,
        vz: fp.vz,
        anim,
        ride: null,
        seat: 0,
        room: null,
      };
    }

    return {
      mode,
      x: fp.x,
      y: getWalkSurfaceHeight(fp.x, fp.z, fp.feetY),
      z: fp.z,
      yaw: fp.yaw,
      pitch: 0,
      vx: 0,
      vz: 0,
      anim: waveTimer > 0 ? "wave" : "idle",
      ride: null,
      seat: 0,
      room: null,
    };
  }

  function syncMultiplayerWelcome(playersOrMsg) {
    const list = Array.isArray(playersOrMsg)
      ? playersOrMsg
      : Array.isArray(playersOrMsg?.players)
        ? playersOrMsg.players
        : [];
    remotePlayers.clear();
    for (const p of list) {
      remotePlayers.upsertPeer(p);
    }
  }

  function upsertRemotePlayer(player) {
    return remotePlayers.upsertPeer(player);
  }

  function updateRemotePlayerPose(poseMsg) {
    remotePlayers.updatePeerPose(poseMsg);
  }

  function updateRemotePlayerProfile(idOrMsg, name, appearance) {
    remotePlayers.updatePeerProfile(idOrMsg, name, appearance);
  }

  function triggerRemotePlayerEmote(idOrMsg, kind) {
    remotePlayers.triggerPeerEmote(idOrMsg, kind);
  }

  function removeRemotePlayer(idOrMsg) {
    remotePlayers.removePeer(idOrMsg);
  }

  function getRemotePlayerCount() {
    return remotePlayers.getPeerCount();
  }

  function refreshInteractionTarget() {
    if (ogMode) {
      activeInteractionTarget = null;
      if (lastInteractionPromptKey !== "") {
        lastInteractionPromptKey = "";
        callbacks.onInteractionPromptChange?.(null);
      }
      return null;
    }

    if (gtaVehicles.isDriving()) {
      const target = gtaVehicles.findNearestInteractableVehicle(fp.x, fp.z);
      activeInteractionTarget = target || null;
      const promptInfo = target
        ? {
            kind: target.kind,
            id: target.id,
            label: target.label,
            keyHint: target.keyHint || "E",
          }
        : null;
      const nextKey = promptInfo
        ? `${promptInfo.kind}|${promptInfo.id}|${promptInfo.label}|${promptInfo.keyHint}`
        : "";
      if (nextKey !== lastInteractionPromptKey) {
        lastInteractionPromptKey = nextKey;
        callbacks.onInteractionPromptChange?.(promptInfo);
      }
      return promptInfo;
    }

    const inside = interiorSystem.isInside();
    let target = interiorSystem.findBestInteractionTarget({
      fpActive: fp.active,
      localX: fp.localX,
      localY: fp.active && inside ? fp.y - INTERIOR_ORIGIN.y : FP_EYE_HEIGHT,
      localZ: fp.localZ,
      worldX: fp.x,
      worldY: fp.y,
      worldZ: fp.z,
      yaw: fp.yaw,
      pitch: fp.pitch,
    });
    if (!target && fp.active && !inside && !interiorSystem.isRiding()) {
      const gtaHit = gtaVehicles.findNearestInteractableVehicle(fp.x, fp.z, 4.6);
      if (gtaHit) {
        target = gtaHit;
      }
    }
    if (!target && fp.active && !inside && !interiorSystem.isRiding()) {
      const viceHit = gta6System.getNearbyInteraction(fp.x, fp.z);
      if (viceHit) {
        target = viceHit;
      }
    }
    if (!target && fp.active && !inside && !interiorSystem.isRiding()) {
      const spot = physicsSandbox.getNearbyInteraction(fp.x, fp.z);
      if (spot) {
        target = {
          kind: "sandbox",
          id: spot.id,
          label: spot.label,
          keyHint: "E",
        };
      }
      const w = weaponsSystem.getNearbyInteraction(fp.x, fp.z);
      if (w) target = w;
    }
    activeInteractionTarget = target || null;

    const promptInfo = target
      ? {
          kind: target.kind,
          id: target.id,
          label: target.label,
          keyHint: target.keyHint || "E",
        }
      : null;
    const nextKey = promptInfo
      ? `${promptInfo.kind}|${promptInfo.id}|${promptInfo.label}|${promptInfo.keyHint}`
      : "";
    if (nextKey !== lastInteractionPromptKey) {
      lastInteractionPromptKey = nextKey;
      callbacks.onInteractionPromptChange?.(promptInfo);
    }
    return promptInfo;
  }

  function getActiveInteractionPrompt() {
    if (!activeInteractionTarget) return null;
    return {
      kind: activeInteractionTarget.kind,
      id: activeInteractionTarget.id,
      label: activeInteractionTarget.label,
      keyHint: activeInteractionTarget.keyHint || "E",
    };
  }

  function enterBuildingById(id) {
    if (!id) return false;
    const ent = ensureCreationBuilt(id);
    if (ent?.data && !canEnterCreation(ent.data)) return false;

    cancelIntroSweep("walk");
    if (gtaVehicles.isDriving()) {
      exitGtaVehicle();
    }
    if (interiorSystem.isRiding()) {
      hopOffCurrentVehicle();
    } else if (interiorSystem.isSitting() && !interiorSystem.isInside()) {
      const wake = interiorSystem.standUp();
      if (wake?.ok && wake.pose && !wake.pose.isInterior) {
        fp.x = wake.pose.x;
        fp.z = wake.pose.z;
      }
    }

    const res = interiorSystem.enterBuilding(id, {
      x: fp.x,
      z: fp.z,
      yaw: fp.yaw,
      pitch: fp.pitch,
    });
    if (!res?.ok || !res.spawnLocal) return false;

    clearInteractiveHover();
    callbacks.onHoverCreation?.(null, 0, 0, null);
    pointerGesture = null;
    activePointers.clear();
    fpTouchLook = null;

    fp.active = true;
    hasWalkedOnce = true;
    dragMode = "walk";
    fp.settleT = 1;
    fp.localX = res.spawnLocal.x;
    fp.localY = res.spawnLocal.y || 0;
    fp.localZ = res.spawnLocal.z;
    fp.yaw = fp.goalYaw = res.spawnLocal.yaw;
    fp.charYaw = res.spawnLocal.yaw;
    fp.pitch = fp.goalPitch = -0.2;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.horizSpeed = 0;
    fp.sprinting = false;
    fp.y = INTERIOR_ORIGIN.y + fp.localY + FP_EYE_HEIGHT;

    localAvatarRig.setFirstPersonMode(false);
    skyDome.visible = true;
    skyDome.position.set(INTERIOR_ORIGIN.x, INTERIOR_ORIGIN.y - 12, INTERIOR_ORIGIN.z);
    sun.intensity = 0.28;
    hemi.intensity = 0.68;
    positionThirdPersonCamera(
      INTERIOR_ORIGIN.x + fp.localX,
      INTERIOR_ORIGIN.y + fp.localY + 1.48,
      INTERIOR_ORIGIN.z + fp.localZ,
      0.56,
      INTERIOR_ORIGIN.y + 0.1,
      0.016,
    );
    syncComposerCamera(fpCamera);
    canvas.style.cursor = idleCursor();
    lastUnlockedFpMouse = null;
    callbacks.onDragModeChange?.("walk");
    callbacks.onInteriorChange?.({
      roomId: res.roomId,
      name: res.creation?.name || "",
    });
    refreshInteractionTarget();
    return true;
  }

  function exitCurrentBuilding() {
    if (!interiorSystem.isInside()) return false;
    const res = interiorSystem.exitBuilding();
    if (!res?.ok || !res.exteriorPose) return false;

    clearInteractiveHover();
    // Spawn a few steps away from the doorway along the exit facing:
    // the doorway resolver places the player right against the wall,
    // where the third-person camera immediately clips inside it.
    const exitFwdX = -Math.sin(res.exteriorPose.yaw || 0);
    const exitFwdZ = -Math.cos(res.exteriorPose.yaw || 0);
    const [exitX, exitZ] = clampPointToIsland(
      res.exteriorPose.x + exitFwdX * 2.2,
      res.exteriorPose.z + exitFwdZ * 2.2,
      2.5,
    );
    fp.x = exitX;
    fp.z = exitZ;
    fp.yaw = fp.goalYaw = res.exteriorPose.yaw;
    fp.charYaw = res.exteriorPose.yaw;
    fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.horizSpeed = 0;
    fp.sprinting = false;
    fp.settleT = 1;
    const gY = getIslandGroundHeight(fp.x, fp.z);
    fp.feetY = gY;
    fp.y = gY + FP_EYE_HEIGHT;

    applyOutdoorLightIntensities();
    if (fp.active) {
      skyDome.visible = true;
      skyDome.position.set(fp.x, 0, fp.z);
      // Start close on exit: the doorway spawn is right against the
      // building wall, and a full-length camera would clip inside it.
      positionThirdPersonCamera(fp.x, gY + 1.52, fp.z, 0.45, gY, 0.016);
    }
    callbacks.onInteriorChange?.(null);
    refreshInteractionTarget();
    return true;
  }

  function boardVehicleById(rideId, preferredSeat = 0) {
    if (!rideId) return false;
    const baseId = String(rideId).replace(/#(?:sec|tram)$/, "");
    ensureCreationBuilt(baseId);
    cancelIntroSweep("walk");

    const wasInside = interiorSystem.isInside();
    const res = interiorSystem.boardVehicle(rideId, preferredSeat);
    if (!res?.ok || !res.pose) return false;

    if (wasInside) {
      callbacks.onInteriorChange?.(null);
    }
    clearInteractiveHover();
    callbacks.onHoverCreation?.(null, 0, 0, null);
    pointerGesture = null;
    activePointers.clear();
    fpTouchLook = null;

    fp.active = true;
    hasWalkedOnce = true;
    dragMode = "walk";
    fp.settleT = 1;
    fp.x = res.pose.x;
    fp.z = res.pose.z;
    fp.feetY = res.pose.y;
    fp.y = res.pose.eyeY;
    fp.yaw = fp.goalYaw = res.pose.yaw;
    fp.charYaw = res.pose.yaw;
    fp.pitch = fp.goalPitch = -0.24;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.horizSpeed = 0;
    fp.sprinting = false;

    localAvatarRig.setFirstPersonMode(false);
    applyOutdoorLightIntensities();
    skyDome.visible = true;
    skyDome.position.set(fp.x, 0, fp.z);
    positionThirdPersonCamera(res.pose.x, res.pose.eyeY + 0.25, res.pose.z, 1.25, res.pose.y - 0.2, 0.016);
    syncComposerCamera(fpCamera);
    canvas.style.cursor = idleCursor();
    lastUnlockedFpMouse = null;

    callbacks.onDragModeChange?.("walk");
    refreshInteractionTarget();
    return true;
  }

  function hopOffCurrentVehicle() {
    if (!interiorSystem.isRiding()) return false;
    const res = interiorSystem.hopOffVehicle();
    if (!res?.ok || !res.exteriorPose) return false;

    fp.x = res.exteriorPose.x;
    fp.z = res.exteriorPose.z;
    fp.yaw = fp.goalYaw = res.exteriorPose.yaw;
    fp.charYaw = res.exteriorPose.yaw;
    fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.horizSpeed = 0;
    fp.sprinting = false;
    fp.settleT = 1;
    const gY = getIslandGroundHeight(fp.x, fp.z);
    fp.feetY = gY;
    fp.y = gY + FP_EYE_HEIGHT;

    if (fp.active) {
      positionThirdPersonCamera(fp.x, gY + 1.52, fp.z, 1.0, gY, 0.016);
    }
    refreshInteractionTarget();
    return true;
  }

  function enterGtaVehicleById(vehicleId) {
    if (!vehicleId) return false;
    cancelIntroSweep("walk");
    if (interiorSystem.isInside()) exitCurrentBuilding();
    if (interiorSystem.isRiding()) hopOffCurrentVehicle();
    if (!fp.active) setDragMode("walk");
    const res = gtaVehicles.enterVehicle(vehicleId);
    if (!res?.ok) return false;
    fp.parachuting = false;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.sprinting = false;
    fp.yaw = fp.goalYaw = wrapPi(res.yaw + Math.PI);
    fp.pitch = fp.goalPitch = -0.18;
    refreshInteractionTarget();
    if (res.kind === "car" && vehicleId.includes("police")) {
      gta6System.addHeat(2, "Hijacked a Brookhaven Police Cruiser!");
    }
    callbacks.onGameEvent?.(
      res.kind === "aircraft"
        ? `Boarded ${res.name}! W/S Throttle · ↑/↓ Pitch · A/D Turn · E Exit`
        : res.kind === "airboat"
          ? `Piloting ${res.name}! Ride over Land & Ocean · Space Brake · E Exit`
          : `Driving ${res.name}! WASD Drive · Space Handbrake · H Horn · E Exit`,
    );
    return true;
  }

  function exitGtaVehicle() {
    if (!gtaVehicles.isDriving()) return false;
    const pose = gtaVehicles.exitVehicle();
    if (!pose) return false;
    fp.x = pose.x;
    fp.z = pose.z;
    fp.feetY = pose.y;
    fp.walkSurfaceY = pose.y;
    fp.y = pose.y + FP_EYE_HEIGHT;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpVy = 0;
    fp.jumpY = pose.parachute ? Math.max(0.1, pose.y - getIslandGroundHeight(pose.x, pose.z)) : 0;
    fp.parachuting = Boolean(pose.parachute);
    fp.yaw = fp.goalYaw = wrapPi(pose.yaw + Math.PI);
    fp.charYaw = fp.yaw;
    fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
    callbacks.onVehicleStateChange?.(null);
    if (pose.parachute) {
      callbacks.onGameEvent?.("Parachute deployed! Steer with WASD!");
    }
    refreshInteractionTarget();
    return true;
  }

  function triggerActiveInteraction() {
    if (!activeInteractionTarget) {
      refreshInteractionTarget();
    }
    const target = activeInteractionTarget;
    if (!target) return false;

    if (target.kind === "enter_gta_vehicle") {
      return enterGtaVehicleById(target.id);
    }
    if (target.kind === "exit_gta_vehicle") {
      return exitGtaVehicle();
    }
    if (target.kind === "gta6_gym" || target.kind === "gta6_club") {
      const res = gta6System.triggerInteraction(target.kind);
      if (res?.message) callbacks.onGameEvent?.(res.message);
      return Boolean(res?.ok);
    }
    if (target.kind === "enter_building") {
      return enterBuildingById(target.id);
    }
    if (target.kind === "exit_building") {
      return exitCurrentBuilding();
    }
    if (target.kind === "board_vehicle") {
      return boardVehicleById(target.id);
    }
    if (target.kind === "hop_off") {
      return hopOffCurrentVehicle();
    }
    if (target.kind === "sit") {
      const res = target.execute?.();
      if (res?.ok && res.pose) {
        if (res.pose.isInterior) {
          fp.localX = res.pose.x;
          fp.localY = res.pose.y;
          fp.localZ = res.pose.z;
          fp.y = res.pose.worldEyeY;
        } else {
          fp.x = res.pose.x;
          fp.z = res.pose.z;
          const gY = getIslandGroundHeight(res.pose.x, res.pose.z);
          fp.feetY = gY + res.pose.y;
          fp.y = gY + res.pose.eyeY;
        }
        fp.yaw = fp.goalYaw = res.pose.yaw;
        fp.pitch = fp.goalPitch = -0.04;
        fp.vx = 0;
        fp.vz = 0;
        fp.jumpY = 0;
        fp.jumpVy = 0;
        fp.horizSpeed = 0;
      }
      refreshInteractionTarget();
      return Boolean(res?.ok);
    }
    if (target.kind === "stand_up") {
      const res = interiorSystem.standUp();
      if (res?.ok && res.pose) {
        if (res.pose.isInterior) {
          fp.localX = res.pose.x;
          fp.localY = 0;
          fp.localZ = res.pose.z;
          fp.y = INTERIOR_ORIGIN.y + FP_EYE_HEIGHT;
        } else {
          fp.x = res.pose.x;
          fp.z = res.pose.z;
          const gY = getWalkSurfaceHeight(res.pose.x, res.pose.z, fp.feetY);
          fp.walkSurfaceY = gY;
          fp.feetY = gY;
          fp.y = gY + FP_EYE_HEIGHT;
        }
        fp.vx = 0;
        fp.vz = 0;
        fp.jumpY = 0;
        fp.jumpVy = 0;
        fp.horizSpeed = 0;
      }
      refreshInteractionTarget();
      return Boolean(res?.ok);
    }
    if (target.kind === "interactive_creation") {
      const res = target.execute?.();
      if (res?.creation) {
        highlightedId = res.creation.id;
        if (res.message) {
          callbacks.onInteractiveEvent?.(res.creation, res.message);
        }
      }
      refreshInteractionTarget();
      return Boolean(res?.ok);
    }
    if (target.kind === "weapon_pickup") {
      const res = weaponsSystem.triggerInteractionAt(fp.x, fp.z, fp.charYaw);
      if (res?.ok) {
        canvas.style.cursor = idleCursor();
        callbacks.onGameEvent?.(
          res.kind === "gun"
            ? `Equipped ${res.name}! Press F or Click to fire · Aim with mouse`
            : `Equipped ${res.name}! Press F or Click to swing!`,
        );
      }
      refreshInteractionTarget();
      return Boolean(res?.ok);
    }
    if (target.kind === "sandbox") {
      const msg = physicsSandbox.triggerInteractionAt(fp.x, fp.z);
      if (msg) {
        callbacks.onGameEvent?.(msg);
      }
      refreshInteractionTarget();
      return Boolean(msg);
    }

    const res = target.execute?.();
    refreshInteractionTarget();
    return Boolean(res?.ok ?? true);
  }

  function placeFirstPersonNear(targetX, targetZ, preferredAz = cam.az, standOverride = null, topYHint = null) {
    let focusX = targetX;
    let focusZ = targetZ;
    let standDist = standOverride || 9.5;
    let initialPitch = -0.02;

    if (!standOverride) {
      for (const ent of creationEntities.values()) {
        if (ent.data.category === "building" || ent.data.behavior?.type === "landmark") {
          const fr = ent.footprintRadius || 3.4;
          if (Math.hypot(targetX - ent.x, targetZ - ent.z) < fr + 4.2) {
            focusX = ent.x;
            focusZ = ent.z;
            standDist = Math.max(8.5, fr + 5.4);
            initialPitch = Math.min(
              0.2,
              Math.max(0.01, ((ent.topY || 5) * 0.42 - FP_EYE_HEIGHT) / standDist),
            );
            break;
          }
        }
      }
    } else if (typeof topYHint === "number") {
      initialPitch = Math.min(0.22, Math.max(0.01, (topYHint * 0.42 - FP_EYE_HEIGHT) / standDist));
    }

    const angleOffsets = [0, 0.3, -0.3, 0.62, -0.62, 0.96, -0.96, 1.35, -1.35, 1.85, -1.85, Math.PI];
    const distSteps = [standDist, standDist + 3.6, standDist + 7.2];
    let chosen = null;

    outer: for (const d of distSteps) {
      for (const off of angleOffsets) {
        const a = preferredAz + off;
        const cx = focusX + Math.sin(a) * d;
        const cz = focusZ + Math.cos(a) * d;
        if (isWalkPointClear(cx, cz, 0.35)) {
          chosen = [cx, cz];
          break outer;
        }
      }
    }

    if (!chosen) {
      chosen = resolveWalkPosition(
        focusX + Math.sin(preferredAz) * standDist,
        focusZ + Math.cos(preferredAz) * standDist,
      );
    }

    fp.x = chosen[0];
    fp.z = chosen[1];
    const dx = focusX - fp.x;
    const dz = focusZ - fp.z;
    const lookYaw = Math.hypot(dx, dz) > 0.2 ? Math.atan2(-dx, -dz) : preferredAz;
    fp.yaw = fp.goalYaw = lookYaw;
    fp.charYaw = lookYaw;
    fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.settleT = prefersReducedMotion ? 1 : 0;
    const gY = getWalkSurfaceHeight(fp.x, fp.z, 0);
    fp.walkSurfaceY = gY;
    fp.feetY = gY;
    fp.y = gY + (prefersReducedMotion ? FP_EYE_HEIGHT : FP_EYE_HEIGHT + 1.15);
  }

  function enterFirstPerson() {
    if (fp.active) return;
    cancelIntroSweep();
    pointerGesture = null;
    activePointers.clear();
    multiPrev = null;
    hadMultiTouch = false;
    fpJoystick.right = 0;
    fpJoystick.fwd = 0;
    fpTouchLook = null;

    const stayedAtStandingAvatar =
      (!hasWalkedOnce && Math.hypot(cam.goalTx - HOME_TX, cam.goalTz - HOME_TZ) < 2.5) ||
      (lastExitCamTarget &&
        Math.hypot(cam.goalTx - lastExitCamTarget.x, cam.goalTz - lastExitCamTarget.z) < 2.5);

    if (stayedAtStandingAvatar && isWalkPointClear(fp.x, fp.z, 0.1)) {
      const [rx, rz] = resolveWalkPosition(fp.x, fp.z, fp.feetY);
      fp.x = rx;
      fp.z = rz;
      fp.vx = 0;
      fp.vz = 0;
      fp.jumpY = 0;
      fp.jumpVy = 0;
      fp.charYaw = fp.yaw;
      fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
      fp.settleT = prefersReducedMotion ? 1 : 0;
      const gY = getWalkSurfaceHeight(fp.x, fp.z, fp.feetY);
      fp.walkSurfaceY = gY;
      fp.feetY = gY;
      fp.y = gY + (prefersReducedMotion ? FP_EYE_HEIGHT : FP_EYE_HEIGHT + 1.15);
    } else {
      placeFirstPersonNear(cam.tx, cam.tz, cam.az);
    }

    hasWalkedOnce = true;
    fp.active = true;
    localAvatarRig.setFirstPersonMode(false);
    applyOutdoorLightIntensities();
    skyDome.visible = true;
    skyDome.position.set(fp.x, 0, fp.z);
    positionThirdPersonCamera(fp.x, fp.feetY + 1.52, fp.z, 1.0, getIslandGroundHeight(fp.x, fp.z), 0.016);
    syncComposerCamera(fpCamera);
    canvas.style.cursor = idleCursor();
    lastUnlockedFpMouse = null;
    clearInteractiveHover();
    callbacks.onHoverCreation?.(null, 0, 0, null);
    refreshInteractionTarget();
  }

  function exitFirstPerson(toHome = false) {
    if (interiorSystem.isInside()) {
      exitCurrentBuilding();
    }
    if (gtaVehicles.isDriving()) {
      exitGtaVehicle();
    }
    if (interiorSystem.isRiding()) {
      hopOffCurrentVehicle();
    }
    if (interiorSystem.isSitting()) {
      const wake = interiorSystem.standUp();
      if (wake?.ok && wake.pose && !wake.pose.isInterior) {
        fp.x = wake.pose.x;
        fp.z = wake.pose.z;
      }
    }
    if (!fp.active) return;
    fp.active = false;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.horizSpeed = 0;
    fp.sprinting = false;
    fpJoystick.right = 0;
    fpJoystick.fwd = 0;
    fpTouchLook = null;
    lastUnlockedFpMouse = null;
    pointerGesture = null;
    activePointers.clear();
    pressedKeys.clear();
    releaseWalkPointerLock();
    localAvatarRig.setFirstPersonMode(false);
    applyOutdoorLightIntensities();
    skyDome.visible = false;
    syncComposerCamera(camera);

    if (!toHome) {
      const aheadX = Math.max(-CLAMP_BOUND, Math.min(CLAMP_BOUND, fp.x - Math.sin(fp.yaw) * 6.5));
      const aheadZ = Math.max(-CLAMP_BOUND, Math.min(CLAMP_BOUND, fp.z - Math.cos(fp.yaw) * 6.5));
      lastExitCamTarget = { x: aheadX, z: aheadZ };
      cam.tx = cam.goalTx = aheadX;
      cam.tz = cam.goalTz = aheadZ;
      cam.az = cam.goalAz = fp.yaw;
      cam.el = prefersReducedMotion ? HOME_EL : 0.24;
      cam.goalEl = HOME_EL;
      cam.ty = lowAngleTargetY(cam.el);
      cam.goalTy = 0;
      cam.zoom = prefersReducedMotion ? getHomeZoom() : 1.52;
      cam.goalZoom = getHomeZoom();
    } else {
      lastExitCamTarget = { x: HOME_TX, z: HOME_TZ };
    }
    canvas.style.cursor = idleCursor();
    refreshInteractionTarget();
  }

  function setDragMode(mode) {
    const next = mode === "walk" ? "walk" : mode === "orbit" ? "orbit" : "pan";
    cancelIntroSweep(next);
    if (next === "walk") {
      dragMode = "walk";
      enterFirstPerson();
    } else {
      if (fp.active) {
        exitFirstPerson(false);
      }
      dragMode = next;
      if (!pointerGesture && activePointers.size === 0) {
        canvas.style.cursor = idleCursor();
      }
    }
    callbacks.onDragModeChange?.(dragMode);
  }

  function getDragMode() {
    return dragMode;
  }

  function panByPixels(dxPx, dyPx) {
    const vh = canvas.clientHeight || window.innerHeight;
    const worldPerPx = (2 * BASE_FRUSTUM) / (cam.zoom * vh);
    const right = dxPx * worldPerPx;
    const fwd = (dyPx * worldPerPx) / Math.max(0.28, Math.sin(cam.el));
    const cosA = Math.cos(cam.az);
    const sinA = Math.sin(cam.az);
    cam.goalTx += right * cosA + fwd * sinA;
    cam.goalTz += -right * sinA + fwd * cosA;
    clampTarget();
  }

  function zoomAt(factor, clientX, clientY) {
    const next = Math.min(3.4, Math.max(0.22, cam.goalZoom * factor));
    const p = screenToGround(clientX, clientY);
    if (p && Math.hypot(p[0] - cam.goalTx, p[1] - cam.goalTz) < 135) {
      const k = 1 - cam.goalZoom / next;
      cam.goalTx += (p[0] - cam.goalTx) * k;
      cam.goalTz += (p[1] - cam.goalTz) * k;
      clampTarget();
    }
    cam.goalZoom = next;
  }

  function applyOrbitDelta(dxPx, dyPx) {
    cam.goalAz -= dxPx * 0.0068;
    cam.goalEl = Math.max(MIN_EL, Math.min(MAX_EL, cam.goalEl + dyPx * 0.0054));
    cam.goalTy = lowAngleTargetY(cam.goalEl);
  }

  function recenterCamera() {
    cancelIntroSweep();
    if (interiorSystem.isInside()) {
      exitCurrentBuilding();
    }
    if (gtaVehicles.isDriving()) {
      exitGtaVehicle();
    }
    if (interiorSystem.isRiding()) {
      hopOffCurrentVehicle();
    }
    if (interiorSystem.isSitting()) {
      const wake = interiorSystem.standUp();
      if (wake?.ok && wake.pose && !wake.pose.isInterior) {
        fp.x = wake.pose.x;
        fp.z = wake.pose.z;
      }
    }
    if (fp.active) {
      exitFirstPerson(true);
    }
    cam.az = HOME_AZ + wrapPi(cam.az - HOME_AZ);
    cam.goalTx = HOME_TX;
    cam.goalTy = 0;
    cam.goalTz = HOME_TZ;
    cam.goalZoom = getHomeZoom();
    cam.goalAz = HOME_AZ;
    cam.goalEl = HOME_EL;
  }

  let lastTrackpadAt = 0;
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cancelIntroSweep();
      if (fp.active) {
        const delta = Math.abs(e.deltaY) >= 50 ? Math.sign(e.deltaY) * 0.8 : e.deltaY * 0.014;
        fp.goalTpDist = Math.max(TP_MIN_DIST, Math.min(TP_MAX_DIST, fp.goalTpDist + delta));
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY * 0.0085), e.clientX, e.clientY);
        return;
      }
      if (e.shiftKey) {
        applyOrbitDelta(e.deltaX, e.deltaY);
        return;
      }
      const now = performance.now();
      const notched =
        e.deltaMode !== 0 ||
        (e.deltaX === 0 && Math.abs(e.wheelDeltaY) >= 120 && e.wheelDeltaY % 120 === 0);
      if (notched && now - lastTrackpadAt > 400) {
        zoomAt(Math.exp(-Math.sign(e.deltaY) * 0.16), e.clientX, e.clientY);
        return;
      }
      lastTrackpadAt = now;
      panByPixels(e.deltaX, e.deltaY);
    },
    { passive: false },
  );

  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) {
      lastUnlockedFpMouse = null;
      clearInteractiveHover();
      callbacks.onHoverCreation?.(null, 0, 0, null);
      return;
    }
    lastUnlockedFpMouse = null;
    if (suppressPointerUnlockExit) {
      suppressPointerUnlockExit = false;
      return;
    }
    if (
      fp.active &&
      !document.querySelector("dialog[open]") &&
      document.visibilityState === "visible" &&
      document.hasFocus()
    ) {
      setDragMode("pan");
    }
  });

  canvas.addEventListener("pointerenter", () => {
    lastUnlockedFpMouse = null;
  });

  canvas.addEventListener("pointerleave", () => {
    lastUnlockedFpMouse = null;
  });

  document.addEventListener("mousemove", (e) => {
    if (!fp.active || document.pointerLockElement !== canvas) return;
    fp.goalYaw -= (e.movementX || 0) * 0.0026;
    fp.goalPitch = Math.max(
      FP_MIN_PITCH,
      Math.min(FP_MAX_PITCH, fp.goalPitch - (e.movementY || 0) * 0.0024),
    );
  });

  let pointerGesture = null;
  const activePointers = new Map();
  let multiPrev = null;
  let hadMultiTouch = false;

  function computeTwoPointerSample() {
    const iter = activePointers.values();
    const p1 = iter.next().value;
    const p2 = iter.next().value;
    if (!p1 || !p2) return null;
    const midX = (p1.x + p2.x) * 0.5;
    const midY = (p1.y + p2.y) * 0.5;
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    return { p1, p2, midX, midY, dist, angle };
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    cancelIntroSweep();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may omit active capture handles
    }

    if (fp.active) {
      if (e.pointerType === "touch") {
        if (!fpTouchLook) {
          fpTouchLook = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
        }
        callbacks.onHoverCreation?.(null, e.clientX, e.clientY, null);
        return;
      }

      pointerGesture = {
        id: e.pointerId,
        kind: "fp_look",
        button: e.button,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
      };
      canvas.style.cursor = "grabbing";
      return;
    }

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, vx: 0, vy: 0 });

    if (activePointers.size >= 2) {
      hadMultiTouch = true;
      pointerGesture = null;
      multiPrev = computeTwoPointerSample();
      callbacks.onHoverCreation?.(null, e.clientX, e.clientY, null);
      return;
    }

    hadMultiTouch = false;
    multiPrev = null;
    const isOrbit = dragMode === "orbit" || e.button === 2 || e.button === 1 || e.altKey;
    pointerGesture = {
      id: e.pointerId,
      kind: isOrbit ? "orbit" : "pan",
      button: e.button,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  });

  const fpAim = {
    ndcX: 0,
    ndcY: 0,
    isMouse: false,
    lastUpdateMs: 0,
  };

  function updateFpAimFromClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    fpAim.ndcX = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    fpAim.ndcY = Math.max(-1, Math.min(1, -((clientY - rect.top) / rect.height) * 2 + 1));
    fpAim.isMouse = true;
    fpAim.lastUpdateMs = performance.now();
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") {
        fpAim.isMouse = false;
        fpAim.ndcX = 0;
        fpAim.ndcY = 0;
        return;
      }
      if (document.pointerLockElement === canvas) {
        fpAim.ndcX = 0;
        fpAim.ndcY = 0;
        return;
      }
      updateFpAimFromClient(e.clientX, e.clientY);
    },
    { passive: true },
  );

  canvas.addEventListener("pointermove", (e) => {
    if (fp.active) {
      if (fpTouchLook && fpTouchLook.id === e.pointerId) {
        const dx = e.clientX - fpTouchLook.lastX;
        const dy = e.clientY - fpTouchLook.lastY;
        fpTouchLook.lastX = e.clientX;
        fpTouchLook.lastY = e.clientY;
        if (Math.hypot(e.clientX - fpTouchLook.startX, e.clientY - fpTouchLook.startY) > 4) {
          fpTouchLook.moved = true;
        }
        if (fpTouchLook.moved) {
          fp.goalYaw -= dx * 0.0085;
          fp.goalPitch = Math.max(
            TP_MIN_PITCH,
            Math.min(TP_MAX_PITCH, fp.goalPitch - dy * 0.0068),
          );
        }
        return;
      }

      // Roblox-style Third-Person Orbit: hold & drag left or right mouse button to rotate camera freely
      if (pointerGesture && pointerGesture.kind === "fp_look" && pointerGesture.id === e.pointerId) {
        const dx = e.clientX - pointerGesture.lastX;
        const dy = e.clientY - pointerGesture.lastY;
        pointerGesture.lastX = e.clientX;
        pointerGesture.lastY = e.clientY;
        if (Math.hypot(e.clientX - pointerGesture.startX, e.clientY - pointerGesture.startY) > 4) {
          pointerGesture.moved = true;
        }
        if (pointerGesture.moved) {
          callbacks.onHoverCreation?.(null, e.clientX, e.clientY, null);
          fp.goalYaw -= dx * 0.0062;
          fp.goalPitch = Math.max(
            TP_MIN_PITCH,
            Math.min(TP_MAX_PITCH, fp.goalPitch - dy * 0.0052),
          );
          canvas.style.cursor = "grabbing";
        }
        return;
      }

      if (e.pointerType !== "touch" && !document.querySelector("dialog[open]")) {
        pendingHover = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (activePointers.has(e.pointerId)) {
      const prevPtr = activePointers.get(e.pointerId);
      const stepX = e.clientX - prevPtr.x;
      const stepY = e.clientY - prevPtr.y;
      for (const [id, ptr] of activePointers.entries()) {
        if (id === e.pointerId) {
          ptr.x = e.clientX;
          ptr.y = e.clientY;
          ptr.vx = ptr.vx * 0.35 + stepX * 0.65;
          ptr.vy = ptr.vy * 0.35 + stepY * 0.65;
        } else {
          ptr.vx *= 0.88;
          ptr.vy *= 0.88;
        }
      }
    }

    // 2-finger mobile map gesture: pinch-zoom + 2-finger twist (azimuth) + 2-finger vertical drag (tilt) + midpoint pan
    if (activePointers.size >= 2) {
      pendingHover = null;
      const cur = computeTwoPointerSample();
      if (cur && multiPrev) {
        const dMidX = cur.midX - multiPrev.midX;
        const dMidY = cur.midY - multiPrev.midY;
        const { p1, p2 } = cur;

        const isParallelVerticalTilt =
          p1.vy * p2.vy > 0.25 &&
          Math.abs(p1.vy + p2.vy) > Math.abs(p1.vx + p2.vx) * 1.25 &&
          Math.abs(p1.vy - p2.vy) < Math.abs(p1.vy + p2.vy) * 0.65;

        if (isParallelVerticalTilt) {
          cam.goalEl = Math.max(MIN_EL, Math.min(MAX_EL, cam.goalEl + dMidY * 0.0085));
          cam.goalTy = lowAngleTargetY(cam.goalEl);
          panByPixels(-dMidX * 0.4, 0);
        } else {
          if (multiPrev.dist > 14 && cur.dist > 14) {
            const ratio = cur.dist / multiPrev.dist;
            if (Math.abs(ratio - 1) > 0.002) {
              zoomAt(ratio, cur.midX, cur.midY);
            }
          }
          if (multiPrev.dist > 24 && cur.dist > 24) {
            const dAngle = wrapPi(cur.angle - multiPrev.angle);
            cam.goalAz += dAngle;
          }
          panByPixels(-dMidX, -dMidY);
        }
      }
      multiPrev = cur;
      return;
    }

    if (spotState.mode === "picking" && !pointerGesture && activePointers.size === 0) {
      const g = screenToGround(e.clientX, e.clientY);
      if (g) {
        const snapped = snapToClearMeadowSpot(g[0], g[1], previewPlotRadius);
        spotState.x = snapped[0];
        spotState.z = snapped[1];
        plotMarker.group.position.set(snapped[0], 0, snapped[1]);
      }
    }

    if (!pointerGesture) {
      if (spotState.mode === "picking") {
        clearInteractiveHover();
        callbacks.onHoverCreation?.(null, e.clientX, e.clientY, null);
        canvas.style.cursor = "crosshair";
        return;
      }
      pendingHover = { x: e.clientX, y: e.clientY };
      return;
    }

    if (pointerGesture.id !== e.pointerId) return;
    const dx = e.clientX - pointerGesture.lastX;
    const dy = e.clientY - pointerGesture.lastY;
    pointerGesture.lastX = e.clientX;
    pointerGesture.lastY = e.clientY;

    if (Math.hypot(e.clientX - pointerGesture.startX, e.clientY - pointerGesture.startY) > 4.5) {
      pointerGesture.moved = true;
      clearInteractiveHover();
    }

    if (!pointerGesture.moved) return;

    if (pointerGesture.kind === "orbit") {
      applyOrbitDelta(dx, dy);
      canvas.style.cursor = "grabbing";
    } else {
      panByPixels(-dx, -dy);
      canvas.style.cursor = "grabbing";
    }
  });

  function processPendingHover() {
    if (!pendingHover) return;
    const { x, y } = pendingHover;
    pendingHover = null;
    if (pointerGesture?.moved || activePointers.size >= 2) return;
    if (fp.active && document.pointerLockElement === canvas) return;

    const iHit = pickInteractiveAt(x, y);
    if (iHit) {
      if (hoveredInteractiveEnt && hoveredInteractiveEnt !== iHit.ent) {
        hoveredInteractiveEnt.interactive?.setHovered?.(null);
      }
      hoveredInteractiveEnt = iHit.ent;
      hoveredInteractiveEnt.interactive?.setHovered?.(iHit.action);
      const reading = liveFeedsById[iHit.ent.id] || null;
      callbacks.onHoverCreation?.(iHit.ent.data, x, y, reading);
      canvas.style.cursor = "pointer";
      return;
    }

    if (hoveredInteractiveEnt) {
      hoveredInteractiveEnt.interactive?.setHovered?.(null);
      hoveredInteractiveEnt = null;
    }
    const hovered = pickCreationAt(x, y);
    const reading = hovered && hovered.id !== "__city_sign__" ? liveFeedsById[hovered.id] || null : null;
    callbacks.onHoverCreation?.(hovered ? hovered.data : null, x, y, reading);
    canvas.style.cursor = hovered ? "pointer" : idleCursor();
  }

  const handleFirstPersonTap = (clientX, clientY) => {
    if (
      fp.active &&
      !interiorSystem.isInside() &&
      !gtaVehicles.isDriving() &&
      !interiorSystem.isRiding() &&
      fp.knockState === "normal" &&
      weaponsSystem.hasEquippedWeapon()
    ) {
      if (document.pointerLockElement === canvas || !fpAim.isMouse) {
        weaponsSystem.triggerAttack({ aimNdcX: 0, aimNdcY: 0 });
      } else {
        updateFpAimFromClient(clientX, clientY);
        weaponsSystem.triggerAttack({ aimNdcX: fpAim.ndcX, aimNdcY: fpAim.ndcY });
      }
      return;
    }
    const groundPt = screenToGround(clientX, clientY);
    if (groundPt) {
      const sandboxMsg = physicsSandbox.handleClickPoint(groundPt[0], groundPt[1]);
      if (sandboxMsg) {
        callbacks.onGameEvent?.(sandboxMsg);
        return;
      }
    }
    const iHit = pickInteractiveAt(clientX, clientY);
    if (iHit) {
      highlightedId = iHit.ent.id;
      const msg = iHit.ent.interactive?.trigger?.(iHit.action);
      if (msg) {
        callbacks.onInteractiveEvent?.(iHit.ent.data, msg);
      } else {
        callbacks.onSelectCreation?.(iHit.ent.data, liveFeedsById[iHit.ent.id] || null);
      }
      return;
    }
    const picked = pickCreationAt(clientX, clientY);
    if (picked) {
      if (picked.id !== "__city_sign__") {
        highlightedId = picked.id;
      }
      picked.triggerEyeSpinFlourish?.();
      picked.interactive?.onInspectFocus?.();
      callbacks.onSelectCreation?.(picked.data, liveFeedsById[picked.id] || null);
    }
  };

  const endGesture = (e) => {
    if (fp.active) {
      if (fpTouchLook && fpTouchLook.id === e.pointerId) {
        const wasTap = !fpTouchLook.moved && e.type === "pointerup";
        fpTouchLook = null;
        if (wasTap) handleFirstPersonTap(e.clientX, e.clientY);
        return;
      }
      if (pointerGesture && pointerGesture.id === e.pointerId) {
        const wasClickFp = !pointerGesture.moved && pointerGesture.button === 0 && e.type === "pointerup";
        pointerGesture = null;
        canvas.style.cursor = idleCursor();
        if (wasClickFp) {
          const locked = document.pointerLockElement === canvas;
          const tapX = locked ? (canvas.clientWidth || window.innerWidth) * 0.5 : e.clientX;
          const tapY = locked ? (canvas.clientHeight || window.innerHeight) * 0.5 : e.clientY;
          handleFirstPersonTap(tapX, tapY);
        }
      }
      return;
    }

    activePointers.delete(e.pointerId);

    if (activePointers.size >= 2) {
      multiPrev = computeTwoPointerSample();
      return;
    }

    if (activePointers.size === 1) {
      multiPrev = null;
      const [remId, remPos] = activePointers.entries().next().value;
      pointerGesture = {
        id: remId,
        kind: dragMode === "orbit" ? "orbit" : "pan",
        button: 0,
        startX: remPos.x,
        startY: remPos.y,
        lastX: remPos.x,
        lastY: remPos.y,
        moved: true,
      };
      return;
    }

    multiPrev = null;
    const finishedMulti = hadMultiTouch;
    hadMultiTouch = false;

    if (!pointerGesture || pointerGesture.id !== e.pointerId) {
      pointerGesture = null;
      canvas.style.cursor = idleCursor();
      return;
    }

    const wasClick = !finishedMulti && !pointerGesture.moved && pointerGesture.button === 0;
    pointerGesture = null;
    canvas.style.cursor = idleCursor();

    if (wasClick) {
      if (spotState.mode === "picking" || spotState.mode === "staked") {
        const pickedExisting = spotState.mode === "staked" ? pickCreationAt(e.clientX, e.clientY) : null;
        if (!pickedExisting) {
          const g = screenToGround(e.clientX, e.clientY);
          if (g) {
            const [sx, sz] = snapToClearMeadowSpot(g[0], g[1], previewPlotRadius);
            spotState.x = sx;
            spotState.z = sz;
            plotMarker.group.position.set(sx, 0, sz);
            callbacks.onPickGroundSpot?.(sx, sz);
          }
          return;
        }
      }

      if (spotState.mode === "hidden") {
        const rectTap = canvas.getBoundingClientRect();
        const ndcTapX = ((e.clientX - rectTap.left) / Math.max(1, rectTap.width)) * 2 - 1;
        const ndcTapY = -((e.clientY - rectTap.top) / Math.max(1, rectTap.height)) * 2 + 1;
        raycaster.setFromCamera({ x: ndcTapX, y: ndcTapY }, fp.active ? fpCamera : camera);
        const clickedGta = gtaVehicles.pickVehicleByRaycaster(raycaster);
        if (clickedGta && !gtaVehicles.isDriving()) {
          enterGtaVehicleById(clickedGta.id);
          return;
        }
        const gTap = screenToGround(e.clientX, e.clientY);
        if (gTap) {
          const sandboxMsg = physicsSandbox.handleClickPoint(gTap[0], gTap[1]);
          if (sandboxMsg) {
            callbacks.onGameEvent?.(sandboxMsg);
            return;
          }
        }
        const iHit = pickInteractiveAt(e.clientX, e.clientY);
        if (iHit) {
          highlightedId = iHit.ent.id;
          if (
            Math.hypot(cam.goalTx - iHit.ent.x, cam.goalTz - iHit.ent.z) > 10.5 ||
            cam.goalZoom < 1.38
          ) {
            focusOn(iHit.ent.x, iHit.ent.z, Math.max(1.88, cam.goalZoom));
          }
          const msg = iHit.ent.interactive?.trigger?.(iHit.action);
          if (msg) {
            callbacks.onInteractiveEvent?.(iHit.ent.data, msg);
          } else {
            callbacks.onSelectCreation?.(iHit.ent.data, liveFeedsById[iHit.ent.id] || null);
          }
          return;
        }
      }

      const picked = pickCreationAt(e.clientX, e.clientY);
      if (picked) {
        if (picked.id !== "__city_sign__") {
          highlightedId = picked.id;
        }
        picked.triggerEyeSpinFlourish?.();
        const scaleCls = picked.data?.scaleClass;
        let targetZoom =
          scaleCls === "colossal" ? 0.86 : scaleCls === "large" ? 1.28 : scaleCls === "tiny" ? 2.0 : 1.55;
        if (picked.interactive) {
          targetZoom = Math.max(1.88, targetZoom);
          picked.interactive.onInspectFocus?.();
        }
        focusOn(picked.x, picked.z, targetZoom);
        callbacks.onSelectCreation?.(picked.data, liveFeedsById[picked.id] || null);
      }
    }
  };
  canvas.addEventListener("pointerup", endGesture);
  canvas.addEventListener("pointercancel", endGesture);
  canvas.addEventListener("lostpointercapture", endGesture);
  canvas.addEventListener("pointerleave", clearInteractiveHover);

  const isKeyDown = (...tokens) => tokens.some((tk) => pressedKeys.has(tk));

  window.addEventListener("blur", () => {
    pressedKeys.clear();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") {
      pressedKeys.clear();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code) pressedKeys.delete(e.code);
  });

  function isEditableOrDialogElement(el) {
    if (!el || typeof el !== "object") return false;
    if (el.isContentEditable) return true;
    const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (typeof el.closest === "function" && el.closest("dialog[open]")) return true;
    return false;
  }

  function isKeyboardBlockedByUi(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) {
      pressedKeys.clear();
      return true;
    }
    if (isEditableOrDialogElement(e.target)) return true;
    if (isEditableOrDialogElement(document.activeElement)) return true;
    if (document.querySelector?.("dialog[open]")) return true;
    return false;
  }

  window.addEventListener("keydown", (e) => {
    if (isKeyboardBlockedByUi(e)) return;

    const lowerKey = e.key ? String(e.key).toLowerCase() : "";

    if (!e.repeat && (e.code === "KeyE" || lowerKey === "e")) {
      if (triggerActiveInteraction()) {
        e.preventDefault();
      }
      return;
    }

    if (!e.repeat && (e.code === "KeyF" || lowerKey === "f")) {
      if (
        fp.active &&
        !interiorSystem.isInside() &&
        !gtaVehicles.isDriving() &&
        !interiorSystem.isRiding() &&
        fp.knockState === "normal" &&
        weaponsSystem.hasEquippedWeapon()
      ) {
        e.preventDefault();
        if (e.code) pressedKeys.add(e.code);
        // Keyboard fire should not inherit a stale mouse-aim point from
        // minutes ago: if the aim point hasn't been refreshed recently
        // (and we're not pointer-locked), recenter it so held-F shots go
        // where the camera actually points. Fresh mouse aim is respected.
        const aimStale =
          document.pointerLockElement !== canvas &&
          (!fpAim.isMouse || performance.now() - (fpAim.lastUpdateMs || 0) > 3000);
        if (aimStale) {
          fpAim.ndcX = 0;
          fpAim.ndcY = 0;
          fpAim.isMouse = false;
          weaponsSystem.triggerAttack({ aimNdcX: 0, aimNdcY: 0 });
        } else {
          weaponsSystem.triggerAttack();
        }
      }
      return;
    }

    if (
      !e.repeat &&
      ((fp.active && (e.code === "KeyQ" || lowerKey === "q")) ||
        e.code === "KeyG" ||
        lowerKey === "g")
    ) {
      e.preventDefault();
      triggerLocalWave();
      return;
    }

    if (!e.repeat && (e.code === "KeyH" || lowerKey === "h")) {
      e.preventDefault();
      if (gtaVehicles.isDriving()) {
        const drv = gtaVehicles.getActiveDrive();
        audioEngine?.playHornSiren?.(drv?.vehicle?.kind === "police");
      } else {
        triggerHussEmote();
      }
      return;
    }

    if (fp.active) {
      if (e.code === "Space" && e.target?.matches?.("button, a")) return;

      if (e.code === "Space") {
        e.preventDefault();
        if (gtaVehicles.isDriving()) {
          if (e.code) pressedKeys.add(e.code);
          return;
        }
        if (!e.repeat && interiorSystem.isRiding()) {
          hopOffCurrentVehicle();
          return;
        }
        if (!e.repeat && interiorSystem.isSitting()) {
          const wake = interiorSystem.standUp();
          if (wake?.ok && wake.pose) {
            if (wake.pose.isInterior) {
              fp.localX = wake.pose.x;
              fp.localY = 0;
              fp.localZ = wake.pose.z;
            } else {
              fp.x = wake.pose.x;
              fp.z = wake.pose.z;
            }
          }
          refreshInteractionTarget();
          return;
        }
        if (fp.jumpY <= 0.08 || fp.coyoteTimer > 0) {
          fp.jumpVy = 6.35 * (fp.jumpMult || 1.0);
          fp.coyoteTimer = 0;
          obbySystem.playJumpSfx();
        }
      }

      if (!e.repeat && (e.code === "KeyR" || lowerKey === "r") && !interiorSystem.isInside() && !interiorSystem.getRidingState()) {
        if (gtaVehicles.isDriving()) {
          e.preventDefault();
          if (gtaVehicles.resetActiveVehicle()) {
            callbacks.onGameEvent?.("Vehicle reset to safe road / airstrip!");
          }
          return;
        }
        if (fp.knockState === "normal" && weaponsSystem.isGunEquipped() && weaponsSystem.triggerReload()) {
          e.preventDefault();
          return;
        }
        if (obbySystem.isPointInParkClearance(fp.x, fp.z)) {
          e.preventDefault();
          const sp = obbySystem.getCheckpointSpawn();
          fp.x = sp.x;
          fp.z = sp.z;
          fp.feetY = sp.y;
          fp.walkSurfaceY = sp.y;
          fp.jumpY = 0;
          fp.jumpVy = 0;
          fp.vx = 0;
          fp.vz = 0;
          fp.yaw = fp.goalYaw = sp.yaw;
          return;
        }
      }

      if (e.code) pressedKeys.add(e.code);

      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
      }
      return;
    }

    if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      lowerKey === "a" ||
      lowerKey === "d" ||
      lowerKey === "w" ||
      lowerKey === "s" ||
      lowerKey === "q" ||
      lowerKey === "e"
    ) {
      cancelIntroSweep();
    }
    const step = 7 / Math.max(0.5, cam.zoom);
    if (e.key === "ArrowLeft" || lowerKey === "a") cam.goalTx -= step;
    else if (e.key === "ArrowRight" || lowerKey === "d") cam.goalTx += step;
    else if (e.key === "ArrowUp" || lowerKey === "w") cam.goalTz -= step;
    else if (e.key === "ArrowDown" || lowerKey === "s") cam.goalTz += step;
    else if (lowerKey === "q") cam.goalAz -= 0.14;
    else if (lowerKey === "e") cam.goalAz += 0.14;
    clampTarget();
  });

  function focusOn(x, z, zoom = 1.45) {
    cancelIntroSweep();
    cam.goalTx = x;
    cam.goalTz = z;
    cam.goalZoom = zoom;
    clampTarget();
  }

  function setCameraPose({ tx, tz, zoom, az, el, ty, instant = true } = {}) {
    cancelIntroSweep();
    if (fp.active) exitFirstPerson(false);
    if (typeof tx === "number") cam.goalTx = tx;
    if (typeof tz === "number") cam.goalTz = tz;
    if (typeof zoom === "number") cam.goalZoom = Math.min(3.4, Math.max(0.22, zoom));
    if (typeof az === "number") cam.goalAz = az;
    if (typeof el === "number") cam.goalEl = Math.max(MIN_EL, Math.min(MAX_EL, el));
    cam.goalTy = typeof ty === "number" ? ty : lowAngleTargetY(cam.goalEl);
    clampTarget();
    if (instant) {
      cam.tx = cam.goalTx;
      cam.ty = cam.goalTy;
      cam.tz = cam.goalTz;
      cam.zoom = cam.goalZoom;
      cam.az = cam.goalAz;
      cam.el = cam.goalEl;
    }
  }

  function focusCreationById(id) {
    const ent = ensureCreationBuilt(id);
    if (!ent) return;
    highlightedId = id;
    ent.triggerEyeSpinFlourish?.();
    if (fp.active) {
      if (interiorSystem.isInside()) {
        exitCurrentBuilding();
      }
      if (gtaVehicles.isDriving()) {
      exitGtaVehicle();
    }
    if (interiorSystem.isRiding()) {
        hopOffCurrentVehicle();
      }
      if (interiorSystem.isSitting()) {
        interiorSystem.standUp();
      }
      const stand = Math.max(7.5, (ent.footprintRadius || 3.4) + 5.0);
      placeFirstPersonNear(ent.x, ent.z, fp.yaw, stand, ent.topY);
      refreshInteractionTarget();
      return;
    }
    const altOffset = ent.y > 1 ? ent.y / Math.max(0.35, Math.tan(cam.el)) : 0;
    const projX = ent.x - Math.sin(cam.az) * altOffset;
    const projZ = ent.z - Math.cos(cam.az) * altOffset;
    const scaleCls = ent.data?.scaleClass;
    let zoom =
      ent.y > 4
        ? 1.22
        : scaleCls === "colossal"
          ? 0.86
          : scaleCls === "large"
            ? 1.28
            : scaleCls === "tiny"
              ? 2.05
              : 1.62;
    if (ent.interactive) {
      zoom = Math.max(1.88, zoom);
      ent.interactive.onInspectFocus?.();
    }
    focusOn(projX, projZ, zoom);
  }

  function handleResize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, activeMaxDpr));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.left = -BASE_FRUSTUM * aspect;
    camera.right = BASE_FRUSTUM * aspect;
    camera.top = BASE_FRUSTUM;
    camera.bottom = -BASE_FRUSTUM;
    camera.updateProjectionMatrix();
    fpCamera.aspect = aspect;
    if (!introSweep.usingFpCam) {
      fpCamera.fov = aspect < 0.8 ? 72 : 62;
    }
    fpCamera.updateProjectionMatrix();
    if (ogMode && currentWorld) {
      frameActiveWorldForOg();
    }
  }
  window.addEventListener("resize", handleResize);

  const lightUp = new THREE.Vector3(0, 1, 0);
  const lightDir = SUN_OFFSET.clone().normalize();
  const lightRight = new THREE.Vector3().crossVectors(lightUp, lightDir).normalize();
  const lightOrthoUp = new THREE.Vector3().crossVectors(lightDir, lightRight).normalize();
  const tmpSunFocus = new THREE.Vector3();
  const tmpSunSnapped = new THREE.Vector3();

  function updateTexelSnappedSun(tx, tz) {
    const texelSize = (SHADOW_HALF * 2) / SHADOW_RES;
    tmpSunFocus.set(tx, 0, tz);
    const projR = Math.round(tmpSunFocus.dot(lightRight) / texelSize) * texelSize;
    const projU = Math.round(tmpSunFocus.dot(lightOrthoUp) / texelSize) * texelSize;
    const projD = tmpSunFocus.dot(lightDir);

    tmpSunSnapped
      .set(0, 0, 0)
      .addScaledVector(lightRight, projR)
      .addScaledVector(lightOrthoUp, projU)
      .addScaledVector(lightDir, projD);

    sun.target.position.copy(tmpSunSnapped);
    sun.position.copy(tmpSunSnapped).add(SUN_OFFSET);
    sun.target.updateMatrixWorld();
  }

  let lastNow = performance.now();
  let bootWaitElapsed = 0;
  let lastReportedAz = NaN;
  let lastReportedHome = null;
  let lastReportedTx = NaN;
  let lastReportedTz = NaN;
  let frameTick = 0;
  let govFrameCount = 0;
  let govFrameMsAccum = 0;
  const simCtx = {
    vehicles: cachedVehicles,
    buildings: cachedBuildings,
    focusX: 0,
    focusZ: 0,
    frameTick: 0,
  };

  // Software-WebGL GPU fence pacing so SwiftShader/LLVMpipe never freezes main thread
  let swWaitFence = null;
  function scheduleNextFrame() {
    if (!isSoftwareGpu) {
      requestAnimationFrame(animate);
      return;
    }
    const isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    if (isWebGL2 && typeof gl.fenceSync === "function") {
      if (swWaitFence) {
        try { gl.deleteSync(swWaitFence); } catch {}
      }
      swWaitFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const pollFence = () => {
        if (!swWaitFence) {
          requestAnimationFrame(animate);
          return;
        }
        const status = gl.clientWaitSync(swWaitFence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
          try { gl.deleteSync(swWaitFence); } catch {}
          swWaitFence = null;
          requestAnimationFrame(animate);
        } else {
          setTimeout(pollFence, 10);
        }
      };
      setTimeout(pollFence, 8);
    } else {
      setTimeout(() => requestAnimationFrame(animate), 16);
    }
  }

  function animate(now) {
    if (!ogMode && document.visibilityState === "hidden") {
      lastNow = now;
      requestAnimationFrame(animate);
      return;
    }

    const rawDeltaMs = now - lastNow;
    const dt = Math.min(0.05, Math.max(0.001, rawDeltaMs / 1000));
    lastNow = now;
    const t = now * 0.001;
    frameTick = (frameTick + 1) | 0;

    if (waveTimer > 0) {
      waveTimer = Math.max(0, waveTimer - dt);
    }
    if (pressedKeys.size > 0 && document.querySelector?.("dialog[open]")) {
      pressedKeys.clear();
    }

    // Dynamic quality governor: step down DPR if frame times exceed 29ms
    if (!ogMode && !isStreamingCreations && currentWorld && rawDeltaMs > 4 && rawDeltaMs < 240) {
      govFrameCount++;
      govFrameMsAccum += rawDeltaMs;
      if (govFrameCount >= 75) {
        const avgMs = govFrameMsAccum / govFrameCount;
        govFrameCount = 0;
        govFrameMsAccum = 0;
        if (activeMaxDpr > 1.1 && avgMs > 29.0) {
          activeMaxDpr = Math.max(1.0, activeMaxDpr - 0.25);
          handleResize();
        }
      }
    }

    grassUniforms.uTime.value = t;
    citySignboard.stepCount(dt, !introSweep.active || introSweep.elapsed >= 0.24);
    if (!ogMode && !prefersReducedMotion) {
      floatingSkyBanner.step(t);
    }

    // 1. Step all world entities (vehicles, contraptions, landmarks) & villagers FIRST
    const preInside = interiorSystem.isInside();
    const preFocusX = fp.active ? fp.x : cam.tx;
    const preFocusZ = fp.active ? fp.z : cam.tz;
    const preActiveAz = fp.active ? fp.yaw : cam.az;
    const preViewerPos = fp.active && !preInside ? fp : null;

    rebuildSceneListsIfNeeded();
    obbySystem.update(dt, t);
    gamesSystem.update(dt, t, preFocusX, preFocusZ);
    hussSystem.update(dt, t, preFocusX, preFocusZ);
    // Town attractions animate in every camera mode (not just Walk):
    // balloons, sailboats, windmill, fireflies must not freeze in Pan/Orbit.
    stepAttractions(dt, t, fp.x, fp.z);
    stepExtraLife(dt, t, fp.x, fp.z);
    stepAttractions2(dt, t, fp.x, fp.z);
    stepAttractions3(dt, t);
    stepNightSky(dt, t);
    const activeTimeCfg = TIME_OF_DAY_PRESETS[currentTimeOfDay] || TIME_OF_DAY_PRESETS.huss;
    seasonsSystem.update(dt, t, preFocusX, preFocusZ, {
      nightMix: activeTimeCfg.nightMix ?? 0.35,
      pixelRatio: renderer.getPixelRatio(),
      grassUniforms,
      frostTargets: [creationsGroup, perimeterTreesGroup, physicsSandbox.root],
    });
    physicsSandbox.update(
      dt,
      t,
      {
        active: fp.active && !preInside && !interiorSystem.isRiding() && fp.knockState === "normal",
        x: fp.x,
        z: fp.z,
        feetY: fp.feetY,
        vx: fp.vx,
        vz: fp.vz,
        yaw: fp.charYaw,
        sprinting: fp.sprinting,
      },
      {
        onPhysicsEvent: (msg) => callbacks.onGameEvent?.(msg),
      },
    );
    simCtx.vehicles = cachedVehicles;
    simCtx.buildings = cachedBuildings;
    simCtx.focusX = preFocusX;
    simCtx.focusZ = preFocusZ;
    simCtx.frameTick = frameTick;

    const entityNearSq = 88 * 88;
    for (let i = 0; i < cachedAllEntities.length; i++) {
      const ent = cachedAllEntities[i];
      if (!ent.isVehicle) {
        const dx = ent.x - preFocusX;
        const dz = ent.z - preFocusZ;
        if (dx * dx + dz * dz > entityNearSq && ((frameTick + i) & 1) !== 0) {
          continue;
        }
      }
      ent.step(
        dt,
        t,
        cachedAllEntities,
        cachedPonds,
        preActiveAz,
        preViewerPos,
        simCtx,
      );
    }

    // Global Solid-Body Vehicle Clash Solver & Self-Restoration Pass (before villagers & riding poses!)
    if (cachedVehicles.length > 0) {
      stepWorldVehiclePhysicsPass({
        dt,
        t,
        vehicleEntities: cachedVehicles,
        buildingEntities: cachedBuildings,
        pondProps: cachedPonds,
        allEntities: cachedAllEntities,
        citySignPos: CITY_SIGN_POS,
        clampPointToIslandFn: clampPointToIsland,
        onTrafficIncident: !ogMode ? callbacks.onTrafficIncident : null,
      });
    }

    for (let i = 1; i < cachedVillagerObstacles.length; i++) {
      const obs = cachedVillagerObstacles[i];
      if (obs.ent && !obs.ent.staticRootFrozen) {
        obs.x = obs.ent.x;
        obs.z = obs.ent.z;
      }
    }

    const brookhavenVehs = physicsSandbox.getKinematicVehicles();
    stepStaticShatterBursts(dt);
    // Brookhaven & Town Vehicles shatter creatures and roadside objects on impact!
    for (let b = 0; b < brookhavenVehs.length; b++) {
      const bv = brookhavenVehs[b];
      if (bv.destroyedTimer > 0) continue;
      if (!bv.playerDriven && (bv.speed || 0) > 3.0) {
        smashObjectsAt(bv.x, bv.z, bv.vx || 0, bv.vz || 0, bv.speed || 10, 0.7);
      }
    }
    for (let i = 0; i < cachedCreatures.length; i++) {
      const cr = cachedCreatures[i];
      if (!cr || cr.shatterState?.active || cr.shatterState?.cooldown > 0) continue;
      for (let v = 0; v < cachedVehicles.length; v++) {
        const tv = cachedVehicles[v];
        const tvSpd = tv.phys?.speed ?? tv.currentSpeed ?? 0;
        if (Math.abs(tvSpd) < 2.5) continue;
        const dx = cr.x - tv.x;
        const dz = cr.z - tv.z;
        if (dx * dx + dz * dz < 4.0) {
          const tvx = Math.sin(tv.yaw || 0) * tvSpd;
          const tvz = Math.cos(tv.yaw || 0) * tvSpd;
          if (cr.triggerShatter(tvx * 0.85, 5.2, tvz * 0.85)) {
            if (Math.hypot(cr.x - fp.x, cr.z - fp.z) < 30) audioEngine.playBlockCrash(0.7);
          }
          break;
        }
      }
    }

    const villagerNearSq = 66 * 66;
    for (let i = 0; i < cachedVillagers.length; i++) {
      const v = cachedVillagers[i];
      // Nameplate distance fade: full-size overhead tags swallow the
      // screen when the camera is right next to an NPC. Fade them out
      // inside ~1.6m and shrink toward the base size by ~7m.
      const np = v.rig?.nameplate;
      if (np) {
        const camPos = fp.active ? fpCamera.position : camera.position;
        const ndx = v.x - camPos.x;
        const ndy = (v.y || 0) + 2.4 - camPos.y;
        const ndz = v.z - camPos.z;
        const ndist = Math.hypot(ndx, ndy, ndz);
        const fade = Math.max(0, Math.min(1, (ndist - 1.6) / 2.2));
        np.visible = fade > 0.02;
        if (np.visible) {
          np.material.opacity = fade;
          const ns = Math.max(0.45, Math.min(1, ndist / 7));
          np.scale.set(2.15 * ns, 0.47 * ns, 1);
        }
      }
      // High-speed Brookhaven sports car / police cruiser knocks town villagers tumbling!
      if (v.group?.visible && v.knockedState === "normal") {
        for (let b = 0; b < brookhavenVehs.length; b++) {
          const bv = brookhavenVehs[b];
          const dx = v.x - bv.x;
          const dz = v.z - bv.z;
          if (dx * dx + dz * dz < 4.9) {
            const cos = Math.cos(bv.yaw);
            const sin = Math.sin(bv.yaw);
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;
            if (Math.abs(lx) < bv.hw + 0.55 && Math.abs(lz) < bv.hl + 0.55) {
              const side = lx >= 0 ? 1 : -1;
              v.applyImpactImpulse(
                bv.vx * 0.92 + cos * side * 3.6,
                5.4 + bv.speed * 0.22,
                bv.vz * 0.92 - sin * side * 3.6,
                1.3,
              );
              physicsSandbox.playOofImpact(false);
              break;
            }
          }
        }
      }
      const dx = v.x - preFocusX;
      const dz = v.z - preFocusZ;
      const far = dx * dx + dz * dz > villagerNearSq;
      if (far && ((frameTick + i) & 1) !== 0) continue;
      v.step(
        far ? dt * 2 : dt,
        t,
        cachedVehicles,
        cachedPonds,
        cachedVillagers,
        cachedVillagerObstacles,
      );
    }

    // 2. Gather first-person movement inputs & step interiors/transit system
    let inFwd = 0;
    let inRight = 0;
    let sprint = false;
    if (fp.active) {
      inFwd = fpJoystick.fwd;
      inRight = fpJoystick.right;
      if (isKeyDown("KeyW", "ArrowUp")) inFwd += 1;
      if (isKeyDown("KeyS", "ArrowDown")) inFwd -= 1;
      if (isKeyDown("KeyD", "ArrowRight")) inRight += 1;
      if (isKeyDown("KeyA", "ArrowLeft")) inRight -= 1;
      sprint = isKeyDown("ShiftLeft", "ShiftRight");

      if (interiorSystem.isSitting()) {
        const wake = interiorSystem.handleMovementWake(
          Math.hypot(inFwd, inRight),
          fp.jumpY > 0.02 || fp.jumpVy > 0,
        );
        if (wake?.ok && wake.pose) {
          if (wake.pose.isInterior) {
            fp.localX = wake.pose.x;
            fp.localY = 0;
            fp.localZ = wake.pose.z;
          } else {
            fp.x = wake.pose.x;
            fp.z = wake.pose.z;
          }
        }
      }
    }

    if (!ogMode) {
      interiorSystem.step(
        dt,
        t,
        fp.active ? { inFwd, inRight, jumping: fp.jumpY > 0.02 } : null,
      );
    }

    const reportFpCameraChange = (txVal, tzVal) => {
      const azDeltaFromHome = wrapPi(fp.yaw - HOME_AZ);
      if (
        callbacks.onCameraChange &&
        (Number.isNaN(lastReportedAz) ||
          Math.abs(fp.yaw - lastReportedAz) > 0.004 ||
          Math.hypot(txVal - lastReportedTx, tzVal - lastReportedTz) > 1.0 ||
          lastReportedHome !== false)
      ) {
        lastReportedAz = fp.yaw;
        lastReportedHome = false;
        lastReportedTx = txVal;
        lastReportedTz = tzVal;
        callbacks.onCameraChange({
          az: fp.yaw,
          el: fp.pitch,
          zoom: 1,
          tx: txVal,
          tz: tzVal,
          azDeltaFromHome,
          isHome: false,
          fpActive: true,
        });
      }
    };

    if (!gtaVehicles.isDriving()) {
      gtaVehicles.update(
        dt,
        t,
        null,
        cachedVillagers,
        {
          ...callbacks,
          // Idle/unmanned vehicle motion: ambient shatters don't pay out.
          onCreatureShattered: () => {},
        },
        cachedCreatures,
      );
      if (fp.active && Math.abs(fpCamera.fov - 58) > 0.08) {
        fpCamera.fov += (58 - fpCamera.fov) * (1 - Math.exp(-dt * 6));
        fpCamera.updateProjectionMatrix();
      }
    }

    // Step GTA 6 Leonida Wanted Chase, Evasion & Vice Club Animations
    {
      const bVehs = physicsSandbox.getKinematicVehicles();
      const pol = bVehs.find((bv) => bv.kind === "police" && !bv.playerDriven);
      const policeDist = pol ? Math.hypot(fp.x - pol.x, fp.z - pol.z) : 999;
      gta6System.step(dt, t, {
        px: fp.active ? fp.x : cam.tx,
        pz: fp.active ? fp.z : cam.tz,
        isInside: interiorSystem.isInside(),
        policeDist,
        setPoliceTarget: (tgt) => gtaVehicles.setPoliceChaseTarget(tgt),
        onEscaped: (reward) => {
          audioEngine.playPickup();
          callbacks.onGameEvent?.(`Escaped the Police! +B$${reward}`);
        },
      });
    }

    // 3. Update active camera (Walk / Ride / GTA Drive / Interior / Seated / Aerial) & local embodied character
    if (fp.active) {
      const isGtaDriving = gtaVehicles.isDriving();
      const turnRate = 1.95;
      if (!isGtaDriving) {
        if (isKeyDown("ArrowLeft", "arrowleft")) {
          fp.goalYaw += turnRate * dt;
        }
        if (isKeyDown("ArrowRight", "arrowright")) {
          fp.goalYaw -= turnRate * dt;
        }
      }
      if (isKeyDown("PageUp", "pageup")) {
        fp.goalPitch = Math.min(TP_MAX_PITCH, fp.goalPitch + 1.15 * dt);
      }
      if (isKeyDown("PageDown", "pagedown")) {
        fp.goalPitch = Math.max(TP_MIN_PITCH, fp.goalPitch - 1.15 * dt);
      }

      const lookDamp = 1 - Math.exp(-dt * 20);
      const rideState = interiorSystem.isRiding() ? interiorSystem.getRidingState() : null;
      const rPose = rideState
        ? interiorSystem.computePassengerPose(rideState.rideId, rideState.seat)
        : null;

      if (rideState && !rPose) {
        hopOffCurrentVehicle();
      }

      if (isGtaDriving) {
        const drvKind = gtaVehicles.getActiveDrive()?.kind;
        const drvFwd =
          drvKind === "aircraft"
            ? (isKeyDown("KeyW") ? 1 : 0) - (isKeyDown("KeyS") ? 1 : 0)
            : (isKeyDown("KeyW", "ArrowUp") ? 1 : 0) - (isKeyDown("KeyS", "ArrowDown") ? 1 : 0);
        const drvRight =
          (isKeyDown("KeyD", "ArrowRight") ? 1 : 0) - (isKeyDown("KeyA", "ArrowLeft") ? 1 : 0);
        const drvPitch =
          (isKeyDown("ArrowUp") ? 1 : 0) - (isKeyDown("ArrowDown") ? 1 : 0);
        const drvState = gtaVehicles.update(
          dt,
          t,
          {
            inFwd: drvFwd + (fpJoystick.fwd || 0),
            inRight: drvRight + (fpJoystick.right || 0),
            pitchIn: drvPitch,
            handbrake: pressedKeys.has("Space"),
            boost: isKeyDown("ShiftLeft", "ShiftRight"),
          },
          cachedVillagers,
          {
            ...callbacks,
            onCreatureShattered: (name) => gta6System.recordShatter(name),
            smashAt: (sx, sz, svx, svz, sSpd, sPad) => smashObjectsAt(sx, sz, svx, svz, sSpd, sPad, true),
          },
          cachedCreatures,
        );
        if (drvState) {
          fp.yaw += (fp.goalYaw - fp.yaw) * lookDamp;
          fp.pitch += (fp.goalPitch - fp.pitch) * lookDamp;

          fp.x = drvState.x;
          fp.z = drvState.z;
          fp.feetY = drvState.y;
          fp.y = drvState.y + FP_EYE_HEIGHT;
          fp.vx = drvState.vx;
          fp.vz = drvState.vz;
          fp.jumpY = 0;
          fp.jumpVy = 0;
          fp.horizSpeed = drvState.speed;
          fp.sprinting = false;
          fp.charYaw = drvState.yaw;

          // Look-ahead offset + speed-based FOV & camera distance
          const lookAheadScale = drvState.kind === "aircraft" ? 0.16 : 0.12;
          const pivotX = drvState.x + (drvState.vx || 0) * lookAheadScale;
          const pivotZ = drvState.z + (drvState.vz || 0) * lookAheadScale;
          const pivotY = drvState.y + (drvState.kind === "aircraft" ? 1.85 : 1.45);
          const distScale =
            drvState.kind === "aircraft"
              ? 1.75 + Math.min(0.65, drvState.speed * 0.02)
              : 1.32 + Math.min(0.35, drvState.speed * 0.015);
          positionThirdPersonCamera(pivotX, pivotY, pivotZ, distScale, drvState.y - 0.3, dt);

          const targetFov =
            drvState.kind === "aircraft"
              ? 58 + Math.min(14, drvState.speed * 0.42)
              : 58 + Math.min(8, drvState.speed * 0.35);
          if (Math.abs(fpCamera.fov - targetFov) > 0.08) {
            fpCamera.fov += (targetFov - fpCamera.fov) * (1 - Math.exp(-dt * 5));
            fpCamera.updateProjectionMatrix();
          }

          applyOutdoorLightIntensities();
          skyDome.visible = true;
          skyDome.position.set(drvState.x, 0, drvState.z);
          oceanMesh.position.set(drvState.x, -0.56, drvState.z);
          grassUniforms.uFocusXZ.value.set(drvState.x, drvState.z);
          grassUniforms.uHorizonRange.value.set(96, 238);
          updateTexelSnappedSun(
            drvState.x - Math.sin(fp.yaw) * 18,
            drvState.z - Math.cos(fp.yaw) * 18,
          );
          reportFpCameraChange(drvState.x, drvState.z);

          localAvatarRig.root.visible = !ogMode;
          localAvatarRig.root.position.set(
            drvState.x,
            drvState.y + (drvState.kind === "aircraft" ? 0.85 : drvState.kind === "airboat" ? 0.82 : 0.48),
            drvState.z,
          );
          localAvatarRig.applyPose({
            dt,
            t,
            yaw: drvState.yaw,
            pitch: 0,
            speed: 0,
            anim: "sit",
            jumpY: 0,
            waveTimer: 0,
            isFirstPerson: false,
          });
          gta6System.recordSpeed(drvState.speed * 3.6, drvState.kind);
          callbacks.onVehicleStateChange?.(drvState);
        }
      } else if (rPose) {
        if (rPose.deltaYaw) {
          fp.yaw += rPose.deltaYaw;
          fp.goalYaw += rPose.deltaYaw;
        }
        fp.yaw += (fp.goalYaw - fp.yaw) * lookDamp;
        fp.pitch += (fp.goalPitch - fp.pitch) * lookDamp;

        fp.x = rPose.x;
        fp.z = rPose.z;
        fp.feetY = rPose.y;
        fp.y = rPose.eyeY;
        fp.vx = 0;
        fp.vz = 0;
        fp.jumpY = 0;
        fp.jumpVy = 0;
        fp.horizSpeed = 0;
        fp.sprinting = false;

        positionThirdPersonCamera(rPose.x, rPose.eyeY + 0.25, rPose.z, 1.25, rPose.y - 0.2, dt);

        applyOutdoorLightIntensities();
        skyDome.visible = true;
        skyDome.position.set(rPose.x, 0, rPose.z);
        oceanMesh.position.set(rPose.x, -0.56, rPose.z);
        grassUniforms.uFocusXZ.value.set(rPose.x, rPose.z);
        grassUniforms.uHorizonRange.value.set(96, 238);
        updateTexelSnappedSun(
          rPose.x - Math.sin(fp.yaw) * 18,
          rPose.z - Math.cos(fp.yaw) * 18,
        );
        reportFpCameraChange(rPose.x, rPose.z);

        localAvatarRig.root.visible = !ogMode;
        localAvatarRig.root.position.set(
          rPose.x,
          Math.min(rPose.y, rPose.eyeY - 1.24),
          rPose.z,
        );
        localAvatarRig.applyPose({
          dt,
          t,
          yaw: rPose.yaw ?? fp.yaw,
          pitch: 0,
          speed: 0,
          anim: "ride",
          jumpY: 0,
          waveTimer,
          isFirstPerson: false,
        });
      } else if (interiorSystem.isInside()) {
        fp.yaw += (fp.goalYaw - fp.yaw) * lookDamp;
        fp.pitch += (fp.goalPitch - fp.pitch) * lookDamp;

        sun.intensity = 0.28;
        hemi.intensity = 0.68;
        skyDome.visible = true;
        skyDome.position.set(INTERIOR_ORIGIN.x, INTERIOR_ORIGIN.y - 12, INTERIOR_ORIGIN.z);

        const sPose = interiorSystem.isSitting() ? interiorSystem.getSeatPose() : null;
        if (sPose) {
          fp.localX = sPose.x;
          fp.localY = sPose.y;
          fp.localZ = sPose.z;
          fp.vx = 0;
          fp.vz = 0;
          fp.jumpY = 0;
          fp.jumpVy = 0;
          fp.horizSpeed = 0;
          fp.sprinting = false;
          fp.y = sPose.worldEyeY;

          positionThirdPersonCamera(
            sPose.worldX,
            sPose.worldEyeY + 0.12,
            sPose.worldZ,
            0.54,
            INTERIOR_ORIGIN.y + 0.1,
            dt,
          );

          localAvatarRig.root.visible = !ogMode;
          localAvatarRig.root.position.set(
            sPose.worldX,
            Math.min(sPose.worldY, sPose.worldEyeY - 1.24),
            sPose.worldZ,
          );
          localAvatarRig.applyPose({
            dt,
            t,
            yaw: sPose.yaw ?? fp.yaw,
            pitch: 0,
            speed: 0,
            anim: "sit",
            jumpY: 0,
            waveTimer,
            isFirstPerson: false,
          });
        } else {
          const maxSpeed = sprint ? 6.8 : 4.6;
          const fwdX = -Math.sin(fp.yaw);
          const fwdZ = -Math.cos(fp.yaw);
          const rightX = Math.cos(fp.yaw);
          const rightZ = -Math.sin(fp.yaw);

          let wishVx = 0;
          let wishVz = 0;
          const inMag = Math.hypot(inFwd, inRight);
          if (inMag > 0.02) {
            const scale = Math.min(1, inMag) / inMag;
            const nf = inFwd * scale;
            const nr = inRight * scale;
            wishVx = (fwdX * nf + rightX * nr) * maxSpeed;
            wishVz = (fwdZ * nf + rightZ * nr) * maxSpeed;
          }

          const velDamp = 1 - Math.exp(-dt * 14);
          fp.vx += (wishVx - fp.vx) * velDamp;
          fp.vz += (wishVz - fp.vz) * velDamp;

          const prevLX = fp.localX;
          const prevLZ = fp.localZ;
          const [nx, nz] = interiorSystem.resolveInteriorWalkPosition(
            fp.localX + fp.vx * dt,
            fp.localZ + fp.vz * dt,
          );
          fp.localX = nx;
          fp.localZ = nz;

          if (fp.jumpY > 0 || fp.jumpVy > 0) {
            fp.jumpY += fp.jumpVy * dt;
            fp.jumpVy -= 15.5 * dt;
            if (fp.jumpY <= 0) {
              fp.jumpY = 0;
              fp.jumpVy = 0;
            }
          }

          const floorY = interiorSystem.getInteriorFloorHeight?.(fp.localX, fp.localZ) || 0;
          fp.localY = floorY + fp.jumpY;

          const horizSpeed = Math.hypot(fp.localX - prevLX, fp.localZ - prevLZ) / Math.max(0.001, dt);
          fp.horizSpeed = horizSpeed;
          fp.sprinting = sprint && horizSpeed > 5.4;

          if (horizSpeed > 0.25) {
            const moveYaw = Math.atan2(-fp.vx, -fp.vz);
            fp.charYaw += wrapPi(moveYaw - fp.charYaw) * (1 - Math.exp(-dt * 14));
          }

          const worldX = INTERIOR_ORIGIN.x + fp.localX;
          const worldZ = INTERIOR_ORIGIN.z + fp.localZ;
          const worldFeetY = INTERIOR_ORIGIN.y + fp.localY;
          fp.y = worldFeetY + FP_EYE_HEIGHT;

          positionThirdPersonCamera(worldX, worldFeetY + 1.48, worldZ, 0.56, INTERIOR_ORIGIN.y + 0.1, dt);

          const indoorAnim =
            fp.jumpY > 0.03
              ? "jump"
              : fp.sprinting
                ? "run"
                : horizSpeed > 0.35
                  ? "walk"
                  : waveTimer > 0
                    ? "wave"
                    : "idle";

          localAvatarRig.root.visible = !ogMode;
          localAvatarRig.root.position.set(worldX, worldFeetY, worldZ);
          localAvatarRig.applyPose({
            dt,
            t,
            yaw: fp.charYaw,
            pitch: 0,
            speed: horizSpeed,
            anim: indoorAnim,
            jumpY: fp.jumpY,
            waveTimer,
            isFirstPerson: false,
          });
        }
        reportFpCameraChange(fp.x, fp.z);
      } else if (interiorSystem.isSitting()) {
        fp.yaw += (fp.goalYaw - fp.yaw) * lookDamp;
        fp.pitch += (fp.goalPitch - fp.pitch) * lookDamp;

        const sPose = interiorSystem.getSeatPose();
        const gY = getIslandGroundHeight(sPose.x, sPose.z);
        const seatWorldY = gY + sPose.y;
        const eyeWorldY = gY + sPose.eyeY;

        fp.x = sPose.x;
        fp.z = sPose.z;
        fp.feetY = seatWorldY;
        fp.y = eyeWorldY;
        fp.vx = 0;
        fp.vz = 0;
        fp.jumpY = 0;
        fp.jumpVy = 0;
        fp.horizSpeed = 0;
        fp.sprinting = false;

        positionThirdPersonCamera(sPose.x, eyeWorldY + 0.15, sPose.z, 0.92, gY, dt);

        applyOutdoorLightIntensities();
        skyDome.visible = true;
        skyDome.position.set(fp.x, 0, fp.z);
        oceanMesh.position.set(fp.x, -0.56, fp.z);
        grassUniforms.uFocusXZ.value.set(fp.x, fp.z);
        grassUniforms.uHorizonRange.value.set(96, 238);
        updateTexelSnappedSun(
          fp.x - Math.sin(fp.yaw) * 18,
          fp.z - Math.cos(fp.yaw) * 18,
        );
        reportFpCameraChange(fp.x, fp.z);

        localAvatarRig.root.visible = !ogMode;
        localAvatarRig.root.position.set(
          sPose.x,
          Math.min(seatWorldY, eyeWorldY - 1.24),
          sPose.z,
        );
        localAvatarRig.applyPose({
          dt,
          t,
          yaw: sPose.yaw ?? fp.yaw,
          pitch: 0,
          speed: 0,
          anim: "sit",
          jumpY: 0,
          waveTimer,
          isFirstPerson: false,
        });
      } else {
        fp.yaw += (fp.goalYaw - fp.yaw) * lookDamp;
        fp.pitch += (fp.goalPitch - fp.pitch) * lookDamp;
        if (fp.hitCooldown > 0) fp.hitCooldown = Math.max(0, fp.hitCooldown - dt);

        const gamesStats = gamesSystem.getStats();
        const speedMult =
          (gamesStats.equippedFruit?.speedMult ?? 1.0) *
          gta6System.getSpeedBonusMult() *
          (isOnPierDeck(fp.x, fp.z, fp.feetY) ? 1.3 : 1);
        fp.jumpMult = gamesStats.equippedFruit?.jumpMult ?? 1.0;

        const maxSpeed = (sprint ? 9.6 : 5.8) * speedMult;
        const fwdX = -Math.sin(fp.yaw);
        const fwdZ = -Math.cos(fp.yaw);
        const rightX = Math.cos(fp.yaw);
        const rightZ = -Math.sin(fp.yaw);

        const prevX = fp.x;
        const prevZ = fp.z;

        // ------------------------------------------------------------------
        // Real-World Momentum Vehicle Impact Check (Player Launch Dynamics!)
        // Checks high-speed Brookhaven Sports Car / Police Cruiser AND moving town vehicles
        // ------------------------------------------------------------------
        if (fp.knockState === "normal" && fp.hitCooldown <= 0 && fp.feetY < 2.2) {
          const checkVehicleLaunch = (vxPos, vzPos, vyaw, hw, hl, vvx, vvz, vMass, vName) => {
            const vSpd = Math.hypot(vvx, vvz);
            if (vSpd < 2.4) return false;
            const dx = fp.x - vxPos;
            const dz = fp.z - vzPos;
            if (dx * dx + dz * dz > (hl + 2.0) * (hl + 2.0)) return false;
            const cos = Math.cos(vyaw);
            const sin = Math.sin(vyaw);
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;
            if (Math.abs(lx) < hw + 0.56 && Math.abs(lz) < hl + 0.56) {
              // Momentum transfer: m_v >> m_p (70 kg), restitution e = 0.56 + oblique upward launch
              const mP = 70;
              const massRatio = (1.56 * vMass) / (vMass + mP);
              const relVx = vvx - fp.vx;
              const relVz = vvz - fp.vz;
              const relSpd = Math.hypot(relVx, relVz);
              const side = lx >= 0 ? 1 : -1;
              const lateralKick = 3.2 * side;
              fp.vx = THREE.MathUtils.clamp(vvx * massRatio * 0.78 + cos * lateralKick, -21, 21);
              fp.vz = THREE.MathUtils.clamp(vvz * massRatio * 0.78 - sin * lateralKick, -21, 21);
              fp.jumpVy = THREE.MathUtils.clamp(6.4 + relSpd * 0.34, 6.4, 11.4);
              fp.feetY = Math.max(fp.feetY, getIslandGroundHeight(fp.x, fp.z) + 0.14);
              fp.knockState = "tumble";
              fp.knockTimer = 1.65;
              fp.hitCooldown = 1.3;
              fp.spinX = (6.5 + Math.min(5.5, relSpd * 0.38)) * (Math.random() < 0.5 ? 1 : -1);
              fp.spinZ = (4.8 + Math.min(4.2, relSpd * 0.28)) * side;
              fp.sprinting = false;
              physicsSandbox.playOofImpact(true);
              callbacks.onGameEvent?.(`Oof! Launched by ${vName}!`);
              return true;
            }
            return false;
          };

          let launched = false;
          const bVehs = physicsSandbox.getKinematicVehicles();
          for (let i = 0; i < bVehs.length && !launched; i++) {
            const bv = bVehs[i];
            if (bv.destroyedTimer > 0) continue;
            launched = checkVehicleLaunch(bv.x, bv.z, bv.yaw, bv.hw, bv.hl, bv.vx, bv.vz, bv.mass, bv.name);
          }
          if (!launched) {
            for (let i = 0; i < cachedVehicles.length && !launched; i++) {
              const ent = cachedVehicles[i];
              if (ent.shatterState?.active) continue;
              const vSpd = ent.phys?.speed ?? ent.currentSpeed ?? 0;
              const vvx = Number.isFinite(ent.phys?.vx) ? ent.phys.vx : Math.sin(ent.yaw || 0) * vSpd;
              const vvz = Number.isFinite(ent.phys?.vz) ? ent.phys.vz : Math.cos(ent.yaw || 0) * vSpd;
              launched = checkVehicleLaunch(
                ent.x,
                ent.z,
                ent.yaw || 0,
                ent.phys?.hw || 0.92,
                ent.phys?.hl || 2.1,
                vvx,
                vvz,
                1450,
                ent.data?.name || "Speeding Vehicle",
              );
              if (!launched && ent.secondaryVehicle) {
                const sv = ent.secondaryVehicle;
                const svSpd = sv.phys?.speed ?? sv.currentSpeed ?? 0;
                const svx = Number.isFinite(sv.phys?.vx) ? sv.phys.vx : Math.sin(sv.yaw || 0) * svSpd;
                const svz = Number.isFinite(sv.phys?.vz) ? sv.phys.vz : Math.cos(sv.yaw || 0) * svSpd;
                launched = checkVehicleLaunch(
                  sv.x,
                  sv.z,
                  sv.yaw || 0,
                  sv.phys?.hw || 0.84,
                  sv.phys?.hl || 2.32,
                  svx,
                  svz,
                  1550,
                  ent.data?.name || "Town Transit",
                );
              }
            }
          }
        }

        if (fp.knockState === "tumble") {
          // Real-world ballistic flight, bounce & friction-slide recovery under g = -9.81 m/s^2
          fp.knockTimer -= dt;
          fp.jumpVy += GRAVITY * dt;
          const airDrag = Math.exp(-dt * 0.28);
          fp.vx *= airDrag;
          fp.vz *= airDrag;

          const [rx, rz] = resolveWalkPosition(fp.x + fp.vx * dt, fp.z + fp.vz * dt, fp.feetY);
          fp.x = rx;
          fp.z = rz;
          fp.feetY += fp.jumpVy * dt;
          fp.tumblePitch += fp.spinX * dt;
          fp.tumbleRoll += fp.spinZ * dt;

          const groundSurfaceY = getWalkSurfaceHeight(fp.x, fp.z, fp.feetY);
          if (fp.feetY <= groundSurfaceY) {
            fp.feetY = groundSurfaceY;
            if (fp.jumpVy < -1.8) {
              fp.jumpVy = -fp.jumpVy * 0.38; // realistic ground restitution bounce
              physicsSandbox.playPlasticClack(0.75);
            } else {
              fp.jumpVy = 0;
            }
            // Ground sliding friction decelerates body & spin
            const groundFric = Math.exp(-dt * 4.5);
            fp.vx *= groundFric;
            fp.vz *= groundFric;
            fp.spinX *= groundFric;
            fp.spinZ *= groundFric;
            if (Math.hypot(fp.vx, fp.vz) < 1.0) {
              fp.tumblePitch += (Math.PI * 0.48 - fp.tumblePitch) * (1 - Math.exp(-dt * 6));
              fp.tumbleRoll += (0 - fp.tumbleRoll) * (1 - Math.exp(-dt * 6));
            }
          }
          fp.walkSurfaceY = groundSurfaceY;
          fp.jumpY = Math.max(0, fp.feetY - groundSurfaceY);
          fp.sprinting = false;

          if (fp.knockTimer <= 0 && fp.feetY <= groundSurfaceY + 0.08 && Math.hypot(fp.vx, fp.vz) < 0.65) {
            fp.knockState = "getup";
            fp.knockTimer = 0.85;
            fp.vx = 0;
            fp.vz = 0;
            fp.jumpVy = 0;
          }
        } else if (fp.knockState === "getup") {
          fp.knockTimer -= dt;
          const upDamp = 1 - Math.exp(-dt * 8.5);
          fp.tumblePitch += (0 - fp.tumblePitch) * upDamp;
          fp.tumbleRoll += (0 - fp.tumbleRoll) * upDamp;
          fp.vx *= Math.exp(-dt * 12);
          fp.vz *= Math.exp(-dt * 12);
          const groundSurfaceY = getWalkSurfaceHeight(fp.x, fp.z, fp.feetY);
          fp.feetY = groundSurfaceY;
          fp.walkSurfaceY = groundSurfaceY;
          fp.jumpY = 0;
          fp.sprinting = false;
          if (fp.knockTimer <= 0) {
            fp.knockState = "normal";
            fp.tumblePitch = 0;
            fp.tumbleRoll = 0;
          }
        } else {
          fp.tumblePitch = 0;
          fp.tumbleRoll = 0;
          let wishVx = 0;
          let wishVz = 0;
          const inMag = Math.hypot(inFwd, inRight);
          if (inMag > 0.02) {
            const scale = Math.min(1, inMag) / inMag;
            const nf = inFwd * scale;
            const nr = inRight * scale;
            wishVx = (fwdX * nf + rightX * nr) * maxSpeed;
            wishVz = (fwdZ * nf + rightZ * nr) * maxSpeed;
          }

          const velDamp = 1 - Math.exp(-dt * 14);
          fp.vx += (wishVx - fp.vx) * velDamp;
          fp.vz += (wishVz - fp.vz) * velDamp;

          const [rx, rz] = resolveWalkPosition(fp.x + fp.vx * dt, fp.z + fp.vz * dt, fp.feetY);
          fp.x = rx;
          fp.z = rz;

          const obbyRes = obbySystem.stepPlayer(dt, fp.x, fp.feetY, fp.z, inFwd > 0.08, callbacks);
          const gamesRes = gamesSystem.stepPlayer(dt, t, fp.x, fp.feetY, fp.z, fp.charYaw, callbacks);
          hussSystem.stepPlayer(dt, t, fp.x, fp.z, {
            onToast: (msg) => callbacks.onGameEvent?.(msg),
            onReward: (_amt, msg) => callbacks.onGameEvent?.(msg),
          });
          fp.jumpMult = gamesRes.jumpMult || 1.0;

          const respawnPos = obbyRes.killed || obbyRes.warpedToStart ? obbyRes.respawnPos : gamesRes.respawnPos;
          if (respawnPos) {
            fp.x = respawnPos.x;
            fp.z = respawnPos.z;
            fp.feetY = respawnPos.y || 0;
            fp.walkSurfaceY = respawnPos.y || 0;
            fp.jumpY = 0;
            fp.jumpVy = 0;
            fp.vx = 0;
            fp.vz = 0;
            fp.coyoteTimer = 0.11;
            fp.yaw = fp.goalYaw = respawnPos.yaw ?? fp.yaw;
            fp.charYaw = fp.yaw;
            fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
          } else {
            if (obbyRes.carryDx !== 0 || obbyRes.carryDz !== 0) {
              const [cx, cz] = resolveWalkPosition(fp.x + obbyRes.carryDx, fp.z + obbyRes.carryDz, fp.feetY);
              fp.x = cx;
              fp.z = cz;
            }

            const groundSurfaceY = getWalkSurfaceHeight(fp.x, fp.z, fp.feetY);
            const surfaceY = Math.max(groundSurfaceY, obbyRes.surfaceY, gamesRes.surfaceY);

            if (obbyRes.bounceVy > 0) {
              fp.jumpVy = obbyRes.bounceVy;
              fp.coyoteTimer = 0;
            }

            const trampVy = attractionsBounceVy(fp.x, fp.feetY, fp.z, fp.jumpVy);
            if (trampVy > 0) {
              fp.jumpVy = trampVy;
              fp.coyoteTimer = 0;
            }

            if (obbyRes.climbing || gamesRes.climbing) {
              const climbInput = inFwd > 0.08 || pressedKeys.has("Space") ? 1 : inFwd < -0.08 ? -0.7 : 0;
              if (climbInput !== 0) {
                fp.feetY = Math.max(surfaceY, fp.feetY + climbInput * 4.75 * dt);
              }
              fp.jumpVy = 0;
              fp.walkSurfaceY = surfaceY;
              fp.jumpY = Math.max(0, fp.feetY - surfaceY);
              fp.coyoteTimer = 0.12;
            } else {
              const isGrounded = fp.feetY <= surfaceY + 0.08 && fp.jumpVy <= 0;
              if (isGrounded) {
                fp.coyoteTimer = 0.11;
                if (fp.parachuting) {
                  // Touchdown via the grounded branch (slow chute descent
                  // snaps here before crossing in the falling branch):
                  // always retire the chute state on landing.
                  fp.parachuting = false;
                  gtaVehicles.updateParachuteVisual(false);
                  callbacks.onVehicleStateChange?.(null);
                  callbacks.onGameEvent?.("Landed safely!");
                }
                if (!Number.isFinite(fp.walkSurfaceY) || Math.abs(fp.walkSurfaceY - surfaceY) > 0.65) {
                  fp.walkSurfaceY = surfaceY;
                } else {
                  fp.walkSurfaceY += (surfaceY - fp.walkSurfaceY) * (1 - Math.exp(-dt * 24));
                }
                fp.feetY = fp.walkSurfaceY;
                fp.jumpY = 0;
                fp.jumpVy = 0;
              } else {
                fp.coyoteTimer = Math.max(0, fp.coyoteTimer - dt);
                fp.feetY += fp.jumpVy * dt;
                if (fp.parachuting) {
                  fp.jumpVy = Math.max(fp.jumpVy - 5.5 * dt, -4.2);
                } else {
                  fp.jumpVy -= 16.0 * dt;
                }
                if (fp.feetY <= surfaceY) {
                  fp.feetY = surfaceY;
                  fp.walkSurfaceY = surfaceY;
                  fp.jumpY = 0;
                  fp.jumpVy = 0;
                  fp.coyoteTimer = 0.11;
                  if (fp.parachuting) {
                    fp.parachuting = false;
                    gtaVehicles.updateParachuteVisual(false);
                    callbacks.onVehicleStateChange?.(null);
                    callbacks.onGameEvent?.("Landed safely!");
                  }
                } else {
                  fp.walkSurfaceY = surfaceY;
                  fp.jumpY = Math.max(0.04, fp.feetY - surfaceY);
                  if (fp.parachuting) {
                    gtaVehicles.updateParachuteVisual(true, fp.x, fp.feetY, fp.z, fp.charYaw);
                    callbacks.onVehicleStateChange?.({
                      kind: "parachute",
                      name: "Parachute",
                      speed: Math.hypot(fp.vx, fp.vz),
                      altitude: Math.max(0, fp.feetY - surfaceY),
                    });
                  }
                }
              }
            }
          }
        }

        if (fp.settleT < 1) {
          fp.settleT = Math.min(1, fp.settleT + dt * 3.4);
        }
        const settleEase = 1 - (1 - fp.settleT) ** 3;
        const settleLift = (1 - settleEase) * 1.15;

        const horizSpeed = Math.hypot(fp.x - prevX, fp.z - prevZ) / Math.max(0.001, dt);
        fp.horizSpeed = horizSpeed;
        if (fp.knockState === "normal") {
          fp.sprinting = sprint && horizSpeed > 5.8;

          // Sprinting Player–NPC Momentum Knockdown + Universal Object/Building 5s Shatter!
          // Threshold must stay above normal walk speed (5.8): plain walking
          // into furniture/signs should bump, not shatter, the town.
          if (fp.sprinting || horizSpeed > 8.0) {
            smashObjectsAt(fp.x, fp.z, fp.vx, fp.vz, horizSpeed, 0.65, true);
            for (let i = 0; i < cachedVillagers.length; i++) {
              const v = cachedVillagers[i];
              if (!v || !v.group?.visible || v.knockedState !== "normal") continue;
              const dx = v.x - fp.x;
              const dz = v.z - fp.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 1.08 && Math.abs(fp.feetY - (v.y || 0)) < 1.6) {
                const nx = dist > 0.01 ? dx / dist : Math.sin(fp.charYaw);
                const nz = dist > 0.01 ? dz / dist : Math.cos(fp.charYaw);
                const launch = Math.max(6.2, horizSpeed * 1.24);
                const knocked = v.applyImpactImpulse(
                  nx * launch + fp.vx * 0.35,
                  3.9 + horizSpeed * 0.24,
                  nz * launch + fp.vz * 0.35,
                  1.05,
                );
                if (knocked) {
                  physicsSandbox.playOofImpact(false);
                  gta6System.addCash(20);
                  gta6System.addHeat(1, "Tackled a Bloxisland citizen!");
                  callbacks.onGameEvent?.("Sprint tackle! Knocked down NPC!");
                }
              }
            }
          }

          if (horizSpeed > 0.25) {
            const moveYaw = Math.atan2(-fp.vx, -fp.vz);
            fp.charYaw += wrapPi(moveYaw - fp.charYaw) * (1 - Math.exp(-dt * 14));
          }
        }

        const islandGroundY = getIslandGroundHeight(fp.x, fp.z);
        fp.y = fp.feetY + FP_EYE_HEIGHT + settleLift;
        positionThirdPersonCamera(fp.x, fp.feetY + 1.52 + settleLift, fp.z, 1.0, islandGroundY, dt);

        applyOutdoorLightIntensities();
        skyDome.visible = true;
        skyDome.position.set(fp.x, 0, fp.z);
        oceanMesh.position.set(fp.x, -0.56, fp.z);
        grassUniforms.uFocusXZ.value.set(fp.x, fp.z);
        grassUniforms.uHorizonRange.value.set(96, 238);
        updateTexelSnappedSun(fp.x + fwdX * 18, fp.z + fwdZ * 18);
        reportFpCameraChange(fp.x, fp.z);

        const walkAnim =
          fp.knockState === "tumble"
            ? "tumble"
            : fp.knockState === "getup"
              ? "getup"
              : hussSystem.isHussActive() && horizSpeed < 1.2 && fp.jumpY <= 0.03
                ? "huss"
                : fp.jumpY > 0.03
                  ? "jump"
                  : fp.sprinting
                    ? "run"
                    : horizSpeed > 0.35
                      ? "walk"
                      : waveTimer > 0
                        ? "wave"
                        : "idle";

        const tumbleLift = fp.knockState !== "normal" ? 0.32 * Math.abs(Math.sin(fp.tumblePitch)) : 0;
        localAvatarRig.root.visible = !ogMode;
        localAvatarRig.root.position.set(fp.x, fp.feetY + settleLift + tumbleLift, fp.z);
        localAvatarRig.applyPose({
          dt,
          t,
          yaw: fp.charYaw,
          pitch: 0,
          speed: horizSpeed,
          anim: walkAnim,
          jumpY: fp.jumpY,
          waveTimer,
          isFirstPerson: false,
        });
        if (fp.knockState !== "normal") {
          localAvatarRig.root.rotation.set(fp.tumblePitch, fp.charYaw + Math.PI, fp.tumbleRoll);
        } else {
          localAvatarRig.root.rotation.x = 0;
          localAvatarRig.root.rotation.z = 0;
        }
      }
    } else {
      applyOutdoorLightIntensities();
      let handledByFpSwoop = false;
      let swoopHideHead = false;
      if (introSweep.active) {
        if (currentWorld || bootWaitElapsed > 0.45) {
          introSweep.elapsed += dt;
        } else {
          bootWaitElapsed += dt;
        }
        const homeZ = getHomeZoom();
        const overviewZoom = homeZ * 0.88;
        cam.goalZoom = homeZ;

        const panStart = introSweep.holdSec;
        const orbitStart = panStart + introSweep.panDurSec;
        const walkStart = orbitStart + introSweep.orbitDurSec;

        if (introSweep.elapsed < panStart) {
          // Stage 0: Hold close on the Bloxisland Contributions Sign
          cam.tx = introSweep.fromTx;
          cam.ty = introSweep.fromTy;
          cam.tz = introSweep.fromTz;
          cam.zoom = introSweep.fromZoom;
          cam.az = introSweep.fromAz;
          cam.el = introSweep.fromEl;
        } else if (introSweep.elapsed < orbitStart) {
          // Stage 1: Click "Pan" button & pan/zoom out from the Sign to the SimCity aerial overview
          if (!introSweep.firedPan) {
            introSweep.firedPan = true;
            dragMode = "pan";
            callbacks.onIntroDemoStep?.("pan");
          }
          const e = smootherstep01((introSweep.elapsed - panStart) / introSweep.panDurSec);
          cam.tx = introSweep.fromTx + (HOME_TX - introSweep.fromTx) * e;
          cam.ty = introSweep.fromTy + (0 - introSweep.fromTy) * e;
          cam.tz = introSweep.fromTz + (HOME_TZ - introSweep.fromTz) * e;
          cam.zoom = introSweep.fromZoom + (overviewZoom - introSweep.fromZoom) * e;
          cam.az = introSweep.fromAz + (HOME_AZ - introSweep.fromAz) * e;
          cam.el = introSweep.fromEl + (HOME_EL - introSweep.fromEl) * e;
        } else if (introSweep.elapsed < walkStart) {
          // Stage 2: Click "Orbit" button & sweep a full 360° around the town
          if (!introSweep.firedOrbit) {
            introSweep.firedOrbit = true;
            dragMode = "orbit";
            callbacks.onIntroDemoStep?.("orbit");
          }
          const e = smootherstep01((introSweep.elapsed - orbitStart) / introSweep.orbitDurSec);
          cam.tx = HOME_TX;
          cam.ty = 0;
          cam.tz = HOME_TZ;
          cam.zoom = overviewZoom;
          cam.az = HOME_AZ + Math.PI * 2 * e;
          cam.el = HOME_EL - Math.sin(e * Math.PI) * 0.08;
        } else {
          // Stage 3: Click "Walk" button & swoop seamlessly into 1st-person street mode
          if (!introSweep.firedWalk) {
            introSweep.firedWalk = true;
            const [wx, wz] = resolveWalkPosition(introSweep.walkX, introSweep.walkZ);
            introSweep.walkX = wx;
            introSweep.walkZ = wz;
            fp.x = wx;
            fp.z = wz;
            introSweep.walkYaw = Math.atan2(-(2.4 - wx), -(-18.5 - wz));
            fp.yaw = fp.goalYaw = introSweep.walkYaw;
            fp.charYaw = introSweep.walkYaw;
            introSweep.walkPitch = TP_DEFAULT_PITCH;
            introSweep.usingFpCam = true;
            dragMode = "walk";
            callbacks.onIntroDemoStep?.("walk");
          }

          const rawW = (introSweep.elapsed - walkStart) / introSweep.walkDurSec;
          if (rawW < 1) {
            handledByFpSwoop = true;
            swoopHideHead = false;
            const e = smootherstep01(rawW);
            const fov1 = getBaseFpFov();
            const lookDist1 = TP_DEFAULT_DIST;
            const h0 = BASE_FRUSTUM / overviewZoom;
            const tanHalf1 = Math.tan(THREE.MathUtils.degToRad(fov1 * 0.5));
            const h1 = lookDist1 * tanHalf1;
            const tanHalf0 = h0 / 5600;
            const curH = h0 * Math.pow(h1 / h0, e);
            const curTanHalf = tanHalf0 + (tanHalf1 - tanHalf0) * Math.pow(e, 1.35);
            const curFov = THREE.MathUtils.radToDeg(Math.atan(curTanHalf) * 2);
            const curDist = curH / curTanHalf;

            const wYaw = introSweep.walkYaw;
            const wPitch = introSweep.walkPitch;
            const walkGroundY = getIslandGroundHeight(introSweep.walkX, introSweep.walkZ);
            const t1X = introSweep.walkX;
            const t1Y = walkGroundY + 1.52;
            const t1Z = introSweep.walkZ;

            const orbitEndAz = HOME_AZ + Math.PI * 2;
            const curTx = HOME_TX + (t1X - HOME_TX) * e;
            const curTy = t1Y * e;
            const curTz = HOME_TZ + (t1Z - HOME_TZ) * e;
            const curAz = orbitEndAz + wrapPi(wYaw - orbitEndAz) * e;
            const curEl = HOME_EL + (-wPitch - HOME_EL) * e;

            const px = curTx + Math.sin(curAz) * Math.cos(curEl) * curDist;
            const py = curTy + Math.sin(curEl) * curDist;
            const pz = curTz + Math.cos(curAz) * Math.cos(curEl) * curDist;

            skyDome.visible = true;
            skyDome.position.set(px, py, pz);
            fpCamera.fov = curFov;
            fpCamera.near = Math.max(0.14, Math.min(120, curDist * 0.25));
            fpCamera.far = Math.max(820, curDist + 950);
            fpCamera.position.set(px, py, pz);
            fpCamera.lookAt(curTx, curTy, curTz);
            fpCamera.updateProjectionMatrix();
            fpCamera.updateMatrixWorld();
            syncComposerCamera(fpCamera);

            const groundFocusX = HOME_TX + (introSweep.walkX - HOME_TX) * e;
            const groundFocusZ = HOME_TZ + (introSweep.walkZ - HOME_TZ) * e;

            const azDeltaFromHome = wrapPi(curAz - HOME_AZ);
            if (
              callbacks.onCameraChange &&
              (Number.isNaN(lastReportedAz) ||
                Math.abs(curAz - lastReportedAz) > 0.004 ||
                Math.hypot(groundFocusX - lastReportedTx, groundFocusZ - lastReportedTz) > 1.0)
            ) {
              lastReportedAz = curAz;
              lastReportedHome = false;
              lastReportedTx = groundFocusX;
              lastReportedTz = groundFocusZ;
              callbacks.onCameraChange({
                az: curAz,
                el: -curEl,
                zoom: 1,
                tx: groundFocusX,
                tz: groundFocusZ,
                azDeltaFromHome,
                isHome: false,
                fpActive: false,
              });
            }

            oceanMesh.position.set(groundFocusX, -0.56, groundFocusZ);
            grassUniforms.uFocusXZ.value.set(groundFocusX, groundFocusZ);
            grassUniforms.uHorizonRange.value.set(
              145 + (96 - 145) * e,
              295 + (238 - 295) * e,
            );
            const sunGoalX = introSweep.walkX - Math.sin(wYaw) * 18;
            const sunGoalZ = introSweep.walkZ - Math.cos(wYaw) * 18;
            updateTexelSnappedSun(
              HOME_TX + (sunGoalX - HOME_TX) * e,
              HOME_TZ + (sunGoalZ - HOME_TZ) * e,
            );
          } else {
            handledByFpSwoop = true;
            introSweep.active = false;
            introSweep.usingFpCam = false;
            const [rx, rz] = resolveWalkPosition(introSweep.walkX, introSweep.walkZ);
            fp.x = rx;
            fp.z = rz;
            const gY = getIslandGroundHeight(rx, rz);
            fp.feetY = gY;
            fp.y = gY + FP_EYE_HEIGHT;
            fp.yaw = fp.goalYaw = introSweep.walkYaw;
            fp.charYaw = introSweep.walkYaw;
            fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
            fp.vx = 0;
            fp.vz = 0;
            fp.jumpY = 0;
            fp.jumpVy = 0;
            fp.horizSpeed = 0;
            fp.sprinting = false;
            fp.settleT = 1;
            fp.active = true;
            hasWalkedOnce = true;
            dragMode = "walk";

            cam.tx = cam.goalTx = HOME_TX;
            cam.ty = cam.goalTy = 0;
            cam.tz = cam.goalTz = HOME_TZ;
            cam.zoom = cam.goalZoom = homeZ;
            cam.az = cam.goalAz = HOME_AZ;
            cam.el = cam.goalEl = HOME_EL;

            skyDome.visible = true;
            skyDome.position.set(fp.x, 0, fp.z);
            fpCamera.fov = getBaseFpFov();
            fpCamera.near = 0.14;
            fpCamera.far = 820;
            fpCamera.updateProjectionMatrix();
            positionThirdPersonCamera(fp.x, gY + 1.52, fp.z, 1.0, gY, 0.016);
            syncComposerCamera(fpCamera);
            canvas.style.cursor = idleCursor();
            callbacks.onDragModeChange?.("walk");

            oceanMesh.position.set(fp.x, -0.56, fp.z);
            grassUniforms.uFocusXZ.value.set(fp.x, fp.z);
            grassUniforms.uHorizonRange.value.set(96, 238);
            updateTexelSnappedSun(
              fp.x - Math.sin(fp.yaw) * 18,
              fp.z - Math.cos(fp.yaw) * 18,
            );

            localAvatarRig.setFirstPersonMode(false);
            localAvatarRig.root.visible = !ogMode;
            localAvatarRig.root.position.set(fp.x, gY, fp.z);
            localAvatarRig.applyPose({
              dt,
              t,
              yaw: fp.charYaw,
              pitch: 0,
              speed: 0,
              anim: waveTimer > 0 ? "wave" : "idle",
              jumpY: 0,
              waveTimer,
              isFirstPerson: false,
            });
          }
        }
      } else {
        const damp = 1 - Math.exp(-dt * 11);
        cam.tx += (cam.goalTx - cam.tx) * damp;
        cam.ty += (cam.goalTy - cam.ty) * damp;
        cam.tz += (cam.goalTz - cam.tz) * damp;
        cam.zoom += (cam.goalZoom - cam.zoom) * damp;
        cam.az += (cam.goalAz - cam.az) * damp;
        cam.el += (cam.goalEl - cam.el) * damp;
      }

      if (!handledByFpSwoop) {
        skyDome.visible = false;
        const camDist = 240;
        const horiz = Math.cos(cam.el) * camDist;
        camera.position.set(
          cam.tx + Math.sin(cam.az) * horiz,
          cam.ty + Math.sin(cam.el) * camDist,
          cam.tz + Math.cos(cam.az) * horiz,
        );
        camera.lookAt(cam.tx, cam.ty, cam.tz);
        camera.zoom = cam.zoom;
        camera.updateProjectionMatrix();

        const azDeltaFromHome = wrapPi(cam.az - HOME_AZ);
        const isHome =
          !introSweep.active &&
          Math.abs(azDeltaFromHome) < 0.03 &&
          Math.abs(cam.el - HOME_EL) < 0.03 &&
          Math.abs(cam.zoom - getHomeZoom()) < 0.04 &&
          Math.hypot(cam.tx - HOME_TX, cam.tz - HOME_TZ) < 1.2;

        if (
          callbacks.onCameraChange &&
          (Number.isNaN(lastReportedAz) ||
            Math.abs(cam.az - lastReportedAz) > 0.004 ||
            Math.hypot(cam.tx - lastReportedTx, cam.tz - lastReportedTz) > 1.0 ||
            isHome !== lastReportedHome)
        ) {
          lastReportedAz = cam.az;
          lastReportedHome = isHome;
          lastReportedTx = cam.tx;
          lastReportedTz = cam.tz;
          callbacks.onCameraChange({
            az: cam.az,
            el: cam.el,
            zoom: cam.zoom,
            tx: cam.tx,
            tz: cam.tz,
            azDeltaFromHome,
            isHome,
            fpActive: false,
          });
        }

        oceanMesh.position.set(cam.tx, -0.56, cam.tz);
        grassUniforms.uFocusXZ.value.set(cam.tx, cam.tz);
        const lowHorizonT = Math.max(0, Math.min(1, (cam.el - 0.14) / 0.24));
        const lowHorizonSmooth = lowHorizonT * lowHorizonT * (3 - 2 * lowHorizonT);
        grassUniforms.uHorizonRange.value.set(
          72 + (145 - 72) * lowHorizonSmooth,
          142 + (295 - 142) * lowHorizonSmooth,
        );
        updateTexelSnappedSun(cam.tx, cam.tz);
      }

      if (!fp.active) {
        const avatarGroundY = getIslandGroundHeight(fp.x, fp.z);
        fp.feetY = avatarGroundY;
        fp.horizSpeed = 0;
        fp.sprinting = false;
        localAvatarRig.root.visible = !ogMode;
        localAvatarRig.root.position.set(fp.x, avatarGroundY, fp.z);
        localAvatarRig.applyPose({
          dt,
          t,
          yaw: fp.yaw,
          pitch: 0,
          speed: 0,
          anim: hussSystem.isHussActive() ? "huss" : waveTimer > 0 ? "wave" : "idle",
          jumpY: 0,
          waveTimer,
          isFirstPerson: swoopHideHead,
        });
      }
    }

    if (!ogMode) {
      const useMouseAim =
        document.pointerLockElement !== canvas &&
        fpAim.isMouse &&
        weaponsSystem.isGunEquipped();
      weaponsSystem.update(dt, fp, {
        t,
        walkActive: fp.active,
        hiddenInVehicleOrInterior:
          interiorSystem.isInside() ||
          gtaVehicles.isDriving() ||
          interiorSystem.isRiding() ||
          fp.knockState !== "normal",
        isFirstPersonView: !localAvatarRig.headPivot.visible,
        aimPitch: fp.pitch,
        aimNdcX: useMouseAim ? fpAim.ndcX : 0,
        aimNdcY: useMouseAim ? fpAim.ndcY : 0,
        isIdlePose:
          fp.active &&
          fp.horizSpeed <= 0.35 &&
          !fp.sprinting &&
          fp.jumpY <= 0.03 &&
          waveTimer <= 0 &&
          !hussSystem.isHussActive(),
        fireHeld: pressedKeys.has("KeyF"),
        rightArm: localAvatarRig.rightArm,
        fpCamera,
        villagers: cachedVillagers,
        noobNpcs: physicsSandbox.getNoobNpcs(),
        remotePlayers: remotePlayers.peers,
        nonHumanoidEntities: cachedNonHumanoidTargets,
        vehicleEntities: cachedVehicles,
        gtaVehiclesList: gtaVehicles.getDestructibleVehicles(),
        excludeHitRoots: [
          localAvatarRig.root,
          villagersGroup,
          remotePlayers.group,
          skyDome,
          oceanMesh,
          fpCamera,
          selectionHalo,
          plotMarker.group,
          weaponsSystem.root,
        ],
      });
    }

    // 4. Step remote multiplayer peers & contextual [E] interaction scanner
    remotePlayers.group.visible = !ogMode;
    if (!ogMode) {
      remotePlayers.step(dt, t, {
        localRoomId: interiorSystem.getCurrentRoomId(),
        interiorOrigin: INTERIOR_ORIGIN,
        resolveRidePose: (rideId, seat) => interiorSystem.computePassengerPose(rideId, seat),
        getGroundHeight: getIslandGroundHeight,
      });
    }

    if ((frameTick & 3) === 0) {
      refreshInteractionTarget();
    }

    processPendingHover();

    if (!ogMode && !interiorSystem.isInside() && highlightedId && creationEntities.has(highlightedId)) {
      const myEnt = creationEntities.get(highlightedId);
      if (myEnt.y <= 2.5) {
        selectionHalo.visible = true;
        selectionHalo.position.set(myEnt.x, 0.122, myEnt.z);
        const haloBase = Math.max(1.8, (myEnt.footprintRadius || 2.8) + 0.6);
        selectionHalo.scale.setScalar(haloBase * (1 + Math.sin(t * 2.5) * 0.035));
      } else {
        selectionHalo.visible = false;
      }
    } else {
      selectionHalo.visible = false;
    }

    if (plotMarker.group.visible) {
      const baseR = plotMarker.getPlotRadius();
      plotMarker.ring.scale.setScalar(baseR * (1 + Math.sin(t * 3.2) * 0.035));
      if (plotMarker.scaffoldGroup.visible) {
        const orbitR = Math.max(0.75, Math.min(3.4, baseR * 0.36));
        const orbitY = Math.max(1.0, Math.min(3.6, 0.9 + baseR * 0.22));
        plotMarker.floatingCubes.forEach((cube, idx) => {
          const ang = t * 2.2 + (idx * Math.PI * 2) / 3;
          cube.position.set(
            Math.cos(ang) * orbitR,
            orbitY + Math.sin(t * 3.8 + idx * 1.4) * 0.38,
            Math.sin(ang) * orbitR,
          );
          cube.rotation.y = t * 1.8 + idx;
          cube.rotation.x = Math.sin(t * 2.1 + idx) * 0.35;
        });
      }
    }

    renderer.render(scene, fp.active || introSweep.usingFpCam ? fpCamera : camera);

    if (ogMode && currentWorld) {
      ogSettledFrames++;
      if (ogSettledFrames >= 6 && !window.__geminIslandOgReady) {
        window.__geminIslandOgReady = true;
      }
    }

    scheduleNextFrame();
  }

  // Pre-warm WebGL shaders for both perspective (walk/swoop) and orthographic cameras
  try {
    const prevSkyVis = skyDome.visible;
    skyDome.visible = true;
    renderer.compile(scene, fpCamera);
    skyDome.visible = prevSkyVis;
    renderer.compile(scene, camera);
  } catch {
    // ignore shader pre-warm warnings on software WebGL contexts
  }

  const skyTextures = {
    huss: scene.background,
    day: makeMeadowSkyTexture("day"),
    sunset: makeMeadowSkyTexture("sunset"),
    night: makeMeadowSkyTexture("night"),
  };

  function applySeasonalLightingTint(cfg) {
    const scfg = seasonsSystem.getSeasonConfig();
    if (!scfg) return;
    sun.color.setHex(cfg.sunColor).lerp(scfg.sunTint, 0.24);
    hemi.color.setHex(cfg.hemiSky).lerp(scfg.hemiTint, 0.26);
    if (scene.fog) {
      scene.fog.color.setHex(cfg.fogColor).lerp(scfg.fogTint, 0.28);
    }
  }

  function setTimeOfDay(presetName = "huss") {
    const key = TIME_OF_DAY_PRESETS[presetName] ? presetName : "huss";
    currentTimeOfDay = key;
    const cfg = TIME_OF_DAY_PRESETS[key];
    scene.background = skyTextures[key];
    if (scene.fog) {
      scene.fog.color.setHex(cfg.fogColor);
      scene.fog.density = cfg.fogDensity;
    }
    sun.color.setHex(cfg.sunColor);
    sun.intensity = cfg.sunIntensity;
    SUN_OFFSET.set(cfg.sunOffset[0], cfg.sunOffset[1], cfg.sunOffset[2]);
    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGround);
    hemi.intensity = cfg.hemiIntensity;
    rim.color.setHex(cfg.rimColor);
    rim.intensity = cfg.rimIntensity;
    renderer.toneMappingExposure = cfg.exposure;
    applySeasonalLightingTint(cfg);
    if (skyDome?.material?.uniforms) {
      const u = skyDome.material.uniforms;
      u.uSunDir.value.set(cfg.sunOffset[0], cfg.sunOffset[1], cfg.sunOffset[2]).normalize();
      u.uZenith.value.set(cfg.zenith[0], cfg.zenith[1], cfg.zenith[2]);
      u.uMidSky.value.set(cfg.mid[0], cfg.mid[1], cfg.mid[2]);
      u.uHorizon.value.set(cfg.horizon[0], cfg.horizon[1], cfg.horizon[2]);
      u.uSunTint.value.set(cfg.sunTint[0], cfg.sunTint[1], cfg.sunTint[2]);
      u.uNightMix.value = cfg.nightMix;
    }
    audioEngine.setAtmosphere({ timeOfDay: key });
    return key;
  }

  function setSeason(seasonId = "spring") {
    const next = seasonsSystem.setSeason(seasonId);
    const cfg = TIME_OF_DAY_PRESETS[currentTimeOfDay] || TIME_OF_DAY_PRESETS.huss;
    applySeasonalLightingTint(cfg);
    audioEngine.setAtmosphere({ season: next });
    return next;
  }

  function triggerHussEmote(opts = {}) {
    if (opts.enterWalk && !fp.active) {
      setDragMode("walk");
    }
    return hussSystem.triggerHussEmote({
      onHussCaption: (caption) => callbacks.onHussCaption?.(caption),
      onReward: (_amt, msg) => callbacks.onGameEvent?.(msg),
    });
  }

  function teleportToHussCourt(enterWalk = true) {
    teleportToLocation(hussSystem.COURT_POS.x, hussSystem.COURT_POS.z + 2.8, 0, {
      enterWalk,
      y: 0,
      zoom: 1.35,
    });
  }

  function teleportToLocation(x, z, yaw = 0, opts = {}) {
    if (gtaVehicles.isDriving()) {
      exitGtaVehicle();
    }
    if (fp.parachuting) {
      fp.parachuting = false;
      gtaVehicles.updateParachuteVisual(false);
      callbacks.onVehicleStateChange?.(null);
    }
    if (interiorSystem?.isInside?.()) {
      exitCurrentBuilding();
    }
    if (interiorSystem?.getRidingState?.()) {
      hopOffCurrentVehicle();
    }
    if (opts.enterWalk && !fp.active) {
      setDragMode("walk");
    }
    // Always relocate the avatar with the teleport — even in Pan/Orbit,
    // where only the camera was focused. Otherwise switching to Walk
    // afterwards strands the player at the pre-teleport spot.
    const [cx, cz] = clampPointToIsland(x, z, 2.5);
    const targetY = Number.isFinite(opts.y) ? opts.y : getIslandGroundHeight(cx, cz);
    fp.x = cx;
    fp.z = cz;
    fp.feetY = targetY;
    fp.walkSurfaceY = targetY;
    fp.y = targetY + FP_EYE_HEIGHT;
    fp.vx = 0;
    fp.vz = 0;
    fp.jumpY = 0;
    fp.jumpVy = 0;
    fp.knockState = "normal";
    fp.knockTimer = 0;
    fp.tumblePitch = 0;
    fp.tumbleRoll = 0;
    fp.coyoteTimer = 0.11;
    fp.yaw = fp.goalYaw = Number.isFinite(yaw) ? yaw : 0;
    fp.charYaw = fp.yaw;
    fp.pitch = fp.goalPitch = TP_DEFAULT_PITCH;
    if (!fp.active) {
      focusOn(x, z, opts.zoom ?? 1.38);
    }
  }

  function teleportToObby(stage = null, enterWalk = true) {
    const before = obbySystem.getState();
    const sp =
      stage != null && obbySystem.jumpToStage
        ? obbySystem.jumpToStage(stage)
        : obbySystem.getCheckpointSpawn(stage ?? before.stage);
    teleportToLocation(sp.x, sp.z, sp.yaw, { enterWalk, y: sp.y, zoom: 1.2 });
    const st = obbySystem.getState();
    if (stage != null && st.won && !before.won) {
      callbacks.onObbyEvent?.({ type: "win", stage: 7, stageName: st.stageName });
    }
    callbacks.onObbyStateChange?.({
      nearObby: true,
      stage: st.stage,
      totalStages: st.totalStages,
      stageName: st.stageName,
      won: st.won,
    });
    return sp;
  }

  function teleportToGame(gameId, enterWalk = true) {
    if (gameId === "obby") {
      return teleportToObby(null, enterWalk);
    }
    const sp = gamesSystem.getGameSpawn(gameId);
    if (!sp) return null;
    teleportToLocation(sp.x, sp.z, sp.yaw, { enterWalk, y: sp.y ?? 0, zoom: 1.22 });
    return sp;
  }

  function triggerGameQuickAction() {
    return gamesSystem.triggerQuickAction(fp.x, fp.z, callbacks);
  }

  function respawnAtObbyCheckpoint() {
    const sp = obbySystem.getCheckpointSpawn();
    teleportToLocation(sp.x, sp.z, sp.yaw, { enterWalk: true, y: sp.y });
    return sp;
  }

  function resetObbyCourse() {
    const sp = obbySystem.resetToStart();
    teleportToLocation(sp.x, sp.z, sp.yaw, { enterWalk: true, y: sp.y });
    callbacks.onObbyStateChange?.({
      nearObby: true,
      stage: 1,
      totalStages: 7,
      stageName: "Rainbow Stud Steps",
      won: false,
    });
    return sp;
  }

  function triggerJump() {
    if (!fp.active || interiorSystem?.isInside?.() || interiorSystem?.getRidingState?.()) return;
    if (fp.jumpY <= 0.08 || fp.coyoteTimer > 0) {
      fp.jumpVy = 6.35 * (fp.jumpMult || 1.0);
      fp.coyoteTimer = 0;
      obbySystem.playJumpSfx();
    }
  }

  requestAnimationFrame(animate);

  return {
    applyWorldSnapshot,
    applyLiveFeeds,
    setSpotPickerState,
    setPreviewPrompt,
    focusCreationById,
    focusOn,
    teleportToLocation,
    teleportToObby,
    teleportToGame,
    triggerGameQuickAction,
    respawnAtObbyCheckpoint,
    resetObbyCourse,
    triggerJump,
    getObbyState: () => obbySystem.getState(),
    getGameStats: () => gamesSystem.getStats(),
    setTimeOfDay,
    getTimeOfDay: () => currentTimeOfDay,
    setSeason,
    getSeason: () => seasonsSystem.getSeason(),
    dispenseBloxyCola: () => physicsSandbox.dispenseBloxyCola(),
    resetBlockTowers: () => physicsSandbox.resetBlockTowers(),
    setCameraPose,
    recenterCamera,
    setDragMode,
    getDragMode,
    setJoystickInput,
    enterFirstPerson: () => setDragMode("walk"),
    exitFirstPerson: () => setDragMode("pan"),
    isFirstPerson: () => fp.active,
    releaseWalkPointerLock,
    setLocalAppearance,
    getLocalAppearance,
    triggerLocalWave,
    triggerHussEmote,
    teleportToHussCourt,
    getLocalMultiplayerPose,
    syncMultiplayerWelcome,
    upsertRemotePlayer,
    updateRemotePlayerPose,
    updateRemotePlayerProfile,
    triggerRemotePlayerEmote,
    removeRemotePlayer,
    getRemotePlayerCount,
    triggerActiveInteraction,
    getActiveInteractionPrompt,
    enterBuildingById,
    exitCurrentBuilding,
    isInsideBuilding: () => interiorSystem.isInside(),
    getCurrentRoomId: () => interiorSystem.getCurrentRoomId(),
    boardVehicleById,
    hopOffCurrentVehicle,
    exitGtaVehicle,
    isDrivingGtaVehicle: () => gtaVehicles.isDriving(),
    getGtaVehicleLocation: (id) => gtaVehicles.getVehicleLocation(id),
    resetActiveGtaVehicle: () => gtaVehicles.resetActiveVehicle(),
    resetGtaAircraft: () => gtaVehicles.resetAircraftToHome(),
    summonGtaVehicle: (kindOrId) => {
      const px = fp.active ? fp.x : cam.tx;
      const pz = fp.active ? fp.z : cam.tz;
      const pyaw = fp.active ? fp.yaw : cam.az;
      return gtaVehicles.summonVehicleNear(kindOrId, px, pz, pyaw);
    },
    switchProtagonist: (id) => {
      const preset = ROBLOX_AVATAR_PRESETS.find((p) => p.id === id);
      if (!preset) return false;
      setLocalAppearance(preset.appearance);
      gta6System.setProtagonist(id);
      if (!fp.active) setDragMode("walk");
      callbacks.onGameEvent?.(
        id === "jason" ? "Switched to Jason (Blox)!" : "Switched to Lucia (Blox)!",
      );
      return true;
    },
    getGta6State: () => gta6System.getStateSnapshot(),
    getWeaponState: () => weaponsSystem.getHudState(),
    triggerWeaponAttack: () => weaponsSystem.triggerAttack(),
    triggerWeaponReload: () => weaponsSystem.triggerReload(),
    dispose: () => {
      weaponsSystem.dispose();
      physicsSandbox.dispose?.();
      gta6System.dispose?.();
    },
    payGta6Bribe: () => gta6System.payBribe(),
    postBloxTokClip: (text) => {
      gta6System.addCash(15);
      gta6System.postSocialClip(text);
    },
    getMinimapState: () => ({
      px: fp.active ? fp.x : cam.tx,
      pz: fp.active ? fp.z : cam.tz,
      pyaw: fp.active ? fp.yaw : cam.az,
      fpActive: fp.active,
      vehicles: gtaVehicles.getVehicleMarkers(),
      weaponPeds: (weaponsSystem.getPedestals?.() || []).map((p) => ({
        x: p.x,
        z: p.z,
        available: Boolean(p.available),
      })),
    }),
    playBuildReadyChime: () => audioEngine.playPickup(),
    toggleAudioMute: () => audioEngine.toggleMute(),
    isAudioMuted: () => audioEngine.isMuted(),
    setAudioVolume: (v) => audioEngine.setVolume(v),
    getAudioVolume: () => audioEngine.getVolume(),
    setBgmTrack: (id) => audioEngine.setBgmTrack(id),
    cycleBgmTrack: () => audioEngine.cycleBgmTrack(),
    getBgmTrack: () => audioEngine.getBgmTrack(),
    getBgmTracks: () => audioEngine.getBgmTracks(),
    loadCustomAudioFile: (file) => audioEngine.loadCustomAudioFile(file),
    getRidingState: () => interiorSystem.getRidingState(),
    getCameraTarget: () =>
      fp.active ? { x: fp.x, z: fp.z, zoom: 1 } : { x: cam.tx, z: cam.tz, zoom: cam.zoom },
    getCameraState: () => ({
      tx: cam.tx,
      ty: cam.ty,
      tz: cam.tz,
      zoom: cam.zoom,
      az: cam.az,
      el: cam.el,
      dragMode,
      introActive: introSweep.active,
      fpActive: fp.active,
      fpX: fp.x,
      fpY: fp.y,
      fpZ: fp.z,
      fpYaw: fp.yaw,
      fpPitch: fp.pitch,
      joyRight: fpJoystick.right,
      joyFwd: fpJoystick.fwd,
      insideRoom: interiorSystem.getCurrentRoomId(),
      riding: interiorSystem.getRidingState(),
    }),
    getPlotRadius: () => plotMarker.getPlotRadius(),
    isPointerActive: () =>
      Boolean(pointerGesture) ||
      Boolean(fpTouchLook) ||
      Math.hypot(fpJoystick.right, fpJoystick.fwd) > 0.01 ||
      activePointers.size > 0,
    getCreationEntity: (id) => ensureCreationBuilt(id),
    getPerfStats: () => {
      const summarize = (root) => {
        let meshes = 0;
        let shadowCasters = 0;
        let triangles = 0;
        let frozenMeshes = 0;
        root.traverse((o) => {
          if (!o.isMesh) return;
          meshes++;
          if (o.castShadow) shadowCasters++;
          if (o.matrixAutoUpdate === false) frozenMeshes++;
          const g = o.geometry;
          if (g) {
            const tri = g.index
              ? g.index.count / 3
              : (g.attributes.position?.count || 0) / 3;
            triangles += o.isInstancedMesh ? tri * (o.count || 1) : tri;
          }
        });
        return { meshes, shadowCasters, triangles: Math.round(triangles), frozenMeshes };
      };
      return {
        entityCount: creationEntities.size,
        pendingCreations: pendingCreationSpecs.size,
        isStreamingCreations,
        usePostProcessing,
        isLowTierGpu,
        isTouchDevice,
        activeMaxDpr,
        pixelRatio: renderer.getPixelRatio(),
        shadowRes: SHADOW_RES,
        render: { ...renderer.info.render },
        memory: { ...renderer.info.memory },
        sceneTotal: summarize(scene),
        ground: summarize(groundMesh),
        perimeterTrees: summarize(perimeterTreesGroup),
        paths: summarize(pathsGroup),
        props: summarize(propsGroup),
        creations: summarize(creationsGroup),
        villagers: summarize(villagersGroup),
        remotePlayers: summarize(remotePlayers.group),
      };
    },
  };
}
