// World signboards: contributor sign plaque and floating BLOXISLAND sky banner.
// Extracted from meadow_engine.js.

import * as THREE from "three";
import { Vox, buildVoxelMesh } from "./vox.js";

export const CITY_SIGN_POS = [3.8, -10.8];
export const CITY_SIGN_YAW = 0.62;

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function createContributorSignboard(maxAniso = 4) {
  const group = new THREE.Group();
  const s = 0.21;
  const v = new Vox(905);

  v.box(-14, 0, -4, 14, 1, 4, "#3b4252");
  v.box(-13, 1, -3, 13, 2, 3, "#cfd6e0");
  for (const [cx, cz] of [[-13, -3], [12, -3], [-13, 2], [12, 2]]) {
    v.put(cx, 2, cz, "#00a2ff", 0.45);
  }

  v.box(-12, 2, -1, -10, 20, 1, "#222732");
  v.box(10, 2, -1, 12, 20, 1, "#222732");
  v.box(-12, 20, -1, -10, 21, 1, "#00a2ff");
  v.box(10, 20, -1, 12, 21, 1, "#00a2ff");

  v.box(-10, 5, -1, 10, 18, 1, "#1c202a");
  v.box(-11, 4, -1, 11, 5, 1, "#2b3240");
  v.box(-11, 18, -1, 11, 19, 1, "#2b3240");

  v.box(-14, 19, -3, 14, 20, 3, "#00a2ff");
  v.box(-13, 20, -2, 13, 21, 2, "#1976d2");
  v.box(-1, 21, -1, 1, 23, 1, "#222732");
  v.box(-1, 22, 1, 1, 24, 3, "#ffe066", 1.55);

  group.add(buildVoxelMesh(v, { scale: s }));

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);

  const plaqueGeo = new THREE.PlaneGeometry(4.15, 2.52);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const frontPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  frontPlaque.position.set(0, 11.5 * s, 1.08 * s);
  group.add(frontPlaque);

  const backPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  backPlaque.position.set(0, 11.5 * s, -1.08 * s);
  backPlaque.rotation.y = Math.PI;
  group.add(backPlaque);

  let renderedCount = -1;
  function updateCount(count) {
    const n = Math.max(0, Number(count) || 0);
    if (n === renderedCount) return;
    renderedCount = n;

    ctx.clearRect(0, 0, 512, 280);

    roundRectPath(ctx, 4, 4, 504, 272, 18);
    ctx.fillStyle = "#171a22";
    ctx.fill();

    roundRectPath(ctx, 16, 16, 480, 248, 12);
    ctx.fillStyle = "#202530";
    ctx.fill();

    roundRectPath(ctx, 24, 24, 464, 232, 8);
    ctx.strokeStyle = "#00a2ff";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#00a2ff";
    for (const [rx, ry] of [[42, 42], [470, 42], [42, 238], [470, 238]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#00a2ff";
    ctx.font = "800 32px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BLOXISLAND", 256, 66);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 104px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(String(n), 256, 150);

    ctx.fillStyle = "#ffd23f";
    ctx.font = "800 28px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(n === 1 ? "TOWN BUILD" : "TOWN BUILDS", 256, 222);

    tex.needsUpdate = true;
  }

  let targetCount = 0;
  let animFrom = 0;
  let animElapsed = 0;
  let animDuration = 0.88;
  let animActive = false;

  function setTargetCount(nextCount, immediate = false) {
    const target = Math.max(0, Math.round(Number(nextCount) || 0));
    targetCount = target;
    if (immediate || renderedCount < 0 || Math.abs(target - renderedCount) <= 1) {
      animActive = false;
      updateCount(target);
      return;
    }
    animFrom = renderedCount;
    animElapsed = 0;
    animDuration = renderedCount === 0 ? 0.92 : 0.48;
    animActive = true;
  }

  function stepCount(dt, canStart = true) {
    if (!animActive || !canStart) return;
    animElapsed += dt;
    const p = Math.min(1, animElapsed / Math.max(0.1, animDuration));
    const eased = 1 - Math.pow(1 - p, 2.5);
    const cur = p >= 1 ? targetCount : Math.round(animFrom + (targetCount - animFrom) * eased);
    updateCount(cur);
    if (p >= 1) {
      animActive = false;
    }
  }

  updateCount(0);
  group.position.set(CITY_SIGN_POS[0], 0, CITY_SIGN_POS[1]);
  group.position.y = 0;
  group.rotation.y = CITY_SIGN_YAW;
  group.userData.creationId = "__city_sign__";

  return { group, updateCount, setTargetCount, stepCount };
}

const SKY_BANNER_GLYPHS = {
  B: [
    "######.",
    "#######",
    "##...##",
    "##...##",
    "######.",
    "######.",
    "##...##",
    "##...##",
    "##...##",
    "#######",
    "######.",
  ],
  O: [
    ".#####.",
    "#######",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "#######",
    ".#####.",
  ],
  X: [
    "##...##",
    "##...##",
    ".##.##.",
    "..###..",
    "..###..",
    "...#...",
    "..###..",
    "..###..",
    ".##.##.",
    "##...##",
    "##...##",
  ],
  V: [
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    ".##.##.",
    ".##.##.",
    "..###..",
    "..###..",
    "...#...",
  ],
  E: [
    "#######",
    "#######",
    "##.....",
    "##.....",
    "######.",
    "######.",
    "##.....",
    "##.....",
    "##.....",
    "#######",
    "#######",
  ],
  I: [
    "######",
    "######",
    "..##..",
    "..##..",
    "..##..",
    "..##..",
    "..##..",
    "..##..",
    "..##..",
    "######",
    "######",
  ],
  L: [
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "##.....",
    "#######",
    "#######",
  ],
  S: [
    ".#####.",
    "#######",
    "##...##",
    "##.....",
    ".#####.",
    "..#####",
    ".....##",
    ".....##",
    "##...##",
    "#######",
    ".#####.",
  ],
  A: [
    "..###..",
    ".#####.",
    "##...##",
    "##...##",
    "##...##",
    "#######",
    "#######",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
  ],
  N: [
    "##...##",
    "###..##",
    "###..##",
    "####.##",
    "####.##",
    "##.####",
    "##.####",
    "##..###",
    "##..###",
    "##...##",
    "##...##",
  ],
  D: [
    "#####..",
    "######.",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "##...##",
    "######.",
    "#####..",
  ],
};

export function createFloatingSkyBanner() {
  const group = new THREE.Group();
  const text = "BLOXISLAND";
  const voxScale = 0.56;
  const letterGapCols = 2.1;

  // Playful Roblox-town floating sky banner (10 letters for BLOXISLAND)
  const staggerOffsetsY = [0.68, -0.72, 0.96, -0.52, 0.84, -0.78, 0.62, -0.68, 0.88, -0.58];
  const staggerOffsetsZ = [0.32, -0.36, 0.42, -0.26, 0.34, -0.4, 0.28, -0.34, 0.36, -0.3];
  const baseRolls = [-0.036, 0.03, -0.025, 0.038, -0.028, 0.034, -0.03, 0.026, -0.032, 0.028];
  const baseYaws = [0.038, -0.024, 0.028, -0.03, 0.022, -0.026, 0.03, -0.022, 0.034, -0.028];

  const chars = text.split("");
  let totalCols = 0;
  for (let i = 0; i < chars.length; i++) {
    const rows = SKY_BANNER_GLYPHS[chars[i]];
    totalCols += rows[0].length + (i < chars.length - 1 ? letterGapCols : 0);
  }

  const letters = [];
  let cursorCol = -totalCols * 0.5;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const rows = SKY_BANNER_GLYPHS[ch];
    const hRows = rows.length;
    const wCols = rows[0].length;
    const v = new Vox(1700 + i * 37);

    const xOff = -wCols * 0.5;
    const yOff = -hRows * 0.5;
    const accentSide = i < 4 ? "#00a2ff" : "#ffd23f";

    for (let r = 0; r < hRows; r++) {
      const rowStr = rows[r];
      const vy = Math.round(yOff + (hRows - 1 - r));
      const isTopCap = r === 0 || (r > 0 && rows[r - 1] !== undefined);
      for (let c = 0; c < wCols; c++) {
        if (rowStr[c] !== "#") continue;
        const vx = Math.round(xOff + c);
        const openAbove = r === 0 || rows[r - 1][c] !== "#";
        const faceCol = openAbove ? "#ffffff" : "#f4f7fb";
        v.put(vx, vy, 1, faceCol, openAbove ? 0.12 : 0.05);
        v.put(vx, vy, 0, accentSide, openAbove && isTopCap ? 0.24 : 0.1);
        v.put(vx, vy, -1, "#1e2430", 0.02);
      }
    }

    const mesh = buildVoxelMesh(v, {
      scale: voxScale,
      jitter: 0.024,
      castShadow: false,
      receiveShadow: false,
    });
    mesh.raycast = () => {};

    const holder = new THREE.Group();
    holder.add(mesh);

    const centerCol = cursorCol + wCols * 0.5;
    cursorCol += wCols + letterGapCols;

    const u = chars.length > 1 ? (i / (chars.length - 1)) * 2 - 1 : 0;
    const archY = (1 - u * u) * 1.15;
    const archZ = -u * u * 1.35;
    const baseX = centerCol * voxScale;
    const baseY = archY + staggerOffsetsY[i % staggerOffsetsY.length];
    const baseZ = archZ + staggerOffsetsZ[i % staggerOffsetsZ.length];
    const baseRoll = baseRolls[i % baseRolls.length];
    const baseYaw = baseYaws[i % baseYaws.length] - u * 0.055;

    holder.position.set(baseX, baseY, baseZ);
    holder.rotation.set(0, baseYaw, baseRoll);
    group.add(holder);

    letters.push({
      holder,
      baseX,
      baseY,
      baseZ,
      baseRoll,
      baseYaw,
      phase: i * 0.78 + (i % 3) * 0.42,
    });
  }

  // Subtle whimsical drifting voxel cloudlet puffs accompanying the sky banner
  const cloudSeeds = [
    { x: -27.5, y: -3.7, z: 1.6, scale: 0.46, phase: 0.4 },
    { x: -13.2, y: -4.2, z: -1.8, scale: 0.4, phase: 2.1 },
    { x: 1.4, y: -3.9, z: 1.7, scale: 0.48, phase: 3.7 },
    { x: 15.8, y: -4.1, z: -1.5, scale: 0.42, phase: 5.0 },
    { x: 28.0, y: -3.6, z: 1.4, scale: 0.45, phase: 1.3 },
  ];
  const clouds = [];
  cloudSeeds.forEach((cs, idx) => {
    const cv = new Vox(1920 + idx * 29);
    cv.sphere(0, 0, 0, 4.2, 2.0, 2.4, "white", 0.04);
    cv.sphere(-2.6, -0.3, 0.3, 2.8, 1.5, 1.9, "snow", 0.04);
    cv.sphere(2.7, -0.2, -0.2, 3.0, 1.6, 2.0, "cream", 0.03);
    cv.clear(-9, -5, -6, 9, -1, 6);
    const cMesh = buildVoxelMesh(cv, {
      scale: cs.scale,
      jitter: 0.04,
      castShadow: false,
      receiveShadow: false,
    });
    cMesh.raycast = () => {};
    cMesh.position.set(cs.x, cs.y, cs.z);
    group.add(cMesh);
    clouds.push({ mesh: cMesh, ...cs });
  });

  const anchorX = -48;
  const anchorY = 31.5;
  const anchorZ = -95;
  const anchorYaw = 0.55;

  group.position.set(anchorX, anchorY, anchorZ);
  group.rotation.y = anchorYaw;

  function step(t) {
    // Gentle slow island-sky drift on the whole banner + independent subtle letter float
    group.position.x = anchorX + Math.sin(t * 0.13) * 0.95;
    group.position.y = anchorY + Math.cos(t * 0.17) * 0.42;
    group.position.z = anchorZ + Math.sin(t * 0.11 + 1.2) * 0.65;

    for (let i = 0; i < letters.length; i++) {
      const L = letters[i];
      const ph = L.phase;
      const dy = Math.sin(t * 0.58 + ph) * 0.48 + Math.sin(t * 0.29 + ph * 1.6) * 0.22;
      const dx = Math.cos(t * 0.36 + ph * 0.9) * 0.14;
      const dz = Math.sin(t * 0.33 + ph * 1.15) * 0.2;
      L.holder.position.set(L.baseX + dx, L.baseY + dy, L.baseZ + dz);
      L.holder.rotation.set(
        Math.cos(t * 0.41 + ph) * 0.026,
        L.baseYaw + Math.sin(t * 0.31 + ph * 0.8) * 0.032,
        L.baseRoll + Math.sin(t * 0.46 + ph * 1.1) * 0.03,
      );
    }

    for (let i = 0; i < clouds.length; i++) {
      const C = clouds[i];
      C.mesh.position.set(
        C.x + Math.sin(t * 0.24 + C.phase) * 0.75,
        C.y + Math.cos(t * 0.42 + C.phase) * 0.34,
        C.z + Math.sin(t * 0.28 + C.phase * 1.3) * 0.3,
      );
    }
  }

  return { group, step };
}
