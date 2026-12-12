// Articulated Voxel Villagers (with Personal-Space Steering, Right-Hand Passing, Bus-Stop Queueing,
// Boarding, Riding & Alighting) and Tactile World Props.

import * as THREE from "three";
import { Vox, buildVoxelMesh, mergeVoxelMeshInstances } from "./vox.js";

const SKIN_TONES = ["#f5cfa8", "#e6b48a", "#c98e63", "#8d5838", "#f7dcc0"];
const PANTS_COLORS = ["#394a6d", "#4b4f59", "#6b4f3a", "#3d6b5e", "#54476e"];

const ISLAND_HALF_EXTENT = 163.5;
const ISLAND_SUPERELLIPSE_EXP = 3.1;

function getIslandInlandMargin(x, z) {
  const ax = Math.abs(x) / ISLAND_HALF_EXTENT;
  const az = Math.abs(z) / ISLAND_HALF_EXTENT;
  const superDist =
    Math.pow(
      Math.pow(ax, ISLAND_SUPERELLIPSE_EXP) + Math.pow(az, ISLAND_SUPERELLIPSE_EXP),
      1 / ISLAND_SUPERELLIPSE_EXP,
    ) * ISLAND_HALF_EXTENT;
  const theta = Math.atan2(z, x);
  const warp =
    9.2 * Math.cos(2 * theta + 1.55) +
    7.8 * Math.sin(3 * theta + 0.75) +
    5.6 * Math.cos(4 * theta + 3.08) +
    4.1 * Math.sin(5 * theta - 0.85) +
    2.6 * Math.cos(7 * theta + 0.4);
  return ISLAND_HALF_EXTENT + warp - superDist;
}

function clampVillagerToIsland(x, z, minMargin = 2.0) {
  if (getIslandInlandMargin(x, z) >= minMargin) return [x, z];
  const r = Math.hypot(x, z);
  if (r < 0.001) return [0, 0];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) * 0.5;
    if (getIslandInlandMargin(x * mid, z * mid) >= minMargin) lo = mid;
    else hi = mid;
  }
  return [x * lo, z * lo];
}

// ---------------------------------------------------------------------------
// Authentic Classic Roblox R6 NPC Builder
// Rounded-bevel cylinder head, crisp CanvasTexture Roblox face decals,
// glossy SmoothPlastic R6 torso/arms/legs with molded top studs, printed shirts,
// iconic Roblox hats/hair (Noob, Bacon Hair, Guest 666, Builderman, Blox Pirate,
// Lana DTI, Brr Brr Patapim, Police, Chef, Doctor, Firefighter), & nameplates.
// ---------------------------------------------------------------------------

const R6_U = 0.305; // 1 Roblox stud in world meters (~1.65m tall R6 avatar)

let _r6GeoCache = null;
function getR6Geometries() {
  if (_r6GeoCache) return _r6GeoCache;
  const U = R6_U;

  // Iconic Roblox R6 rounded-bevel cylinder head (phiStart=PI puts u=0.5 cleanly at +Z front!)
  const r = 0.61 * U;
  const h = 1.24 * U;
  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(r * 0.74, 0.0),
    new THREE.Vector2(r * 0.94, 0.09 * U),
    new THREE.Vector2(r, 0.22 * U),
    new THREE.Vector2(r, 0.42 * U),
    new THREE.Vector2(r, 0.62 * U),
    new THREE.Vector2(r, 0.82 * U),
    new THREE.Vector2(r, 1.02 * U),
    new THREE.Vector2(r * 0.94, 1.15 * U),
    new THREE.Vector2(r * 0.74, h),
    new THREE.Vector2(0.001, h),
  ];
  const headGeo = new THREE.LatheGeometry(profile, 28, Math.PI, Math.PI * 2);
  headGeo.computeVertexNormals();

  // Neck peg
  const neckGeo = new THREE.CylinderGeometry(0.32 * U, 0.34 * U, 0.24 * U, 16);

  // R6 Torso: 2.0U wide x 2.0U tall x 1.0U deep
  const torsoGeo = new THREE.BoxGeometry(2.0 * U, 2.0 * U, 1.0 * U);

  // R6 Full Arm: 0.96U wide x 2.0U tall x 0.98U deep, pivot at shoulder (y = +0.16U above center-offset)
  const armFullGeo = new THREE.BoxGeometry(0.96 * U, 2.0 * U, 0.98 * U);
  armFullGeo.translate(0, -0.82 * U, 0);

  // R6 Two-tone Arm (sleeve upper 1.32U + hand lower 0.68U)
  const armSleeveGeo = new THREE.BoxGeometry(0.96 * U, 1.32 * U, 0.98 * U);
  armSleeveGeo.translate(0, -0.48 * U, 0);
  const armHandGeo = new THREE.BoxGeometry(0.95 * U, 0.68 * U, 0.97 * U);
  armHandGeo.translate(0, -1.48 * U, 0);

  // R6 Leg: 0.96U wide x 2.0U tall x 0.98U deep, pivot at hip (y = 0 at top)
  const legFullGeo = new THREE.BoxGeometry(0.96 * U, 2.0 * U, 0.98 * U);
  legFullGeo.translate(0, -1.0 * U, 0);

  // R6 Shorts Leg (upper shorts 1.05U + lower skin leg 0.62U + shoe 0.33U)
  const legUpperGeo = new THREE.BoxGeometry(0.96 * U, 1.05 * U, 0.98 * U);
  legUpperGeo.translate(0, -0.525 * U, 0);
  const legLowerGeo = new THREE.BoxGeometry(0.94 * U, 0.62 * U, 0.96 * U);
  legLowerGeo.translate(0, -1.36 * U, 0);
  const legShoeGeo = new THREE.BoxGeometry(0.97 * U, 0.33 * U, 1.02 * U);
  legShoeGeo.translate(0, -1.835 * U, 0.02 * U);

  // Molded classic Roblox stud knob (for shoulders/torso top)
  const studGeo = new THREE.CylinderGeometry(0.24 * U, 0.26 * U, 0.09 * U, 14);

  _r6GeoCache = {
    headGeo,
    neckGeo,
    torsoGeo,
    armFullGeo,
    armSleeveGeo,
    armHandGeo,
    legFullGeo,
    legUpperGeo,
    legLowerGeo,
    legShoeGeo,
    studGeo,
  };
  return _r6GeoCache;
}

const _plasticMatCache = new Map();
function getSmoothPlasticMat(hex) {
  const key = (hex || "#f5cd30").toLowerCase();
  if (_plasticMatCache.has(key)) return _plasticMatCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(key),
    roughness: 0.28,
    metalness: 0.04,
  });
  _plasticMatCache.set(key, mat);
  return mat;
}

const _faceMatCache = new Map();
function getRobloxFaceMaterial(skinHex, faceKind = "smile") {
  const key = `${skinHex.toLowerCase()}|${faceKind}`;
  if (_faceMatCache.has(key)) return _faceMatCache.get(key);

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Base Roblox SmoothPlastic head color
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle soft shading near top/bottom bevels for authentic toy depth
    const topGrad = ctx.createLinearGradient(0, 0, 0, 58);
    topGrad.addColorStop(0, "rgba(255,255,255,0.16)");
    topGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 512, 58);

    const botGrad = ctx.createLinearGradient(0, 200, 0, 256);
    botGrad.addColorStop(0, "rgba(0,0,0,0)");
    botGrad.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 200, 512, 56);

    // Center of +Z front face is at x = 256, y = 128 (straight wall spans y = 77..179)
    const cx = 256;
    const eyeY = 117;
    const eyeSep = 25;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (faceKind === "cool") {
      // Classic Roblox dark wraparound shades + confident smirk
      ctx.fillStyle = "#12151c";
      ctx.beginPath();
      ctx.roundRect(cx - 54, eyeY - 12, 48, 25, 6);
      ctx.roundRect(cx + 6, eyeY - 12, 48, 25, 6);
      ctx.fill();
      ctx.fillRect(cx - 8, eyeY - 7, 16, 7);
      // Crisp white lens glint
      ctx.strokeStyle = "rgba(255,255,255,0.48)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - 44, eyeY - 4);
      ctx.lineTo(cx - 32, eyeY + 6);
      ctx.moveTo(cx + 16, eyeY - 4);
      ctx.lineTo(cx + 28, eyeY + 6);
      ctx.stroke();

      // Cool smirk
      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - 16, 148);
      ctx.quadraticCurveTo(cx + 2, 156, cx + 22, 142);
      ctx.stroke();
    } else if (faceKind === "chill") {
      // Classic Roblox Chill / Bacon Hair face: sleepy confident eyes + calm smirk
      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY + 1, 7.5, 11.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY + 1, 7.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle glossy eye specs
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2.2, eyeY - 3, 2.3, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2.2, eyeY - 3, 2.3, 0, Math.PI * 2);
      ctx.fill();
      // Relaxed eyebrows
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - eyeSep - 11, eyeY - 16);
      ctx.lineTo(cx - eyeSep + 10, eyeY - 14);
      ctx.moveTo(cx + eyeSep - 10, eyeY - 14);
      ctx.lineTo(cx + eyeSep + 11, eyeY - 16);
      ctx.stroke();
      // Chill curved smile
      ctx.strokeStyle = "#14171e";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - 22, 143);
      ctx.quadraticCurveTo(cx, 157, cx + 24, 141);
      ctx.stroke();
    } else if (faceKind === "cute") {
      // Dress to Impress Lana: sparkly Roblox eyes + eyelashes + pink blush + sweet smile
      ctx.fillStyle = "rgba(255, 128, 162, 0.38)";
      ctx.beginPath();
      ctx.ellipse(cx - 40, 134, 12, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, 134, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#161820";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 8.5, 12.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 8.5, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyelashes
      ctx.strokeStyle = "#161820";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - eyeSep - 8, eyeY - 7);
      ctx.lineTo(cx - eyeSep - 14, eyeY - 12);
      ctx.moveTo(cx + eyeSep + 8, eyeY - 7);
      ctx.lineTo(cx + eyeSep + 14, eyeY - 12);
      ctx.stroke();
      // Big anime/Roblox shine dots
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2.5, eyeY - 4, 3.3, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2.5, eyeY - 4, 3.3, 0, Math.PI * 2);
      ctx.arc(cx - eyeSep + 3, eyeY + 4, 1.6, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep + 3, eyeY + 4, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Sweet smile
      ctx.strokeStyle = "#d95b7a";
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(cx, 138, 15, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    } else if (faceKind === "goofy") {
      // Brr Brr Patapim goofy wide cartoon eyes + silly grin
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#181a20";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx - 26, eyeY - 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 26, eyeY - 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Slightly cross-eyed goofy pupils
      ctx.fillStyle = "#14161c";
      ctx.beginPath();
      ctx.arc(cx - 22, eyeY - 1, 5.5, 0, Math.PI * 2);
      ctx.arc(cx + 22, eyeY - 1, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Silly grin
      ctx.strokeStyle = "#181a20";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 141, 22, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();
    } else if (faceKind === "happy") {
      // Classic Roblox ":D" Joyful Smile with white grin!
      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 8, 12.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 8, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2, eyeY - 4, 2.6, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2, eyeY - 4, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Open D-smile
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#14171e";
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(cx, 136, 22, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // THE ICONIC CLASSIC ROBLOX DEFAULT SMILE ":)" (Noob, Builderman, Citizens)
      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 8, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 8, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Classic clean curved smile arc
      ctx.strokeStyle = "#14171e";
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.arc(cx, 131, 25, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.26,
    metalness: 0.04,
  });
  _faceMatCache.set(key, mat);
  return mat;
}

const _torsoMatCache = new Map();
function getRobloxTorsoMaterials(role, shirtHex, accentHex) {
  const key = `${role}|${shirtHex}|${accentHex}`;
  if (_torsoMatCache.has(key)) return _torsoMatCache.get(key);

  const makeShirtTex = (isBack) => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = shirtHex;
      ctx.fillRect(0, 0, 256, 256);

      // Subtle classic Roblox beveled torso edge shading
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 248);

      if (role === "classic_noob") {
        // Pure iconic Bright Blue Noob torso with subtle glossy highlight!
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, "rgba(255,255,255,0.10)");
        g.addColorStop(1, "rgba(0,0,0,0.08)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
      } else if (role === "bacon_hair") {
        // Classic Bacon Hair: charcoal leather biker jacket over light gray tee with cyan stripe/emblem
        if (!isBack) {
          ctx.fillStyle = "#b8c0cc";
          ctx.fillRect(74, 0, 108, 256);
          // Collar scoop
          ctx.fillStyle = "#959fae";
          ctx.beginPath();
          ctx.arc(128, 8, 42, 0, Math.PI);
          ctx.fill();
          // Cyan graphic on gray tee
          ctx.fillStyle = "#20a4f3";
          ctx.fillRect(92, 82, 72, 18);
          ctx.fillStyle = "#19202b";
          ctx.fillRect(102, 110, 52, 12);
          // Jacket lapels & silver zipper
          ctx.fillStyle = "#262b36";
          ctx.fillRect(0, 0, 74, 256);
          ctx.fillRect(182, 0, 74, 256);
          ctx.fillStyle = "#d0d8e4";
          ctx.fillRect(70, 0, 6, 256);
          ctx.fillRect(180, 0, 6, 256);
        } else {
          ctx.fillStyle = "#262b36";
          ctx.fillRect(0, 0, 256, 256);
          ctx.strokeStyle = "#3a4152";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(40, 62);
          ctx.lineTo(216, 62);
          ctx.stroke();
        }
      } else if (role === "classic_guest") {
        // Classic Guest: black Roblox jacket with bold red/white tilted Roblox 'R' square emblem
        if (!isBack) {
          ctx.fillStyle = "#f4f6fa";
          ctx.fillRect(86, 0, 84, 256);
          ctx.fillStyle = "#181b22";
          ctx.fillRect(0, 0, 86, 256);
          ctx.fillRect(170, 0, 86, 256);
          // Iconic tilted red Roblox square badge
          ctx.save();
          ctx.translate(128, 112);
          ctx.rotate(-0.22);
          ctx.fillStyle = "#e53935";
          ctx.fillRect(-38, -38, 76, 76);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-14, -14, 28, 28);
          ctx.restore();
        } else {
          ctx.fillStyle = "#181b22";
          ctx.fillRect(0, 0, 256, 256);
          ctx.fillStyle = "#e53935";
          ctx.font = "900 44px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("GUEST", 128, 118);
        }
      } else if (role === "builderman") {
        // Builderman dark hoodie with bright orange/blue Roblox Builder's Club emblem + tool belt
        ctx.fillStyle = "#343b48";
        ctx.fillRect(0, 0, 256, 256);
        // Orange builder belt
        ctx.fillStyle = "#ff8c24";
        ctx.fillRect(0, 206, 256, 36);
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(104, 202, 48, 44);
        if (!isBack) {
          // Hoodie drawstrings
          ctx.fillStyle = "#e8eef5";
          ctx.fillRect(104, 8, 8, 52);
          ctx.fillRect(144, 8, 8, 52);
          // Classic orange/blue studio emblem
          ctx.save();
          ctx.translate(128, 122);
          ctx.rotate(-0.2);
          ctx.fillStyle = "#00a2ff";
          ctx.fillRect(-36, -36, 72, 72);
          ctx.fillStyle = "#ff8c24";
          ctx.fillRect(-20, -20, 40, 40);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-9, -9, 18, 18);
          ctx.restore();
        }
      } else if (role === "blox_pirate") {
        // Red pirate vest + golden buttons + bold yellow sash!
        ctx.fillStyle = "#e03131";
        ctx.fillRect(0, 0, 256, 256);
        if (!isBack) {
          ctx.fillStyle = "#f2cfa8";
          ctx.fillRect(98, 0, 60, 186);
          ctx.fillStyle = "#ffd23f";
          for (const by of [44, 96, 148]) {
            ctx.beginPath();
            ctx.arc(76, by, 10, 0, Math.PI * 2);
            ctx.arc(180, by, 10, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Bold yellow waist sash
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(0, 188, 256, 56);
      } else if (role === "dti_lana") {
        // Lana (Dress to Impress): chic white cardigan + pastel pink bow & pearl buttons
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, 256, 256);
        if (!isBack) {
          // Pink ribbon collar bow
          ctx.fillStyle = "#ff7aa8";
          ctx.beginPath();
          ctx.moveTo(128, 46);
          ctx.lineTo(84, 24);
          ctx.lineTo(84, 68);
          ctx.closePath();
          ctx.moveTo(128, 46);
          ctx.lineTo(172, 24);
          ctx.lineTo(172, 68);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.arc(128, 46, 12, 0, Math.PI * 2);
          ctx.fill();
          // Cardigan line & pink buttons
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(124, 64, 8, 192);
          ctx.fillStyle = "#ff7aa8";
          for (const by of [98, 146, 194]) {
            ctx.beginPath();
            ctx.arc(128, by, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (role === "patapim") {
        // Brr Brr Patapim mossy bark wood torso
        ctx.fillStyle = "#7a5330";
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = "#5c3b1e";
        for (let x = 22; x < 240; x += 38) {
          ctx.fillRect(x, 0, 10, 256);
        }
        // Vibrant green moss patches
        ctx.fillStyle = "#40a84c";
        ctx.fillRect(0, 0, 256, 62);
        ctx.fillRect(20, 62, 68, 36);
        ctx.fillRect(156, 62, 82, 48);
        ctx.fillStyle = "#5ec956";
        ctx.fillRect(18, 12, 92, 28);
        ctx.fillRect(150, 22, 84, 26);
      } else if (role === "police") {
        // Police uniform: navy shirt, black tie, gold badge, utility belt
        ctx.fillStyle = "#1d3566";
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = "#141820";
        ctx.fillRect(0, 204, 256, 40);
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(108, 204, 40, 40);
        if (!isBack) {
          ctx.fillStyle = "#141820";
          ctx.fillRect(116, 0, 24, 152);
          // Gold star badge
          ctx.fillStyle = "#ffd23f";
          ctx.beginPath();
          ctx.arc(182, 82, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.arc(182, 82, 13, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (role === "doctor") {
        // White lab coat over teal scrubs + red medical cross
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 256, 256);
        if (!isBack) {
          ctx.fillStyle = "#27a8b0";
          ctx.fillRect(88, 0, 80, 256);
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(82, 0, 8, 256);
          ctx.fillRect(166, 0, 8, 256);
          // Red cross emblem
          ctx.fillStyle = "#e53935";
          ctx.fillRect(194, 58, 16, 48);
          ctx.fillRect(178, 74, 48, 16);
        }
      } else if (role === "firefighter") {
        // Charcoal fire coat + neon yellow reflective safety stripes
        ctx.fillStyle = "#2a2422";
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = "#ffe033";
        ctx.fillRect(0, 140, 256, 30);
        ctx.fillRect(0, 198, 256, 28);
        ctx.fillStyle = "#f4f6fa";
        ctx.fillRect(0, 150, 256, 10);
        ctx.fillRect(0, 207, 256, 10);
      } else if (role === "baker") {
        // Chef coat with double-breasted buttons & red neckerchief
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 256, 256);
        if (!isBack) {
          ctx.fillStyle = "#e03131";
          ctx.beginPath();
          ctx.moveTo(64, 0);
          ctx.lineTo(192, 0);
          ctx.lineTo(128, 66);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#2b303a";
          for (const by of [92, 146, 200]) {
            ctx.beginPath();
            ctx.arc(92, by, 9, 0, Math.PI * 2);
            ctx.arc(164, by, 9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (role === "shedletsky") {
        // Shedletsky classic sky-blue & white striped Roblox shirt + SFOTH gold crest
        ctx.fillStyle = "#eef6fc";
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = "#3ca4f2";
        for (let y = 0; y < 256; y += 44) {
          ctx.fillRect(0, y, 256, 20);
        }
        if (!isBack) {
          ctx.fillStyle = "#1c2432";
          ctx.fillRect(92, 86, 72, 72);
          ctx.fillStyle = "#ffd23f";
          ctx.fillRect(122, 96, 12, 52);
          ctx.fillRect(108, 130, 40, 10);
        }
      } else if (role === "valkyrie_bloxxer") {
        // Classic Bloxxer dark charcoal plate with crimson tilted Bloxxer emblem & gold trim
        ctx.fillStyle = "#1c202a";
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = "#d92b2b";
        ctx.fillRect(0, 210, 256, 28);
        if (!isBack) {
          ctx.save();
          ctx.translate(128, 114);
          ctx.rotate(-0.2);
          ctx.fillStyle = "#e53935";
          ctx.fillRect(-38, -38, 76, 76);
          ctx.fillStyle = "#ffd23f";
          ctx.fillRect(-14, -14, 28, 28);
          ctx.restore();
        }
      } else {
        // Classic Roblox Citizen Hoodie / Graphic Tee
        if (!isBack) {
          // Tilted classic Roblox square icon on chest!
          ctx.save();
          ctx.translate(128, 114);
          ctx.rotate(-0.2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-34, -34, 68, 68);
          ctx.fillStyle = shirtHex;
          ctx.fillRect(-13, -13, 26, 26);
          ctx.restore();
          // Accent bottom hem stripe
          ctx.fillStyle = accentHex;
          ctx.fillRect(0, 224, 256, 32);
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.28,
      metalness: 0.04,
    });
  };

  const sideMat = getSmoothPlasticMat(shirtHex);
  const frontMat = makeShirtTex(false);
  const backMat = makeShirtTex(true);
  // BoxGeometry material order: [+X, -X, +Y, -Y, +Z (front), -Z (back)]
  const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, backMat];
  _torsoMatCache.set(key, mats);
  return mats;
}

const _nameplateMatCache = new Map();
function getRobloxNameplateSprite(name) {
  if (!name) return null;
  const key = String(name).trim();
  if (!key) return null;

  let mat = _nameplateMatCache.get(key);
  if (!mat) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
      const textW = Math.min(440, Math.ceil(ctx.measureText(key).width));
      const boxW = Math.max(150, textW + 52);
      const boxH = 76;
      const bx = (512 - boxW) * 0.5;
      const by = (112 - boxH) * 0.5;

      // Crisp Roblox-style dark translucent rectangular nameplate tag (clean, no neon glow)
      ctx.fillStyle = "rgba(18, 22, 30, 0.78)";
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 14);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(key, 256, 57, 440);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    _nameplateMatCache.set(key, mat);
  }
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.15, 0.47, 1);
  return sprite;
}

export function buildVillagerRig(villager, index = 0) {
  const root = new THREE.Group();
  const geo = getR6Geometries();
  const U = R6_U;
  const localDisposables = [];

  const role = villager.role || "commuter";
  const isNoob = role === "classic_noob";
  const isBacon = role === "bacon_hair";
  const isGuest = role === "classic_guest";
  const isBuilderman = role === "builderman" || role === "builder";
  const isPirate = role === "blox_pirate";
  const isLana = role === "dti_lana";
  const isPatapim = role === "patapim";
  const isShedletsky = role === "shedletsky";
  const isBloxxer = role === "valkyrie_bloxxer";

  const skin = isNoob
    ? "#f5cd30"
    : isPatapim
      ? "#8c6139"
      : isGuest
        ? "#eef1f6"
        : isBacon || isShedletsky
          ? "#f3d5ba"
          : isLana
            ? "#f8dec8"
            : SKIN_TONES[index % SKIN_TONES.length];

  const pants = isNoob
    ? "#4b974b"
    : isBacon
      ? "#243044"
      : isGuest || isBloxxer
        ? "#181b22"
        : isBuilderman || isShedletsky
          ? "#254c82"
          : isPirate
            ? "#1e4d94"
            : isLana
              ? "#3b6ab0"
              : isPatapim
                ? "#6e4b2b"
                : role === "police"
                  ? "#182848"
                  : role === "firefighter"
                    ? "#2a2422"
                    : role === "doctor"
                      ? "#27a8b0"
                      : PANTS_COLORS[index % PANTS_COLORS.length];

  const shirt = isNoob
    ? "#0d69ac"
    : isBacon
      ? "#262b36"
      : isGuest
        ? "#181b22"
        : isBuilderman
          ? "#343b48"
          : isPirate
            ? "#e03131"
            : isLana
              ? "#f8fafc"
              : isPatapim
                ? "#7a5330"
                : role === "police"
                  ? "#1d3566"
                  : role === "doctor"
                    ? "#ffffff"
                    : role === "firefighter"
                      ? "#2a2422"
                      : role === "baker"
                        ? "#ffffff"
                        : villager.shirtColor || "#4c82d4";

  const hat = villager.hatColor || "#f5b82e";

  const faceKind = isNoob
    ? "smile"
    : isBacon
      ? "chill"
      : isGuest || isPirate
        ? "cool"
        : isLana
          ? "cute"
          : isPatapim
            ? "goofy"
            : isBuilderman || role === "baker"
              ? "happy"
              : index % 3 === 0
                ? "happy"
                : "smile";

  // 1. Torso (2.0U x 2.0U x 1.0U) sitting cleanly at y = 2.0U..4.0U
  const torsoMats = getRobloxTorsoMaterials(role, shirt, hat);
  const torsoMesh = new THREE.Mesh(geo.torsoGeo, torsoMats);
  torsoMesh.position.set(0, 3.0 * U, 0);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  root.add(torsoMesh);

  // Molded Roblox studs on shoulders/torso top for crisp authentic Lego/Roblox feel
  const studMat = getSmoothPlasticMat(isNoob ? "#0d69ac" : shirt);
  for (const sx of [-0.55 * U, 0.55 * U]) {
    const stud = new THREE.Mesh(geo.studGeo, studMat);
    stud.position.set(sx, 4.04 * U, 0);
    root.add(stud);
  }

  // Pirate / Shedletsky sword strapped on back + Builder backpack + Skater skateboard
  if (isPirate || isShedletsky) {
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, 3.1 * U, -0.58 * U);
    swordGroup.rotation.z = -0.68;
    const bladeGeo = new THREE.BoxGeometry(0.22 * U, 2.2 * U, 0.08 * U);
    const guardGeo = new THREE.BoxGeometry(0.68 * U, 0.16 * U, 0.18 * U);
    const hiltGeo = new THREE.BoxGeometry(0.18 * U, 0.48 * U, 0.14 * U);
    localDisposables.push(bladeGeo, guardGeo, hiltGeo);
    const blade = new THREE.Mesh(bladeGeo, getSmoothPlasticMat(isShedletsky ? "#e8f3ff" : "#dce4ee"));
    blade.position.y = 0.4 * U;
    const guard = new THREE.Mesh(guardGeo, getSmoothPlasticMat("#ffd23f"));
    guard.position.y = -0.65 * U;
    const hilt = new THREE.Mesh(hiltGeo, getSmoothPlasticMat(isShedletsky ? "#22252e" : "#5c3b22"));
    hilt.position.y = -0.95 * U;
    swordGroup.add(blade, guard, hilt);
    root.add(swordGroup);
  } else if (isBuilderman) {
    const packGeo = new THREE.BoxGeometry(1.42 * U, 1.52 * U, 0.62 * U);
    const flapGeo = new THREE.BoxGeometry(1.46 * U, 0.42 * U, 0.66 * U);
    localDisposables.push(packGeo, flapGeo);
    const pack = new THREE.Mesh(packGeo, getSmoothPlasticMat("#254c82"));
    pack.position.set(0, 3.05 * U, -0.78 * U);
    const flap = new THREE.Mesh(flapGeo, getSmoothPlasticMat("#ff8c24"));
    flap.position.set(0, 3.62 * U, -0.78 * U);
    pack.castShadow = true;
    root.add(pack, flap);
  } else if (role === "explorer") {
    const deckGeo = new THREE.BoxGeometry(0.74 * U, 2.35 * U, 0.14 * U);
    const wheelGeo = new THREE.BoxGeometry(0.9 * U, 0.24 * U, 0.22 * U);
    localDisposables.push(deckGeo, wheelGeo);
    const deck = new THREE.Mesh(deckGeo, getSmoothPlasticMat("#ff4db8"));
    deck.position.set(0, 3.05 * U, -0.58 * U);
    deck.rotation.z = 0.36;
    const wTop = new THREE.Mesh(wheelGeo, getSmoothPlasticMat("#00a2ff"));
    wTop.position.set(0, 0.72 * U, -0.14 * U);
    const wBot = new THREE.Mesh(wheelGeo, getSmoothPlasticMat("#00a2ff"));
    wBot.position.set(0, -0.72 * U, -0.14 * U);
    deck.add(wTop, wBot);
    root.add(deck);
  }

  // 2. Iconic Roblox Rounded-Cylinder Head + Classic Roblox Face Decal
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 4.04 * U, 0);

  const neckMesh = new THREE.Mesh(geo.neckGeo, getSmoothPlasticMat(skin));
  neckMesh.position.set(0, 0.08 * U, 0);
  headPivot.add(neckMesh);

  const headMesh = new THREE.Mesh(geo.headGeo, getRobloxFaceMaterial(skin, faceKind));
  headMesh.position.set(0, 0.06 * U, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // 3. Iconic Roblox Accessories / Hats / Hair on headPivot
  let nameplateY = 5.95 * U;
  const addAccBox = (w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w * U, h * U, d * U);
    localDisposables.push(g);
    const m = new THREE.Mesh(g, getSmoothPlasticMat(color));
    m.position.set(x * U, y * U, z * U);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    headPivot.add(m);
    return m;
  };
  const addAccCyl = (rt, rb, h, x, y, z, color, segs = 20) => {
    const g = new THREE.CylinderGeometry(rt * U, rb * U, h * U, segs);
    localDisposables.push(g);
    const m = new THREE.Mesh(g, getSmoothPlasticMat(color));
    m.position.set(x * U, y * U, z * U);
    m.castShadow = true;
    headPivot.add(m);
    return m;
  };

  if (isNoob) {
    // Classic Noob: pure gleaming yellow Roblox cylinder head — no hat!
    nameplateY = 5.88 * U;
  } else if (isBacon) {
    // Iconic spiky chestnut "Pal Hair" (Bacon Hair)
    addAccCyl(0.65, 0.65, 0.34, 0, 1.24, -0.02, "#6e472b");
    addAccBox(1.32, 0.72, 0.42, 0, 0.88, -0.48, "#633e24");
    // Sweeping spiky bacon tufts on top!
    addAccBox(0.32, 0.48, 0.92, -0.36, 1.44, 0.06, "#7a5032", 0.25, -0.14, 0.16);
    addAccBox(0.36, 0.56, 1.02, 0.0, 1.50, 0.14, "#6e472b", 0.30, 0, 0);
    addAccBox(0.32, 0.48, 0.92, 0.36, 1.44, 0.06, "#5e3b22", 0.24, 0.14, -0.16);
    addAccBox(0.34, 0.42, 0.72, -0.18, 1.38, -0.36, "#7a5032", -0.34, 0, 0.12);
    addAccBox(0.34, 0.42, 0.72, 0.20, 1.38, -0.36, "#5e3b22", -0.32, 0, -0.12);
    nameplateY = 6.28 * U;
  } else if (isGuest) {
    // Classic Guest black Roblox baseball cap with bright red flat brim & white R badge
    addAccCyl(0.62, 0.67, 0.48, 0, 1.28, 0, "#161920");
    addAccBox(1.24, 0.11, 0.68, 0, 1.09, 0.56, "#e53935");
    addAccBox(0.30, 0.26, 0.08, 0, 1.28, 0.65, "#ffffff");
    nameplateY = 6.2 * U;
  } else if (isBuilderman) {
    // Iconic Builder's Club bright orange construction hard hat!
    addAccCyl(0.56, 0.68, 0.48, 0, 1.28, 0, "#ff8c24");
    addAccCyl(0.76, 0.78, 0.11, 0, 1.08, 0.08, "#ff8c24");
    addAccBox(0.28, 0.18, 1.18, 0, 1.52, 0, "#ffa63b");
    nameplateY = 6.32 * U;
  } else if (isPirate) {
    // Iconic wide golden Straw Hat with bright crimson ribbon band!
    addAccCyl(1.16, 1.22, 0.11, 0, 1.12, 0, "#f4c94e", 24);
    addAccCyl(0.63, 0.68, 0.20, 0, 1.25, 0, "#e03131", 20);
    addAccCyl(0.54, 0.63, 0.34, 0, 1.48, 0, "#f4c94e", 20);
    nameplateY = 6.36 * U;
  } else if (isLana) {
    // Lana (Dress to Impress): glossy long dark hair framing her Roblox face!
    addAccCyl(0.66, 0.66, 0.38, 0, 1.22, -0.02, "#2a1e1c");
    addAccBox(1.36, 1.55, 0.36, 0, 0.46, -0.52, "#2a1e1c");
    addAccBox(0.28, 1.38, 0.54, -0.60, 0.52, -0.10, "#2a1e1c");
    addAccBox(0.28, 1.38, 0.54, 0.60, 0.52, -0.10, "#2a1e1c");
    // Cute pastel pink hair bow on side
    addAccBox(0.36, 0.22, 0.14, 0.52, 1.36, 0.34, "#ff7aa8", 0, 0.3, -0.25);
    nameplateY = 6.18 * U;
  } else if (isPatapim) {
    // Brr Brr Patapim: goofy oversized wooden nose + lush leafy green forest bush crown!
    addAccBox(0.34, 0.34, 0.72, 0, 0.54, 0.80, "#a67546");
    addAccBox(1.62, 0.62, 1.56, 0, 1.42, 0, "#40a84c");
    addAccBox(1.20, 0.52, 1.16, 0, 1.82, 0, "#5ec956");
    addAccBox(0.56, 0.42, 0.56, -0.58, 1.56, 0.34, "#4eb850");
    addAccBox(0.56, 0.42, 0.56, 0.56, 1.60, -0.28, "#348f40");
    nameplateY = 6.68 * U;
  } else if (role === "police") {
    // Dark navy peaked police cap + glossy black visor + gold emblem
    addAccCyl(0.70, 0.64, 0.42, 0, 1.28, 0, "#182848");
    addAccBox(1.18, 0.10, 0.58, 0, 1.09, 0.50, "#111318");
    addAccBox(0.22, 0.22, 0.08, 0, 1.28, 0.66, "#ffd23f");
    nameplateY = 6.22 * U;
  } else if (role === "baker") {
    // Tall puffy white Roblox chef toque hat
    addAccCyl(0.64, 0.64, 0.32, 0, 1.22, 0, "#f1f5f9");
    addAccCyl(0.76, 0.66, 0.54, 0, 1.58, 0, "#ffffff");
    nameplateY = 6.52 * U;
  } else if (role === "firefighter") {
    // Bright red firefighter helmet with yellow shield crest & rear neck guard
    addAccCyl(0.58, 0.68, 0.44, 0, 1.28, 0, "#d92b2b");
    addAccCyl(0.80, 0.84, 0.10, 0, 1.09, -0.06, "#d92b2b");
    addAccBox(0.32, 0.36, 0.12, 0, 1.32, 0.64, "#ffd23f");
    nameplateY = 6.28 * U;
  } else if (isShedletsky) {
    // Classic tousled "Shaggy" chestnut brown Roblox hair
    addAccCyl(0.68, 0.66, 0.36, 0, 1.24, -0.02, "#633b22");
    addAccBox(1.36, 0.78, 0.44, 0, 0.88, -0.46, "#56321b");
    addAccBox(0.36, 0.38, 0.74, -0.52, 1.18, 0.04, "#6b4126", 0.18, 0, 0.25);
    addAccBox(0.36, 0.38, 0.74, 0.52, 1.18, 0.04, "#6b4126", 0.18, 0, -0.25);
    addAccBox(0.92, 0.28, 0.56, 0, 1.44, 0.16, "#75482b", 0.2, 0, 0);
    nameplateY = 6.26 * U;
  } else if (isBloxxer) {
    // Iconic Red & Gold Roblox Valkyrie Helm with winged side crests!
    addAccCyl(0.62, 0.68, 0.48, 0, 1.26, 0, "#d92b2b");
    addAccBox(0.34, 0.42, 1.18, 0, 1.48, 0.04, "#ffd23f");
    addAccBox(0.22, 0.92, 0.52, -0.78, 1.42, -0.08, "#ffd23f", -0.25, 0, 0.35);
    addAccBox(0.22, 0.92, 0.52, 0.78, 1.42, -0.08, "#ffd23f", -0.25, 0, -0.35);
    addAccBox(0.18, 0.68, 0.34, -0.96, 1.68, -0.18, "#ffe680", -0.3, 0, 0.48);
    addAccBox(0.18, 0.68, 0.34, 0.96, 1.68, -0.18, "#ffe680", -0.3, 0, -0.48);
    nameplateY = 6.46 * U;
  } else {
    // Classic Roblox cap or styled hair for town citizens
    if (index % 2 === 0) {
      addAccCyl(0.62, 0.66, 0.44, 0, 1.26, 0, hat);
      addAccBox(1.18, 0.10, 0.60, 0, 1.08, 0.52, hat);
    } else {
      const hairCol = ["#3b271c", "#d9a23b", "#22252e", "#8f4a2b"][index % 4];
      addAccCyl(0.65, 0.65, 0.34, 0, 1.24, -0.02, hairCol);
      addAccBox(1.26, 0.62, 0.42, 0, 0.90, -0.44, hairCol);
      addAccBox(0.92, 0.28, 0.52, 0, 1.44, 0.14, hairCol, 0.18, 0, 0);
    }
    nameplateY = 6.18 * U;
  }

  root.add(headPivot);

  // 4. Classic Roblox R6 Legs (each 0.96U x 2.0U x 0.98U, side-by-side at x = ±0.50U)
  const makeLeg = () => {
    const piv = new THREE.Group();
    if (isPirate) {
      // Pirate shorts + bare legs + dark boots
      const upper = new THREE.Mesh(geo.legUpperGeo, getSmoothPlasticMat(pants));
      const lower = new THREE.Mesh(geo.legLowerGeo, getSmoothPlasticMat(skin));
      const shoe = new THREE.Mesh(geo.legShoeGeo, getSmoothPlasticMat("#22252e"));
      upper.castShadow = true;
      lower.castShadow = true;
      piv.add(upper, lower, shoe);
    } else {
      const leg = new THREE.Mesh(geo.legFullGeo, getSmoothPlasticMat(pants));
      leg.castShadow = true;
      leg.receiveShadow = true;
      piv.add(leg);
      // Oversized goofy bare feet for Brr Brr Patapim!
      if (isPatapim) {
        const footGeo = new THREE.BoxGeometry(1.16 * U, 0.46 * U, 1.72 * U);
        localDisposables.push(footGeo);
        const foot = new THREE.Mesh(footGeo, getSmoothPlasticMat("#8c6139"));
        foot.position.set(0, -1.78 * U, 0.42 * U);
        foot.castShadow = true;
        piv.add(foot);
      }
    }
    return piv;
  };
  const leftLeg = makeLeg();
  leftLeg.position.set(0.50 * U, 2.0 * U, 0);
  const rightLeg = makeLeg();
  rightLeg.position.set(-0.50 * U, 2.0 * U, 0);
  root.add(leftLeg, rightLeg);

  // 5. Classic Roblox R6 Arms (each 0.96U x 2.0U x 0.98U, flush at x = ±1.50U)
  const makeArm = () => {
    const piv = new THREE.Group();
    if (isNoob || isPirate) {
      // Pure solid bright yellow R6 arms for Classic Noob (or bare sleeveless arms for Pirate)
      const arm = new THREE.Mesh(geo.armFullGeo, getSmoothPlasticMat(skin));
      arm.castShadow = true;
      arm.receiveShadow = true;
      piv.add(arm);
      // Molded Roblox stud on top of shoulder!
      const sStud = new THREE.Mesh(geo.studGeo, getSmoothPlasticMat(skin));
      sStud.position.set(0, 0.21 * U, 0);
      piv.add(sStud);
    } else {
      // Two-tone sleeve + skin hand R6 arm
      const sleeve = new THREE.Mesh(geo.armSleeveGeo, getSmoothPlasticMat(shirt));
      const hand = new THREE.Mesh(geo.armHandGeo, getSmoothPlasticMat(skin));
      sleeve.castShadow = true;
      hand.castShadow = true;
      piv.add(sleeve, hand);
    }
    return piv;
  };
  const leftArm = makeArm();
  leftArm.position.set(1.50 * U, 3.82 * U, 0);
  const rightArm = makeArm();
  rightArm.position.set(-1.50 * U, 3.82 * U, 0);
  root.add(leftArm, rightArm);

  // 6. Floating Crisp Roblox Overhead Nameplate
  const nameplate = getRobloxNameplateSprite(villager.name);
  if (nameplate) {
    // Per-instance material so distance fading doesn't affect other
    // villagers sharing the same cached nameplate texture/material.
    nameplate.material = nameplate.material.clone();
    nameplate.position.set(0, nameplateY, 0);
    root.add(nameplate);
  }

  root.userData.dispose = () => {
    for (const d of localDisposables) {
      d.dispose();
    }
  };

  return {
    root,
    headPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    nameplate,
  };
}

export class VillagerAgent {
  constructor(data, index) {
    this.id = data.id;
    this.data = data;
    this.index = index;
    this.rig = buildVillagerRig(data, index);
    this.group = this.rig.root;

    // Golden-angle staggered personal queue offset so villagers never target the exact same point
    const qAngle = (index * 2.399963) % (Math.PI * 2);
    const qRadius = 1.55 + (index % 5) * 0.65;
    this.queueOffsetX = Math.cos(qAngle) * qRadius;
    this.queueOffsetZ = Math.sin(qAngle) * qRadius;

    this.x = (data.homeX ?? 0) + this.queueOffsetX;
    this.z = (data.homeZ ?? 0) + this.queueOffsetZ;
    this.yaw = qAngle;
    this.scale = 1.0;

    this.stopIndex = index % Math.max(1, (data.stops || []).length);
    this.state = data.usesTransit ? "WALK_TO_STOP" : "STROLL";
    this.timer = (index * 1.9) % 4.5;
    this.ridingVehicleId = null;
    this.boardedStopId = null;
    this.phase = index * 1.37;
    this.avoidSide = index % 2 === 0 ? 1 : -1;
    this.smoothDirX = Math.sin(this.yaw);
    this.smoothDirZ = Math.cos(this.yaw);
    this.stuckSec = 0;
    this.initialSanitized = false;

    // Real-world knockdown physics state (mass 68kg, g = -9.81 m/s^2, restitution 0.34)
    this.mass = 68;
    this.restitution = 0.34;
    this.knockedState = "normal"; // "normal" | "knocked" | "getup"
    this.knockTimer = 0;
    this.hitCooldown = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.tumblePitch = 0;
    this.tumbleRoll = 0;
    this.spinX = 0;
    this.spinZ = 0;
    this.squashY = 1.0;

    this.group.position.set(this.x, 0, this.z);
  }

  applyImpactImpulse(ix, iy, iz, spinStrength = 1.0) {
    if (this.state === "RIDING" || this.hitCooldown > 0) return false;
    this.knockedState = "knocked";
    this.knockTimer = 2.6 + Math.random() * 0.9;
    this.hitCooldown = 0.85;
    this.vx = Math.max(-18, Math.min(18, ix));
    this.vy = Math.max(2.6, Math.min(10.5, iy));
    this.vz = Math.max(-18, Math.min(18, iz));
    // Clamp angular velocity to keep tumbling smooth and prevent joint distortion
    this.spinX = Math.max(-6.5, Math.min(6.5, (4.4 + Math.random() * 2.1) * spinStrength * (Math.random() > 0.5 ? 1 : -1)));
    this.spinZ = Math.max(-4.5, Math.min(4.5, (2.6 + Math.random() * 1.8) * spinStrength * (Math.random() > 0.5 ? 1 : -1)));
    // Subtle impact squash strictly clamped inside [0.82, 1.22]
    this.squashY = 0.86;
    return true;
  }

  sanitizeTarget(rawX, rawZ) {
    let [tx, tz] = clampVillagerToIsland(rawX, rawZ, 2.2);
    for (let pass = 0; pass < 2; pass++) {
      for (const pond of this.ponds || []) {
        const pr = (pond.radius || 6.4) + 1.15;
        const dx = tx - pond.x;
        const dz = tz - pond.z;
        const d = Math.hypot(dx, dz);
        if (d < pr) {
          const ang = d > 0.01 ? Math.atan2(dz, dx) : (this.index * 2.399) % (Math.PI * 2);
          tx = pond.x + Math.cos(ang) * pr;
          tz = pond.z + Math.sin(ang) * pr;
        }
      }
      for (const obs of this.obstacles || []) {
        const clearR = obs.r + 0.95;
        const dx = tx - obs.x;
        const dz = tz - obs.z;
        const d = Math.hypot(dx, dz);
        if (d < clearR) {
          const ang = d > 0.01 ? Math.atan2(dz, dx) : (this.index * 2.399) % (Math.PI * 2);
          tx = obs.x + Math.cos(ang) * clearR;
          tz = obs.z + Math.sin(ang) * clearR;
        }
      }
      [tx, tz] = clampVillagerToIsland(tx, tz, 2.2);
    }
    return [tx, tz];
  }

  updateFromServer(data) {
    this.data = data;
  }

  step(dt, t, activeVehicles, ponds = [], allVillagers = [], obstacles = []) {
    this.ponds = ponds;
    this.allVillagers = allVillagers;
    this.obstacles = obstacles;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Handle active knockdown / tumble / slide / get-up physics state with anti-clipping sub-stepping!
    if (this.knockedState === "knocked") {
      const clampedDt = Math.min(dt, 0.05);
      const subSteps = Math.max(1, Math.min(5, Math.ceil(clampedDt / (1 / 60))));
      const h = clampedDt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        this.vy += -9.81 * h;
        const airDrag = Math.exp(-h * 0.35);
        this.vx *= airDrag;
        this.vz *= airDrag;
        this.x += this.vx * h;
        this.y += this.vy * h;
        this.z += this.vz * h;

        // Iterative building/pond barrier solver (prevents tunneling through walls or railings!)
        for (let iter = 0; iter < 4; iter++) {
          for (const obs of this.obstacles || []) {
            const minR = obs.r + 0.55;
            const dx = this.x - obs.x;
            const dz = this.z - obs.z;
            const d = Math.hypot(dx, dz);
            if (d < minR && d > 1e-4) {
              const nx = dx / d;
              const nz = dz / d;
              this.x = obs.x + nx * minR;
              this.z = obs.z + nz * minR;
              const vn = this.vx * nx + this.vz * nz;
              if (vn < 0) {
                this.vx -= 1.45 * vn * nx;
                this.vz -= 1.45 * vn * nz;
              }
            }
          }
          for (const pond of this.ponds || []) {
            const minR = (pond.radius || 6.4) + 0.55;
            const dx = this.x - pond.x;
            const dz = this.z - pond.z;
            const d = Math.hypot(dx, dz);
            if (d < minR && d > 1e-4) {
              this.x = pond.x + (dx / d) * minR;
              this.z = pond.z + (dz / d) * minR;
            }
          }
        }

        const [cx, cz] = clampVillagerToIsland(this.x, this.z, 2.2);
        this.x = cx;
        this.z = cz;

        // Clamp body tilt to natural tumble/prone bounds (zero twisted mesh artifacts)
        this.tumblePitch = Math.max(-1.54, Math.min(1.54, this.tumblePitch + this.spinX * h));
        this.tumbleRoll = Math.max(-1.05, Math.min(1.05, this.tumbleRoll + this.spinZ * h));

        if (this.y <= 0) {
          this.y = 0;
          if (this.vy < -1.35) {
            this.vy = -this.vy * this.restitution;
            this.squashY = 0.88;
          } else {
            this.vy = 0;
          }
          const fric = Math.exp(-h * 4.9);
          this.vx *= fric;
          this.vz *= fric;
          this.spinX *= fric;
          this.spinZ *= fric;
          if (Math.hypot(this.vx, this.vz) < 0.75) {
            this.tumblePitch += (Math.PI * 0.46 - this.tumblePitch) * (1 - Math.exp(-h * 6.8));
            this.tumbleRoll += (0 - this.tumbleRoll) * (1 - Math.exp(-h * 6.8));
          }
        }
      }

      // Clamped limb angles during slide/tumble (preserves shoulder & hip pivots, zero clipping)
      const flail = Math.sin(t * 13.0 + this.phase);
      this.rig.leftArm.rotation.x = Math.max(-1.28, Math.min(1.05, -0.98 + flail * 0.28));
      this.rig.rightArm.rotation.x = Math.max(-1.28, Math.min(1.05, -0.98 - flail * 0.28));
      this.rig.leftLeg.rotation.x = Math.max(-0.72, Math.min(0.72, -0.34 + flail * 0.26));
      this.rig.rightLeg.rotation.x = Math.max(-0.72, Math.min(0.72, -0.34 - flail * 0.26));

      // Smooth safe scale rebound strictly within [0.82, 1.22]
      this.squashY += (1.0 - this.squashY) * (1 - Math.exp(-clampedDt * 10));
      const sy = Math.max(0.82, Math.min(1.22, this.squashY));
      const sxz = Math.max(0.82, Math.min(1.22, 1 / Math.sqrt(sy)));
      this.group.scale.set(this.scale * sxz, this.scale * sy, this.scale * sxz);

      // Strict Ground Floor Clamp: torso/limbs lowest point always >= minFloorY + halfThickness
      const halfThickness = 0.36 * Math.abs(Math.sin(this.tumblePitch)) + 0.16 * Math.abs(Math.sin(this.tumbleRoll));
      const safeY = Math.max(halfThickness, this.y + halfThickness);
      this.group.position.set(this.x, safeY, this.z);
      this.group.rotation.set(this.tumblePitch, this.yaw, this.tumbleRoll);

      this.knockTimer -= clampedDt;
      if (this.knockTimer <= 0 && this.y <= 0.05 && Math.hypot(this.vx, this.vz) < 0.38) {
        this.knockedState = "getup";
        this.knockTimer = 1.25;
      }
      return;
    }

    if (this.knockedState === "getup") {
      const clampedDt = Math.min(dt, 0.05);
      this.knockTimer -= clampedDt;
      const damp = 1 - Math.exp(-clampedDt * 7.8);
      this.tumblePitch += (0 - this.tumblePitch) * damp;
      this.tumbleRoll += (0 - this.tumbleRoll) * damp;
      this.squashY += (1.0 - this.squashY) * damp;
      // Dust-off / pat body animation before resuming patrol
      const brush = Math.sin(t * 13.5 + this.phase);
      this.rig.leftArm.rotation.x = -0.88 + brush * 0.28;
      this.rig.rightArm.rotation.x = -0.88 - brush * 0.28;
      this.rig.leftLeg.rotation.x *= 0.85;
      this.rig.rightLeg.rotation.x *= 0.85;
      const halfThickness = 0.36 * Math.abs(Math.sin(this.tumblePitch));
      this.group.position.set(this.x, Math.max(0, halfThickness), this.z);
      this.group.rotation.set(this.tumblePitch, this.yaw, this.tumbleRoll);
      this.group.scale.setScalar(this.scale);
      if (this.knockTimer <= 0) {
        this.knockedState = "normal";
        this.tumblePitch = 0;
        this.tumbleRoll = 0;
        this.squashY = 1.0;
        this.group.position.set(this.x, 0, this.z);
        this.group.rotation.set(0, this.yaw, 0);
        this.group.scale.setScalar(this.scale);
      }
      return;
    }

    if (!this.initialSanitized && obstacles.length > 1) {
      const [sx, sz] = this.sanitizeTarget(this.x, this.z);
      this.x = sx;
      this.z = sz;
      this.initialSanitized = true;
    }

    const stops = this.data.stops && this.data.stops.length >= 2 ? this.data.stops : [[this.x, this.z], [0, -16]];
    let movingSpeed = 0;

    if (this.state === "RIDING") {
      const bus = activeVehicles.find((v) => v.id === this.ridingVehicleId);
      if (!bus) {
        this.state = "STROLL";
        this.group.visible = true;
        this.scale = 1.0;
      } else {
        this.x = bus.doorX;
        this.z = bus.doorZ;
        if (bus.dwellingStop && bus.dwellingStop.id !== this.boardedStopId) {
          this.ridingVehicleId = null;
          this.group.visible = true;
          this.scale = 0.25;
          // Step off with slight per-villager fan-out so alighting passengers don't stack
          const [ax, az] = this.sanitizeTarget(
            bus.doorX + this.queueOffsetX * 0.35,
            bus.doorZ + this.queueOffsetZ * 0.35,
          );
          this.x = ax;
          this.z = az;
          this.yaw = bus.yaw + Math.PI / 2;
          this.smoothDirX = Math.sin(this.yaw);
          this.smoothDirZ = Math.cos(this.yaw);
          this.stopIndex = (this.stopIndex + 1) % stops.length;
          this.state = "ALIGHT_VISIT";
          this.timer = 6.5 + (this.index % 4);
        } else {
          this.group.visible = false;
          return;
        }
      }
    }

    if (this.scale < 1.0 && this.state !== "BOARDING") {
      this.scale = Math.min(1.0, this.scale + dt * 3.8);
    }

    if (this.state === "WALK_TO_STOP") {
      const target = stops[this.stopIndex % stops.length];
      const tx = target[0] + this.queueOffsetX;
      const tz = target[1] + this.queueOffsetZ;
      const res = this.walkToward(tx, tz, 2.25, dt, false);
      movingSpeed = res.arrived ? 0 : res.moveRatio;
      if (res.arrived) {
        this.state = "WAIT_FOR_BUS";
        this.timer = 0;
      }
    } else if (this.state === "WAIT_FOR_BUS") {
      this.timer += dt;
      this.rig.headPivot.rotation.y = Math.sin(t * 1.6 + this.phase) * 0.35;

      const nearbyStoppedBus = activeVehicles.find(
        (v) => v.dwellingStop && Math.hypot(v.x - this.x, v.z - this.z) < 8.8,
      );
      if (nearbyStoppedBus) {
        this.ridingVehicleId = nearbyStoppedBus.id;
        this.boardedStopId = nearbyStoppedBus.dwellingStop.id;
        this.state = "BOARDING";
      } else if (this.timer > 20) {
        this.stopIndex = (this.stopIndex + 1) % stops.length;
        this.state = "STROLL";
        this.timer = 4.0 + (this.index % 3);
      }
    } else if (this.state === "BOARDING") {
      const bus = activeVehicles.find((v) => v.id === this.ridingVehicleId);
      if (!bus || !bus.dwellingStop) {
        this.state = "WAIT_FOR_BUS";
        this.scale = 1.0;
      } else {
        const res = this.walkToward(bus.doorX, bus.doorZ, 3.35, dt, true);
        movingSpeed = 1.2 * Math.max(0.35, res.moveRatio);
        if (res.arrived) {
          this.scale = Math.max(0.15, this.scale - dt * 4.5);
          if (this.scale <= 0.2) {
            this.state = "RIDING";
            this.group.visible = false;
            return;
          }
        }
      }
    } else if (this.state === "ALIGHT_VISIT") {
      const visitSpot = stops[this.stopIndex % stops.length];
      const tx = visitSpot[0] + this.queueOffsetX * 1.15;
      const tz = visitSpot[1] + this.queueOffsetZ * 1.15;
      const res = this.walkToward(tx, tz, 2.15, dt, false);
      movingSpeed = res.arrived ? 0 : res.moveRatio;
      if (res.arrived) {
        this.timer -= dt;
        this.rig.headPivot.rotation.y = Math.sin(t * 1.8 + this.phase) * 0.3;
        if (this.timer <= 0) {
          this.stopIndex = (this.stopIndex + 1) % stops.length;
          this.state = this.data.usesTransit ? "WALK_TO_STOP" : "STROLL";
        }
      }
    } else {
      const target = stops[this.stopIndex % stops.length];
      const tx = target[0] + this.queueOffsetX;
      const tz = target[1] + this.queueOffsetZ;
      const res = this.walkToward(tx, tz, 1.9, dt, false);
      movingSpeed = res.arrived ? 0 : 0.85 * res.moveRatio;
      if (res.arrived) {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.stopIndex = (this.stopIndex + 1) % stops.length;
          this.timer = 3.8 + (this.index % 3);
          if (this.data.usesTransit && this.stopIndex === 0) {
            this.state = "WALK_TO_STOP";
          }
        }
      }
    }

    // Enforce hard personal-space separation even while standing/waiting
    if (this.state !== "BOARDING") {
      this.resolveCollisions(dt);
    }

    // Animate gait (swinging limbs + cheerful walk bounce)
    const stride = movingSpeed > 0.08 ? Math.sin(t * 8.5 + this.phase) * 0.62 * movingSpeed : 0;
    const bounce = movingSpeed > 0.08 ? Math.abs(Math.sin(t * 8.5 + this.phase)) * 0.09 * movingSpeed : 0;
    this.rig.leftLeg.rotation.x = stride;
    this.rig.rightLeg.rotation.x = -stride;
    this.rig.leftArm.rotation.x = -stride * 0.8;
    this.rig.rightArm.rotation.x = stride * 0.8;
    if (movingSpeed > 0.08) {
      this.rig.headPivot.rotation.y *= 0.85;
    }

    this.group.position.set(this.x, bounce, this.z);
    this.group.rotation.set(0, this.yaw, 0);
    this.group.scale.setScalar(this.scale);
  }

  walkToward(rawTx, rawTz, speed, dt, isBoarding = false) {
    const [tx, tz] = isBoarding ? [rawTx, rawTz] : this.sanitizeTarget(rawTx, rawTz);
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    const arriveTol = isBoarding ? 0.45 : 0.65;
    if (dist < arriveTol) {
      this.stuckSec = 0;
      return { arrived: true, moveRatio: 0 };
    }

    const goalUx = dx / dist;
    const goalUz = dz / dist;
    let steerX = goalUx;
    let steerZ = goalUz;

    // Social-force personal-space repulsion + right-hand passing rule
    if (!isBoarding && this.allVillagers) {
      for (const other of this.allVillagers) {
        if (other === this || !other.group.visible || other.state === "RIDING") continue;
        const vx = this.x - other.x;
        const vz = this.z - other.z;
        const d = Math.hypot(vx, vz);
        if (d < 3.2 && d > 0.0001) {
          const ux = vx / d;
          const uz = vz / d;
          const prox = (3.2 - d) / 3.2;
          const repel = prox * prox * 1.45;
          const rightPass = prox * 0.85;
          steerX += ux * repel - uz * rightPass;
          steerZ += uz * repel + ux * rightPass;
        }
      }
    }

    // Smoothly skirt around stationary buildings & town signboard with hysteresis (no 60Hz sign-flipping!)
    if (!isBoarding && this.obstacles) {
      for (const obs of this.obstacles) {
        const vx = this.x - obs.x;
        const vz = this.z - obs.z;
        const d = Math.hypot(vx, vz);
        const avoidR = obs.r + 1.55;
        if (d < avoidR && d > 0.001) {
          const ux = vx / d;
          const uz = vz / d;
          const prox = (avoidR - d) / avoidR;
          const t1x = -uz;
          const t1z = ux;
          const dot = t1x * goalUx + t1z * goalUz;
          if (Math.abs(dot) > 0.38 && d > obs.r + 0.35) {
            this.avoidSide = dot >= 0 ? 1 : -1;
          }
          const sign = Math.abs(dot) > 0.55 ? (dot >= 0 ? 1 : -1) : this.avoidSide;
          steerX += ux * prox * 1.25 + t1x * sign * prox * 1.65;
          steerZ += uz * prox * 1.25 + t1z * sign * prox * 1.65;
        }
      }
    }

    const sLen = Math.hypot(steerX, steerZ) || 1;
    steerX /= sLen;
    steerZ /= sLen;

    const prevX = this.x;
    const prevZ = this.z;
    const stepLen = Math.min(dist, speed * dt);
    this.x += steerX * stepLen;
    this.z += steerZ * stepLen;

    this.resolveCollisions(dt, isBoarding);

    const actualDx = this.x - prevX;
    const actualDz = this.z - prevZ;
    const actualMove = Math.hypot(actualDx, actualDz);
    const fwdProgress = actualDx * steerX + actualDz * steerZ;
    const moveRatio =
      stepLen > 1e-4 ? Math.max(0, Math.min(1, Math.max(0, fwdProgress > -0.002 ? actualMove : 0) / stepLen)) : 0;

    // Smooth facing direction without ever snapping to single-frame collision pushback
    const blend = Math.min(1, dt * 7.5);
    this.smoothDirX += (steerX - this.smoothDirX) * blend;
    this.smoothDirZ += (steerZ - this.smoothDirZ) * blend;
    const smLen = Math.hypot(this.smoothDirX, this.smoothDirZ) || 1;
    this.smoothDirX /= smLen;
    this.smoothDirZ /= smLen;

    if (moveRatio > 0.12) {
      const targetYaw = Math.atan2(this.smoothDirX, this.smoothDirZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = dt * 5.2;
      this.yaw += Math.max(-maxTurn, Math.min(maxTurn, diff * Math.min(1, dt * 6.5)));
    }

    if (!isBoarding) {
      if (moveRatio < 0.28) {
        this.stuckSec += dt;
        if (this.stuckSec >= 0.65) {
          this.stuckSec = 0;
          this.avoidSide *= -1;
          return { arrived: true, moveRatio: 0 };
        }
      } else {
        this.stuckSec = Math.max(0, this.stuckSec - dt * 1.5);
      }
    }

    const reached = Math.hypot(tx - this.x, tz - this.z) <= arriveTol;
    if (reached) this.stuckSec = 0;
    return { arrived: reached, moveRatio };
  }

  resolveCollisions(dt, isBoarding = false) {
    // Keep on the island plateau
    const [ix, iz] = clampVillagerToIsland(this.x, this.z, 1.8);
    this.x = ix;
    this.z = iz;

    // Keep dry outside ponds
    for (const pond of this.ponds || []) {
      const pr = (pond.radius || 6.4) + 0.9;
      const pdx = this.x - pond.x;
      const pdz = this.z - pond.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < pr && pd > 0.001) {
        this.x = pond.x + (pdx / pd) * pr;
        this.z = pond.z + (pdz / pd) * pr;
      }
    }

    // Keep outside stationary building footprints & city sign
    if (!isBoarding && this.obstacles) {
      for (const obs of this.obstacles) {
        const odx = this.x - obs.x;
        const odz = this.z - obs.z;
        const od = Math.hypot(odx, odz);
        if (od < obs.r && od > 0.001) {
          this.x = obs.x + (odx / od) * obs.r;
          this.z = obs.z + (odz / od) * obs.r;
        }
      }
    }

    // Non-overlapping personal space between villagers
    if (!isBoarding && this.allVillagers) {
      const minSep = 1.5;
      for (const other of this.allVillagers) {
        if (other === this || !other.group.visible || other.state === "RIDING") continue;
        let dx = this.x - other.x;
        let dz = this.z - other.z;
        let d = Math.hypot(dx, dz);
        if (d < minSep) {
          if (d < 0.001) {
            const ang = (this.index * 2.399) % (Math.PI * 2);
            dx = Math.cos(ang);
            dz = Math.sin(ang);
            d = 1;
          }
          const push = Math.min((minSep - d) * 0.55, dt * 4.5 + 0.08);
          this.x += (dx / d) * push;
          this.z += (dz / d) * push;
        }
      }
    }
  }

  dispose() {
    this.rig.root.userData.dispose?.();
  }
}

const propProtoCache = new Map();
let sharedPondWaterMat = null;

function getSharedPondWaterMaterial() {
  if (!sharedPondWaterMat) {
    sharedPondWaterMat = new THREE.MeshStandardMaterial({
      color: "#4daee0",
      roughness: 0.18,
      metalness: 0.08,
      emissive: new THREE.Color("#1a5b7d"),
      emissiveIntensity: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }
  return sharedPondWaterMat;
}

function getPondPropProtos(radius) {
  const r = radius || 6.4;
  const ps = 0.32;
  const s = 0.2;
  const gr = Math.round(r / ps);
  const cacheKey = `pond:${gr}`;
  let cached = propProtoCache.get(cacheKey);
  if (!cached) {
    const pondVox = new Vox(77);
    const rimTones = ["limestone", "concrete", "concrete2", "grass2"];
    for (let x = -gr - 3; x <= gr + 3; x++) {
      for (let z = -gr - 3; z <= gr + 3; z++) {
        const d = Math.hypot(x, z);
        if (d >= gr - 0.8 && d <= gr + 2.4) {
          const h = Math.abs((x * 13 + z * 29) % 7);
          const col = d > gr + 1.3 && h < 3 ? "grass2" : rimTones[h % 3];
          pondVox.put(x, 0, z, col);
          if (d >= gr - 0.2 && d <= gr + 1.1 && h % 3 !== 0) {
            pondVox.put(x, 1, z, col);
          }
        }
      }
    }
    const rimMesh = buildVoxelMesh(pondVox, { scale: ps });

    const padVox = new Vox(79);
    const pads = [
      [-r * 0.38, -r * 0.24, true],
      [r * 0.34, r * 0.28, false],
      [-r * 0.14, r * 0.44, true],
      [r * 0.4, -r * 0.18, false],
    ];
    for (const [lx, lz, hasFlower] of pads) {
      const gx = Math.round(lx / s);
      const gz = Math.round(lz / s);
      padVox.cylinderAxis("y", gx, gz, 1, 2, 2.4, "leaf");
      if (hasFlower) {
        padVox.box(gx - 1, 2, gz, gx + 1, 3, gz + 1, "#f598b6");
        padVox.put(gx, 3, gz, "yellow");
      }
    }
    const padMesh = buildVoxelMesh(padVox, { scale: s, castShadow: false });
    const waterR = Math.max(1.2, (gr - 0.85) * ps);
    cached = { rimMesh, padMesh, waterR };
    propProtoCache.set(cacheKey, cached);
  }
  return cached;
}

function getStandardPropProtoMesh(prop) {
  const s = 0.2;
  if (prop.kind === "bus_stop") {
    let m = propProtoCache.get("bus_stop");
    if (!m) {
      const v = new Vox(51);
      // Modern Roblox-town blue & glass transit shelter
      v.box(-5, 0, -3, 5, 1, 3, "#cfd6e0");
      v.box(-4, 1, -2, -3, 10, -1, "#2a313d");
      v.box(3, 1, -2, 4, 10, -1, "#2a313d");
      v.box(-3, 2, -2, 3, 9, -1, "#8dd4fa");
      v.box(-5, 10, -3, 5, 11, 2, "#00a2ff");
      v.box(-3, 2, -1, 3, 3, 1, "#e2e8f0");
      v.box(5, 0, 1, 6, 11, 2, "#2a313d");
      v.box(4, 10, 1, 7, 13, 2, "#ffd23f", 0.65);
      v.put(5, 11, 2, "#191c24");
      m = buildVoxelMesh(v, { scale: s });
      propProtoCache.set("bus_stop", m);
    }
    return m;
  }
  if (prop.kind === "lamp_post") {
    let m = propProtoCache.get("lamp_post");
    if (!m) {
      const v = new Vox(61);
      v.box(-1, 0, -1, 2, 2, 2, "#2a313d");
      v.box(0, 2, 0, 1, 14, 1, "#394252");
      v.box(0, 13, 0, 4, 14, 1, "#394252");
      v.box(2, 11.5, -0.5, 4.5, 13, 1.5, "#fff7d6", 1.75);
      m = buildVoxelMesh(v, { scale: s });
      propProtoCache.set("lamp_post", m);
    }
    return m;
  }
  if (prop.kind === "bench") {
    let m = propProtoCache.get("bench");
    if (!m) {
      const v = new Vox(71);
      v.box(-4, 0, -1, -3, 3, 2, "#2a313d");
      v.box(3, 0, -1, 4, 3, 2, "#2a313d");
      v.box(-4, 2, -1, 4, 3, 2, "#d99b52");
      v.box(-4, 3, -1, 4, 5, 0, "#e8b36d");
      m = buildVoxelMesh(v, { scale: s });
      propProtoCache.set("bench", m);
    }
    return m;
  }
  if (prop.kind === "signpost") {
    let m = propProtoCache.get("signpost");
    if (!m) {
      const v = new Vox(81);
      // Roblox town street-corner traffic signal + green street name blade
      v.box(0, 0, 0, 1, 12, 1, "#2c3340");
      v.box(-1, 8, -1, 2, 13, 2, "#1f242e");
      v.put(0, 12, 2, "#ff3b30", 1.5);
      v.put(0, 10, 2, "#ffd23f", 1.4);
      v.put(0, 8, 2, "#38d964", 1.5);
      v.box(1, 10, 0, 5, 12, 1, "#2f9e44");
      m = buildVoxelMesh(v, { scale: s });
      propProtoCache.set("signpost", m);
    }
    return m;
  }
  const rawSeed = Math.abs(Math.round((prop.x || 1) * 13 + (prop.z || 1) * 29)) + 91;
  const variant = rawSeed % 8;
  const key = `flower:${variant}`;
  let m = propProtoCache.get(key);
  if (!m) {
    const v = new Vox(91 + variant * 17);
    const blossoms = ["#f6d55c", "#ec8db0", "#fcfaf5", "#ffb642"];
    const b1 = blossoms[variant % blossoms.length];
    const b2 = blossoms[(variant + 1) % blossoms.length];
    v.sphere(0, 1.1, 0, 2.6, 1.4, 2.3, "leaf");
    v.sphere(2.1, 0.9, 1.1, 1.9, 1.2, 1.8, "leafLight");
    v.sphere(-1.8, 0.8, 0.9, 1.6, 1.1, 1.6, "leafDark");
    v.clear(-6, -4, -6, 6, 0, 6);
    v.put(-1, 2, 0, b1);
    v.put(0, 2, 1, b1);
    v.put(2, 2, 1, b2);
    v.put(-2, 1, 1, b2);
    m = buildVoxelMesh(v, { scale: 0.22 });
    propProtoCache.set(key, m);
  }
  return m;
}

/**
 * Batch all static WorldProps into minimal GPU draw calls (1 shadow-casting voxel mesh,
 * 1 non-shadow lilypad mesh, and pond water surfaces) while preserving exact visuals.
 */
export function buildBatchedWorldProps(props, targetGroup) {
  const shadowEntries = [];
  const noShadowEntries = [];

  for (const prop of props || []) {
    const px = prop.x || 0;
    const pz = prop.z || 0;
    const rotY = prop.yaw || 0;
    if (prop.kind === "pond") {
      const { rimMesh, padMesh, waterR } = getPondPropProtos(prop.radius);
      shadowEntries.push({ mesh: rimMesh, x: px, y: 0, z: pz, rotY });
      noShadowEntries.push({ mesh: padMesh, x: px, y: 0.05, z: pz, rotY });

      const waterGeo = new THREE.CylinderGeometry(waterR, waterR, 0.2, 32);
      const water = new THREE.Mesh(waterGeo, getSharedPondWaterMaterial());
      water.position.set(px, 0.11, pz);
      water.rotation.y = rotY;
      water.receiveShadow = true;
      water.matrixAutoUpdate = false;
      water.updateMatrix();
      water.userData.sharedMaterial = true;
      targetGroup.add(water);
    } else {
      const protoMesh = getStandardPropProtoMesh(prop);
      // Tiny low flower tufts don't need 4K shadow-map draw calls; tall props keep crisp shadows
      const casts =
        prop.kind === "bus_stop" ||
        prop.kind === "lamp_post" ||
        prop.kind === "bench" ||
        prop.kind === "signpost";
      if (casts) {
        shadowEntries.push({ mesh: protoMesh, x: px, y: 0, z: pz, rotY });
      } else {
        noShadowEntries.push({ mesh: protoMesh, x: px, y: 0, z: pz, rotY });
      }
    }
  }

  const mergedShadow = mergeVoxelMeshInstances(shadowEntries, {
    depthLayer: 0,
    castShadow: true,
    receiveShadow: true,
  });
  if (mergedShadow) targetGroup.add(mergedShadow);

  const mergedNoShadow = mergeVoxelMeshInstances(noShadowEntries, {
    depthLayer: 0,
    castShadow: false,
    receiveShadow: true,
  });
  if (mergedNoShadow) targetGroup.add(mergedNoShadow);
}

/**
 * Build charming micro-voxel WorldProps (single-prop helper kept for compatibility).
 */
export function buildWorldPropMesh(prop) {
  const group = new THREE.Group();
  if (prop.kind === "pond") {
    const { rimMesh, padMesh, waterR } = getPondPropProtos(prop.radius);
    const rim = rimMesh.clone();
    rim.userData.sharedProto = true;
    group.add(rim);

    const waterGeo = new THREE.CylinderGeometry(waterR, waterR, 0.2, 32);
    const water = new THREE.Mesh(waterGeo, getSharedPondWaterMaterial());
    water.position.y = 0.11;
    water.receiveShadow = true;
    water.userData.sharedMaterial = true;
    group.add(water);

    const pad = padMesh.clone();
    pad.position.y = 0.05;
    pad.userData.sharedProto = true;
    group.add(pad);
  } else {
    const proto = getStandardPropProtoMesh(prop).clone();
    proto.userData.sharedProto = true;
    group.add(proto);
  }

  group.position.set(prop.x, 0, prop.z);
  group.rotation.y = prop.yaw || 0;
  return group;
}
