import * as THREE from "three";

/**
 * Four-Season Dynamic Atmosphere & Global GPU Particle System (THREE.Points)
 *
 * - Single draw-call BufferGeometry + ShaderMaterial (1,600 GPU-driven particles).
 * - Toroidal camera-following volume (120m x 26m x 120m) so particles always fill the air around the viewer.
 * - Deep season linkage:
 *     * Spring: Pink-white Sakura petals + golden pollen descending in gentle helical spirals.
 *     * Summer: Sunlit golden dust motes by day; glowing yellow-green fireflies bobbing near grass/coast at night.
 *     * Autumn: Orange-red & golden falling leaves driven by strong lateral wind force + flutter tumble.
 *     * Winter: Multi-depth snowflakes of varied sizes + smooth ground & roof frost/snow material transition.
 */

export const SEASONS = ["spring", "summer", "autumn", "winter"];

export const SEASON_CONFIGS = {
  spring: {
    id: "spring",
    label: "Spring",
    index: 0,
    wind: [1.1, 0.35],
    fallSpeed: 1.55,
    spiralAmp: 1.45,
    snowAmount: 0.0,
    groundTint: [1.04, 1.07, 0.96],
    sunTint: new THREE.Color(0xfff1dc),
    hemiTint: new THREE.Color(0xfce7f3),
    fogTint: new THREE.Color(0xd8c9df),
    particleColors: [
      [1.0, 0.78, 0.87], // sakura blossom pink
      [1.0, 0.91, 0.95], // pale sakura white-pink
      [1.0, 0.88, 0.54], // glowing spring pollen
    ],
  },
  summer: {
    id: "summer",
    label: "Summer",
    index: 1,
    wind: [0.45, 0.2],
    fallSpeed: 0.22,
    spiralAmp: 0.65,
    snowAmount: 0.0,
    groundTint: [1.0, 1.02, 0.92],
    sunTint: new THREE.Color(0xfff6d8),
    hemiTint: new THREE.Color(0xdcf0ff),
    fogTint: new THREE.Color(0xa6d8f5),
    particleColors: [
      [1.0, 0.93, 0.62], // sunlit golden dust mote
      [1.0, 0.97, 0.80], // warm sunbeam speck
      [0.74, 1.0, 0.35], // summer night firefly yellow-green
    ],
  },
  autumn: {
    id: "autumn",
    label: "Autumn",
    index: 2,
    wind: [5.4, 2.2],
    fallSpeed: 2.35,
    spiralAmp: 1.85,
    snowAmount: 0.0,
    groundTint: [1.18, 0.86, 0.58],
    sunTint: new THREE.Color(0xffbe7b),
    hemiTint: new THREE.Color(0xfcd5b0),
    fogTint: new THREE.Color(0xc48b6c),
    particleColors: [
      [0.95, 0.34, 0.14], // maple crimson-orange
      [0.98, 0.62, 0.16], // autumn amber
      [0.98, 0.82, 0.24], // golden birch leaf
    ],
  },
  winter: {
    id: "winter",
    label: "Winter",
    index: 3,
    wind: [1.85, 0.95],
    fallSpeed: 2.65,
    spiralAmp: 0.95,
    snowAmount: 1.0,
    groundTint: [0.95, 0.98, 1.04],
    sunTint: new THREE.Color(0xdceeff),
    hemiTint: new THREE.Color(0xcbe2ff),
    fogTint: new THREE.Color(0xc8dcf0),
    particleColors: [
      [1.0, 1.0, 1.0],
      [0.88, 0.95, 1.0],
      [0.80, 0.91, 1.0],
    ],
  },
};

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uFocusXZ;
  uniform vec2 uWind;
  uniform float uFallSpeed;
  uniform float uSpiralAmp;
  uniform float uSeasonMode; // 0=spring, 1=summer, 2=autumn, 3=winter
  uniform float uNightMix;
  uniform float uPixelRatio;

  attribute vec3 aSeed;   // x: phase, y: speedMul, z: size/type
  attribute float aLayer; // 0..1 depth & color selector

  varying float vSeed;
  varying float vLayer;
  varying float vSeasonMode;
  varying float vNightMix;
  varying float vAlpha;
  varying float vSpin;

  const float BOX_XZ = 116.0;
  const float BOX_Y = 26.0;

  void main() {
    vSeed = aSeed.x;
    vLayer = aLayer;
    vSeasonMode = uSeasonMode;
    vNightMix = uNightMix;

    float phase = aSeed.x * 6.2831853;
    float spd = 0.65 + aSeed.y * 0.75;
    float t = uTime;

    // Base local coordinates
    vec3 p = position;

    // Summer night fireflies float near grass/coastline (y: 0.5 -> 5.8m)
    float isFirefly = step(0.5, uSeasonMode) * (1.0 - step(1.5, uSeasonMode)) * smoothstep(0.32, 0.75, uNightMix);
    float isSummerDay = step(0.5, uSeasonMode) * (1.0 - step(1.5, uSeasonMode)) * (1.0 - isFirefly);

    // Horizontal wind drift + helical spiral sway
    float driftX = uWind.x * t * spd;
    float driftZ = uWind.y * t * spd;
    float spiralFreq = mix(1.15, 2.1, step(1.5, uSeasonMode) * (1.0 - step(2.5, uSeasonMode)));
    float swayX = cos(t * spiralFreq * spd + phase) * uSpiralAmp;
    float swayZ = sin(t * spiralFreq * 0.87 * spd + phase * 1.3) * uSpiralAmp;

    // Vertical fall vs gentle buoyancy (summer dust/fireflies)
    float fallDist = uFallSpeed * t * spd;
    float rawY = mix(p.y - fallDist, p.y + sin(t * 0.85 * spd + phase) * 1.6, clamp(isSummerDay + isFirefly, 0.0, 1.0));
    float yWrapped = mod(rawY, BOX_Y);
    if (isFirefly > 0.05) {
      float lowY = 0.55 + mod(aSeed.z * 5.4 + sin(t * 1.3 + phase) * 0.75, 5.4);
      yWrapped = mix(yWrapped, lowY, isFirefly);
    }

    // Toroidal wrap around camera focus XZ so particles always fill the view
    float wx = mod(p.x + driftX + swayX - uFocusXZ.x + BOX_XZ * 0.5, BOX_XZ) - BOX_XZ * 0.5 + uFocusXZ.x;
    float wz = mod(p.z + driftZ + swayZ - uFocusXZ.y + BOX_XZ * 0.5, BOX_XZ) - BOX_XZ * 0.5 + uFocusXZ.y;

    vec3 worldPos = vec3(wx, max(0.25, yWrapped), wz);
    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Spin angle for petals / autumn leaves
    vSpin = t * (1.8 + aSeed.y * 2.6) + phase;

    // Perspective / Ortho safe point size with multi-depth layer sizing.
    // Sizes were roughly halved from the original (which clamped at 38px
    // and read as giant blobs near the camera) — see clamp below.
    float dist = max(6.0, -mvPos.z);
    float baseSize = mix(10.0, 25.0, aSeed.z);
    if (uSeasonMode < 0.5) {
      // Spring sakura petals (medium) + small pollen
      baseSize = mix(8.0, 19.0, aSeed.z);
    } else if (uSeasonMode < 1.5) {
      // Summer dust motes (delicate) / glowing fireflies (brighter)
      baseSize = mix(mix(7.0, 14.0, aSeed.z), mix(14.0, 26.0, aSeed.z), isFirefly);
    } else if (uSeasonMode < 2.5) {
      // Autumn maple leaves (bold silhouette)
      baseSize = mix(14.0, 27.0, aSeed.z);
    } else {
      // Winter multi-depth snowflakes
      baseSize = mix(8.0, 24.0, aLayer * 0.65 + aSeed.z * 0.35);
    }

    float perspScale = 34.0 / dist;
    float orthoFactor = step(abs(projectionMatrix[3][3] - 1.0), 0.01);
    float sz = mix(baseSize * perspScale, baseSize * 0.34, orthoFactor) * uPixelRatio;
    gl_PointSize = clamp(sz, 1.5, 20.0);

    // Distance fade near box boundary & gentle vertical fade near ground/top
    vec2 edgeD = abs(vec2(wx - uFocusXZ.x, wz - uFocusXZ.y)) / (BOX_XZ * 0.5);
    float edgeFade = 1.0 - smoothstep(0.72, 1.0, max(edgeD.x, edgeD.y));
    float yFade = smoothstep(0.2, 1.4, worldPos.y) * (1.0 - smoothstep(BOX_Y - 3.5, BOX_Y, worldPos.y));
    float fireflyPulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (2.6 + aSeed.y * 3.4) + phase * 2.0), 2.0);
    vAlpha = edgeFade * yFade * mix(1.0, fireflyPulse, isFirefly);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying float vSeed;
  varying float vLayer;
  varying float vSeasonMode;
  varying float vNightMix;
  varying float vAlpha;
  varying float vSpin;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;

    float cs = cos(vSpin);
    float sn = sin(vSpin);
    vec2 ruv = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);

    float shape = 0.0;
    vec3 col = uColorA;

    if (vSeasonMode < 0.5) {
      // Spring: Sakura petal (oval with subtle notch) + tiny golden pollen specks
      if (vLayer > 0.78) {
        // Golden pollen glow speck
        shape = smoothstep(0.42, 0.06, r);
        col = uColorC;
      } else {
        vec2 p = vec2(ruv.x * 1.15, ruv.y * 1.75);
        float d = length(p);
        float notch = smoothstep(0.08, 0.24, length(ruv - vec2(0.0, 0.34)));
        shape = (1.0 - smoothstep(0.32, 0.44, d)) * mix(0.65, 1.0, notch);
        col = mix(uColorA, uColorB, smoothstep(-0.25, 0.3, ruv.y));
      }
    } else if (vSeasonMode < 1.5) {
      // Summer: soft warm sunlit dust motes by day, glowing yellow-green fireflies at night
      float isFirefly = smoothstep(0.32, 0.75, vNightMix);
      float core = smoothstep(0.48, 0.04, r);
      float halo = pow(max(0.0, 1.0 - r * 2.0), 2.2);
      shape = mix(core * 0.78, halo * 1.25, isFirefly);
      vec3 dayCol = mix(uColorA, uColorB, vLayer);
      col = mix(dayCol, uColorC * 1.35, isFirefly);
    } else if (vSeasonMode < 2.5) {
      // Autumn: angled maple leaf diamond/lobed silhouette fluttering in wind
      float flutter = 0.58 + 0.42 * abs(sin(vSpin * 1.4));
      vec2 lp = vec2(ruv.x / max(0.35, flutter), ruv.y);
      float d = abs(lp.x) * 1.15 + abs(lp.y) * 0.95;
      float lobe = sin(atan(lp.y, lp.x) * 5.0) * 0.065;
      shape = 1.0 - smoothstep(0.30 + lobe, 0.42 + lobe, d);
      col = vLayer < 0.34 ? uColorA : (vLayer < 0.68 ? uColorB : uColorC);
    } else {
      // Winter: crisp multi-depth snowflake crystal with soft radial glow
      float ang = atan(ruv.y, ruv.x);
      float arms = 0.065 * cos(ang * 6.0);
      float flake = 1.0 - smoothstep(0.28 + arms, 0.44 + arms, r);
      float soft = smoothstep(0.48, 0.08, r) * 0.65;
      shape = max(flake, soft);
      col = mix(uColorC, uColorA, vLayer);
    }

    float finalAlpha = shape * vAlpha * 0.92;
    if (finalAlpha < 0.02) discard;

    gl_FragColor = vec4(col, finalAlpha);
  }
`;

export function createSeasonsAtmosphereSystem(scene, options = {}) {
  const particleCount = options.isSoftwareGpu ? 500 : options.isLowTierGpu ? 800 : 1100;

  const positions = new Float32Array(particleCount * 3);
  const seeds = new Float32Array(particleCount * 3);
  const layers = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 116;
    positions[i * 3 + 1] = Math.random() * 26;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 116;

    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();

    layers[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute("aLayer", new THREE.BufferAttribute(layers, 1));

  let currentSeason = options.initialSeason && SEASON_CONFIGS[options.initialSeason] ? options.initialSeason : "spring";
  const initCfg = SEASON_CONFIGS[currentSeason];

  const uniforms = {
    uTime: { value: 0 },
    uFocusXZ: { value: new THREE.Vector2(0, 0) },
    uWind: { value: new THREE.Vector2(initCfg.wind[0], initCfg.wind[1]) },
    uFallSpeed: { value: initCfg.fallSpeed },
    uSpiralAmp: { value: initCfg.spiralAmp },
    uSeasonMode: { value: initCfg.index },
    uNightMix: { value: 0.35 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.25) },
    uColorA: { value: new THREE.Color(...initCfg.particleColors[0]) },
    uColorB: { value: new THREE.Color(...initCfg.particleColors[1]) },
    uColorC: { value: new THREE.Color(...initCfg.particleColors[2]) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.name = "SeasonalAirParticles";
  points.frustumCulled = false; // Volume wraps around focusXZ in vertex shader
  points.renderOrder = 8;
  scene.add(points);

  // Smooth transition state (for seamless snow/frost and atmosphere interpolation)
  let smoothSnow = initCfg.snowAmount;
  const smoothGroundTint = new THREE.Vector3(...initCfg.groundTint);
  const targetGroundTint = new THREE.Vector3(...initCfg.groundTint);
  const targetColorA = new THREE.Color(...initCfg.particleColors[0]);
  const targetColorB = new THREE.Color(...initCfg.particleColors[1]);
  const targetColorC = new THREE.Color(...initCfg.particleColors[2]);
  const targetWind = new THREE.Vector2(initCfg.wind[0], initCfg.wind[1]);

  // Cached original roof/structure material properties for smooth Winter snow frost transition
  const frostedMatRecords = new Map();
  const frostColor = new THREE.Color(0xeef6ff);
  let lastAppliedFrost = -1;

  function applyWinterFrostToGroup(rootGroup, snowAmt) {
    if (!rootGroup) return;
    if (Math.abs(snowAmt - lastAppliedFrost) < 0.015) return;
    lastAppliedFrost = snowAmt;

    rootGroup.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || !m.color || m.isShaderMaterial) continue;
        if (m.transparent && m.opacity < 0.75) continue;
        let rec = frostedMatRecords.get(m.uuid);
        if (!rec) {
          rec = {
            mat: m,
            origColor: m.color.clone(),
            origRoughness: typeof m.roughness === "number" ? m.roughness : 0.6,
          };
          frostedMatRecords.set(m.uuid, rec);
        }
        // Subtle crisp frost coat on town buildings/roofs without washing out Roblox colors
        m.color.copy(rec.origColor).lerp(frostColor, snowAmt * 0.36);
        if (typeof m.roughness === "number") {
          m.roughness = THREE.MathUtils.lerp(rec.origRoughness, 0.88, snowAmt * 0.75);
        }
      }
    });
  }

  function setSeason(seasonId) {
    const cfg = SEASON_CONFIGS[seasonId] || SEASON_CONFIGS.spring;
    currentSeason = cfg.id;
    uniforms.uSeasonMode.value = cfg.index;
    targetWind.set(cfg.wind[0], cfg.wind[1]);
    targetGroundTint.set(cfg.groundTint[0], cfg.groundTint[1], cfg.groundTint[2]);
    targetColorA.setRGB(...cfg.particleColors[0]);
    targetColorB.setRGB(...cfg.particleColors[1]);
    targetColorC.setRGB(...cfg.particleColors[2]);
    // Additive glow for summer fireflies/dust, normal blending for solid petals/leaves/snow
    mat.blending = currentSeason === "summer" ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.needsUpdate = true;
    return currentSeason;
  }

  function update(dt, t, focusX, focusZ, opts = {}) {
    const cfg = SEASON_CONFIGS[currentSeason] || SEASON_CONFIGS.spring;
    const damp = 1 - Math.exp(-dt * 2.6);

    uniforms.uTime.value = t;
    uniforms.uFocusXZ.value.set(focusX, focusZ);
    uniforms.uWind.value.lerp(targetWind, damp);
    uniforms.uFallSpeed.value = THREE.MathUtils.lerp(uniforms.uFallSpeed.value, cfg.fallSpeed, damp);
    uniforms.uSpiralAmp.value = THREE.MathUtils.lerp(uniforms.uSpiralAmp.value, cfg.spiralAmp, damp);
    uniforms.uColorA.value.lerp(targetColorA, damp);
    uniforms.uColorB.value.lerp(targetColorB, damp);
    uniforms.uColorC.value.lerp(targetColorC, damp);
    if (typeof opts.nightMix === "number") {
      uniforms.uNightMix.value = THREE.MathUtils.lerp(uniforms.uNightMix.value, opts.nightMix, damp);
    }
    if (typeof opts.pixelRatio === "number") {
      uniforms.uPixelRatio.value = opts.pixelRatio;
    }

    // Smooth ground & roof snow frost transition
    smoothSnow = THREE.MathUtils.lerp(smoothSnow, cfg.snowAmount, 1 - Math.exp(-dt * 1.8));
    smoothGroundTint.lerp(targetGroundTint, 1 - Math.exp(-dt * 2.0));

    if (opts.grassUniforms) {
      if (opts.grassUniforms.uSeasonSnow) opts.grassUniforms.uSeasonSnow.value = smoothSnow;
      if (opts.grassUniforms.uSeasonTint) opts.grassUniforms.uSeasonTint.value.copy(smoothGroundTint);
    }
    if (opts.frostTargets) {
      for (const grp of opts.frostTargets) {
        applyWinterFrostToGroup(grp, smoothSnow);
      }
    }
  }

  function dispose() {
    scene.remove(points);
    geo.dispose();
    mat.dispose();
    frostedMatRecords.clear();
  }

  return {
    points,
    setSeason,
    getSeason: () => currentSeason,
    getSeasonConfig: () => SEASON_CONFIGS[currentSeason] || SEASON_CONFIGS.spring,
    getSnowAmount: () => smoothSnow,
    update,
    dispose,
  };
}
