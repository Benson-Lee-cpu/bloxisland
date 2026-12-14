// Playable 7-Stage Roblox Mega Obby Park for Bloxisland
// Features procedural Roblox studded plastic textures, SpawnLocation & Checkpoint pads,
// Rainbow Stepping Stones, Neon Lava Kill-Bricks, Moving Platforms, Spinning Sweeper Lasers,
// Alternating Glass Tiles, Climbable Roblox Truss Ladder, Neon Bounce Pads, Animated Speed
// Conveyor Belt, and a Golden Bloxy Trophy Victory Deck with 3D confetti & Web Audio SFX.

import * as THREE from "three";

const OBBY_PARK_BOUNDS = {
  minX: -32,
  maxX: 34,
  minZ: 58,
  maxZ: 118,
};

// ---------------- Procedural Web Audio Roblox Obby SFX (Zero external files) ----------------
class ObbySoundFX {
  constructor() {
    this.ctx = null;
  }

  ensureCtx() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq0, freq1, dur, type = "sine", vol = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    if (freq1 !== freq0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playJump() {
    this.playTone(230, 440, 0.13, "triangle", 0.08);
  }

  playBounce() {
    this.playTone(190, 680, 0.24, "sine", 0.14);
    this.playTone(380, 920, 0.18, "triangle", 0.08, 0.04);
  }

  playCheckpoint() {
    this.playTone(523.25, 523.25, 0.12, "triangle", 0.12, 0.0);
    this.playTone(659.25, 659.25, 0.12, "triangle", 0.12, 0.08);
    this.playTone(783.99, 783.99, 0.22, "triangle", 0.14, 0.16);
  }

  playOof() {
    this.playTone(240, 110, 0.22, "sawtooth", 0.10, 0);
    this.playTone(165, 85, 0.26, "square", 0.07, 0.05);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.09, 0.18, 0.28, 0.44, 0.56];
    const durs = [0.11, 0.11, 0.12, 0.18, 0.11, 0.36];
    for (let i = 0; i < notes.length; i++) {
      this.playTone(notes[i], notes[i], durs[i], "triangle", 0.13, times[i]);
    }
  }
}

// ---------------- Procedural Roblox Textures ----------------
function createStudTexture(baseHex, maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle tile seam border
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 125, 125);

    // Classic Roblox circular raised stud in center
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.arc(66, 68, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = baseHex;
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.fill();

    // Top-left glossy plastic bevel ring on stud
    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 31, Math.PI * 0.9, Math.PI * 1.85);
    ctx.stroke();

    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(64, 64, 32, -0.1, Math.PI * 0.85);
    ctx.stroke();

    // Subtle specular cap dot
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.arc(54, 54, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createSpawnDecalTexture(label = "START", ringColor = "#00a2ff", bgColor = "#dfe4ec", maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle Roblox corner studs
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 6;
    for (const sx of [64, 448]) {
      for (const sy of [64, 448]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Outer frame
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 18;
    ctx.strokeRect(22, 22, 468, 468);

    // Classic Roblox SpawnLocation circle + starburst!
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(256, 256, 152, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 152, 0, Math.PI * 2);
    ctx.stroke();

    // 8-point starburst emblem
    ctx.save();
    ctx.translate(256, 256);
    ctx.fillStyle = ringColor;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -118);
      ctx.lineTo(18, -32);
      ctx.lineTo(-18, -32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp stage text banner
    ctx.fillStyle = "#161a24";
    ctx.beginPath();
    ctx.roundRect(108, 218, 296, 76, 16);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 256, 257);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createConveyorTexture(maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#172030";
    ctx.fillRect(0, 0, 256, 256);

    // Side yellow/black hazard rails
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(0, 0, 18, 256);
    ctx.fillRect(238, 0, 18, 256);

    // Glowing cyan chevrons pointing +V (forward)
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const cy of [64, 192]) {
      ctx.beginPath();
      ctx.moveTo(48, cy + 36);
      ctx.lineTo(128, cy - 32);
      ctx.lineTo(208, cy + 36);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createBouncePadTexture(maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#12261a";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#39ff5a";
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 228, 228);

    ctx.strokeStyle = "#7bff8e";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();

    // Upward spring chevron
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(80, 146);
    ctx.lineTo(128, 92);
    ctx.lineTo(176, 146);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(92, 184);
    ctx.lineTo(128, 142);
    ctx.lineTo(164, 184);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createBannerTexture(title, subtitle, accent = "#00a2ff", maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Classic Roblox dark-slate sign with vibrant rainbow top stripe
    ctx.fillStyle = "#141824";
    ctx.fillRect(0, 0, 1024, 256);

    const rainbow = ["#ff3b30", "#ff9500", "#ffd23f", "#34c759", "#00a2ff", "#af52de"];
    const sw = 1024 / rainbow.length;
    for (let i = 0; i < rainbow.length; i++) {
      ctx.fillStyle = rainbow[i];
      ctx.fillRect(i * sw, 0, sw + 1, 28);
      ctx.fillRect(i * sw, 228, sw + 1, 28);
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 34, 1004, 188);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 94px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 512, 110);

    ctx.fillStyle = "#9fd8ff";
    ctx.font = "700 38px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(subtitle, 512, 182);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCheckerTexture(c1 = "#ffd23f", c2 = "#fff8dc", maxAnisotropy = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const s = 64;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export const OBBY_STAGE_NAMES = [
  "Rainbow Stud Steps",
  "Lava Kill-Brick Bridge",
  "Moving Glider Platforms",
  "Spinning Laser Sweeper",
  "Glass Tiles & Truss Climb",
  "Bounce Pads & Conveyor",
  "Winner's Trophy Deck!",
];

export function createRobloxObbySystem(scene, maxAnisotropy = 4) {
  const root = new THREE.Group();
  root.name = "BloxislandMegaObby";
  scene.add(root);

  const sfx = new ObbySoundFX();
  const disposables = [];
  const trackGeo = (g) => {
    disposables.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposables.push(m);
    return m;
  };
  const trackTex = (t) => {
    disposables.push(t);
    return t;
  };

  // Cached studded material factory (each tile sized cleanly to 1 Roblox stud ≈ 0.7m)
  function makeStudBoxMesh(w, h, d, hex, opts = {}) {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const topTex = trackTex(createStudTexture(hex, maxAnisotropy));
    topTex.repeat.set(Math.max(1, Math.round(w / 0.72)), Math.max(1, Math.round(d / 0.72)));

    const sideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: opts.roughness ?? 0.34,
        metalness: opts.metalness ?? 0.05,
        emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      }),
    );
    const topMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: opts.roughness ?? 0.30,
        metalness: opts.metalness ?? 0.05,
        emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      }),
    );

    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Collections for physics & animation
  const platforms = []; // { x, yTop, z, hw, hd, h, mesh, moving?, conveyor?, blinking?, solid? }
  const killBoxes = []; // { x, yMin, yMax, z, hw, hd }
  const sweepers = []; // { cx, cy, cz, length, halfThick, speed, angle, group }
  const bouncePads = []; // { x, yTop, z, hw, hd, boostVy, ringMesh, baseY }
  const trusses = []; // { x, z, yMin, yMax, hw, hd }
  const checkpoints = []; // { stage (1..7), x, yTop, z, hw, hd, spawnYaw, flagMat, beaconMat, activated }
  let returnPortal = null; // { x, yTop, z, radius, ringMesh }
  let victoryTrophy = null;
  let confettiSystem = null;
  let conveyorTex = null;

  // Helper to register a solid platform
  function addPlatform(x, yTop, z, w, h, d, hex, opts = {}) {
    const mesh = opts.customMesh || makeStudBoxMesh(w, h, d, hex, opts);
    mesh.position.set(x, yTop - h * 0.5, z);
    root.add(mesh);

    const rec = {
      x,
      baseX: x,
      yTop,
      baseYTop: yTop,
      z,
      baseZ: z,
      hw: w * 0.5,
      hd: d * 0.5,
      h,
      mesh,
      solid: true,
      dx: 0,
      dz: 0,
      moving: opts.moving || null,
      conveyor: opts.conveyor || null,
      blinking: opts.blinking || null,
    };
    // Moving-platform detail: glowing top edge trim + under-glow strip
    if (opts.moving && !opts.customMesh) {
      const trimMat = trackMat(
        new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: hex, emissiveIntensity: 0.35, roughness: 0.4 }),
      );
      const trimGeoX = trackGeo(new THREE.BoxGeometry(w, 0.07, 0.14));
      for (const s of [-1, 1]) {
        const tr = new THREE.Mesh(trimGeoX, trimMat);
        tr.position.set(0, h * 0.5 + 0.035, s * (d * 0.5 - 0.07));
        mesh.add(tr);
      }
      const trimGeoZ = trackGeo(new THREE.BoxGeometry(0.14, 0.07, d));
      for (const s of [-1, 1]) {
        const tr = new THREE.Mesh(trimGeoZ, trimMat);
        tr.position.set(s * (w * 0.5 - 0.07), h * 0.5 + 0.035, 0);
        mesh.add(tr);
      }
      const glowMat = trackMat(
        new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.55, roughness: 0.5 }),
      );
      const glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.82, 0.07, d * 0.82)), glowMat);
      glow.position.y = -h * 0.5 - 0.05;
      mesh.add(glow);
    }
    // Static platform detail: subtle emissive edge trim on top perimeter
    if (!opts.moving && !opts.blinking && !opts.customMesh) {
      const edgeMat = trackMat(
        new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: hex, emissiveIntensity: 0.18, roughness: 0.5 }),
      );
      const edgeGeoX = trackGeo(new THREE.BoxGeometry(w, 0.05, 0.12));
      for (const s of [-1, 1]) {
        const tr = new THREE.Mesh(edgeGeoX, edgeMat);
        tr.position.set(0, h * 0.5 + 0.025, s * (d * 0.5 - 0.06));
        mesh.add(tr);
      }
      const edgeGeoZ = trackGeo(new THREE.BoxGeometry(0.12, 0.05, d));
      for (const s of [-1, 1]) {
        const tr = new THREE.Mesh(edgeGeoZ, edgeMat);
        tr.position.set(s * (w * 0.5 - 0.06), h * 0.5 + 0.025, 0);
        mesh.add(tr);
      }
    }
    platforms.push(rec);
    return rec;
  }

  // Helper to build a classic Roblox Checkpoint Pad + Flagpole
  function addCheckpoint(stage, x, yTop, z, spawnYaw = 0, padW = 5.4, padD = 5.4) {
    const isStart = stage === 1;
    const isWin = stage === 7;
    const ringCol = isWin ? "#ffd23f" : isStart ? "#00a2ff" : "#34c759";
    const label = isWin ? "WINNER!" : isStart ? "START" : `STAGE ${stage}`;

    // Base studded deck
    addPlatform(x, yTop, z, padW, 0.7, padD, isWin ? "#ffd23f" : "#dce3ec", {
      roughness: isWin ? 0.22 : 0.34,
      metalness: isWin ? 0.35 : 0.05,
    });

    // Classic Roblox SpawnLocation / Checkpoint decal tile slightly raised on top
    const decalGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.08, 2.8));
    const decalTex = trackTex(createSpawnDecalTexture(label, ringCol, isWin ? "#fff4c2" : "#eef2f7", maxAnisotropy));
    const decalSide = trackMat(new THREE.MeshStandardMaterial({ color: ringCol, roughness: 0.35 }));
    const decalTop = trackMat(
      new THREE.MeshStandardMaterial({
        map: decalTex,
        roughness: 0.25,
        metalness: 0.06,
      }),
    );
    const decalMesh = new THREE.Mesh(decalGeo, [decalSide, decalSide, decalTop, decalSide, decalSide, decalSide]);
    decalMesh.position.set(x, yTop + 0.04, z);
    decalMesh.receiveShadow = true;
    root.add(decalMesh);

    // Tall checkpoint flagpole at back-right corner of the pad
    const poleX = x + padW * 0.38;
    const poleZ = z - padD * 0.36;
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 12));
    const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.25, metalness: 0.5 }));
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(poleX, yTop + 1.65, poleZ);
    pole.castShadow = true;
    root.add(pole);

    const flagGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.65, 0.08));
    const flagMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isStart || isWin ? ringCol : "#ff453a",
        emissive: isStart || isWin ? ringCol : "#ff453a",
        emissiveIntensity: 0.35,
        roughness: 0.3,
      }),
    );
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(poleX + 0.56, yTop + 2.85, poleZ);
    flag.castShadow = true;
    root.add(flag);

    const beaconGeo = trackGeo(new THREE.SphereGeometry(0.18, 12, 12));
    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isStart || isWin ? ringCol : "#ff453a",
        emissive: isStart || isWin ? ringCol : "#ff453a",
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    );
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(poleX, yTop + 3.36, poleZ);
    root.add(beacon);

    const cp = {
      stage,
      x,
      yTop: yTop + 0.08,
      z,
      hw: padW * 0.5,
      hd: padD * 0.5,
      spawnYaw,
      flag,
      flagMat,
      beaconMat,
      activated: isStart,
    };
    checkpoints.push(cp);
    return cp;
  }

  // =========================================================================
  // PARK FLOOR BORDER + ENTRANCE ARCH ("MEGA OBBY")
  // =========================================================================
  // Soft park baseplate apron under the Obby course (subtle dark-slate safety mat with warning stripe)
  const safetyMatGeo = trackGeo(new THREE.BoxGeometry(58, 0.06, 52));
  const safetyTex = trackTex(createStudTexture("#263042", maxAnisotropy));
  safetyTex.repeat.set(36, 32);
  const safetyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: safetyTex,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const safetyBase = new THREE.Mesh(safetyMatGeo, safetyMat);
  safetyBase.position.set(1, 0.03, 88);
  safetyBase.receiveShadow = true;
  root.add(safetyBase);

  // Glowing Lava Pit hazard floor beneath the elevated stages (z = 66..111)
  const lavaFloorGeo = trackGeo(new THREE.BoxGeometry(52, 0.09, 43));
  const lavaFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ff3b1f",
      emissive: "#ff2a00",
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.05,
    }),
  );
  const lavaFloor = new THREE.Mesh(lavaFloorGeo, lavaFloorMat);
  lavaFloor.position.set(1, 0.05, 88.5);
  root.add(lavaFloor);

  // Rainbow Mega Obby Entrance Arch at (x: 0, z: 62.5)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, 62.5);
  const rainbowCols = ["#ff3b30", "#ff9500", "#ffd23f", "#34c759", "#00a2ff", "#af52de"];
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const seg = makeStudBoxMesh(1.15, 1.05, 1.15, rainbowCols[i]);
      seg.position.set(side * 4.4, 0.525 + i * 1.05, 0);
      archGroup.add(seg);
    }
  }
  // Top beam & bold MEGA OBBY signboard
  const archSignGeo = trackGeo(new THREE.BoxGeometry(10.2, 2.35, 0.9));
  const archSignTex = trackTex(createBannerTexture("MEGA OBBY", "7 STAGES  ·  JUMP TO WIN!", "#ffd23f", maxAnisotropy));
  const archFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1c2230", roughness: 0.32 }));
  const archFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: archSignTex,
      roughness: 0.26,
      emissive: "#ffffff",
      emissiveMap: archSignTex,
      emissiveIntensity: 0.22,
    }),
  );
  const archSign = new THREE.Mesh(archSignGeo, [
    archFrameMat,
    archFrameMat,
    archFrameMat,
    archFrameMat,
    archFaceMat,
    archFaceMat,
  ]);
  archSign.position.set(0, 7.1, 0);
  archSign.castShadow = true;
  archGroup.add(archSign);
  root.add(archGroup);

  // =========================================================================
  // STAGE 1: START PAD + RAINBOW STUD STEPPING STONES (z: 63.5 -> 88.5, x: 0)
  // Facing +Z (yaw = Math.PI in this engine since fwd = (-sin(yaw), -cos(yaw)))
  // =========================================================================
  addCheckpoint(1, 0, 0.45, 64.2, Math.PI, 6.4, 5.2);

  const stage1Steps = [
    { x: 0.0, y: 0.85, z: 69.2, col: "#ff3b30" },
    { x: -1.1, y: 1.25, z: 72.8, col: "#ff9500" },
    { x: 1.1, y: 1.65, z: 76.4, col: "#ffd23f" },
    { x: -0.9, y: 2.05, z: 80.0, col: "#34c759" },
    { x: 0.9, y: 2.45, z: 83.6, col: "#00a2ff" },
    { x: 0.0, y: 2.75, z: 87.2, col: "#af52de" },
  ];
  for (const st of stage1Steps) {
    addPlatform(st.x, st.y, st.z, 2.9, 0.65, 2.5, st.col);
  }

  // =========================================================================
  // STAGE 2: CHECKPOINT 2 + LAVA KILL-BRICK BRIDGE (x: 0 -> 21, z: 91.5)
  // Facing +X (yaw = -Math.PI / 2)
  // =========================================================================
  addCheckpoint(2, 0, 2.95, 91.8, -Math.PI / 2, 5.4, 5.4);

  // Long bright cyan Roblox studded bridge
  addPlatform(11.0, 2.95, 91.8, 16.6, 0.7, 3.6, "#1eb6ff");
  // Bridge side rails (visual only, no collision change)
  {
    const railMat2 = trackMat(
      new THREE.MeshStandardMaterial({ color: "#eaf6ff", emissive: "#bfe6ff", emissiveIntensity: 0.25, roughness: 0.35 }),
    );
    const railGeoLong = trackGeo(new THREE.BoxGeometry(16.6, 0.16, 0.16));
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(railGeoLong, railMat2);
      rail.position.set(11.0, 2.95 + 0.35 + 0.55, 91.8 + s * 1.72);
      rail.castShadow = true;
      root.add(rail);
    }
    const postGeo2 = trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 0.62, 8));
    for (let px2 = 3.4; px2 <= 18.7; px2 += 2.8) {
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(postGeo2, railMat2);
        post.position.set(px2, 2.95 + 0.35 + 0.28, 91.8 + s * 1.72);
        root.add(post);
      }
    }
  }

  // 4 Glowing Neon Red Lava Kill-Bricks across the bridge (jump over them!)
  const lavaBarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ff1f2d",
      emissive: "#ff1724",
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.05,
    }),
  );
  const lavaBarGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.42, 3.56));
  for (const lx of [5.4, 9.2, 13.0, 16.8]) {
    const bar = new THREE.Mesh(lavaBarGeo, lavaBarMat);
    bar.position.set(lx, 2.95 + 0.21, 91.8);
    bar.castShadow = true;
    root.add(bar);
    killBoxes.push({
      x: lx,
      yMin: 2.95,
      yMax: 2.95 + 0.46,
      z: 91.8,
      hw: 0.34,
      hd: 1.82,
    });
  }

  // =========================================================================
  // STAGE 3: CHECKPOINT 3 + MOVING GLIDER PLATFORMS (x: 22, z: 91.8 -> 69.5)
  // Facing -Z (yaw = 0)
  // =========================================================================
  addCheckpoint(3, 22.0, 3.15, 91.8, 0, 5.4, 5.4);

  // 3 Wide gliding Roblox neon platforms oscillating horizontally along X
  addPlatform(22.0, 3.55, 86.2, 3.8, 0.65, 3.1, "#ff2d78", {
    moving: { axis: "x", amp: 3.1, speed: 1.25, phase: 0.0 },
  });
  addPlatform(22.0, 4.0, 80.7, 3.8, 0.65, 3.1, "#ff9f0a", {
    moving: { axis: "x", amp: 3.4, speed: 1.45, phase: Math.PI * 0.85 },
  });
  addPlatform(22.0, 4.45, 75.2, 3.8, 0.65, 3.1, "#30d158", {
    moving: { axis: "x", amp: 3.1, speed: 1.35, phase: Math.PI * 1.6 },
  });

  // =========================================================================
  // STAGE 4: CHECKPOINT 4 + SPINNING LASER SWEEPER ARENA (x: 22 -> 0, z: 69.5)
  // Facing -X (yaw = Math.PI / 2)
  // =========================================================================
  addCheckpoint(4, 22.0, 4.85, 69.5, Math.PI / 2, 5.4, 5.4);

  // Wide studded Sweeper Arena platform (x: 11.0, z: 69.5, size: 12.6 x 9.6)
  addPlatform(11.0, 4.85, 69.5, 13.0, 0.75, 9.8, "#5856d6");

  // Central turret hub + Twin spinning Neon Red Laser Kill-Beams
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 1.35, 16));
  const hubMat = trackMat(new THREE.MeshStandardMaterial({ color: "#222733", roughness: 0.3, metalness: 0.4 }));
  const hub = new THREE.Mesh(hubGeo, hubMat);
  hub.position.set(11.0, 4.85 + 0.675, 69.5);
  hub.castShadow = true;
  root.add(hub);

  const hubCapGeo = trackGeo(new THREE.SphereGeometry(0.62, 16, 12));
  const hubCap = new THREE.Mesh(hubCapGeo, lavaBarMat);
  hubCap.position.set(11.0, 4.85 + 1.4, 69.5);
  root.add(hubCap);

  const sweeperGroup = new THREE.Group();
  sweeperGroup.position.set(11.0, 4.85 + 0.44, 69.5);
  const sweeperLen = 11.2;
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, sweeperLen, 12));
  beamGeo.rotateZ(Math.PI / 2);
  const beamMesh = new THREE.Mesh(beamGeo, lavaBarMat);
  beamMesh.castShadow = true;
  sweeperGroup.add(beamMesh);
  root.add(sweeperGroup);

  sweepers.push({
    cx: 11.0,
    cy: 4.85 + 0.44,
    cz: 69.5,
    halfLength: sweeperLen * 0.5,
    radius: 0.34,
    speed: 1.18,
    angle: 0,
    group: sweeperGroup,
  });

  // =========================================================================
  // STAGE 5: CHECKPOINT 5 + ALTERNATING GLASS TILES + ROBLOX TRUSS LADDER
  // Facing -X (yaw = Math.PI / 2)
  // =========================================================================
  addCheckpoint(5, 0.0, 5.05, 69.5, Math.PI / 2, 5.4, 5.4);

  // 4 Pairs of Shimmering Neon Glass Stepping Tiles (x: -5.5 -> -16.0, z: 69.5 ± 2.0)
  for (let i = 0; i < 4; i++) {
    const gx = -5.2 - i * 3.5;
    for (let side = 0; side < 2; side++) {
      const gz = 69.5 + (side === 0 ? -1.85 : 1.85);
      const isGroupA = (i + side) % 2 === 0;
      const glassGeo = trackGeo(new THREE.BoxGeometry(2.65, 0.36, 2.65));
      const glassMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: "#22e5ff",
          emissive: "#00bfff",
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.88,
          roughness: 0.15,
          metalness: 0.1,
        }),
      );
      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      glassMesh.receiveShadow = true;
      addPlatform(gx, 5.25 + i * 0.16, gz, 2.65, 0.36, 2.65, "#22e5ff", {
        customMesh: glassMesh,
        blinking: {
          phaseOffset: isGroupA ? 0 : Math.PI,
          cyclePeriod: 5.2,
          mat: glassMat,
        },
      });
    }
  }

  // Landing platform at base of the Classic Roblox Yellow Truss Climb Ladder
  addPlatform(-19.8, 5.85, 69.5, 4.8, 0.7, 5.6, "#ffd23f");

  // Iconic Classic Roblox Truss Climb Ladder rising from y = 5.85 up to y = 10.35!
  const trussX = -19.8;
  const trussZ = 73.1;
  const trussH = 4.65;
  const trussW = 1.65;
  const trussGroup = new THREE.Group();
  trussGroup.position.set(trussX, 5.85, trussZ);
  const trussMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ffb800",
      emissive: "#ff9500",
      emissiveIntensity: 0.18,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  // 4 vertical corner rails
  const railGeo = trackGeo(new THREE.BoxGeometry(0.16, trussH, 0.16));
  for (const rx of [-0.68, 0.68]) {
    for (const rz of [-0.36, 0.36]) {
      const rail = new THREE.Mesh(railGeo, trussMat);
      rail.position.set(rx, trussH * 0.5, rz);
      rail.castShadow = true;
      trussGroup.add(rail);
    }
  }
  // Horizontal rungs + diagonal X-braces (signature Roblox TrussPart look!)
  const rungGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.14, 0.14));
  const braceGeo = trackGeo(new THREE.BoxGeometry(1.62, 0.1, 0.1));
  const rungCount = 7;
  for (let i = 0; i < rungCount; i++) {
    const ry = 0.38 + (i / (rungCount - 1)) * (trussH - 0.65);
    for (const rz of [-0.36, 0.36]) {
      const rung = new THREE.Mesh(rungGeo, trussMat);
      rung.position.set(0, ry, rz);
      trussGroup.add(rung);
    }
    if (i < rungCount - 1) {
      const brace = new THREE.Mesh(braceGeo, trussMat);
      brace.position.set(0, ry + 0.32, 0);
      brace.rotation.z = i % 2 === 0 ? 0.44 : -0.44;
      trussGroup.add(brace);
    }
  }
  root.add(trussGroup);

  trusses.push({
    x: trussX,
    z: trussZ,
    yMin: 5.5,
    yMax: 10.65,
    hw: trussW * 0.5 + 0.45,
    hd: 0.95,
  });

  // =========================================================================
  // STAGE 6: CHECKPOINT 6 + SUPER BOUNCE PADS + SPEED CONVEYOR BELT
  // Facing +Z (yaw = Math.PI)
  // =========================================================================
  addCheckpoint(6, -19.8, 10.35, 76.6, Math.PI, 5.4, 5.4);

  // Helper for Neon Lime Roblox Super Bounce Pad
  function addBouncePad(x, yTop, z, boostVy = 11.4, size = 3.1) {
    addPlatform(x, yTop, z, size, 0.65, size, "#193322");

    const padGeo = trackGeo(new THREE.BoxGeometry(size - 0.3, 0.12, size - 0.3));
    const padTex = trackTex(createBouncePadTexture(maxAnisotropy));
    const padSide = trackMat(new THREE.MeshStandardMaterial({ color: "#39ff5a", emissive: "#22d445", emissiveIntensity: 0.6 }));
    const padTop = trackMat(
      new THREE.MeshStandardMaterial({
        map: padTex,
        emissive: "#39ff5a",
        emissiveMap: padTex,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    );
    const padMesh = new THREE.Mesh(padGeo, [padSide, padSide, padTop, padSide, padSide, padSide]);
    padMesh.position.set(x, yTop + 0.06, z);
    root.add(padMesh);

    const ringGeo = trackGeo(new THREE.TorusGeometry(size * 0.42, 0.08, 10, 24));
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#69ff82",
        emissive: "#39ff5a",
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.8,
      }),
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(x, yTop + 0.2, z);
    root.add(ringMesh);

    bouncePads.push({
      x,
      yTop: yTop + 0.12,
      z,
      hw: size * 0.5,
      hd: size * 0.5,
      boostVy,
      ringMesh,
      baseY: yTop + 0.2,
    });
  }

  // Bounce Pad 1: Launches player from y=10.35 -> y=12.4 across gap!
  addBouncePad(-19.8, 10.35, 81.8, 10.6, 3.2);
  // Mid Sky Landing + Bounce Pad 2: Launches player up to Conveyor Deck y=14.1!
  addPlatform(-19.8, 12.2, 88.8, 4.4, 0.7, 4.4, "#00c7be");
  addBouncePad(-19.8, 12.2, 92.6, 10.4, 3.2);

  // Corner Landing onto Animated Neon Cyan Speed Conveyor Belt (x: -19.8 -> -5.5, z: 99.8, y: 14.0)
  addPlatform(-19.8, 14.0, 99.8, 4.8, 0.75, 4.8, "#af52de");

  conveyorTex = trackTex(createConveyorTexture(maxAnisotropy));
  conveyorTex.repeat.set(1, 5);
  // Rotate UV so arrows point along +X toward Winner's Platform
  conveyorTex.center.set(0.5, 0.5);
  conveyorTex.rotation = -Math.PI / 2;

  const convGeo = trackGeo(new THREE.BoxGeometry(11.6, 0.72, 3.4));
  const convSide = trackMat(new THREE.MeshStandardMaterial({ color: "#1c2638", roughness: 0.35 }));
  const convTop = trackMat(
    new THREE.MeshStandardMaterial({
      map: conveyorTex,
      emissive: "#00c8ff",
      emissiveMap: conveyorTex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    }),
  );
  const convMesh = new THREE.Mesh(convGeo, [convSide, convSide, convTop, convSide, convSide, convSide]);
  convMesh.castShadow = true;
  convMesh.receiveShadow = true;
  addPlatform(-11.4, 14.0, 99.8, 11.6, 0.72, 3.4, "#1c2638", {
    customMesh: convMesh,
    conveyor: { vx: 4.8, vz: 0 },
  });

  // =========================================================================
  // STAGE 7: GRAND WINNER'S PLATFORM & GOLDEN BLOXY TROPHY (x: 0, z: 103.5, y: 14.2)
  // =========================================================================
  const winDeckGeo = trackGeo(new THREE.BoxGeometry(10.6, 0.9, 10.6));
  const checkerTex = trackTex(createCheckerTexture("#ffd23f", "#fff8dc", maxAnisotropy));
  checkerTex.repeat.set(3, 3);
  const goldSide = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#f5b800",
      roughness: 0.24,
      metalness: 0.45,
    }),
  );
  const winTop = trackMat(
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const winDeckMesh = new THREE.Mesh(winDeckGeo, [goldSide, goldSide, winTop, goldSide, goldSide, goldSide]);
  winDeckMesh.castShadow = true;
  winDeckMesh.receiveShadow = true;
  addPlatform(0.0, 14.2, 102.5, 10.6, 0.9, 10.6, "#ffd23f", { customMesh: winDeckMesh });

  // Register Stage 7 Winner Checkpoint centered on deck
  addCheckpoint(7, 0.0, 14.24, 101.2, 0, 3.8, 3.8);

  // Giant Spinning Golden Bloxy Trophy on Pedestal
  const pedestal = makeStudBoxMesh(2.6, 1.1, 2.6, "#7a3ff2", { roughness: 0.25, metalness: 0.2 });
  pedestal.position.set(0, 14.2 + 0.55, 105.0);
  root.add(pedestal);

  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(0, 14.2 + 2.25, 105.0);
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ffd84d",
      emissive: "#ffb300",
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.78,
    }),
  );
  const tBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.78, 0.34, 16)), goldMat);
  tBase.position.y = -0.82;
  const tStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 0.72, 14)), goldMat);
  tStem.position.y = -0.32;
  const tCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.86, 0.52, 1.05, 18)), goldMat);
  tCup.position.y = 0.45;
  const tRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.86, 0.1, 10, 24)), goldMat);
  tRim.rotation.x = Math.PI / 2;
  tRim.position.y = 0.96;
  const tHandleL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.09, 10, 18)), goldMat);
  tHandleL.position.set(-0.88, 0.48, 0);
  const tHandleR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.09, 10, 18)), goldMat);
  tHandleR.position.set(0.88, 0.48, 0);
  // Iconic Roblox square star floating inside the cup!
  const tStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 0)), goldMat);
  tStar.position.y = 1.48;
  trophyGroup.add(tBase, tStem, tCup, tRim, tHandleL, tHandleR, tStar);
  trophyGroup.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  root.add(trophyGroup);
  victoryTrophy = trophyGroup;

  // Direction arrows floating on each checkpoint pad, pointing at the
  // next stage (stage 7 points at the trophy deck) so the course reads
  // clearly without a guide.
  const checkpointArrows = [];
  const checkpointArrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#22d3ee",
      emissive: "#06b6d4",
      emissiveIntensity: 1.5,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.95,
    }),
  );
  {
    const arrowShaftGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.16, 1.9));
    const arrowHeadGeo = trackGeo(new THREE.ConeGeometry(0.62, 1.05, 4));
    const sortedCps = [...checkpoints].sort((a, b) => a.stage - b.stage);
    for (let i = 0; i < sortedCps.length; i++) {
      const cp = sortedCps[i];
      const next = i + 1 < sortedCps.length ? sortedCps[i + 1] : { x: 0, z: 105.0 };
      const dx = next.x - cp.x;
      const dz = next.z - cp.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const grp = new THREE.Group();
      const shaft = new THREE.Mesh(arrowShaftGeo, checkpointArrowMat);
      shaft.position.set(0, 0, -0.35);
      const head = new THREE.Mesh(arrowHeadGeo, checkpointArrowMat);
      head.rotation.x = Math.PI / 2;
      head.scale.set(1, 0.6, 1);
      head.position.set(0, 0, 1.05);
      grp.add(shaft, head);
      const off = Math.min(cp.hw || 2.7, cp.hd || 2.7) * 0.62;
      const baseY = cp.yTop + 2.05;
      grp.position.set(cp.x + (dx / len) * off, baseY, cp.z + (dz / len) * off);
      grp.rotation.y = Math.atan2(dx, dz);
      grp.scale.setScalar(0.75);
      root.add(grp);
      checkpointArrows.push({ group: grp, baseY, phase: i * 0.9 });
    }
  }

  // Winner Banner Floating behind Trophy
  const winSignGeo = trackGeo(new THREE.BoxGeometry(8.2, 2.0, 0.6));
  const winSignTex = trackTex(createBannerTexture("OBBY WINNER!", "CONGRATULATIONS · BLOXISLAND", "#ffd23f", maxAnisotropy));
  const winFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winSignTex,
      roughness: 0.24,
      emissive: "#ffffff",
      emissiveMap: winSignTex,
      emissiveIntensity: 0.26,
    }),
  );
  const winSign = new THREE.Mesh(winSignGeo, [archFrameMat, archFrameMat, archFrameMat, archFrameMat, winFaceMat, winFaceMat]);
  winSign.position.set(0, 18.2, 107.2);
  root.add(winSign);

  // Glowing Blue Return-to-Start Portal Pad on Winner's Deck
  const portalX = 3.5;
  const portalZ = 104.2;
  const portalPad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 0.16, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: "#00a2ff",
        emissive: "#0088ff",
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    ),
  );
  portalPad.position.set(portalX, 14.28, portalZ);
  root.add(portalPad);

  const portalRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.18, 0.11, 10, 28)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: "#7be0ff",
        emissive: "#00c8ff",
        emissiveIntensity: 1.0,
        transparent: true,
        opacity: 0.85,
      }),
    ),
  );
  portalRing.rotation.x = Math.PI / 2;
  portalRing.position.set(portalX, 14.55, portalZ);
  root.add(portalRing);
  returnPortal = { x: portalX, yTop: 14.2, z: portalZ, radius: 1.25, ringMesh: portalRing };

  // =========================================================================
  // BONUS TOWN-INTEGRATED OBBY PROPS (Fun Bounce Pad by South Ave -> Obby!)
  // =========================================================================
  // Friendly Bounce Pad near South Avenue (x: 11, z: 59) so passersby can test jumping immediately
  addBouncePad(11.0, 0.45, 60.5, 10.2, 2.8);

  // =========================================================================
  // 3D VICTORY CONFETTI PARTICLE FOUNTAIN (InstancedMesh, zero GC)
  // =========================================================================
  const CONFETTI_COUNT = 72;
  const confGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.16));
  const confMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.35,
      emissive: "#ffffff",
      emissiveIntensity: 0.15,
    }),
  );
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, CONFETTI_COUNT);
  confMesh.frustumCulled = false;
  confMesh.visible = false;
  const confColors = ["#ff3b30", "#ff9500", "#ffd23f", "#34c759", "#00a2ff", "#af52de", "#ff2d78"];
  const confParts = [];
  const tmpColor = new THREE.Color();
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    tmpColor.set(confColors[i % confColors.length]);
    confMesh.setColorAt(i, tmpColor);
    confParts.push({
      x: 0,
      y: 15,
      z: 103,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
    });
  }
  if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;
  root.add(confMesh);
  confettiSystem = {
    mesh: confMesh,
    parts: confParts,
    timer: 0,
    dummy: new THREE.Object3D(),
  };

  function burstConfetti(cx, cy, cz) {
    confettiSystem.timer = 5.5;
    confettiSystem.mesh.visible = true;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = confettiSystem.parts[i];
      const ang = (i / CONFETTI_COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.0 + Math.random() * 4.5;
      p.x = cx + (Math.random() - 0.5) * 1.4;
      p.y = cy + 0.8 + Math.random() * 1.2;
      p.z = cz + (Math.random() - 0.5) * 1.4;
      p.vx = Math.cos(ang) * spd;
      p.vy = 5.5 + Math.random() * 5.0;
      p.vz = Math.sin(ang) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 10;
      p.vry = (Math.random() - 0.5) * 10;
    }
  }

  // ---------------- Runtime Obby Player Progress State ----------------
  let currentStage = 1;
  let won = false;
  let bounceCooldown = 0;
  let respawnCooldown = 0;
  let lastReportedKey = "";

  function getCheckpointSpawn(stageNum = currentStage) {
    const idx = Math.max(0, Math.min(checkpoints.length - 1, (stageNum | 0) - 1));
    const cp = checkpoints[idx] || checkpoints[0];
    return {
      x: cp.x,
      y: cp.yTop + 0.05,
      z: cp.z,
      yaw: cp.spawnYaw,
      stage: cp.stage,
    };
  }

  // Stage-select jump: set currentStage (and checkpoint visuals) directly.
  // Returns the spawn for the target stage. Landing on stage 7 via jump
  // counts as a win (confetti + won flag), mirroring pad activation.
  function jumpToStage(n) {
    const target = Math.max(1, Math.min(7, (n | 0) || 1));
    currentStage = target;
    for (const cp of checkpoints) {
      cp.activated = cp.stage <= target;
      const col = cp.stage === 7 ? "#ffd23f" : cp.activated ? "#34c759" : "#ff453a";
      cp.flagMat.color.set(col);
      cp.flagMat.emissive.set(col);
      cp.beaconMat.color.set(col);
      cp.beaconMat.emissive.set(col);
    }
    if (target === 7) {
      if (!won) {
        won = true;
        burstConfetti(0, 14.3, 103.5);
      }
    } else {
      won = false;
    }
    return getCheckpointSpawn(target);
  }

  function resetToStart() {
    currentStage = 1;
    won = false;
    for (const cp of checkpoints) {
      cp.activated = cp.stage === 1;
      if (cp.stage > 1 && cp.stage < 7) {
        cp.flagMat.color.set("#ff453a");
        cp.flagMat.emissive.set("#ff453a");
        cp.beaconMat.color.set("#ff453a");
        cp.beaconMat.emissive.set("#ff453a");
      }
    }
    return getCheckpointSpawn(1);
  }

  function isPointInParkClearance(x, z) {
    return (
      x >= OBBY_PARK_BOUNDS.minX &&
      x <= OBBY_PARK_BOUNDS.maxX &&
      z >= OBBY_PARK_BOUNDS.minZ &&
      z <= OBBY_PARK_BOUNDS.maxZ
    );
  }

  // ---------------- Per-frame Animation Update ----------------
  function update(dt, t) {
    if (bounceCooldown > 0) bounceCooldown = Math.max(0, bounceCooldown - dt);
    if (respawnCooldown > 0) respawnCooldown = Math.max(0, respawnCooldown - dt);

    // 1. Animate Moving Platforms & record exact frame delta for player riding
    for (const p of platforms) {
      p.dx = 0;
      p.dz = 0;
      if (p.moving) {
        const m = p.moving;
        const offset = Math.sin(t * m.speed + m.phase) * m.amp;
        const nextX = m.axis === "x" ? p.baseX + offset : p.baseX;
        const nextZ = m.axis === "z" ? p.baseZ + offset : p.baseZ;
        p.dx = nextX - p.x;
        p.dz = nextZ - p.z;
        p.x = nextX;
        p.z = nextZ;
        p.mesh.position.x = nextX;
        p.mesh.position.z = nextZ;
      }

      // 2. Animate Alternating Blinking Glass Tiles
      if (p.blinking) {
        const b = p.blinking;
        const wave = Math.sin((t / b.cyclePeriod) * Math.PI * 2 + b.phaseOffset);
        // Solid for ~65% of cycle, clearly flashing warning before fading out!
        if (wave > -0.25) {
          p.solid = true;
          p.mesh.visible = true;
          const warning = wave < 0.08;
          p.blinkWarning = warning;
          const blink = warning ? 0.5 + 0.5 * Math.sin(t * 28) : 1.0;
          b.mat.opacity = warning ? 0.45 + blink * 0.45 : 0.88;
          b.mat.color.set(warning ? "#ff9f0a" : "#22e5ff");
          b.mat.emissive.set(warning ? "#ff6b00" : "#00bfff");
          b.mat.emissiveIntensity = warning ? 0.55 : 0.32;
        } else {
          p.solid = false;
          p.blinkWarning = false;
          p.mesh.visible = true;
          b.mat.opacity = 0.12;
          b.mat.color.set("#ff3b30");
          b.mat.emissive.set("#ff3b30");
          b.mat.emissiveIntensity = 0.1;
        }
      }
    }

    // 3. Animate Spinning Laser Sweeper Beams
    for (const sw of sweepers) {
      sw.angle = (t * sw.speed) % (Math.PI * 2);
      sw.group.rotation.y = sw.angle;
    }

    // 4. Animate Conveyor Belt UV scroll
    if (conveyorTex) {
      conveyorTex.offset.y = (t * 1.45) % 1;
    }

    // 5. Animate Bounce Pad Pulse Rings & Portal Ring
    for (let i = 0; i < bouncePads.length; i++) {
      const bp = bouncePads[i];
      const u = (t * 1.2 + i * 0.35) % 1;
      bp.ringMesh.position.y = bp.baseY + u * 0.75;
      bp.ringMesh.scale.setScalar(0.85 + u * 0.35);
      bp.ringMesh.material.opacity = (1 - u) * 0.85;
    }

    if (returnPortal) {
      const u = (t * 1.1) % 1;
      returnPortal.ringMesh.position.y = returnPortal.yTop + 0.25 + u * 1.1;
      returnPortal.ringMesh.material.opacity = (1 - u) * 0.9;
    }

    // 6. Spin Golden Bloxy Trophy & Bob Checkpoint Flags
    if (victoryTrophy) {
      victoryTrophy.rotation.y = t * 1.15;
      victoryTrophy.position.y = 14.2 + 2.25 + Math.sin(t * 2.4) * 0.18;
    }
    if (checkpointArrows.length) {
      checkpointArrowMat.emissiveIntensity = 1.35 + Math.sin(t * 4) * 0.35;
      for (const a of checkpointArrows) {
        a.group.position.y = a.baseY + Math.sin(t * 2.6 + a.phase) * 0.13;
      }
    }

    // 7. Step 3D Confetti Particles
    if (confettiSystem.timer > 0) {
      confettiSystem.timer = Math.max(0, confettiSystem.timer - dt);
      const dummy = confettiSystem.dummy;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const p = confettiSystem.parts[i];
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        if (p.y < 14.25) {
          p.y = 14.25;
          p.vx *= 0.85;
          p.vz *= 0.85;
          p.vy = 0;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(Math.min(1, confettiSystem.timer * 0.8));
        dummy.updateMatrix();
        confettiSystem.mesh.setMatrixAt(i, dummy.matrix);
      }
      confettiSystem.mesh.instanceMatrix.needsUpdate = true;
      if (confettiSystem.timer <= 0) {
        confettiSystem.mesh.visible = false;
      }
    }
  }

  // ---------------- Player Physics & Interaction Step ----------------
  function stepPlayer(dt, px, feetY, pz, isMovingFwd, callbacks = {}) {
    const nearObby =
      px >= OBBY_PARK_BOUNDS.minX - 6 &&
      px <= OBBY_PARK_BOUNDS.maxX + 6 &&
      pz >= OBBY_PARK_BOUNDS.minZ - 6 &&
      pz <= OBBY_PARK_BOUNDS.maxZ + 6;

    // 1. Find highest solid Obby platform supporting (px, pz)
    const footPad = 0.34;
    let surfaceY = -Infinity;
    let supportingPlatform = null;
    for (const p of platforms) {
      if (!p.solid) continue;
      if (Math.abs(px - p.x) <= p.hw + footPad && Math.abs(pz - p.z) <= p.hd + footPad) {
        // Player can land on or step onto any platform whose top is at or slightly above feetY
        if (p.yTop <= feetY + 0.56 && p.yTop > surfaceY) {
          surfaceY = p.yTop;
          supportingPlatform = p;
        }
      }
    }

    let carryDx = 0;
    let carryDz = 0;
    if (supportingPlatform && Math.abs(feetY - supportingPlatform.yTop) <= 0.35) {
      if (supportingPlatform.moving) {
        carryDx += supportingPlatform.dx;
        carryDz += supportingPlatform.dz;
      }
      if (supportingPlatform.conveyor) {
        carryDx += supportingPlatform.conveyor.vx * dt;
        carryDz += supportingPlatform.conveyor.vz * dt;
      }
    }

    // 2. Check Roblox Truss Ladder Climbing
    let climbing = false;
    for (const tr of trusses) {
      if (
        Math.abs(px - tr.x) <= tr.hw &&
        Math.abs(pz - tr.z) <= tr.hd &&
        feetY >= tr.yMin &&
        feetY <= tr.yMax
      ) {
        climbing = true;
        break;
      }
    }

    // 3. Check Neon Bounce Pads
    let bounceVy = 0;
    if (bounceCooldown <= 0) {
      for (const bp of bouncePads) {
        if (
          Math.abs(px - bp.x) <= bp.hw + 0.25 &&
          Math.abs(pz - bp.z) <= bp.hd + 0.25 &&
          Math.abs(feetY - bp.yTop) <= 0.45
        ) {
          bounceVy = bp.boostVy;
          bounceCooldown = 0.28;
          sfx.playBounce();
          break;
        }
      }
    }

    // 4. Check Return Portal on Winner's Deck
    let warpedToStart = false;
    if (returnPortal && respawnCooldown <= 0) {
      const pd = Math.hypot(px - returnPortal.x, pz - returnPortal.z);
      if (pd <= returnPortal.radius && Math.abs(feetY - returnPortal.yTop) <= 0.85) {
        warpedToStart = true;
        respawnCooldown = 0.65;
        sfx.playCheckpoint();
      }
    }

    // 5. Check Checkpoints & Victory Stage
    let unlockedNewStage = null;
    for (const cp of checkpoints) {
      if (
        Math.abs(px - cp.x) <= cp.hw + 0.25 &&
        Math.abs(pz - cp.z) <= cp.hd + 0.25 &&
        Math.abs(feetY - cp.yTop) <= 0.65
      ) {
        if (cp.stage > currentStage) {
          currentStage = cp.stage;
          cp.activated = true;
          cp.flagMat.color.set(cp.stage === 7 ? "#ffd23f" : "#34c759");
          cp.flagMat.emissive.set(cp.stage === 7 ? "#ffd23f" : "#34c759");
          cp.beaconMat.color.set(cp.stage === 7 ? "#ffd23f" : "#34c759");
          cp.beaconMat.emissive.set(cp.stage === 7 ? "#ffd23f" : "#34c759");
          unlockedNewStage = cp.stage;

          if (cp.stage === 7) {
            won = true;
            sfx.playWin();
            burstConfetti(0, 14.3, 103.5);
            callbacks.onObbyEvent?.({
              type: "win",
              stage: 7,
              stageName: OBBY_STAGE_NAMES[6],
            });
          } else {
            sfx.playCheckpoint();
            callbacks.onObbyEvent?.({
              type: "checkpoint",
              stage: cp.stage,
              stageName: OBBY_STAGE_NAMES[cp.stage - 1] || `Stage ${cp.stage}`,
            });
          }
        }
      }
    }

    // 6. Check Kill-Bricks, Spinning Laser Sweeper, and Lava Pit Floor
    let killed = false;
    if (respawnCooldown <= 0) {
      // Static Neon Red Lava Kill-Bricks
      for (const kb of killBoxes) {
        if (
          Math.abs(px - kb.x) <= kb.hw + 0.24 &&
          Math.abs(pz - kb.z) <= kb.hd + 0.24 &&
          feetY <= kb.yMax + 0.08 &&
          feetY + 1.45 >= kb.yMin
        ) {
          killed = true;
          break;
        }
      }

      // Spinning Laser Sweeper Beams (2D distance to rotating line segment)
      if (!killed) {
        for (const sw of sweepers) {
          if (feetY <= sw.cy + 0.38 && feetY + 1.35 >= sw.cy - 0.35) {
            const cosA = Math.cos(-sw.angle);
            const sinA = Math.sin(-sw.angle);
            const relX = px - sw.cx;
            const relZ = pz - sw.cz;
            const along = relX * cosA - relZ * sinA;
            const perp = relX * sinA + relZ * cosA;
            if (Math.abs(along) <= sw.halfLength + 0.2 && Math.abs(perp) <= sw.radius + 0.25) {
              killed = true;
              break;
            }
          }
        }
      }

      // Glowing Lava Pit Floor inside Obby Arena (z = 67..110, x = -25..27)
      if (!killed) {
        const overLavaPit = px >= -25 && px <= 27 && pz >= 67.2 && pz <= 110;
        if (overLavaPit && feetY <= 0.36 && surfaceY < 0.4) {
          killed = true;
        }
      }

      if (killed) {
        respawnCooldown = 0.55;
        sfx.playOof();
        callbacks.onObbyEvent?.({
          type: "oof",
          stage: currentStage,
          stageName: OBBY_STAGE_NAMES[currentStage - 1] || `Stage ${currentStage}`,
        });
      }
    }

    // Blink-tile exposure for HUD/bots: is the tile underfoot solid, and
    // is the nearest blinking tile ahead (west, same row) solid/warning?
    let nextTileSolid = false;
    let nextTileWarning = false;
    let currentTileSolid = false;
    {
      let bestNextX = -Infinity;
      for (const p of platforms) {
        if (!p.blinking) continue;
        if (Math.abs(px - p.x) <= p.hw && Math.abs(pz - p.z) <= p.hd && p.solid) {
          currentTileSolid = true;
        }
        if (p.x < px - 0.5 && Math.abs(p.z - pz) < 2.6 && p.x > bestNextX) {
          bestNextX = p.x;
          nextTileSolid = p.solid;
          nextTileWarning = Boolean(p.blinkWarning) && p.solid;
        }
      }
    }

    // Stage 2 assist: distance to the next lava kill-brick ahead on the bridge.
    let nextKillDist = -1;
    if (currentStage === 2) {
      let bestKill = Infinity;
      for (const kb of killBoxes) {
        const dx = kb.x - px;
        if (dx > 0 && Math.abs(kb.z - pz) < 2.2 && dx < bestKill) bestKill = dx;
      }
      if (bestKill !== Infinity) nextKillDist = bestKill;
    }

    // Stage 3 assist: lateral offset + velocity of the next glider platform
    // to the north, so jumps can be timed against its oscillation.
    let gliderDx = 0;
    let gliderVx = 0;
    let gliderZDist = -1;
    if (currentStage === 3) {
      let bestGap = Infinity;
      for (const p of platforms) {
        if (!p.moving || p.z + (p.hd || 1.55) >= pz - 1.2) continue;
        const gap = pz - p.z;
        if (gap < bestGap) {
          bestGap = gap;
          gliderDx = p.x - px;
          gliderVx = dt > 0 ? p.dx / dt : 0;
          gliderZDist = gap;
        }
      }
    }

    // Stage 4 assist: sweeper beam angle in degrees (mod 180, twin beam).
    // Beam direction in world atan2(dz,dx) terms is -angle (group rotY).
    let sweeperAngle = -1;
    if (currentStage === 4 && sweepers.length) {
      sweeperAngle = ((sweepers[0].angle * 180) / Math.PI) % 180;
    }

    // Notify HUD whenever visibility/stage/tile-state/height-band changes
    const stateKey = `${nearObby ? 1 : 0}|${currentStage}|${won ? 1 : 0}|${nextTileSolid ? 1 : 0}${nextTileWarning ? 1 : 0}${currentTileSolid ? 1 : 0}|${Math.round(feetY * 2)}|${nextKillDist < 0 ? -1 : Math.round(nextKillDist * 2)}|${Math.round(gliderDx * 2)}|${Math.round(gliderVx * 2)}|${sweeperAngle < 0 ? -1 : Math.round(sweeperAngle / 3)}`;
    if (stateKey !== lastReportedKey) {
      lastReportedKey = stateKey;
      callbacks.onObbyStateChange?.({
        nearObby,
        stage: currentStage,
        totalStages: 7,
        stageName: OBBY_STAGE_NAMES[currentStage - 1] || `Stage ${currentStage}`,
        won,
        nextTileSolid,
        nextTileWarning,
        currentTileSolid,
        playerY: feetY,
        nextKillDist,
        gliderDx,
        gliderVx,
        gliderZDist,
        sweeperAngle,
      });
    }

    return {
      nearObby,
      surfaceY,
      carryDx,
      carryDz,
      climbing,
      bounceVy,
      killed,
      warpedToStart,
      unlockedNewStage,
      respawnPos: warpedToStart ? getCheckpointSpawn(1) : getCheckpointSpawn(currentStage),
      stage: currentStage,
      won,
      nextTileSolid,
      nextTileWarning,
      currentTileSolid,
      playerY: feetY,
      nextKillDist,
      gliderDx,
      gliderVx,
      gliderZDist,
      sweeperAngle,
    };
  }

  function playJumpSfx() {
    sfx.playJump();
  }

  function dispose() {
    scene.remove(root);
    for (const d of disposables) {
      d?.dispose?.();
    }
    disposables.length = 0;
  }

  return {
    root,
    update,
    stepPlayer,
    getPlatforms: () => platforms,
    getSweepers: () => sweepers,
    getTrusses: () => trusses,
    getCheckpointSpawn,
    jumpToStage,
    resetToStart,
    isPointInParkClearance,
    playJumpSfx,
    getState: () => ({
      stage: currentStage,
      totalStages: 7,
      stageName: OBBY_STAGE_NAMES[currentStage - 1] || `Stage ${currentStage}`,
      won,
    }),
    dispose,
  };
}
