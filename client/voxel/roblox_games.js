// Popular Playable Roblox Games Suite for Bloxisland:
//  1. Pet Simulator 99 (East Park x: 86, z: 0) — Smash Coins/Gems & Hatch Following 3D Blocky Pets!
//  2. DOORS Hotel (West Park x: -88, z: 0) — Flickering Lights, Wardrobe Hiding vs. Rush, Escape Door 005!
//  3. Natural Disaster Survival (NW Park x: -46, z: -82) — 3-Story Tower + Live Flood / Meteors / Tornado!
//  4. Blox Fruits Dojo (NE Park x: 46, z: -82) — Eat Glowing Devil Fruits for Avatar Aura + Speed/Jump & Smash Dummies for Bounty!

import * as THREE from "three";

const GAME_ZONES = [
  { id: "petsim", label: "Pet Simulator 99", cx: 88, cz: 0, rx: 20, rz: 20, spawnX: 74, spawnZ: 0, spawnYaw: -Math.PI / 2 },
  { id: "doors", label: "DOORS Hotel", cx: -88, cz: 0, rx: 16, rz: 24, spawnX: -88, spawnZ: 18, spawnYaw: 0 },
  { id: "nds", label: "Natural Disaster Survival", cx: -46, cz: -82, rx: 19, rz: 19, spawnX: -46, spawnZ: -67, spawnYaw: 0 },
  { id: "bloxfruits", label: "Blox Fruits Dojo", cx: 46, cz: -82, rx: 19, rz: 19, spawnX: 46, spawnZ: -67, spawnYaw: 0 },
];

// ---------------- Procedural Web Audio SFX ----------------
class GamesSoundFX {
  constructor() {
    this.ctx = null;
  }
  ensure() {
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
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  tone(f0, f1, dur, type = "triangle", vol = 0.11, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  coin() {
    this.tone(880, 1320, 0.11, "sine", 0.1);
  }
  hatch() {
    this.tone(440, 587, 0.11, "triangle", 0.12, 0);
    this.tone(587, 880, 0.14, "triangle", 0.12, 0.09);
    this.tone(880, 1175, 0.22, "sine", 0.13, 0.18);
  }
  fruit() {
    this.tone(330, 660, 0.18, "sine", 0.12, 0);
    this.tone(660, 990, 0.24, "triangle", 0.12, 0.08);
  }
  hit() {
    this.tone(200, 95, 0.12, "square", 0.09);
  }
  flicker() {
    this.tone(140, 110, 0.12, "sawtooth", 0.07, 0);
    this.tone(120, 90, 0.12, "sawtooth", 0.07, 0.16);
  }
  win() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, n, 0.16, "triangle", 0.12, i * 0.08));
  }
  oof() {
    this.tone(220, 90, 0.22, "sawtooth", 0.1);
  }
}

// ---------------- Procedural Signboard & Texture Builders ----------------
function makeGameSignTex(title, sub, bgHex, accentHex, maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 1024, 22);
    ctx.fillRect(0, 234, 1024, 22);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 32, 1000, 192);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 84px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 512, 108);

    ctx.fillStyle = accentHex;
    ctx.font = "700 36px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(sub, 512, 180);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeDoorPlaqueTex(numStr, maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2b1d12";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#f2c14e";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = "#ffd86b";
    ctx.font = "900 62px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(numStr, 128, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeStudFloorTex(hex, maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 125, 125);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.arc(66, 68, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(64, 64, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.36)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 29, Math.PI * 0.9, Math.PI * 1.85);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

const PET_SPECIES = [
  { id: "doggy", name: "Golden Doggy", body: "#ffcf48", accent: "#e89d22", ears: "#c87b16", rarity: "Rare" },
  { id: "cat", name: "Rainbow Cat", body: "#ff74b8", accent: "#6ee2ff", ears: "#ff4f9e", rarity: "Epic" },
  { id: "dragon", name: "Sky Dragon", body: "#2ec4ff", accent: "#ffd23f", ears: "#0088cc", rarity: "Legendary" },
  { id: "axolotl", name: "Neon Axolotl", body: "#ff88d1", accent: "#ff3399", ears: "#ff4db8", rarity: "Epic" },
  { id: "capy", name: "Huge Capybara", body: "#a67246", accent: "#6e4726", ears: "#8a5a32", rarity: "Mythical" },
  { id: "dominus", name: "Dominus Pet", body: "#262b38", accent: "#ffd23f", ears: "#00e5ff", rarity: "Secret" },
];

const DEVIL_FRUITS = [
  { id: "flame", name: "Flame Fruit", color: "#ff5500", emissive: "#ff2a00", speedMult: 1.32, jumpMult: 1.15, desc: "Fiery Sprint Aura" },
  { id: "light", name: "Light Fruit", color: "#ffe047", emissive: "#ffb800", speedMult: 1.52, jumpMult: 1.18, desc: "Flash Speed Aura" },
  { id: "kitsune", name: "Kitsune Fruit", color: "#00e5ff", emissive: "#0099ff", speedMult: 1.38, jumpMult: 1.38, desc: "Foxfire Super Jump" },
  { id: "dough", name: "Dough Fruit", color: "#fff1d0", emissive: "#ff99cc", speedMult: 1.25, jumpMult: 1.32, desc: "Sweet Bounce Aura" },
];

export function createRobloxGamesSystem(scene, maxAniso = 4) {
  const root = new THREE.Group();
  root.name = "BloxislandPopularGames";
  scene.add(root);

  const sfx = new GamesSoundFX();
  const disposables = [];
  const tGeo = (g) => {
    disposables.push(g);
    return g;
  };
  const tMat = (m) => {
    disposables.push(m);
    return m;
  };
  const tTex = (t) => {
    disposables.push(t);
    return t;
  };

  function makePlasticMat(hex, opts = {}) {
    return tMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: opts.roughness ?? 0.3,
        metalness: opts.metalness ?? 0.06,
        emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        transparent: Boolean(opts.transparent),
        opacity: opts.opacity ?? 1,
      }),
    );
  }

  function buildArchSign(x, z, rotY, title, sub, bgHex, accentHex, pillarHex) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const pMat = makePlasticMat(pillarHex);
    const pGeo = tGeo(new THREE.BoxGeometry(0.9, 5.4, 0.9));
    for (const sx of [-4.2, 4.2]) {
      const p = new THREE.Mesh(pGeo, pMat);
      p.position.set(sx, 2.7, 0);
      p.castShadow = true;
      g.add(p);
    }
    const sTex = tTex(makeGameSignTex(title, sub, bgHex, accentHex, maxAniso));
    const frameMat = makePlasticMat("#1a1f2c");
    const faceMat = tMat(
      new THREE.MeshStandardMaterial({
        map: sTex,
        emissive: "#ffffff",
        emissiveMap: sTex,
        emissiveIntensity: 0.22,
        roughness: 0.25,
      }),
    );
    const sign = new THREE.Mesh(tGeo(new THREE.BoxGeometry(9.6, 2.2, 0.7)), [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      faceMat,
      faceMat,
    ]);
    sign.position.set(0, 6.1, 0);
    sign.castShadow = true;
    g.add(sign);
    root.add(g);
    return g;
  }

  // Shared game solid platforms & truss ladders (queried by meadow_engine walk physics!)
  const solidPlatforms = []; // { x, yTop, z, hw, hd }
  const climbTrusses = []; // { x, z, yMin, yMax, hw, hd }

  // =========================================================================
  // 1. PET SIMULATOR 99 — COIN FIELD & EGG HATCHERY (East Park x: 88, z: 0)
  // =========================================================================
  const petGroup = new THREE.Group();
  root.add(petGroup);
  const PSX = 88;
  const PSZ = 0;

  // Studded bright emerald Pet Sim arena pad
  const psFloorTex = tTex(makeStudFloorTex("#34c759", maxAniso));
  psFloorTex.repeat.set(22, 22);
  const psFloor = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(30, 0.2, 30)),
    tMat(new THREE.MeshStandardMaterial({ map: psFloorTex, roughness: 0.42 })),
  );
  psFloor.position.set(PSX, 0.1, PSZ);
  psFloor.receiveShadow = true;
  petGroup.add(psFloor);

  // Entrance Arch facing West toward East Estates
  buildArchSign(PSX - 14.5, PSZ, Math.PI / 2, "PET SIMULATOR", "COLLECT COINS · HATCH 3D PETS!", "#14213d", "#ffd23f", "#00a2ff");

  // White neon-trimmed Roblox fence border
  const fenceMat = makePlasticMat("#f8fafc");
  const fenceGeoZ = tGeo(new THREE.BoxGeometry(0.45, 0.9, 30));
  const fenceGeoX = tGeo(new THREE.BoxGeometry(30, 0.9, 0.45));
  const fEast = new THREE.Mesh(fenceGeoZ, fenceMat);
  fEast.position.set(PSX + 15, 0.55, PSZ);
  const fNorth = new THREE.Mesh(fenceGeoX, fenceMat);
  fNorth.position.set(PSX, 0.55, PSZ - 15);
  const fSouth = new THREE.Mesh(fenceGeoX, fenceMat);
  fSouth.position.set(PSX, 0.55, PSZ + 15);
  petGroup.add(fEast, fNorth, fSouth);

  // Two Giant Egg Hatching Pedestals (Golden Egg = 50 Coins, Mythical Rainbow Egg = 120 Coins)
  const eggStations = [];
  function addEggStation(x, z, cost, label, eggHex, glowHex, isMythical) {
    const ped = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.9, 2.2, 0.9, 20)), makePlasticMat("#1d263b"));
    ped.position.set(x, 0.6, z);
    ped.castShadow = true;
    petGroup.add(ped);

    const ring = new THREE.Mesh(
      tGeo(new THREE.TorusGeometry(2.05, 0.12, 10, 28)),
      makePlasticMat(glowHex, { emissive: glowHex, emissiveIntensity: 0.9 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 1.08, z);
    petGroup.add(ring);

    // Classic Pet Sim Egg capsule!
    const eggPivot = new THREE.Group();
    eggPivot.position.set(x, 2.35, z);
    const eggGeo = tGeo(new THREE.SphereGeometry(1.05, 20, 18));
    eggGeo.scale(1, 1.28, 1);
    const eggMesh = new THREE.Mesh(
      eggGeo,
      makePlasticMat(eggHex, {
        roughness: 0.16,
        metalness: isMythical ? 0.45 : 0.6,
        emissive: glowHex,
        emissiveIntensity: 0.25,
      }),
    );
    eggMesh.castShadow = true;
    eggPivot.add(eggMesh);

    // Cute Roblox spots/bands on the Egg
    const band = new THREE.Mesh(
      tGeo(new THREE.TorusGeometry(0.98, 0.12, 10, 22)),
      makePlasticMat(isMythical ? "#ff2d78" : "#ffffff", { emissive: glowHex, emissiveIntensity: 0.45 }),
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.1;
    eggPivot.add(band);
    petGroup.add(eggPivot);

    eggStations.push({ x, z, cost, label, isMythical, eggPivot, cooldown: 0 });
  }
  addEggStation(PSX + 9.5, PSZ - 5.2, 50, "Golden Egg", "#ffd23f", "#ffaa00", false);
  addEggStation(PSX + 9.5, PSZ + 5.2, 120, "Mythical Egg", "#5ce1e6", "#af52de", true);

  // 18 Collectible Coins & Gems inside the Pet Sim field
  const collectibles = [];
  const coinGeo = tGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16));
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = makePlasticMat("#ffd23f", { roughness: 0.18, metalness: 0.72, emissive: "#ff9900", emissiveIntensity: 0.25 });
  const gemGeo = tGeo(new THREE.OctahedronGeometry(0.58, 0));
  const gemMat = makePlasticMat("#00e5ff", { roughness: 0.14, metalness: 0.35, emissive: "#00bfff", emissiveIntensity: 0.55 });

  for (let i = 0; i < 18; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const cx = PSX - 10 + col * 3.2 + (row % 2) * 1.1;
    const cz = PSZ - 9.5 + row * 9.5 + ((i * 37) % 5) - 2.0;
    const isGem = i % 4 === 0;
    const mesh = new THREE.Mesh(isGem ? gemGeo : coinGeo, isGem ? gemMat : coinMat);
    mesh.position.set(cx, 1.0, cz);
    mesh.castShadow = true;
    petGroup.add(mesh);
    collectibles.push({
      x: cx,
      z: cz,
      value: isGem ? 35 : 15,
      isGem,
      mesh,
      respawnTimer: 0,
      phase: i * 0.7,
    });
  }

  // Active Hatched 3D Blocky Roblox Following Pets (up to 3 follow behind the player everywhere!)
  const activePets = [];
  function buildBlockyPetMesh(species) {
    const g = new THREE.Group();
    const bMat = makePlasticMat(species.body, { roughness: 0.24 });
    const aMat = makePlasticMat(species.accent, { roughness: 0.25, emissive: species.accent, emissiveIntensity: 0.18 });
    const eMat = makePlasticMat(species.ears, { roughness: 0.28 });
    const eyeMat = makePlasticMat("#141720", { roughness: 0.15 });
    const whiteMat = makePlasticMat("#ffffff", { roughness: 0.2 });

    // Classic Pet Sim chunky cube body!
    const body = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.76, 0.72, 0.78)), bMat);
    body.position.y = 0.44;
    body.castShadow = true;
    g.add(body);

    // Cute Roblox cube ears / wings / crown
    const earGeo = tGeo(new THREE.BoxGeometry(0.22, 0.26, 0.18));
    for (const sx of [-0.26, 0.26]) {
      const ear = new THREE.Mesh(earGeo, eMat);
      ear.position.set(sx, 0.90, 0.12);
      g.add(ear);
    }
    // Eyes + white highlight dots + snout
    const eyeGeo = tGeo(new THREE.BoxGeometry(0.14, 0.18, 0.06));
    const dotGeo = tGeo(new THREE.BoxGeometry(0.05, 0.05, 0.07));
    for (const sx of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.50, 0.40);
      const dot = new THREE.Mesh(dotGeo, whiteMat);
      dot.position.set(sx - 0.03, 0.54, 0.41);
      g.add(eye, dot);
    }
    const snout = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.24, 0.14, 0.12)), aMat);
    snout.position.set(0, 0.34, 0.42);
    g.add(snout);

    // Stubby little feet
    const footGeo = tGeo(new THREE.BoxGeometry(0.22, 0.16, 0.22));
    for (const sx of [-0.24, 0.24]) {
      for (const sz of [-0.24, 0.24]) {
        const ft = new THREE.Mesh(footGeo, aMat);
        ft.position.set(sx, 0.08, sz);
        g.add(ft);
      }
    }
    // Tail
    const tail = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 0.22, 0.28)), aMat);
    tail.position.set(0, 0.44, -0.46);
    g.add(tail);

    scene.add(g);
    return g;
  }

  // =========================================================================
  // 2. DOORS — THE HOTEL CORRIDOR (West Park x: -88, z: 0)
  // =========================================================================
  const doorsGroup = new THREE.Group();
  root.add(doorsGroup);
  const DX = -88;
  const DZ = 0;

  buildArchSign(DX, DZ + 19.5, 0, "DOORS HOTEL", "HIDE IN WARDROBES WHEN LIGHTS FLICKER!", "#1e1212", "#f2c14e", "#4e2a1e");

  // Long Victorian crimson carpet hotel hall floor (z: +17 -> -19)
  const hallFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(10.5, 0.22, 37)), makePlasticMat("#3a221c", { roughness: 0.65 }));
  hallFloor.position.set(DX, 0.11, DZ - 1);
  hallFloor.receiveShadow = true;
  doorsGroup.add(hallFloor);

  const carpet = new THREE.Mesh(tGeo(new THREE.BoxGeometry(4.4, 0.26, 35.5)), makePlasticMat("#8c1d28", { roughness: 0.72 }));
  carpet.position.set(DX, 0.13, DZ - 1);
  carpet.receiveShadow = true;
  doorsGroup.add(carpet);

  // Numbered Open Doorway Frames (DOOR 001 -> DOOR 005)
  const doorFramesZ = [14, 6.5, -1, -8.5, -16];
  const wallMat = makePlasticMat("#3c2419", { roughness: 0.55 });
  const trimMat = makePlasticMat("#d4a348", { roughness: 0.28, metalness: 0.45 });
  const sconceMats = [];
  for (let i = 0; i < doorFramesZ.length; i++) {
    const fz = doorFramesZ[i];
    const isFinal = i === doorFramesZ.length - 1;
    // Left & right pillars + lintel
    const pGeo = tGeo(new THREE.BoxGeometry(2.6, 5.2, 0.8));
    for (const sx of [-3.9, 3.9]) {
      const p = new THREE.Mesh(pGeo, wallMat);
      p.position.set(DX + sx, 2.6, fz);
      p.castShadow = true;
      doorsGroup.add(p);
    }
    const lintel = new THREE.Mesh(tGeo(new THREE.BoxGeometry(10.4, 1.2, 0.9)), wallMat);
    lintel.position.set(DX, 5.5, fz);
    doorsGroup.add(lintel);

    // Numbered Brass Door Plaque ("001".."005")
    const pTex = tTex(makeDoorPlaqueTex(`00${i + 1}`, maxAniso));
    const plaque = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(2.2, 1.05, 0.18)),
      tMat(new THREE.MeshStandardMaterial({ map: pTex, emissive: "#ffd23f", emissiveMap: pTex, emissiveIntensity: isFinal ? 0.65 : 0.3 })),
    );
    plaque.position.set(DX, 4.7, fz + 0.48);
    doorsGroup.add(plaque);

    // Warm glowing wall sconce lights that FLICKER before Rush arrives!
    const sMat = makePlasticMat("#ffdf7a", { emissive: "#ffbb33", emissiveIntensity: 0.95 });
    sconceMats.push(sMat);
    const sGeo = tGeo(new THREE.BoxGeometry(0.45, 0.65, 0.35));
    for (const sx of [-2.4, 2.4]) {
      const sc = new THREE.Mesh(sGeo, sMat);
      sc.position.set(DX + sx, 3.2, fz + 0.5);
      doorsGroup.add(sc);
    }

    if (isFinal) {
      // Glowing Gold Victory Arch Portal at Door 005!
      const goalPad = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(4.6, 0.16, 3.2)),
        makePlasticMat("#ffd23f", { emissive: "#ffae00", emissiveIntensity: 0.55 }),
      );
      goalPad.position.set(DX, 0.28, fz - 1.2);
      doorsGroup.add(goalPad);
    }
  }

  // 4 Hiding Wardrobe Closets along the corridor sides!
  const wardrobes = [];
  const wardrobeSpecs = [
    { x: DX - 4.3, z: 10.2 },
    { x: DX + 4.3, z: 2.8 },
    { x: DX - 4.3, z: -4.8 },
    { x: DX + 4.3, z: -12.2 },
  ];
  const closetMat = makePlasticMat("#5c3621", { roughness: 0.45 });
  const safePadMat = makePlasticMat("#34c759", { emissive: "#22c55e", emissiveIntensity: 0.45 });
  for (const w of wardrobeSpecs) {
    const sideSign = w.x < DX ? -1 : 1;
    // Open-front wooden wardrobe booth you can literally step inside!
    const back = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.3, 3.2, 2.6)), closetMat);
    back.position.set(w.x + sideSign * 0.95, 1.6, w.z);
    const top = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.1, 0.3, 2.6)), closetMat);
    top.position.set(w.x, 3.15, w.z);
    const sideA = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.1, 3.2, 0.28)), closetMat);
    sideA.position.set(w.x, 1.6, w.z - 1.22);
    const sideB = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.1, 3.2, 0.28)), closetMat);
    sideB.position.set(w.x, 1.6, w.z + 1.22);
    const pad = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.8, 0.12, 2.1)), safePadMat);
    pad.position.set(w.x, 0.24, w.z);
    doorsGroup.add(back, top, sideA, sideB, pad);
    wardrobes.push({ x: w.x, z: w.z, rx: 1.55, rz: 1.55 });
  }

  // Hallway detail pass: chandeliers (flicker with sconces), luggage cart,
  // dead potted plants, gold skirting, framed portraits on the pillars.
  {
    const chandMat = makePlasticMat("#ffd9a0", { emissive: "#ffbb33", emissiveIntensity: 0.85 });
    sconceMats.push(chandMat);
    for (const cz2 of [10.5, -5]) {
      const rod = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6)), trimMat);
      rod.position.set(DX, 5.9, cz2);
      doorsGroup.add(rod);
      const ring = new THREE.Mesh(tGeo(new THREE.TorusGeometry(1.15, 0.07, 8, 24)), trimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(DX, 4.95, cz2);
      doorsGroup.add(ring);
      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2;
        const candle = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 6)), chandMat);
        candle.position.set(DX + Math.cos(ca) * 1.15, 5.22, cz2 + Math.sin(ca) * 1.15);
        doorsGroup.add(candle);
      }
      const dropOrb = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.17, 10, 8)), chandMat);
      dropOrb.position.set(DX, 4.5, cz2);
      doorsGroup.add(dropOrb);
    }
    // Luggage cart with stacked suitcases (west side)
    const cartGrp = new THREE.Group();
    cartGrp.position.set(DX - 3.5, 0.26, 7.5);
    cartGrp.rotation.y = 0.25;
    const cartFrame = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.15, 1.5, 0.75)), trimMat);
    cartFrame.position.y = 0.85;
    cartFrame.castShadow = true;
    cartGrp.add(cartFrame);
    const suit1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.88, 0.52, 0.58)), makePlasticMat("#8c3b2e", { roughness: 0.6 }));
    suit1.position.set(0, 0.62, 0.44);
    cartGrp.add(suit1);
    const suit2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.72, 0.44, 0.5)), makePlasticMat("#26547c", { roughness: 0.6 }));
    suit2.position.set(0.05, 1.1, 0.44);
    suit2.rotation.y = 0.15;
    cartGrp.add(suit2);
    for (const wz of [-0.42, 0.42]) {
      const wheel = new THREE.Mesh(tGeo(new THREE.TorusGeometry(0.28, 0.07, 8, 16)), trimMat);
      wheel.position.set(-0.62, 0.28, wz);
      wheel.rotation.y = Math.PI / 2;
      cartGrp.add(wheel);
    }
    const cartHandle = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 6)), trimMat);
    cartHandle.rotation.z = Math.PI / 2;
    cartHandle.position.set(0, 1.72, -0.3);
    cartGrp.add(cartHandle);
    doorsGroup.add(cartGrp);
    // Dead potted plants flanking the carpet
    const potMat = makePlasticMat("#5c3621", { roughness: 0.8 });
    const branchMat = makePlasticMat("#2e2620", { roughness: 0.95 });
    for (const [px4, pz4] of [[DX - 4.6, 13.5], [DX + 4.6, 13.5], [DX - 4.6, -3]]) {
      const pot = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 10)), potMat);
      pot.position.set(px4, 0.5, pz4);
      pot.castShadow = true;
      doorsGroup.add(pot);
      for (let bi = 0; bi < 3; bi++) {
        const ang = (bi / 3) * Math.PI * 2 + px4;
        const br = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.03, 0.05, 1.25, 6)), branchMat);
        br.position.set(px4 + Math.cos(ang) * 0.22, 1.25, pz4 + Math.sin(ang) * 0.22);
        br.rotation.set(Math.sin(ang) * 0.45, 0, -Math.cos(ang) * 0.45);
        doorsGroup.add(br);
      }
    }
    // Gold skirting boards along hall edges + pillar portrait frames
    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 0.3, 36.5)), trimMat);
      skirt.position.set(DX + s * 5.15, 0.38, DZ - 1);
      doorsGroup.add(skirt);
    }
    const portraitCols = ["#2b2118", "#26303a", "#3a2b20", "#33202c", "#22301f"];
    doorFramesZ.forEach((fz, fi) => {
      for (const s of [-1, 1]) {
        if ((fi + (s > 0 ? 1 : 0)) % 2 === 0) continue;
        const frame = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.0, 1.3, 0.08)), trimMat);
        frame.position.set(DX + s * 3.9, 2.8, fz + 0.45);
        doorsGroup.add(frame);
        const canvasM = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.82, 1.12, 0.1)),
          makePlasticMat(portraitCols[(fi + (s > 0 ? 2 : 0)) % portraitCols.length], { roughness: 0.85 }),
        );
        canvasM.position.set(DX + s * 3.9, 2.8, fz + 0.46);
        doorsGroup.add(canvasM);
      }
    });
  }

  // RUSH Entity (Smoky dark-violet & neon-cyan face orb that speeds down the corridor!)
  const rushGroup = new THREE.Group();
  const rushCore = new THREE.Mesh(
    tGeo(new THREE.SphereGeometry(1.35, 16, 14)),
    makePlasticMat("#161426", { emissive: "#5b21b6", emissiveIntensity: 0.9 }),
  );
  const rushEyeL = new THREE.Mesh(
    tGeo(new THREE.SphereGeometry(0.32, 10, 10)),
    makePlasticMat("#ffffff", { emissive: "#38bdf8", emissiveIntensity: 1.4 }),
  );
  rushEyeL.position.set(-0.46, 0.28, 1.15);
  const rushEyeR = rushEyeL.clone();
  rushEyeR.position.x = 0.46;
  const rushMouth = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(1.1, 0.55, 0.35)),
    makePlasticMat("#0b0c12", { emissive: "#7c3aed", emissiveIntensity: 0.6 }),
  );
  rushMouth.position.set(0, -0.35, 1.15);
  rushGroup.add(rushCore, rushEyeL, rushEyeR, rushMouth);
  rushGroup.visible = false;
  rushGroup.position.set(DX, 1.9, DZ - 24);
  doorsGroup.add(rushGroup);

  const doorsState = {
    phase: "calm", // "calm" | "flicker" | "rush"
    timer: 6.5,
    rushZ: DZ - 24,
    winCooldown: 0,
    oofCooldown: 0,
    escapes: 0,
  };

  // =========================================================================
  // 3. NATURAL DISASTER SURVIVAL — SKY TOWER (NW Park x: -46, z: -82)
  // =========================================================================
  const ndsGroup = new THREE.Group();
  root.add(ndsGroup);
  const NX = -46;
  const NZ = -82;

  buildArchSign(NX, NZ + 15.5, 0, "DISASTER SURVIVAL", "CLIMB THE TOWER TO SURVIVE!", "#2a1215", "#ff9500", "#e03131");

  // Arena baseplate
  const ndsBaseTex = tTex(makeStudFloorTex("#495569", maxAniso));
  ndsBaseTex.repeat.set(20, 20);
  const ndsBase = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(28, 0.24, 28)),
    tMat(new THREE.MeshStandardMaterial({ map: ndsBaseTex, roughness: 0.5 })),
  );
  ndsBase.position.set(NX, 0.12, NZ);
  ndsBase.receiveShadow = true;
  ndsGroup.add(ndsBase);

  // Iconic 3-Story Roblox Survival Tower (floors at y = 3.2, 6.4, 9.6)
  const towerCols = ["#ff3b30", "#ffd23f", "#00a2ff"];
  for (let fl = 0; fl < 3; fl++) {
    const fy = (fl + 1) * 3.2;
    const fTex = tTex(makeStudFloorTex(towerCols[fl], maxAniso));
    fTex.repeat.set(8, 8);
    const deck = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(8.6, 0.55, 8.6)),
      tMat(new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.32 })),
    );
    deck.position.set(NX, fy - 0.275, NZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    ndsGroup.add(deck);
    solidPlatforms.push({ x: NX, yTop: fy, z: NZ, hw: 4.3, hd: 4.3 });

    // 4 Corner support pillars beneath each floor
    const pMat = makePlasticMat("#e2e8f0");
    const pGeo = tGeo(new THREE.BoxGeometry(0.7, 3.0, 0.7));
    for (const sx of [-3.7, 3.7]) {
      for (const sz of [-3.7, 3.7]) {
        const pil = new THREE.Mesh(pGeo, pMat);
        pil.position.set(NX + sx, fy - 1.7, NZ + sz);
        pil.castShadow = true;
        ndsGroup.add(pil);
      }
    }
  }

  // Detail pass: white safety lips on every deck edge
  const ndsWhiteMat = makePlasticMat("#f1f5f9", { roughness: 0.4 });
  {
    const lipGeoH = tGeo(new THREE.BoxGeometry(8.7, 0.28, 0.32));
    const lipGeoV = tGeo(new THREE.BoxGeometry(0.32, 0.28, 8.7));
    for (let fl = 0; fl < 3; fl++) {
      const fy = (fl + 1) * 3.2;
      for (const s of [-1, 1]) {
        const lipA = new THREE.Mesh(lipGeoH, ndsWhiteMat);
        lipA.position.set(NX, fy + 0.14, NZ + s * 4.18);
        const lipB = new THREE.Mesh(lipGeoV, ndsWhiteMat);
        lipB.position.set(NX + s * 4.18, fy + 0.14, NZ);
        ndsGroup.add(lipA, lipB);
      }
    }
    // Top-deck lookout railing (gap at south centre for the truss entry)
    const railMat = makePlasticMat("#ff9500", { roughness: 0.35 });
    const ndsPostGeo = tGeo(new THREE.BoxGeometry(0.22, 1.3, 0.22));
    const railY = 9.6 + 1.15;
    const addNdsPost = (px, pz) => {
      const p = new THREE.Mesh(ndsPostGeo, ndsWhiteMat);
      p.position.set(px, 9.6 + 0.65, pz);
      p.castShadow = true;
      ndsGroup.add(p);
    };
    for (const sx of [-4.05, 4.05]) {
      for (const sz of [-4.05, 4.05]) addNdsPost(NX + sx, NZ + sz);
    }
    addNdsPost(NX, NZ - 4.05);
    addNdsPost(NX - 4.05, NZ);
    addNdsPost(NX + 4.05, NZ);
    const railLong = tGeo(new THREE.BoxGeometry(8.32, 0.14, 0.14));
    const railLongZ = tGeo(new THREE.BoxGeometry(0.14, 0.14, 8.32));
    const railSeg = tGeo(new THREE.BoxGeometry(2.95, 0.14, 0.14));
    const railN = new THREE.Mesh(railLong, railMat);
    railN.position.set(NX, railY, NZ - 4.05);
    const railE = new THREE.Mesh(railLongZ, railMat);
    railE.position.set(NX + 4.05, railY, NZ);
    const railW = new THREE.Mesh(railLongZ, railMat);
    railW.position.set(NX - 4.05, railY, NZ);
    ndsGroup.add(railN, railE, railW);
    for (const s of [-1, 1]) {
      const railS = new THREE.Mesh(railSeg, railMat);
      railS.position.set(NX + s * 2.6, railY, NZ + 4.05);
      ndsGroup.add(railS);
    }
    // Beacon + flag pole on the top-deck back-left corner
    const poleMat = makePlasticMat("#334155", { roughness: 0.5 });
    const beaconPole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 8)), poleMat);
    beaconPole.position.set(NX - 3.4, 9.6 + 1.55, NZ - 3.4);
    beaconPole.castShadow = true;
    const beaconBall = new THREE.Mesh(
      tGeo(new THREE.SphereGeometry(0.3, 12, 10)),
      makePlasticMat("#ff3838", { emissive: "#ff1f1f", emissiveIntensity: 1.6 }),
    );
    beaconBall.position.set(NX - 3.4, 9.6 + 3.3, NZ - 3.4);
    const beaconFlag = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.15, 0.62, 0.06)), railMat);
    beaconFlag.position.set(NX - 3.4 + 0.62, 9.6 + 2.72, NZ - 3.4);
    ndsGroup.add(beaconPole, beaconBall, beaconFlag);
    // Truss base rubber mat
    const trussMat2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.7, 0.12, 2.3)), makePlasticMat("#1f2937", { roughness: 0.9 }));
    trussMat2.position.set(NX, 0.3, NZ + 5.1);
    trussMat2.receiveShadow = true;
    ndsGroup.add(trussMat2);
    // Safety cones around arena corners + flanking the truss
    const coneGeo = tGeo(new THREE.CylinderGeometry(0.06, 0.34, 0.9, 10));
    const coneMat = makePlasticMat("#ff6b1a", { roughness: 0.5 });
    const coneBandGeo = tGeo(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 10));
    for (const [cx2, cz2] of [[-11, -11], [11, -11], [-11, 11], [11, 10], [-2.3, 7.2], [2.3, 7.2]]) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(NX + cx2, 0.69, NZ + cz2);
      cone.castShadow = true;
      const band = new THREE.Mesh(coneBandGeo, ndsWhiteMat);
      band.position.set(NX + cx2, 0.72, NZ + cz2);
      ndsGroup.add(cone, band);
    }
    // Supply crates stacked west of the truss
    const crateMat = makePlasticMat("#a9743f", { roughness: 0.7 });
    const crateGeo = tGeo(new THREE.BoxGeometry(1.15, 1.15, 1.15));
    const crateSpots = [[-9.2, 8.2, 0.85, 0.4], [-9.2, 8.2, 2.0, 0.9], [-7.9, 8.6, 0.85, 1.2]];
    for (const [cx3, cz3, cy3, ry3] of crateSpots) {
      const crate = new THREE.Mesh(crateGeo, crateMat);
      crate.position.set(NX + cx3, cy3, NZ + cz3);
      crate.rotation.y = ry3;
      crate.castShadow = true;
      ndsGroup.add(crate);
    }
    // Sandbag wall along the north arena edge (two staggered rows)
    const bagGeo = tGeo(new THREE.SphereGeometry(0.62, 10, 8));
    bagGeo.scale(1.25, 0.48, 0.8);
    const bagMatA = makePlasticMat("#b8a06a", { roughness: 0.95 });
    const bagMatB = makePlasticMat("#a8905e", { roughness: 0.95 });
    for (let bi = 0; bi < 11; bi++) {
      const bx2 = NX - 8 + bi * 1.6;
      const bag1 = new THREE.Mesh(bagGeo, bi % 2 ? bagMatA : bagMatB);
      bag1.position.set(bx2, 0.5, NZ - 10.6);
      bag1.rotation.y = (bi % 3) * 0.18;
      const bag2 = new THREE.Mesh(bagGeo, bi % 2 ? bagMatB : bagMatA);
      bag2.position.set(bx2 + 0.8, 0.95, NZ - 10.6);
      bag2.rotation.y = 0.5 + (bi % 2) * 0.2;
      ndsGroup.add(bag1, bag2);
    }
    // Flood gauge board near the entrance arch
    const gaugePost = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.18, 3.4, 0.18)), poleMat);
    gaugePost.position.set(NX + 8.2, 1.9, NZ + 12.6);
    const gaugeBoard = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.95, 3.1, 0.1)), ndsWhiteMat);
    gaugeBoard.position.set(NX + 8.2, 2.1, NZ + 12.6);
    ndsGroup.add(gaugePost, gaugeBoard);
    const gaugeCols = ["#2563eb", "#facc15", "#ef4444"];
    gaugeCols.forEach((gc, gi) => {
      const stripe = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.8, 0.72, 0.06)),
        makePlasticMat(gc, { roughness: 0.4 }),
      );
      stripe.position.set(NX + 8.2, 1.05 + gi * 1.0, NZ + 12.6 + 0.09);
      ndsGroup.add(stripe);
    });
    // Arena floodlight poles at the four corners
    const lampHeadMat = makePlasticMat("#fff3b0", { emissive: "#ffe98a", emissiveIntensity: 1.25 });
    for (const [lx, lz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
      const pole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.1, 0.13, 5.2, 8)), poleMat);
      pole.position.set(NX + lx, 2.84, NZ + lz);
      pole.castShadow = true;
      const head = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.85, 0.4, 0.4)), lampHeadMat);
      head.position.set(NX + lx, 5.55, NZ + lz);
      head.rotation.y = Math.atan2(-lx, -lz);
      ndsGroup.add(pole, head);
    }
  }

  // Climbable Classic Yellow Roblox Truss Ladder on South face of Tower (y = 0 -> 9.8m!)
  const ndsTrussX = NX;
  const ndsTrussZ = NZ + 4.75;
  const ndsTrussMat = makePlasticMat("#ffb800", { emissive: "#ff9500", emissiveIntensity: 0.2 });
  const tRailGeo = tGeo(new THREE.BoxGeometry(0.18, 9.8, 0.18));
  for (const sx of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(tRailGeo, ndsTrussMat);
    rail.position.set(ndsTrussX + sx, 4.9, ndsTrussZ);
    ndsGroup.add(rail);
  }
  const tRungGeo = tGeo(new THREE.BoxGeometry(1.5, 0.15, 0.18));
  for (let i = 0; i < 15; i++) {
    const rung = new THREE.Mesh(tRungGeo, ndsTrussMat);
    rung.position.set(ndsTrussX, 0.55 + i * 0.64, ndsTrussZ);
    ndsGroup.add(rung);
  }
  climbTrusses.push({
    x: ndsTrussX,
    z: ndsTrussZ,
    yMin: 0.0,
    yMax: 9.85,
    hw: 1.25,
    hd: 1.05,
  });

  // Rising Acid Flood Mesh (visible during Flood disaster!)
  const floodMesh = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(27.6, 0.4, 27.6)),
    makePlasticMat("#34d399", { emissive: "#10b981", emissiveIntensity: 0.55, transparent: true, opacity: 0.74 }),
  );
  floodMesh.position.set(NX, -0.5, NZ);
  floodMesh.visible = false;
  ndsGroup.add(floodMesh);

  // Tornado Funnel (visible during Tornado disaster!)
  const tornadoGroup = new THREE.Group();
  const tornMat = makePlasticMat("#cbd5e1", { transparent: true, opacity: 0.72, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const rad = 0.7 + i * 0.42;
    const ring = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(rad, rad * 0.72, 1.35, 14)), tornMat);
    ring.position.y = 0.7 + i * 1.3;
    tornadoGroup.add(ring);
  }
  tornadoGroup.visible = false;
  ndsGroup.add(tornadoGroup);

  // Falling Meteors (visible during Meteor Shower!)
  const meteors = [];
  const metGeo = tGeo(new THREE.DodecahedronGeometry(0.85, 0));
  const metMat = makePlasticMat("#ff4500", { emissive: "#ff2a00", emissiveIntensity: 1.1 });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(metGeo, metMat);
    m.visible = false;
    ndsGroup.add(m);
    meteors.push({ mesh: m, x: NX, y: 20, z: NZ, vy: 11 + i * 1.2 });
  }

  const DISASTERS = [
    { id: "flood", name: "Acid Flood! Climb the Tower!" },
    { id: "meteor", name: "Meteor Shower! Take Cover!" },
    { id: "tornado", name: "Tornado! Stay High!" },
  ];
  const ndsState = {
    disasterIdx: 0,
    timer: 11.0,
    active: false,
    floodY: 0,
    tornadoX: NX + 9,
    tornadoZ: NZ,
    survivals: 0,
    hitCooldown: 0,
  };

  // =========================================================================
  // 4. BLOX FRUITS — PIRATE DOJO & DEVIL FRUIT TREE (NE Park x: 46, z: -82)
  // =========================================================================
  const bfGroup = new THREE.Group();
  root.add(bfGroup);
  const BX = 46;
  const BZ = -82;

  buildArchSign(BX, BZ + 15.5, 0, "BLOX FRUITS DOJO", "EAT DEVIL FRUITS · SMASH DUMMIES!", "#111b33", "#00e5ff", "#ff9500");

  // Sandy tropical dojo arena floor
  const bfFloorTex = tTex(makeStudFloorTex("#ebd08d", maxAniso));
  bfFloorTex.repeat.set(20, 20);
  const bfFloor = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(28, 0.24, 28)),
    tMat(new THREE.MeshStandardMaterial({ map: bfFloorTex, roughness: 0.55 })),
  );
  bfFloor.position.set(BX, 0.12, BZ);
  bfFloor.receiveShadow = true;
  bfGroup.add(bfFloor);

  // Wooden Dojo Ring Center Platform
  const dojoDeck = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(6.8, 7.2, 0.45, 24)), makePlasticMat("#8c5a32", { roughness: 0.45 }));
  dojoDeck.position.set(BX, 0.34, BZ);
  dojoDeck.receiveShadow = true;
  bfGroup.add(dojoDeck);

  // Giant Glowing Blox Fruit Tree at North side of Island (BX, BZ - 9)
  const treeTrunk = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.2, 6.2, 2.2)), makePlasticMat("#6e4425"));
  treeTrunk.position.set(BX, 3.1, BZ - 9.5);
  treeTrunk.castShadow = true;
  const treeCanopy = new THREE.Mesh(tGeo(new THREE.BoxGeometry(8.4, 3.4, 7.2)), makePlasticMat("#2fb344"));
  treeCanopy.position.set(BX, 7.2, BZ - 9.5);
  treeCanopy.castShadow = true;
  const treeTop = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 2.2, 5.2)), makePlasticMat("#44cc55"));
  treeTop.position.set(BX, 9.5, BZ - 9.5);
  bfGroup.add(treeTrunk, treeCanopy, treeTop);

  // 4 Floating Blocky Devil Fruits spawning under/around the tree!
  const fruitPickups = [];
  const fruitCubeGeo = tGeo(new THREE.BoxGeometry(0.88, 0.88, 0.88));
  const stemGeo = tGeo(new THREE.BoxGeometry(0.18, 0.34, 0.18));
  const stemMat = makePlasticMat("#34c759");
  const fruitPositions = [
    [BX - 4.2, BZ - 6.0],
    [BX + 4.2, BZ - 6.0],
    [BX - 2.0, BZ - 4.2],
    [BX + 2.0, BZ - 4.2],
  ];
  for (let i = 0; i < DEVIL_FRUITS.length; i++) {
    const df = DEVIL_FRUITS[i];
    const [fx, fz] = fruitPositions[i];
    const fg = new THREE.Group();
    fg.position.set(fx, 1.35, fz);
    const cube = new THREE.Mesh(
      fruitCubeGeo,
      makePlasticMat(df.color, { emissive: df.emissive, emissiveIntensity: 0.65, roughness: 0.18 }),
    );
    cube.castShadow = true;
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.58;
    fg.add(cube, stem);
    bfGroup.add(fg);
    fruitPickups.push({ fruit: df, x: fx, z: fz, group: fg, respawn: 0, phase: i * 1.3 });
  }

  // 4 Training Dummies around the Dojo Ring (bump/jump into them for +10,000 Bounty!)
  const dummies = [];
  const dummySpots = [
    [BX - 5.2, BZ + 2.5],
    [BX + 5.2, BZ + 2.5],
    [BX - 3.6, BZ + 7.2],
    [BX + 3.6, BZ + 7.2],
  ];
  const dummyWood = makePlasticMat("#c79563", { roughness: 0.5 });
  const dummyHead = makePlasticMat("#f5cd30", { roughness: 0.3 });
  const dummyBand = makePlasticMat("#e03131", { roughness: 0.35 });
  for (const [dx, dz] of dummySpots) {
    const dg = new THREE.Group();
    dg.position.set(dx, 0.24, dz);
    const post = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.18, 0.22, 2.0, 10)), dummyWood);
    post.position.y = 1.0;
    const torso = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.9, 1.05, 0.5)), dummyWood);
    torso.position.y = 1.35;
    const arms = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.9, 0.26, 0.26)), dummyWood);
    arms.position.y = 1.62;
    const head = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.62, 14)), dummyHead);
    head.position.y = 2.2;
    const band = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.68, 0.14, 0.68)), dummyBand);
    band.position.y = 2.32;
    dg.add(post, torso, arms, head, band);
    dg.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    bfGroup.add(dg);
    dummies.push({ x: dx, z: dz, group: dg, spinVel: 0, cooldown: 0 });
  }

  // Detail pass: deck rim rings, stone lanterns, tree ornaments + roots,
  // weapon rack, bamboo fence, fruit baskets, training cones, bounty board.
  {
    const rimMat = makePlasticMat("#ff9500", { emissive: "#ff8000", emissiveIntensity: 0.45, roughness: 0.35 });
    const deckRim = new THREE.Mesh(tGeo(new THREE.TorusGeometry(6.95, 0.16, 10, 36)), rimMat);
    deckRim.rotation.x = Math.PI / 2;
    deckRim.position.set(BX, 0.55, BZ);
    const deckInner = new THREE.Mesh(
      tGeo(new THREE.TorusGeometry(3.1, 0.09, 8, 28)),
      makePlasticMat("#f5e6c8", { roughness: 0.4 }),
    );
    deckInner.rotation.x = Math.PI / 2;
    deckInner.position.set(BX, 0.58, BZ);
    bfGroup.add(deckRim, deckInner);
    // Stone lanterns flanking the deck's south approach
    const stoneMat = makePlasticMat("#78716c", { roughness: 0.85 });
    const lampGlowMat = makePlasticMat("#ffe9a8", { emissive: "#ffd76e", emissiveIntensity: 1.1 });
    for (const s of [-1, 1]) {
      const lx2 = BX + s * 4.6;
      const lz2 = BZ + 6.9;
      const lBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.75, 0.45, 0.75)), stoneMat);
      lBase.position.set(lx2, 0.45, lz2);
      const lStem = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 8)), stoneMat);
      lStem.position.set(lx2, 1.1, lz2);
      const lGlow = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.58, 0.52, 0.58)), lampGlowMat);
      lGlow.position.set(lx2, 1.78, lz2);
      const lCap = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.95, 0.2, 0.95)), stoneMat);
      lCap.position.set(lx2, 2.14, lz2);
      lBase.castShadow = lCap.castShadow = true;
      bfGroup.add(lBase, lStem, lGlow, lCap);
    }
    // Devil-fruit ornaments hanging on the tree canopy + root flares + a vine
    const ornGeo = tGeo(new THREE.SphereGeometry(0.24, 10, 8));
    const ornSpots = [
      [-3.4, 6.4, -8.2], [-1.8, 5.9, -7.4], [0.4, 6.6, -8.6], [2.2, 6.0, -7.6], [3.5, 6.5, -8.3],
      [-2.8, 8.6, -9.8], [2.9, 8.7, -9.6], [-0.6, 9.2, -10.4], [1.4, 5.8, -11.2], [-3.8, 7.4, -11.4],
    ];
    ornSpots.forEach(([ox, oy, oz], oi) => {
      const dfc = DEVIL_FRUITS[oi % DEVIL_FRUITS.length];
      const orn = new THREE.Mesh(
        ornGeo,
        makePlasticMat(dfc.color, { emissive: dfc.emissive, emissiveIntensity: 0.8, roughness: 0.25 }),
      );
      orn.position.set(BX + ox, oy, BZ + oz);
      bfGroup.add(orn);
    });
    const rootMat = makePlasticMat("#5d3a1e", { roughness: 0.8 });
    for (let ri = 0; ri < 4; ri++) {
      const ang = (ri / 4) * Math.PI * 2 + 0.4;
      const root = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.5, 1.6, 0.9)), rootMat);
      root.position.set(BX + Math.cos(ang) * 1.55, 0.55, BZ - 9.5 + Math.sin(ang) * 1.55);
      root.rotation.set(Math.sin(ang) * 0.55, -ang, -Math.cos(ang) * 0.55);
      root.castShadow = true;
      bfGroup.add(root);
    }
    const vine = new THREE.Mesh(
      tGeo(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6)),
      makePlasticMat("#2f7d32", { roughness: 0.7 }),
    );
    vine.position.set(BX - 2.6, 5.4, BZ - 7.2);
    vine.rotation.z = 0.18;
    bfGroup.add(vine);
    // Weapon rack east of the deck: posts, crossbar, three leaning swords
    const rackWood = makePlasticMat("#8c5a32", { roughness: 0.6 });
    const rackX = BX + 8.8;
    const rackZ = BZ + 3.2;
    for (const s of [-1, 1]) {
      const rp = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.22, 2.3, 0.22)), rackWood);
      rp.position.set(rackX + s * 1.5, 1.35, rackZ);
      rp.castShadow = true;
      bfGroup.add(rp);
    }
    const rackBar = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.4, 0.18, 0.18)), rackWood);
    rackBar.position.set(rackX, 2.3, rackZ);
    bfGroup.add(rackBar);
    const bladeMat = makePlasticMat("#cfd8e3", { roughness: 0.25, metalness: 0.6 });
    const gripMat = makePlasticMat("#7a2d20", { roughness: 0.5 });
    [-1.05, 0, 1.05].forEach((so, si) => {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.09, 1.55, 0.26)), bladeMat);
      blade.position.y = 0.95;
      const grip = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.13, 0.5, 0.13)), gripMat);
      grip.position.y = 0.05;
      sword.add(blade, grip);
      sword.position.set(rackX + so, 0.85, rackZ + 0.28);
      sword.rotation.z = 0.22;
      sword.rotation.x = -0.12;
      sword.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      bfGroup.add(sword);
    });
    // Bamboo fence along the north edge (behind the tree) + west partial run
    const bambooGeo = tGeo(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 8));
    const bambooMatA = makePlasticMat("#9db85c", { roughness: 0.7 });
    const bambooMatB = makePlasticMat("#7fa348", { roughness: 0.7 });
    for (let bi = 0; bi < 23; bi++) {
      const stalk = new THREE.Mesh(bambooGeo, bi % 2 ? bambooMatA : bambooMatB);
      stalk.position.set(BX - 12.1 + bi * 1.1, 1.3, BZ - 12.6);
      stalk.castShadow = true;
      bfGroup.add(stalk);
    }
    for (let bi = 0; bi < 10; bi++) {
      const stalk = new THREE.Mesh(bambooGeo, bi % 2 ? bambooMatB : bambooMatA);
      stalk.position.set(BX - 12.6, 1.3, BZ - 12.1 + bi * 1.1);
      bfGroup.add(stalk);
    }
    // Harvest baskets of devil fruits beside the deck
    const basketMat = makePlasticMat("#a9743f", { roughness: 0.75 });
    for (const [kx, kz] of [[-6.4, 5.4], [6.4, 5.4]]) {
      const basket = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.58, 0.44, 0.55, 12)), basketMat);
      basket.position.set(BX + kx, 0.5, BZ + kz);
      basket.castShadow = true;
      bfGroup.add(basket);
      for (let fi = 0; fi < 3; fi++) {
        const dfb = DEVIL_FRUITS[(fi + (kx > 0 ? 1 : 0)) % DEVIL_FRUITS.length];
        const fb = new THREE.Mesh(
          ornGeo,
          makePlasticMat(dfb.color, { emissive: dfb.emissive, emissiveIntensity: 0.7, roughness: 0.25 }),
        );
        fb.position.set(BX + kx + (fi - 1) * 0.3, 0.85, BZ + kz + (fi % 2) * 0.22 - 0.1);
        bfGroup.add(fb);
      }
    }
    // Training cones in a south arc
    const tConeGeo = tGeo(new THREE.CylinderGeometry(0.05, 0.3, 0.75, 10));
    const tConeMat = makePlasticMat("#2563eb", { roughness: 0.5 });
    for (const [tx, tz] of [[-4.5, 10.5], [0, 11.5], [4.5, 10.5]]) {
      const tc = new THREE.Mesh(tConeGeo, tConeMat);
      tc.position.set(BX + tx, 0.6, BZ + tz);
      tc.castShadow = true;
      bfGroup.add(tc);
    }
    // Bounty board near the entrance arch (dark board, gold trim, wanted posters)
    const boardDark = makePlasticMat("#3b2a18", { roughness: 0.7 });
    const boardGold = makePlasticMat("#f5c542", { emissive: "#b8860b", emissiveIntensity: 0.35, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const bp = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.18, 2.2, 0.18)), boardDark);
      bp.position.set(BX + 9.5 + s * 1.05, 1.3, BZ + 13.2);
      bfGroup.add(bp);
    }
    const board = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.5, 1.6, 0.12)), boardDark);
    board.position.set(BX + 9.5, 2.1, BZ + 13.2);
    board.castShadow = true;
    const boardTrim = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.6, 0.14, 0.16)), boardGold);
    boardTrim.position.set(BX + 9.5, 2.97, BZ + 13.2);
    bfGroup.add(board, boardTrim);
    const posterCols = ["#f8fafc", "#fde68a", "#fecaca"];
    posterCols.forEach((pc, pi) => {
      const poster = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.55, 0.75, 0.05)),
        makePlasticMat(pc, { roughness: 0.85 }),
      );
      poster.position.set(BX + 9.5 + (pi - 1) * 0.75, 2.05, BZ + 13.2 - 0.1);
      poster.rotation.z = (pi - 1) * 0.06;
      bfGroup.add(poster);
    });
  }

  // Player Devil Fruit Power Aura Ring (follows the player across all of Bloxisland when equipped!)
  const auraRing = new THREE.Mesh(
    tGeo(new THREE.TorusGeometry(0.95, 0.1, 10, 28)),
    makePlasticMat("#00e5ff", { emissive: "#00e5ff", emissiveIntensity: 1.0, transparent: true, opacity: 0.8 }),
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.visible = false;
  scene.add(auraRing);

  // ---------------- Shared Player Progression State ----------------
  const stats = {
    coins: 60, // Start with 60 coins so player can hatch a Golden Egg immediately!
    bounty: 0,
    survivals: 0,
    doorsEscapes: 0,
    equippedFruit: null,
    petNames: [],
  };
  let lastZoneKey = "";

  function hatchPetFromStation(isMythical, px, pz, callbacks) {
    const cost = isMythical ? 120 : 50;
    if (stats.coins < cost) {
      sfx.oof();
      callbacks.onGameEvent?.(`Need ${cost} Coins to hatch! Walk over coins in Pet Simulator (${stats.coins}/${cost}).`);
      return false;
    }
    stats.coins -= cost;
    const pool = isMythical ? PET_SPECIES.slice(2) : PET_SPECIES.slice(0, 4);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const mesh = buildBlockyPetMesh(chosen);
    mesh.position.set(px + (Math.random() - 0.5) * 1.5, 0.2, pz + (Math.random() - 0.5) * 1.5);
    activePets.push({
      species: chosen,
      mesh,
      x: mesh.position.x,
      y: 0.2,
      z: mesh.position.z,
      yaw: 0,
      phase: Math.random() * Math.PI * 2,
    });
    // Keep max 3 active following pets (remove oldest if > 3)
    if (activePets.length > 3) {
      const old = activePets.shift();
      scene.remove(old.mesh);
    }
    stats.petNames = activePets.map((p) => p.species.name);
    sfx.hatch();
    callbacks.onGameEvent?.(`Hatched [${chosen.rarity}] ${chosen.name}! It now follows you around Bloxisland!`);
    return true;
  }

  function isPointInAnyGameClearance(x, z) {
    for (const gz of GAME_ZONES) {
      if (Math.abs(x - gz.cx) <= gz.rx && Math.abs(z - gz.cz) <= gz.rz) {
        return true;
      }
    }
    return false;
  }

  function getGameSpawn(gameId) {
    const gz = GAME_ZONES.find((g) => g.id === gameId);
    if (!gz) return null;
    return { x: gz.spawnX, y: 0.25, z: gz.spawnZ, yaw: gz.spawnYaw, label: gz.label };
  }

  // ---------------- Per-frame Animation Update ----------------
  let gamesFrameTick = 0;
  function update(dt, t, focusX = 0, focusZ = 0) {
    gamesFrameTick++;
    const stepDistant = gamesFrameTick % 4 === 0;
    const nearDistSq = 62 * 62;

    // 1. Pet Sim Coins & Eggs spin/bob
    const petDistSq = (focusX - PSX) * (focusX - PSX) + (focusZ - PSZ) * (focusZ - PSZ);
    if (petDistSq <= nearDistSq || stepDistant) {
      const petDt = petDistSq <= nearDistSq ? dt : dt * 4;
      for (const c of collectibles) {
        if (c.respawnTimer > 0) {
          c.respawnTimer -= petDt;
          if (c.respawnTimer <= 0) {
            c.mesh.visible = true;
          }
        } else {
          c.mesh.rotation.y = t * 2.2 + c.phase;
          c.mesh.position.y = 0.95 + Math.sin(t * 2.8 + c.phase) * 0.16;
        }
      }
      for (const es of eggStations) {
        if (es.cooldown > 0) es.cooldown -= petDt;
        es.eggPivot.rotation.y = t * 0.9;
        es.eggPivot.position.y = 2.35 + Math.sin(t * 2.1) * 0.14;
      }
    }

    // 2. DOORS Hotel Rush & Flickering Sconces cycle
    const doorsDistSq = (focusX - DX) * (focusX - DX) + (focusZ - DZ) * (focusZ - DZ);
    if (doorsDistSq <= nearDistSq || stepDistant) {
      const dDt = doorsDistSq <= nearDistSq ? dt : dt * 4;
      if (doorsState.winCooldown > 0) doorsState.winCooldown -= dDt;
      if (doorsState.oofCooldown > 0) doorsState.oofCooldown -= dDt;
      doorsState.timer -= dDt;
      if (doorsState.phase === "calm") {
        for (const sm of sconceMats) sm.emissiveIntensity = 0.92;
        safePadMat.emissiveIntensity = 0.45;
        if (doorsState.timer <= 0) {
          doorsState.phase = "flicker";
          doorsState.timer = 2.6;
        }
      } else if (doorsState.phase === "flicker") {
        const flick = Math.sin(t * 42) > 0 ? 1.15 : 0.08;
        for (const sm of sconceMats) sm.emissiveIntensity = flick;
        // Pulse the wardrobe safe-pads so hide spots are findable in the dark.
        safePadMat.emissiveIntensity = 1.5 + Math.sin(t * 10) * 0.8;
        if (doorsState.timer <= 0) {
          doorsState.phase = "rush";
          doorsState.rushZ = DZ - 22;
          rushGroup.visible = true;
        }
      } else if (doorsState.phase === "rush") {
        for (const sm of sconceMats) sm.emissiveIntensity = 0.06;
        safePadMat.emissiveIntensity = 1.35;
        doorsState.rushZ += dDt * 16.5;
        rushGroup.position.set(DX, 1.9 + Math.sin(t * 20) * 0.18, doorsState.rushZ);
        if (doorsState.rushZ > DZ + 22) {
          rushGroup.visible = false;
          doorsState.phase = "calm";
          doorsState.timer = 6.8;
          safePadMat.emissiveIntensity = 0.45;
        }
      }
    }

    // 3. Natural Disaster Survival live disasters
    const ndsDistSq = (focusX - NX) * (focusX - NX) + (focusZ - NZ) * (focusZ - NZ);
    if (ndsDistSq <= nearDistSq || stepDistant) {
      const nDt = ndsDistSq <= nearDistSq ? dt : dt * 4;
      if (ndsState.hitCooldown > 0) ndsState.hitCooldown -= nDt;
      ndsState.timer -= nDt;
      const curDisaster = DISASTERS[ndsState.disasterIdx];
      if (ndsState.timer <= 0) {
        ndsState.active = !ndsState.active;
        if (ndsState.active) {
          ndsState.timer = 9.5;
          if (curDisaster.id === "meteor") {
            for (let i = 0; i < meteors.length; i++) {
              const ang = (i / meteors.length) * Math.PI * 2 + Math.random();
              const rad = 5.5 + Math.random() * 6.5;
              meteors[i].x = NX + Math.cos(ang) * rad;
              meteors[i].z = NZ + Math.sin(ang) * rad;
              meteors[i].y = 18 + i * 3.5;
              meteors[i].mesh.visible = true;
            }
          }
        } else {
          // Disaster ended -> advance to next disaster
          floodMesh.visible = false;
          tornadoGroup.visible = false;
          for (const m of meteors) m.mesh.visible = false;
          ndsState.disasterIdx = (ndsState.disasterIdx + 1) % DISASTERS.length;
          ndsState.timer = 4.5;
        }
      }

      if (ndsState.active) {
        if (curDisaster.id === "flood") {
          floodMesh.visible = true;
          const progress = 1 - ndsState.timer / 9.5;
          ndsState.floodY = Math.sin(progress * Math.PI) * 4.7;
          floodMesh.position.y = Math.max(0.15, ndsState.floodY);
        } else if (curDisaster.id === "tornado") {
          tornadoGroup.visible = true;
          const ang = t * 1.45;
          ndsState.tornadoX = NX + Math.cos(ang) * 9.5;
          ndsState.tornadoZ = NZ + Math.sin(ang) * 9.5;
          tornadoGroup.position.set(ndsState.tornadoX, 0.2, ndsState.tornadoZ);
          tornadoGroup.rotation.y = t * 6.5;
        } else if (curDisaster.id === "meteor") {
          for (const m of meteors) {
            m.y -= m.vy * nDt;
            if (m.y < 0.6) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 5.2 + Math.random() * 7.2;
              m.x = NX + Math.cos(ang) * rad;
              m.z = NZ + Math.sin(ang) * rad;
              m.y = 20 + Math.random() * 8;
            }
            m.mesh.position.set(m.x, m.y, m.z);
            m.mesh.rotation.x += nDt * 3;
            m.mesh.rotation.y += nDt * 2.5;
          }
        }
      }
    }

    // 4. Blox Fruits floating Devil Fruits & Spinning Dummies
    const bfDistSq = (focusX - BX) * (focusX - BX) + (focusZ - BZ) * (focusZ - BZ);
    if (bfDistSq <= nearDistSq || stepDistant) {
      const bDt = bfDistSq <= nearDistSq ? dt : dt * 4;
      for (const fp of fruitPickups) {
        if (fp.respawn > 0) {
          fp.respawn -= bDt;
          if (fp.respawn <= 0) fp.group.visible = true;
        } else {
          fp.group.rotation.y = t * 1.8 + fp.phase;
          fp.group.position.y = 1.3 + Math.sin(t * 2.6 + fp.phase) * 0.22;
        }
      }
      for (const d of dummies) {
        if (d.cooldown > 0) d.cooldown -= bDt;
        if (Math.abs(d.spinVel) > 0.05) {
          d.group.rotation.y += d.spinVel * bDt;
          d.spinVel *= Math.exp(-bDt * 4.5);
        }
      }
    }
  }

  // ---------------- Player Interaction Step ----------------
  function stepPlayer(dt, t, px, feetY, pz, charYaw, callbacks = {}) {
    // 1. Update Following 3D Blocky Pets everywhere in Bloxisland!
    for (let i = 0; i < activePets.length; i++) {
      const pet = activePets[i];
      const slotAngle = charYaw + Math.PI + (i - (activePets.length - 1) * 0.5) * 0.68;
      const followDist = 1.75 + (i % 2) * 0.45;
      const tx = px + Math.sin(slotAngle) * followDist;
      const tz = pz + Math.cos(slotAngle) * followDist;
      const lerp = 1 - Math.exp(-dt * 6.5);
      const dx = tx - pet.x;
      const dz = tz - pet.z;
      pet.x += dx * lerp;
      pet.z += dz * lerp;
      const moveSpd = Math.hypot(dx, dz);
      const hop = moveSpd > 0.15 ? Math.abs(Math.sin(t * 11 + pet.phase)) * 0.32 : Math.abs(Math.sin(t * 3.5 + pet.phase)) * 0.08;
      pet.y += (feetY + hop - pet.y) * (1 - Math.exp(-dt * 12));
      if (moveSpd > 0.05) {
        pet.yaw = Math.atan2(dx, dz);
      }
      pet.mesh.position.set(pet.x, pet.y, pet.z);
      pet.mesh.rotation.y = pet.yaw;
    }

    // 2. Update Blox Fruit Power Aura Ring around player avatar!
    if (stats.equippedFruit) {
      auraRing.visible = true;
      auraRing.position.set(px, feetY + 0.35 + Math.sin(t * 5) * 0.1, pz);
      auraRing.rotation.z = t * 2.6;
      auraRing.material.color.set(stats.equippedFruit.color);
      auraRing.material.emissive.set(stats.equippedFruit.emissive);
    } else {
      auraRing.visible = false;
    }

    // 3. Solid Platform & Truss Queries (for NDS Tower!)
    let surfaceY = -Infinity;
    for (const p of solidPlatforms) {
      if (Math.abs(px - p.x) <= p.hw + 0.34 && Math.abs(pz - p.z) <= p.hd + 0.34) {
        if (p.yTop <= feetY + 0.56 && p.yTop > surfaceY) {
          surfaceY = p.yTop;
        }
      }
    }
    let climbing = false;
    for (const tr of climbTrusses) {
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

    // Determine which Game Zone the player is currently inside
    let activeZone = null;
    for (const gz of GAME_ZONES) {
      if (Math.abs(px - gz.cx) <= gz.rx + 2 && Math.abs(pz - gz.cz) <= gz.rz + 2) {
        activeZone = gz;
        break;
      }
    }

    let respawnPos = null;
    let statusTitle = "";
    let statusSub = "";
    let actionLabel = null;

    if (activeZone?.id === "petsim") {
      // Collect coins & gems!
      for (const c of collectibles) {
        if (c.respawnTimer <= 0 && Math.hypot(px - c.x, pz - c.z) < 1.35) {
          c.respawnTimer = 6.5;
          c.mesh.visible = false;
          stats.coins += c.value;
          sfx.coin();
        }
      }
      // Check proximity to Egg Hatching Pedestals
      for (const es of eggStations) {
        if (Math.hypot(px - es.x, pz - es.z) < 3.1 && es.cooldown <= 0) {
          if (stats.coins >= es.cost) {
            es.cooldown = 2.0;
            hatchPetFromStation(es.isMythical, px, pz, callbacks);
          } else {
            es.cooldown = 3.0;
            callbacks.onGameEvent?.(`${es.label} costs ${es.cost} Coins (you have ${stats.coins}). Smash coins nearby!`);
          }
        }
      }
      statusTitle = `PET SIMULATOR · ${stats.coins} COINS`;
      statusSub = activePets.length > 0 ? `Pets: ${stats.petNames.join(", ")}` : "Walk to Golden Egg (50 Coins) to hatch!";
      actionLabel = "Hatch Pet (50)";
    } else if (activeZone?.id === "doors") {
      const inWardrobe = wardrobes.some((w) => Math.abs(px - w.x) <= w.rx && Math.abs(pz - w.z) <= w.rz);
      if (doorsState.phase === "flicker" && doorsState.timer > 2.45) {
        sfx.flicker();
      }
      if (doorsState.phase === "rush" && doorsState.oofCooldown <= 0) {
        if (!inWardrobe && Math.abs(px - DX) < 3.5 && Math.abs(pz - doorsState.rushZ) < 2.4) {
          doorsState.oofCooldown = 1.6;
          sfx.oof();
          respawnPos = getGameSpawn("doors");
          // Reset the rush cycle on catch so the respawned player gets a
          // calm grace period instead of an instant re-rush loop.
          doorsState.phase = "calm";
          doorsState.timer = 7.0;
          rushGroup.visible = false;
          callbacks.onGameEvent?.("RUSH caught you! Hide in a green Wardrobe when lights flicker!");
        }
      }
      // Check Door 005 Escape Goal!
      if (doorsState.winCooldown <= 0 && Math.abs(px - DX) < 2.8 && Math.abs(pz - (DZ - 17.2)) < 2.2) {
        doorsState.winCooldown = 4.0;
        stats.doorsEscapes++;
        stats.coins += 100;
        sfx.win();
        respawnPos = getGameSpawn("doors");
        doorsState.phase = "calm";
        doorsState.timer = 7.0;
        rushGroup.visible = false;
        callbacks.onGameEvent?.(`Escaped DOORS 005! +100 Coins (Total Escapes: ${stats.doorsEscapes})`);
      }
      statusTitle = `DOORS HOTEL · ESCAPES: ${stats.doorsEscapes}`;
      statusSub =
        doorsState.phase === "rush"
          ? inWardrobe
            ? "SAFE IN WARDROBE — Rush passing!"
            : "RUSH COMING! GET IN A WARDROBE!"
          : doorsState.phase === "flicker"
            ? "LIGHTS FLICKERING! HIDE IN WARDROBE!"
            : "Reach Door 005 at the end of the hall!";
    } else if (activeZone?.id === "nds") {
      const curD = DISASTERS[ndsState.disasterIdx];
      if (ndsState.active && ndsState.hitCooldown <= 0) {
        let hit = false;
        if (curD.id === "flood" && feetY < ndsState.floodY - 0.35) {
          hit = true;
        } else if (curD.id === "tornado" && Math.hypot(px - ndsState.tornadoX, pz - ndsState.tornadoZ) < 2.8 && feetY < 6.0) {
          hit = true;
        } else if (curD.id === "meteor") {
          for (const m of meteors) {
            if (Math.hypot(px - m.x, pz - m.z) < 1.8 && Math.abs(feetY + 0.8 - m.y) < 1.8) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          ndsState.hitCooldown = 1.6;
          sfx.oof();
          respawnPos = getGameSpawn("nds");
          callbacks.onGameEvent?.(`Hit by ${curD.name.split("!")[0]}! Climb the yellow ladder up the tower!`);
        }
      }
      // Award survival when disaster timer finishes while standing inside arena!
      if (!ndsState.active && ndsState.timer > 4.35 && ndsState.hitCooldown <= 0) {
        ndsState.hitCooldown = 2.0;
        stats.survivals++;
        stats.coins += 60;
        sfx.win();
        callbacks.onGameEvent?.(`Survived the Disaster! +60 Coins (Survivals: ${stats.survivals})`);
      }
      statusTitle = `DISASTER SURVIVAL · ${stats.survivals} WINS`;
      statusSub = ndsState.active
        ? `${curD.name} (${Math.ceil(ndsState.timer)}s)`
        : `Next disaster in ${Math.ceil(ndsState.timer)}s — Climb the yellow ladder!`;
    } else if (activeZone?.id === "bloxfruits") {
      // Collect Devil Fruit for power-up!
      for (const fp of fruitPickups) {
        if (fp.respawn <= 0 && Math.hypot(px - fp.x, pz - fp.z) < 1.45) {
          fp.respawn = 8.0;
          fp.group.visible = false;
          stats.equippedFruit = fp.fruit;
          sfx.fruit();
          callbacks.onGameEvent?.(`Ate ${fp.fruit.name}! ${fp.fruit.desc} activated!`);
        }
      }
      // Smash Training Dummies for Bounty!
      for (const d of dummies) {
        if (d.cooldown <= 0 && Math.hypot(px - d.x, pz - d.z) < 1.65) {
          d.cooldown = 1.25;
          d.spinVel = 18.0;
          stats.bounty += 10000;
          stats.coins += 20;
          sfx.hit();
        }
      }
      statusTitle = `BLOX FRUITS · BOUNTY ${(stats.bounty / 1000).toFixed(0)}K`;
      statusSub = stats.equippedFruit
        ? `Power: ${stats.equippedFruit.name} (${stats.equippedFruit.desc})`
        : "Eat a glowing Devil Fruit & smash dummies!";
    }

    const zoneKey = activeZone ? `${activeZone.id}|${statusTitle}|${statusSub}` : "";
    if (zoneKey !== lastZoneKey) {
      lastZoneKey = zoneKey;
      callbacks.onGameZoneChange?.(
        activeZone
          ? {
              zoneId: activeZone.id,
              title: statusTitle,
              sub: statusSub,
              actionLabel,
            }
          : null,
      );
    }

    return {
      activeZoneId: activeZone?.id || null,
      surfaceY,
      climbing,
      respawnPos,
      speedMult: stats.equippedFruit?.speedMult ?? 1.0,
      jumpMult: stats.equippedFruit?.jumpMult ?? 1.0,
    };
  }

  function triggerQuickAction(px, pz, callbacks = {}) {
    return hatchPetFromStation(false, px, pz, callbacks);
  }

  function dispose() {
    scene.remove(root);
    scene.remove(auraRing);
    for (const p of activePets) scene.remove(p.mesh);
    for (const d of disposables) d?.dispose?.();
    disposables.length = 0;
  }

  return {
    root,
    update,
    stepPlayer,
    isPointInAnyGameClearance,
    getGameSpawn,
    triggerQuickAction,
    getStats: () => ({ ...stats }),
    dispose,
  };
}
