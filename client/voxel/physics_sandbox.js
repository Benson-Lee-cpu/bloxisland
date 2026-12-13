import * as THREE from "three";
import { buildCharacterAvatarRig } from "./character_system.js";

/**
 * Real-World Rigid-Body Physics Sandbox & Iconic Roblox Culture Landmarks
 *
 * Physics Constants:
 *   - Gravity: g = -9.81 m/s^2
 *   - Momentum-based impulse resolution with mass, restitution, air drag & ground friction.
 *   - Static OBB/Cylinder colliders (Zero Clipping) + High-Speed Kinematic Vehicles (Brookhaven Sports Car & Police Cruiser).
 *
 * Roblox Culture & Meme Landmarks (all procedural CanvasTextures + InstancedMesh, zero 404s):
 *   1. Classic Oof Spawn Location Pad & 2 Destructible Stud Block Towers (InstancedMesh rigid bodies)
 *   2. Interactive Red Bloxy Cola Vending Machine (dispenses kickable InstancedMesh cans) & Epic Face Stone Monolith
 *   3. Natural Disaster Survival Micro Weather Tower & Green Safety Roof
 *   4. Work at a Pizza Place Miniature Pizzeria + Delivery Moped + Scatterable Pizza Box Stacks (InstancedMesh)
 *   5. Brookhaven High-Speed Blocky Sports Car & Flashing Police Cruiser (real momentum launch colliders!)
 *   6. Classic Noob NPCs (Yellow skin, Blue torso, Green pants) with full knockdown/tumble/get-up physics!
 */

export const GRAVITY = -9.81;

const _dummy = new THREE.Object3D();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

// ---------------- Procedural Web Audio Physics SFX ----------------
function createPhysicsAudio() {
  let ctx = null;
  function ensure() {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  let lastClackMs = 0;
  function playPlasticClack(intensity = 0.6) {
    const nowMs = performance.now();
    if (nowMs - lastClackMs < 48) return;
    lastClackMs = nowMs;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    const f = 260 + Math.random() * 210;
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 0.42, t0 + 0.085);
    const vol = Math.min(0.18, 0.05 + intensity * 0.11);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  }

  function playCanClink(intensity = 0.6) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    const f = 1480 + Math.random() * 480;
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + 0.14);
    const vol = Math.min(0.15, 0.04 + intensity * 0.09);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.16);
  }

  function playOofImpact(heavy = false) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    // Low thud + classic descending synth "oof" formant
    const thud = c.createOscillator();
    const tg = c.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(heavy ? 140 : 120, t0);
    thud.frequency.exponentialRampToValueAtTime(36, t0 + 0.18);
    tg.gain.setValueAtTime(0.001, t0);
    tg.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.18, t0 + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
    thud.connect(tg);
    tg.connect(c.destination);
    thud.start(t0);
    thud.stop(t0 + 0.21);

    const oof = c.createOscillator();
    const bp = c.createBiquadFilter();
    const og = c.createGain();
    oof.type = "sawtooth";
    oof.frequency.setValueAtTime(heavy ? 240 : 280, t0 + 0.02);
    oof.frequency.exponentialRampToValueAtTime(118, t0 + 0.22);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, t0 + 0.02);
    bp.Q.value = 2.6;
    og.gain.setValueAtTime(0.001, t0 + 0.02);
    og.gain.linearRampToValueAtTime(heavy ? 0.16 : 0.11, t0 + 0.045);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
    oof.connect(bp);
    bp.connect(og);
    og.connect(c.destination);
    oof.start(t0 + 0.02);
    oof.stop(t0 + 0.26);
  }

  function playVendingDispense() {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(520, t0);
    osc.frequency.setValueAtTime(780, t0 + 0.07);
    g.gain.setValueAtTime(0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.17);
    setTimeout(() => playCanClink(0.85), 140);
  }

  return { playPlasticClack, playCanClink, playOofImpact, playVendingDispense };
}

// ---------------- Procedural Roblox Canvas Textures ----------------
function makeTex(w, h, draw, maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 4);
  tex.needsUpdate = true;
  return tex;
}

function makeSpawnPadTex(maxAniso) {
  return makeTex(
    512,
    512,
    (ctx, w, h) => {
      // Classic Roblox gray metal SpawnLocation base
      ctx.fillStyle = "#b4bcc8";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#7e8796";
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, w - 22, h - 22);

      // Subtle corner rivets
      ctx.fillStyle = "#6c7584";
      for (const [rx, ry] of [
        [44, 44],
        [w - 44, 44],
        [44, h - 44],
        [w - 44, h - 44],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Iconic white sunburst SpawnLocation emblem
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx.fillStyle = "#f4f7fb";
      ctx.strokeStyle = "#525b6a";
      ctx.lineWidth = 6;
      const rays = 12;
      ctx.beginPath();
      for (let i = 0; i < rays * 2; i++) {
        const ang = (i / (rays * 2)) * Math.PI * 2 - Math.PI * 0.5;
        const rad = i % 2 === 0 ? 175 : 108;
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crisp circle
      ctx.beginPath();
      ctx.arc(cx, cy, 86, 0, Math.PI * 2);
      ctx.fillStyle = "#b4bcc8";
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    },
    maxAniso,
  );
}

function makeStudBrickTex(maxAniso) {
  return makeTex(
    256,
    256,
    (ctx, w, h) => {
      // Neutral white base so InstancedMesh per-instance color tints cleanly!
      ctx.fillStyle = "#f5f5f5";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      // 2x2 embossed Roblox studs
      const coords = [
        [w * 0.28, h * 0.28],
        [w * 0.72, h * 0.28],
        [w * 0.28, h * 0.72],
        [w * 0.72, h * 0.72],
      ];
      for (const [sx, sy] of coords) {
        ctx.beginPath();
        ctx.arc(sx, sy + 4, 34, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 32, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.22)";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    },
    maxAniso,
  );
}

function makeEpicFaceStoneTex(maxAniso) {
  return makeTex(
    512,
    512,
    (ctx, w, h) => {
      // Carved granite monolith backdrop
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#9aa3b2");
      grad.addColorStop(0.5, "#838c9c");
      grad.addColorStop(1, "#6f7786");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
        ctx.fillRect((i * 73) % w, (i * 151) % h, 5, 5);
      }

      // Carved yellow-gold Epic Face medallion inset
      ctx.beginPath();
      ctx.arc(256, 256, 198, 0, Math.PI * 2);
      ctx.fillStyle = "#f4cb38";
      ctx.fill();
      ctx.lineWidth = 16;
      ctx.strokeStyle = "#2b2f38";
      ctx.stroke();

      // Classic Epic Face eyes (looking slightly right & up!)
      for (const ex of [186, 314]) {
        ctx.beginPath();
        ctx.ellipse(ex, 198, 34, 42, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 9;
        ctx.strokeStyle = "#16181f";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ex + 13, 194, 14, 0, Math.PI * 2);
        ctx.fillStyle = "#111318";
        ctx.fill();
      }

      // Iconic huge open D-shaped grin!
      ctx.beginPath();
      ctx.moveTo(126, 266);
      ctx.lineTo(386, 266);
      ctx.bezierCurveTo(384, 418, 128, 418, 126, 266);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 11;
      ctx.strokeStyle = "#16181f";
      ctx.stroke();

      // Lower mouth dark cavity + tongue
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#4d1422";
      ctx.fillRect(120, 310, 272, 120);
      ctx.beginPath();
      ctx.ellipse(256, 386, 78, 44, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ef476f";
      ctx.fill();
      ctx.restore();

      // Re-stroke grin outline cleanly
      ctx.beginPath();
      ctx.moveTo(126, 266);
      ctx.lineTo(386, 266);
      ctx.bezierCurveTo(384, 418, 128, 418, 126, 266);
      ctx.closePath();
      ctx.lineWidth = 11;
      ctx.strokeStyle = "#16181f";
      ctx.stroke();
    },
    maxAniso,
  );
}

function makeBloxyColaFrontTex(maxAniso) {
  return makeTex(
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#d92027";
      ctx.fillRect(0, 0, w, h);
      // Glowing white & gold top marquee
      ctx.fillStyle = "#ffed99";
      ctx.fillRect(16, 18, w - 32, 92);
      ctx.strokeStyle = "#7a1014";
      ctx.lineWidth = 6;
      ctx.strokeRect(16, 18, w - 32, 92);
      ctx.fillStyle = "#c81018";
      ctx.font = '900 38px "Impact", "Arial Black", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("BLOXY", w * 0.5, 62);
      ctx.fillStyle = "#1a1d24";
      ctx.font = '900 32px "Impact", "Arial Black", sans-serif';
      ctx.fillText("COLA", w * 0.5, 98);

      // Display window showing cans
      ctx.fillStyle = "#192230";
      ctx.fillRect(22, 126, w - 44, 198);
      for (let r = 0; r < 3; r++) {
        const sy = 148 + r * 60;
        ctx.fillStyle = "#475569";
        ctx.fillRect(28, sy + 36, w - 56, 8);
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = r === 1 ? "#f59e0b" : "#ef233c";
          ctx.fillRect(42 + c * 46, sy, 28, 36);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(42 + c * 46, sy + 12, 28, 8);
        }
      }

      // Coin slot & push chute
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(172, 344, 52, 64);
      ctx.fillStyle = "#111827";
      ctx.fillRect(26, 356, 132, 86);
      ctx.fillStyle = "#facc15";
      ctx.font = '800 18px sans-serif';
      ctx.fillText("CLICK / [E]", 92, 404);
    },
    maxAniso,
  );
}

function makePizzaSignTex(maxAniso) {
  return makeTex(
    512,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = "#d62828";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = "#ffe66d";
      ctx.font = '900 44px "Impact", "Arial Black", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("BUILDER BROTHERS", w * 0.5, 72);
      ctx.fillStyle = "#ffffff";
      ctx.font = '900 48px "Impact", "Arial Black", sans-serif';
      ctx.fillText("PIZZA PLACE", w * 0.5, 128);
    },
    maxAniso,
  );
}

function makePizzaBoxTex(maxAniso) {
  return makeTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = "#f5efe6";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#d62828";
      ctx.lineWidth = 14;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 62, 0, Math.PI * 2);
      ctx.fillStyle = "#f4a261";
      ctx.fill();
      ctx.fillStyle = "#d62828";
      for (const [px, py] of [
        [110, 108],
        [152, 114],
        [124, 152],
        [148, 148],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAniso,
  );
}

// ---------------- OBB Helper for Zero-Clipping Collisions ----------------
function pushOutOBB(px, pz, rad, ox, oz, yaw, halfX, halfZ) {
  const dx = px - ox;
  const dz = pz - oz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ex = halfX + rad;
  const ez = halfZ + rad;
  if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return null;
  const penX = ex - Math.abs(lx);
  const penZ = ez - Math.abs(lz);
  let nlx = lx;
  let nlz = lz;
  if (penX < penZ) nlx = lx >= 0 ? ex : -ex;
  else nlz = lz >= 0 ? ez : -ez;
  const wx = ox + nlx * c + nlz * s;
  const wz = oz - nlx * s + nlz * c;
  return [wx, wz];
}

// ---------------- Smooth Rounded Square Road Loop for Brookhaven Cars ----------------
function buildRoadLoopPoints(halfSize = 19.0, cornerR = 4.2, stepsPerCorner = 8) {
  const pts = [];
  const corners = [
    { cx: halfSize - cornerR, cz: -halfSize + cornerR, a0: -Math.PI / 2, a1: 0 },
    { cx: halfSize - cornerR, cz: halfSize - cornerR, a0: 0, a1: Math.PI / 2 },
    { cx: -halfSize + cornerR, cz: halfSize - cornerR, a0: Math.PI / 2, a1: Math.PI },
    { cx: -halfSize + cornerR, cz: -halfSize + cornerR, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const cn of corners) {
    for (let i = 0; i <= stepsPerCorner; i++) {
      const a = cn.a0 + ((cn.a1 - cn.a0) * i) / stepsPerCorner;
      pts.push(new THREE.Vector3(cn.cx + Math.cos(a) * cornerR, 0, cn.cz + Math.sin(a) * cornerR));
    }
  }
  return new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.2);
}

export function createPhysicsSandboxSystem(scene, options = {}) {
  const maxAniso = Math.min(options.maxAniso || 4, 4);
  const getGroundHeight = options.getGroundHeight || (() => 0);
  const sfx = createPhysicsAudio();

  const root = new THREE.Group();
  root.name = "RobloxPhysicsSandbox";
  scene.add(root);

  const geos = [];
  const mats = [];
  const texs = [];
  const tGeo = (g) => {
    geos.push(g);
    return g;
  };
  const tMat = (m) => {
    mats.push(m);
    return m;
  };
  const tTex = (t) => {
    texs.push(t);
    return t;
  };

  // Static collider list: { type: "obb"|"cyl", x, z, yaw, hx, hz, r, maxY }
  const staticColliders = [];
  // Interactive hotspots: { id, x, z, r, label, action }
  const interactSpots = [];

  // =========================================================================
  // 1) CLASSIC OOF SPAWN PAD + 2 DESTRUCTIBLE STUD BLOCK TOWERS (InstancedMesh)
  // =========================================================================
  const SPAWN_PAD_POS = { x: 0.2, z: 2.5 };
  const spawnTex = tTex(makeSpawnPadTex(maxAniso));
  const spawnPad = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(3.4, 0.14, 3.4)),
    tMat(new THREE.MeshStandardMaterial({ map: spawnTex, roughness: 0.35, metalness: 0.25 })),
  );
  spawnPad.position.set(SPAWN_PAD_POS.x, 0.07, SPAWN_PAD_POS.z);
  spawnPad.receiveShadow = true;
  root.add(spawnPad);

  // Destructible Stud Block Towers (36 rigid-body blocks in ONE InstancedMesh!)
  const BLOCK_W = 0.92;
  const BLOCK_H = 0.56;
  const BLOCK_D = 0.92;
  const studTex = tTex(makeStudBrickTex(maxAniso));
  const blockGeo = tGeo(new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D));
  const blockMat = tMat(new THREE.MeshStandardMaterial({ map: studTex, roughness: 0.28, metalness: 0.06 }));
  const CLASSIC_COLORS = [0xe03131, 0x1c7ed6, 0xffd43b, 0x2f9e44];

  const blockBodies = [];
  const towerCenters = [
    { x: -3.6, z: 1.5 },
    { x: 4.0, z: 1.5 },
  ];
  for (let tIdx = 0; tIdx < towerCenters.length; tIdx++) {
    const tc = towerCenters[tIdx];
    for (let layer = 0; layer < 6; layer++) {
      // 3 bricks per layer in alternating sturdy stacks (18 bricks per tower = 36 total)
      const even = layer % 2 === 0;
      for (let slot = -1; slot <= 1; slot++) {
        const bx = tc.x + (even ? slot * 0.96 : 0);
        const bz = tc.z + (even ? 0 : slot * 0.96);
        const by = BLOCK_H * 0.5 + layer * BLOCK_H;
        blockBodies.push({
          homeX: bx,
          homeY: by,
          homeZ: bz,
          x: bx,
          y: by,
          z: bz,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: 0,
          rz: 0,
          wx: 0,
          wy: 0,
          wz: 0,
          halfH: BLOCK_H * 0.5,
          radius: 0.58,
          mass: 2.8,
          restitution: 0.42,
          friction: 0.72,
          asleep: true,
          colorHex: CLASSIC_COLORS[(layer + slot + 4 + tIdx) % CLASSIC_COLORS.length],
          towerIdx: tIdx,
          layer,
        });
      }
    }
  }

  const blockInst = new THREE.InstancedMesh(blockGeo, blockMat, blockBodies.length);
  blockInst.castShadow = true;
  blockInst.receiveShadow = true;
  blockInst.frustumCulled = false;
  blockBodies.forEach((b, i) => {
    _color.setHex(b.colorHex);
    blockInst.setColorAt(i, _color);
  });
  if (blockInst.instanceColor) blockInst.instanceColor.needsUpdate = true;
  root.add(blockInst);

  function resetBlockTowers() {
    for (const b of blockBodies) {
      b.x = b.homeX;
      b.y = b.homeY;
      b.z = b.homeZ;
      b.vx = b.vy = b.vz = 0;
      b.rx = b.ry = b.rz = 0;
      b.wx = b.wy = b.wz = 0;
      b.asleep = true;
    }
    sfx.playPlasticClack(0.9);
  }

  interactSpots.push({
    id: "rebuild-towers",
    x: SPAWN_PAD_POS.x,
    z: SPAWN_PAD_POS.z,
    r: 2.6,
    label: "Rebuild Stud Towers",
    action: () => {
      resetBlockTowers();
      return "Stud Block Towers rebuilt! Sprint into them to smash!";
    },
  });

  // =========================================================================
  // 2) RED BLOXY COLA VENDING MACHINE (Kickable Cans!) & EPIC FACE MONOLITH
  // =========================================================================
  const COLA_POS = { x: 15.6, z: -6.2 };
  const colaGroup = new THREE.Group();
  colaGroup.position.set(COLA_POS.x, 0, COLA_POS.z);
  colaGroup.rotation.y = -Math.PI * 0.5;
  root.add(colaGroup);

  const redMetal = tMat(new THREE.MeshStandardMaterial({ color: 0xc91822, roughness: 0.3, metalness: 0.45 }));
  const darkTrim = tMat(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.45, metalness: 0.5 }));
  const colaFrontTex = tTex(makeBloxyColaFrontTex(maxAniso));
  const colaFrontMat = tMat(
    new THREE.MeshStandardMaterial({
      map: colaFrontTex,
      emissiveMap: colaFrontTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.32,
      roughness: 0.25,
    }),
  );

  const vendBody = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.65, 2.75, 1.15)), redMetal);
  vendBody.position.y = 1.38;
  vendBody.castShadow = true;
  vendBody.receiveShadow = true;
  colaGroup.add(vendBody);

  const vendFace = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(1.5, 2.55)), colaFrontMat);
  vendFace.position.set(0, 1.38, 0.585);
  colaGroup.add(vendFace);

  const vendBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.76, 0.22, 1.24)), darkTrim);
  vendBase.position.y = 0.11;
  colaGroup.add(vendBase);

  const vendCanopy = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.78, 0.16, 1.34)), darkTrim);
  vendCanopy.position.set(0, 2.82, 0.06);
  colaGroup.add(vendCanopy);

  staticColliders.push({ type: "obb", x: COLA_POS.x, z: COLA_POS.z, yaw: -Math.PI * 0.5, hx: 0.9, hz: 0.66, maxY: 3.1 });

  // Kickable Bloxy Cola Cans (InstancedMesh pool of 20 dynamic rigid bodies!)
  const MAX_CANS = 20;
  const canGeo = tGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 10));
  const canMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xef233c,
      roughness: 0.22,
      metalness: 0.72,
    }),
  );
  const canInst = new THREE.InstancedMesh(canGeo, canMat, MAX_CANS);
  canInst.castShadow = true;
  canInst.frustumCulled = false;
  root.add(canInst);

  const canBodies = [];
  for (let i = 0; i < MAX_CANS; i++) {
    canBodies.push({
      active: i < 4, // 4 starter cans already lying near the vending machine ready to kick!
      x: COLA_POS.x - 1.35 - (i % 2) * 0.45,
      y: 0.22,
      z: COLA_POS.z - 0.6 + i * 0.38,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: Math.PI * 0.5,
      ry: i * 0.9,
      rz: 0,
      wx: 0,
      wy: 0,
      wz: 0,
      halfH: 0.16,
      radius: 0.26,
      mass: 0.45,
      restitution: 0.58,
      friction: 0.52,
      asleep: false,
    });
  }
  let nextCanSlot = 4;

  function dispenseBloxyCola() {
    const can = canBodies[nextCanSlot % MAX_CANS];
    nextCanSlot++;
    can.active = true;
    can.asleep = false;
    can.x = COLA_POS.x - 0.85;
    can.y = 0.72;
    can.z = COLA_POS.z + (Math.random() - 0.5) * 0.35;
    can.vx = -2.4 - Math.random() * 1.6;
    can.vy = 1.6 + Math.random() * 1.2;
    can.vz = (Math.random() - 0.5) * 1.8;
    can.rx = Math.random() * 3;
    can.ry = Math.random() * 3;
    can.rz = Math.random() * 3;
    can.wx = (Math.random() - 0.5) * 9;
    can.wy = (Math.random() - 0.5) * 9;
    can.wz = (Math.random() - 0.5) * 9;
    sfx.playVendingDispense();
    return "Dispensed Bloxy Cola! Walk or sprint into cans to kick them flying!";
  }

  interactSpots.push({
    id: "bloxy-cola",
    x: COLA_POS.x - 1.2,
    z: COLA_POS.z,
    r: 2.8,
    label: "Dispense Bloxy Cola",
    action: dispenseBloxyCola,
  });

  // Epic Face Giant Stone Monolith (opposite side of North Plaza Avenue)
  const EPIC_POS = { x: -15.6, z: -6.2 };
  const epicGroup = new THREE.Group();
  epicGroup.position.set(EPIC_POS.x, 0, EPIC_POS.z);
  epicGroup.rotation.y = Math.PI * 0.5;
  root.add(epicGroup);

  const graniteMat = tMat(new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.84, metalness: 0.08 }));
  const epicTex = tTex(makeEpicFaceStoneTex(maxAniso));
  const epicFaceMat = tMat(new THREE.MeshStandardMaterial({ map: epicTex, roughness: 0.62, metalness: 0.1 }));

  const epicStep1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.4, 0.45, 2.4)), graniteMat);
  epicStep1.position.y = 0.225;
  epicStep1.castShadow = true;
  epicStep1.receiveShadow = true;
  epicGroup.add(epicStep1);

  const epicStep2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.7, 0.42, 1.9)), graniteMat);
  epicStep2.position.y = 0.66;
  epicStep2.castShadow = true;
  epicGroup.add(epicStep2);

  const epicSlab = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.35, 3.3, 1.15)), graniteMat);
  epicSlab.position.y = 2.52;
  epicSlab.castShadow = true;
  epicSlab.receiveShadow = true;
  epicGroup.add(epicSlab);

  const epicFaceFront = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(2.15, 2.15)), epicFaceMat);
  epicFaceFront.position.set(0, 2.65, 0.59);
  epicGroup.add(epicFaceFront);

  const epicFaceBack = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(2.15, 2.15)), epicFaceMat);
  epicFaceBack.rotation.y = Math.PI;
  epicFaceBack.position.set(0, 2.65, -0.59);
  epicGroup.add(epicFaceBack);

  const epicCap = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.55, 0.34, 1.35)), graniteMat);
  epicCap.position.y = 4.32;
  epicGroup.add(epicCap);

  staticColliders.push({ type: "obb", x: EPIC_POS.x, z: EPIC_POS.z, yaw: Math.PI * 0.5, hx: 1.72, hz: 1.24, maxY: 4.8 });

  // =========================================================================
  // 3) NATURAL DISASTER SURVIVAL — MICRO WEATHER TOWER & GREEN SAFETY ROOF
  // =========================================================================
  const WEATHER_POS = { x: 60, z: 50 };
  const weatherGroup = new THREE.Group();
  weatherGroup.position.set(WEATHER_POS.x, 0, WEATHER_POS.z);
  root.add(weatherGroup);

  const steelMat = tMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 }));
  const safeGreenMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x2fb344,
      emissive: 0x104a1b,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    }),
  );
  const beaconMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xff8800,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );

  // Concrete basepad
  const wPad = new THREE.Mesh(tGeo(new THREE.BoxGeometry(7.2, 0.4, 7.2)), graniteMat);
  wPad.position.y = 0.2;
  wPad.receiveShadow = true;
  weatherGroup.add(wPad);

  // 4 tall corner steel columns + 3 observation platforms
  const colGeo = tGeo(new THREE.BoxGeometry(0.42, 10.6, 0.42));
  for (const [cx, cz] of [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ]) {
    const col = new THREE.Mesh(colGeo, steelMat);
    col.position.set(cx, 5.5, cz);
    col.castShadow = true;
    weatherGroup.add(col);
  }
  const deckGeo = tGeo(new THREE.BoxGeometry(5.6, 0.32, 5.6));
  for (const dy of [3.4, 6.8, 10.2]) {
    const deck = new THREE.Mesh(deckGeo, dy > 9 ? safeGreenMat : steelMat);
    deck.position.y = dy;
    deck.castShadow = true;
    deck.receiveShadow = true;
    weatherGroup.add(deck);
  }
  // Iconic Green Safety Roof Canopy
  const safeRoof = new THREE.Mesh(tGeo(new THREE.ConeGeometry(4.4, 1.85, 4)), safeGreenMat);
  safeRoof.rotation.y = Math.PI * 0.25;
  safeRoof.position.y = 11.45;
  safeRoof.castShadow = true;
  weatherGroup.add(safeRoof);

  // Spinning Weather Anemometer + Beacon on top
  const anemometer = new THREE.Group();
  anemometer.position.set(0, 12.6, 0);
  weatherGroup.add(anemometer);
  const mast = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8)), steelMat);
  anemometer.add(mast);
  const crossArm1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.1, 0.09, 0.09)), steelMat);
  crossArm1.position.y = 0.55;
  const crossArm2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.09, 0.09, 2.1)), steelMat);
  crossArm2.position.y = 0.55;
  anemometer.add(crossArm1, crossArm2);
  const beaconPulseMat = beaconMat.clone();
  const beaconOrb = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.28, 10, 8)), beaconPulseMat);
  beaconOrb.position.y = 0.9;
  anemometer.add(beaconOrb);

  // Tower detail pass: deck railings, ladder, guy wires
  {
    const towerSpan = (a, b, r, mat) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const m = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(r, r, len, 6)), mat);
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      weatherGroup.add(m);
      return m;
    };
    const railMatT = tMat(new THREE.MeshStandardMaterial({ color: 0x868e96, metalness: 0.55, roughness: 0.45 }));
    for (const dy of [3.4, 6.8, 10.2]) {
      for (const s of [-1, 1]) {
        const r1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 0.07, 0.07)), railMatT);
        r1.position.set(0, dy + 0.72, s * 2.75);
        weatherGroup.add(r1);
        const r2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.07, 0.07, 5.6)), railMatT);
        r2.position.set(s * 2.75, dy + 0.72, 0);
        weatherGroup.add(r2);
        const rMid = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 0.05, 0.05)), railMatT);
        rMid.position.set(0, dy + 0.4, s * 2.75);
        weatherGroup.add(rMid);
      }
    }
    for (const lx3 of [-0.32, 0.32]) {
      const rail = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.045, 0.045, 10.0, 6)), railMatT);
      rail.position.set(lx3, 5.4, 2.62);
      weatherGroup.add(rail);
    }
    for (let ry = 0.7; ry < 10.1; ry += 0.55) {
      const rung = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.64, 0.07, 0.07)), railMatT);
      rung.position.set(0, ry, 2.62);
      weatherGroup.add(rung);
    }
    const wireMat = tMat(new THREE.MeshStandardMaterial({ color: 0x495057, metalness: 0.6, roughness: 0.5 }));
    for (const [ax2, az2] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
      towerSpan(
        new THREE.Vector3(ax2, 11.1, az2),
        new THREE.Vector3(ax2 * 2.15, 0.12, az2 * 2.15),
        0.03,
        wireMat,
      );
      const anchor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.5, 0.3, 0.5)), wireMat);
      anchor.position.set(ax2 * 2.15, 0.15, az2 * 2.15);
      weatherGroup.add(anchor);
    }
  }

  staticColliders.push({ type: "obb", x: WEATHER_POS.x, z: WEATHER_POS.z, yaw: 0, hx: 3.1, hz: 3.1, maxY: 12.5 });

  // =========================================================================
  // 4) WORK AT A PIZZA PLACE — MICRO PIZZERIA + DELIVERY MOPED + PIZZA BOX STACKS
  // =========================================================================
  const PIZZA_POS = { x: 24.8, z: 5.2 };
  const pizzaGroup = new THREE.Group();
  pizzaGroup.position.set(PIZZA_POS.x, 0, PIZZA_POS.z);
  pizzaGroup.rotation.y = -Math.PI * 0.5;
  root.add(pizzaGroup);

  const pWallWhite = tMat(new THREE.MeshStandardMaterial({ color: 0xf7f3eb, roughness: 0.65 }));
  const pRed = tMat(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.36 }));
  const pOvenGlow = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: 0xff6b00,
      emissiveIntensity: 0.95,
      roughness: 0.3,
    }),
  );

  // Micro Red & White Pizzeria Kiosk
  const kioskBody = new THREE.Mesh(tGeo(new THREE.BoxGeometry(4.4, 3.1, 3.2)), pWallWhite);
  kioskBody.position.y = 1.55;
  kioskBody.castShadow = true;
  kioskBody.receiveShadow = true;
  pizzaGroup.add(kioskBody);

  const kioskRoof = new THREE.Mesh(tGeo(new THREE.BoxGeometry(4.8, 0.38, 3.6)), pRed);
  kioskRoof.position.y = 3.25;
  kioskRoof.castShadow = true;
  pizzaGroup.add(kioskRoof);

  // Red & White Striped Awning over counter
  for (let s = 0; s < 6; s++) {
    const stripe = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.72, 0.14, 1.05)), s % 2 === 0 ? pRed : pWallWhite);
    stripe.position.set(-1.8 + s * 0.72, 2.38, 2.02);
    stripe.rotation.x = 0.25;
    pizzaGroup.add(stripe);
  }

  // Counter & Glowing Brick Oven Window
  const counter = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.2, 1.0, 0.6)), pRed);
  counter.position.set(0, 0.5, 1.75);
  pizzaGroup.add(counter);

  const ovenWindow = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.6, 1.15, 0.12)), pOvenGlow);
  ovenWindow.position.set(0, 1.62, 1.62);
  pizzaGroup.add(ovenWindow);

  const pizzaSignTex = tTex(makePizzaSignTex(maxAniso));
  const pizzaSign = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(3.8, 1.05, 0.18)),
    tMat(
      new THREE.MeshStandardMaterial({
        map: pizzaSignTex,
        emissiveMap: pizzaSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.28,
        roughness: 0.3,
      }),
    ),
  );
  pizzaSign.position.set(0, 4.02, 1.48);
  pizzaGroup.add(pizzaSign);

  staticColliders.push({ type: "obb", x: PIZZA_POS.x, z: PIZZA_POS.z, yaw: -Math.PI * 0.5, hx: 2.35, hz: 1.95, maxY: 4.5 });

  // Classic Red Pizza Delivery Moped parked right outside!
  const moped = new THREE.Group();
  moped.position.set(-2.95, 0, 2.25);
  moped.rotation.y = 0.35;
  pizzaGroup.add(moped);
  const wheelGeo = tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12));
  wheelGeo.rotateZ(Math.PI * 0.5);
  const tireMat = tMat(new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.82 }));
  const mfWheel = new THREE.Mesh(wheelGeo, tireMat);
  mfWheel.position.set(0, 0.32, 0.68);
  const mrWheel = new THREE.Mesh(wheelGeo, tireMat);
  mrWheel.position.set(0, 0.32, -0.68);
  const mFrame = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.46, 0.42, 1.45)), pRed);
  mFrame.position.set(0, 0.56, 0);
  mFrame.castShadow = true;
  const mSeat = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.44, 0.16, 0.65)), tireMat);
  mSeat.position.set(0, 0.85, -0.08);
  const mStem = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.82, 8)), steelMat);
  mStem.position.set(0, 0.96, 0.55);
  const mBars = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.76, 0.08, 0.08)), steelMat);
  mBars.position.set(0, 1.32, 0.55);
  const mHeadlight = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.24, 0.2, 0.16)), beaconMat);
  mHeadlight.position.set(0, 1.05, 0.68);
  const mPizzaBox = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.68, 0.56, 0.68)), pRed);
  mPizzaBox.position.set(0, 1.06, -0.72);
  mPizzaBox.castShadow = true;
  moped.add(mfWheel, mrWheel, mFrame, mSeat, mStem, mBars, mHeadlight, mPizzaBox);

  // 16 Scatterable Physical Pizza Boxes stacked beside the Pizzeria (InstancedMesh!)
  const pBoxTex = tTex(makePizzaBoxTex(maxAniso));
  const pBoxGeo = tGeo(new THREE.BoxGeometry(0.76, 0.16, 0.76));
  const pBoxMat = tMat(new THREE.MeshStandardMaterial({ map: pBoxTex, roughness: 0.62 }));
  const pizzaBodies = [];
  const pStackCenters = [
    { x: PIZZA_POS.x - 2.4, z: PIZZA_POS.z + 1.55 },
    { x: PIZZA_POS.x - 2.4, z: PIZZA_POS.z + 2.55 },
  ];
  for (let s = 0; s < pStackCenters.length; s++) {
    const sc = pStackCenters[s];
    for (let k = 0; k < 8; k++) {
      const py = 0.08 + k * 0.162;
      pizzaBodies.push({
        homeX: sc.x,
        homeY: py,
        homeZ: sc.z,
        x: sc.x,
        y: py,
        z: sc.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: (k * 0.15) % 0.6,
        rz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
        halfH: 0.08,
        radius: 0.44,
        mass: 0.75,
        restitution: 0.3,
        friction: 0.68,
        asleep: true,
        stackIdx: s,
      });
    }
  }
  const pizzaInst = new THREE.InstancedMesh(pBoxGeo, pBoxMat, pizzaBodies.length);
  pizzaInst.castShadow = true;
  pizzaInst.receiveShadow = true;
  pizzaInst.frustumCulled = false;
  root.add(pizzaInst);

  // =========================================================================
  // 5) BROOKHAVEN HIGH-SPEED BLOCKY SPORTS CAR & FLASHING POLICE CRUISER
  // =========================================================================
  const roadCurve = buildRoadLoopPoints(19.0, 4.0, 8);
  const roadLen = roadCurve.getLength();

  function buildBrookhavenVehicle(kind) {
    const g = new THREE.Group();
    const isPolice = kind === "police";
    const isTaxi = kind === "taxi";
    const isPickup = kind === "pickup";
    const SPORTS_COLORS = [0xe62129, 0x1971c2, 0x2f9e44, 0xf08c00, 0x862e9c, 0x212529];
    const PICKUP_COLORS = [0x2f9e44, 0x1971c2, 0xe8590c, 0x868e96, 0x495057];
    const bodyCol = isPolice
      ? 0x161922
      : isTaxi
        ? 0xf7b500
        : isPickup
          ? PICKUP_COLORS[(Math.random() * PICKUP_COLORS.length) | 0]
          : SPORTS_COLORS[(Math.random() * SPORTS_COLORS.length) | 0];
    const bodyMat = tMat(new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.22, metalness: 0.48 }));
    const accentMat = tMat(
      new THREE.MeshStandardMaterial({
        color: isPolice ? 0xf8fafc : 0x181c26,
        roughness: 0.28,
        metalness: 0.3,
      }),
    );
    const glassMat = tMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.65, transparent: true, opacity: 0.76 }),
    );
    const headLightMat = tMat(
      new THREE.MeshStandardMaterial({ color: 0xfff8d6, emissive: 0xffe484, emissiveIntensity: 1.35 }),
    );
    const tailLightMat = tMat(
      new THREE.MeshStandardMaterial({ color: 0xff2a3b, emissive: 0xff1e2d, emissiveIntensity: 1.2 }),
    );

    // Lower chassis
    const chassis = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.15, 0.74, 4.5)), bodyMat);
    chassis.position.y = 0.66;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    // White police doors / carbon hood stripe
    if (isPolice) {
      const doors = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.2, 0.68, 2.05)), accentMat);
      doors.position.set(0, 0.68, -0.05);
      g.add(doors);
      const bumper = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.75, 0.36, 0.25)), steelMat);
      bumper.position.set(0, 0.58, 2.34);
      g.add(bumper);
    } else if (kind === "sports" || isTaxi) {
      const stripe = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.62, 0.08, 4.46)), accentMat);
      stripe.position.set(0, 1.04, 0);
      g.add(stripe);
      if (kind === "sports") {
        // Rear GT Wing Spoiler!
        const wing = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.24, 0.1, 0.45)), accentMat);
        wing.position.set(0, 1.38, -2.02);
        const strutL = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.1, 0.38, 0.2)), accentMat);
        strutL.position.set(-0.75, 1.18, -2.0);
        const strutR = strutL.clone();
        strutR.position.x = 0.75;
        g.add(wing, strutL, strutR);
      }
    }

    // Cabin canopy + windshield
    const cabin = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.86, 0.66, isPolice ? 2.15 : 1.92)), isPolice ? accentMat : bodyMat);
    cabin.position.set(0, 1.32, isPolice ? -0.1 : -0.22);
    cabin.castShadow = true;
    g.add(cabin);

    const windF = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.74, 0.54, 0.14)), glassMat);
    windF.position.set(0, 1.32, isPolice ? 0.98 : 0.76);
    windF.rotation.x = -0.22;
    g.add(windF);

    const windS = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.9, 0.48, isPolice ? 1.75 : 1.45)), glassMat);
    windS.position.set(0, 1.32, isPolice ? -0.1 : -0.22);
    g.add(windS);

    // Headlights & Taillights
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.42, 0.22, 0.1)), headLightMat);
      hl.position.set(sx, 0.74, 2.26);
      g.add(hl);
      const tl = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.48, 0.2, 0.1)), tailLightMat);
      tl.position.set(sx, 0.76, -2.26);
      g.add(tl);
    }

    // 4 Wheels
    const wheels = [];
    const wGeo = tGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12));
    wGeo.rotateZ(Math.PI * 0.5);
    const rimGeo = tGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 8));
    rimGeo.rotateZ(Math.PI * 0.5);
    for (const [wx, wz] of [
      [-1.08, 1.38],
      [1.08, 1.38],
      [-1.08, -1.38],
      [1.08, -1.38],
    ]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.42, wz);
      wg.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rimGeo, steelMat));
      g.add(wg);
      wheels.push(wg);
    }

    // Flashing Red & Blue Police Lightbar (zero extra PointLights!)
    let redBarMat = null;
    let blueBarMat = null;
    if (isPolice) {
      redBarMat = tMat(new THREE.MeshStandardMaterial({ color: 0xff1e2d, emissive: 0xff1e2d, emissiveIntensity: 2.0 }));
      blueBarMat = tMat(new THREE.MeshStandardMaterial({ color: 0x0088ff, emissive: 0x0088ff, emissiveIntensity: 2.0 }));
      const barBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.38, 0.1, 0.34)), darkTrim);
      barBase.position.set(0, 1.7, 0.05);
      const redDom = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.58, 0.2, 0.3)), redBarMat);
      redDom.position.set(-0.34, 1.82, 0.05);
      const blueDom = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.58, 0.2, 0.3)), blueBarMat);
      blueDom.position.set(0.34, 1.82, 0.05);
      g.add(barBase, redDom, blueDom);
    }

    // Taxi roof sign + checker band
    if (isTaxi) {
      const signMat = tMat(new THREE.MeshStandardMaterial({ color: 0xfff3bf, emissive: 0xffe9a8, emissiveIntensity: 0.9 }));
      const sign = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.72, 0.26, 0.3)), signMat);
      sign.position.set(0, 1.82, -0.22);
      sign.castShadow = true;
      g.add(sign);
      const checkerMat = tMat(new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 }));
      for (let ci = 0; ci < 6; ci++) {
        for (const sx of [-1.09, 1.09]) {
          const sq = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.05, 0.2, 0.34)), checkerMat);
          sq.position.set(sx, 0.92, -1.5 + ci * 0.62);
          g.add(sq);
        }
      }
    }

    // Pickup truck open cargo bed with crates
    if (isPickup) {
      const bedFloor = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.92, 0.12, 1.72)), darkTrim);
      bedFloor.position.set(0, 1.04, -1.42);
      g.add(bedFloor);
      for (const sx of [-0.97, 0.97]) {
        const wall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.52, 1.72)), bodyMat);
        wall.position.set(sx, 1.32, -1.42);
        wall.castShadow = true;
        g.add(wall);
      }
      const tailgate = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.0, 0.52, 0.08)), bodyMat);
      tailgate.position.set(0, 1.32, -2.28);
      tailgate.castShadow = true;
      g.add(tailgate);
      const headWall = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.0, 0.52, 0.08)), bodyMat);
      headWall.position.set(0, 1.32, -0.58);
      g.add(headWall);
      const crateMat = tMat(new THREE.MeshStandardMaterial({ color: 0xd9a45b, roughness: 0.85 }));
      const crate1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.92, 0.62, 0.92)), crateMat);
      crate1.position.set(-0.42, 1.42, -1.62);
      crate1.rotation.y = 0.18;
      crate1.castShadow = true;
      const crate2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.66, 0.5, 0.66)), crateMat);
      crate2.position.set(0.48, 1.36, -1.18);
      crate2.rotation.y = -0.3;
      crate2.castShadow = true;
      g.add(crate1, crate2);
    }

    root.add(g);
    return {
      kind,
      name: isPolice
        ? "Brookhaven Police Cruiser"
        : isTaxi
          ? "Brookhaven Taxi Cab"
          : isPickup
            ? "Brookhaven Pickup Truck"
            : "Brookhaven Turbo Sports Car",
      group: g,
      wheels,
      redBarMat,
      blueBarMat,
      u: isPolice ? 0.18 : isTaxi ? 0.42 : isPickup ? 0.86 : 0.68,
      speed: isPolice ? 12.6 : isTaxi ? 10.4 : isPickup ? 11.6 : 14.4,
      mass: isPolice ? 1780 : 1460,
      restitution: 0.56,
      hw: 1.15,
      hl: 2.34,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
    };
  }

  const brookhavenVehicles = [
    buildBrookhavenVehicle("police"),
    buildBrookhavenVehicle("sports"),
    buildBrookhavenVehicle("taxi"),
    buildBrookhavenVehicle("pickup"),
  ];
  const _ptA = new THREE.Vector3();
  const _ptB = new THREE.Vector3();

  // Initialize vehicle positions cleanly
  for (const v of brookhavenVehicles) {
    roadCurve.getPointAt(v.u, _ptA);
    roadCurve.getPointAt((v.u + 0.004) % 1, _ptB);
    v.x = _ptA.x;
    v.z = _ptA.z;
    v.yaw = Math.atan2(_ptB.x - _ptA.x, _ptB.z - _ptA.z);
    v.group.position.set(v.x, 0, v.z);
    v.group.rotation.y = v.yaw;
  }

  // Random parked cars along the ring road (static set dressing, fresh liveries each load)
  const parkedKinds = ["taxi", "pickup", "sports", "pickup", "sports"];
  parkedKinds.forEach((kind, i) => {
    const pv = buildBrookhavenVehicle(kind);
    const u = [0.06, 0.31, 0.53, 0.74, 0.93][i];
    roadCurve.getPointAt(u, _ptA);
    roadCurve.getPointAt((u + 0.004) % 1, _ptB);
    const tdx = _ptB.x - _ptA.x;
    const tdz = _ptB.z - _ptA.z;
    const tl = Math.hypot(tdx, tdz) || 1;
    const side = i % 2 === 0 ? 1 : -1;
    pv.x = _ptA.x + (-tdz / tl) * 3.6 * side;
    pv.z = _ptA.z + (tdx / tl) * 3.6 * side;
    pv.group.position.set(pv.x, getGroundHeight(pv.x, pv.z), pv.z);
    pv.group.rotation.y = Math.atan2(tdx, tdz) + (Math.random() - 0.5) * 0.1;
  });

  // =========================================================================
  // 6) CLASSIC ROBLOX NOOB NPCs (Yellow Skin, Blue Torso, Green Pants)
  //    Full sprint knockdown + tumble + slide + smooth get-up & dust-off!
  // =========================================================================
  const noobWaypoints = [
    [
      [5.5, -4.5],
      [13.5, -4.5],
      [13.5, 13.5],
      [5.5, 13.5],
    ],
    [
      [-6.5, -4.5],
      [-13.5, -4.5],
      [-13.5, 13.5],
      [-6.5, 13.5],
    ],
    [
      [-12.0, -14.5],
      [12.0, -14.5],
      [12.0, -7.5],
      [-12.0, -7.5],
    ],
    [
      [18.5, 12.0],
      [26.5, 12.0],
      [26.5, -4.0],
      [18.5, -4.0],
    ],
    [
      [-4.0, 14.5],
      [6.0, 14.5],
      [6.0, 6.5],
      [-4.0, 6.5],
    ],
    // East shops stroll (toward BloxMart / BloxBank)
    [
      [30.0, -16.0],
      [44.0, -8.0],
      [46.0, 8.0],
      [32.0, 14.0],
    ],
    // South school loop (High School / BloxArcade)
    [
      [-26.0, 34.0],
      [-6.0, 38.0],
      [-4.0, 26.0],
      [-24.0, 24.0],
    ],
    // Vice Blox Beach promenade
    [
      [52.0, 30.0],
      [68.0, 40.0],
      [80.0, 34.0],
      [64.0, 22.0],
    ],
    // West homes loop (Happy Home suburb / Pizza Diner)
    [
      [-44.0, -24.0],
      [-58.0, -14.0],
      [-52.0, -2.0],
      [-40.0, -8.0],
    ],
    // North skate park rounds
    [
      [-14.0, -52.0],
      [14.0, -54.0],
      [16.0, -66.0],
      [-12.0, -68.0],
    ],
  ];

  const noobNpcs = noobWaypoints.map((pts, i) => {
    const rig = buildCharacterAvatarRig({
      name: i === 0 ? "Classic Noob" : `Noob #${i + 1}`,
      skin: "#f5cd30",
      hairStyle: "none",
      hairColor: "#242024",
      hatStyle: "none",
      hatColor: "#f5cd30",
      eyeStyle: i % 2 === 0 ? "classic" : "happy",
      accessory: "none",
      accessoryColor: "#0d69ac",
      topStyle: "tee",
      topColor: "#0d69ac",
      bottomStyle: "jeans",
      bottomColor: "#4b974b",
      shoeColor: "#4b974b",
    });
    const [sx, sz] = pts[0];
    rig.root.position.set(sx, 0, sz);
    root.add(rig.root);
    return {
      id: `classic-noob-${i}`,
      name: i === 0 ? "Classic Noob" : `Noob #${i + 1}`,
      rig,
      waypoints: pts,
      wpIdx: 1,
      x: sx,
      y: 0,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      spinX: 0,
      spinZ: 0,
      mass: 66,
      restitution: 0.34,
      state: "patrol", // "patrol" | "knocked" | "getup"
      stateTimer: 0,
      hitCooldown: 0,
      phase: i * 1.4,
      speed: 1.7 + (((i * 37) % 10) / 10) * 1.15,
      pauseT: 0,
    };
  });

  function knockNoobNpc(n, ix, iy, iz, spinMul = 1.0) {
    n.state = "knocked";
    n.stateTimer = 2.8 + Math.random() * 0.9;
    n.hitCooldown = 0.85;
    n.vx = ix;
    n.vy = Math.max(2.6, iy);
    n.vz = iz;
    n.spinX = (6.5 + Math.random() * 4.5) * spinMul * (Math.random() > 0.5 ? 1 : -1);
    n.spinZ = (4.5 + Math.random() * 4.5) * spinMul * (Math.random() > 0.5 ? 1 : -1);
    sfx.playOofImpact(false);
  }

  // =========================================================================
  // DYNAMIC RIGID-BODY PHYSICS STEP (Blocks, Bloxy Cola Cans, Pizza Boxes)
  // Real Gravity g = -9.81 m/s^2 + Restitution + Air Drag + Ground Friction
  // =========================================================================
  function stepDynamicBody(b, dt, isCan = false) {
    if (b.asleep) return;
    // Gravity & mild air resistance
    b.vy += GRAVITY * dt;
    const airDrag = Math.exp(-dt * 0.45);
    b.vx *= airDrag;
    b.vz *= airDrag;

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.rx += b.wx * dt;
    b.ry += b.wy * dt;
    b.rz += b.wz * dt;

    const gY = getGroundHeight(b.x, b.z) + b.halfH;
    if (b.y <= gY) {
      b.y = gY;
      if (b.vy < -1.15) {
        b.vy = -b.vy * b.restitution;
        if (isCan) sfx.playCanClink(Math.min(1, Math.abs(b.vy) * 0.14));
        else sfx.playPlasticClack(Math.min(1, Math.abs(b.vy) * 0.12));
        // Bounce induces tumble torque
        b.wx *= 0.72;
        b.wy *= 0.72;
        b.wz *= 0.72;
      } else {
        b.vy = 0;
      }
      // Coulomb-like ground friction deceleration
      const fric = Math.exp(-dt * (4.2 + b.friction * 5.2));
      b.vx *= fric;
      b.vz *= fric;
      b.wx *= fric;
      b.wy *= fric;
      b.wz *= fric;

      const linSpd = Math.hypot(b.vx, b.vz);
      const angSpd = Math.hypot(b.wx, b.wy, b.wz);
      if (linSpd < 0.08 && Math.abs(b.vy) < 0.05 && angSpd < 0.12) {
        b.vx = b.vy = b.vz = 0;
        b.wx = b.wy = b.wz = 0;
        if (!isCan) b.asleep = true;
      }
    }
  }

  function impulseDynamicBody(b, hitVx, hitVz, hitMass, extraUp = 2.4, isCan = false) {
    const relSpd = Math.hypot(hitVx - b.vx, hitVz - b.vz);
    const dirX = relSpd > 0.05 ? (hitVx - b.vx) / relSpd : Math.random() - 0.5;
    const dirZ = relSpd > 0.05 ? (hitVz - b.vz) / relSpd : Math.random() - 0.5;
    const massFactor = (2 * hitMass) / (hitMass + b.mass);
    const pushSpd = Math.min(18, Math.max(2.6, relSpd * (0.65 + b.restitution * 0.5) * Math.min(1.6, massFactor)));
    b.asleep = false;
    b.vx = dirX * pushSpd + (Math.random() - 0.5) * 2.2;
    b.vz = dirZ * pushSpd + (Math.random() - 0.5) * 2.2;
    b.vy = Math.min(10.5, extraUp + pushSpd * 0.34 + Math.random() * 1.4);
    b.wx = (Math.random() - 0.5) * (5.5 + pushSpd * 0.9);
    b.wy = (Math.random() - 0.5) * (5.5 + pushSpd * 0.9);
    b.wz = (Math.random() - 0.5) * (5.5 + pushSpd * 0.9);
    if (isCan) sfx.playCanClink(Math.min(1, pushSpd * 0.1));
    else sfx.playPlasticClack(Math.min(1, pushSpd * 0.1));
  }

  function wakeTowerAbove(towerIdx, hitLayer) {
    for (const other of blockBodies) {
      if (other.towerIdx === towerIdx && other.layer >= hitLayer && other.asleep) {
        other.asleep = false;
        other.vx += (Math.random() - 0.5) * 1.6;
        other.vz += (Math.random() - 0.5) * 1.6;
        other.vy += 0.45 + Math.random() * 0.8;
        other.wx = (Math.random() - 0.5) * 3.5;
        other.wz = (Math.random() - 0.5) * 3.5;
      }
    }
  }

  // Sync InstancedMesh matrices
  function syncInstancedBodies(bodies, inst, checkActive = false) {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (checkActive && !b.active) {
        _dummy.position.set(0, -120, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      _dummy.position.set(b.x, b.y, b.z);
      _euler.set(b.rx, b.ry, b.rz);
      _quat.setFromEuler(_euler);
      _dummy.quaternion.copy(_quat);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  // Initial matrix fill
  syncInstancedBodies(blockBodies, blockInst, false);
  syncInstancedBodies(canBodies, canInst, true);
  syncInstancedBodies(pizzaBodies, pizzaInst, false);

  // =========================================================================
  // MAIN UPDATE LOOP (60 FPS Optimized)
  // =========================================================================
  function update(dt, t, playerInfo = null, callbacks = {}) {
    // 1. Advance Brookhaven High-Speed Sports Car & Flashing Police Cruiser
    for (const v of brookhavenVehicles) {
      if (v.destroyedTimer > 0) {
        v.destroyedTimer = Math.max(0, v.destroyedTimer - dt);
        v.vx = 0;
        v.vz = 0;
        v.chaseTarget = null;
        if (v.group.visible) v.group.visible = false;
        if (v.destroyedTimer <= 0) {
          v.group.visible = true;
          v._hp = 80;
        }
        continue;
      }
      if (v.playerDriven) {
        if (v.redBarMat && v.blueBarMat) {
          const flash = Math.sin(t * 16.0) > 0;
          v.redBarMat.emissiveIntensity = flash ? 2.6 : 0.15;
          v.blueBarMat.emissiveIntensity = flash ? 0.15 : 2.6;
        }
        continue;
      }
      const prevX = v.x;
      const prevZ = v.z;
      if (v.chaseTarget && v.kind === "police") {
        const dx = v.chaseTarget.x - v.x;
        const dz = v.chaseTarget.z - v.z;
        const dist = Math.hypot(dx, dz);
        const chaseSpd = Math.min(20, (v.speed || 12.6) * (v.chaseTarget.speedMult || 1.15));
        if (dist > 3.2) {
          const desiredYaw = Math.atan2(dx, dz);
          let dy = desiredYaw - v.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          v.yaw += Math.max(-dt * 2.8, Math.min(dt * 2.8, dy * Math.min(1, dt * 4.5)));
          const step = Math.min(dist - 2.4, chaseSpd * dt);
          const nx = v.x + Math.sin(v.yaw) * step;
          const nz = v.z + Math.cos(v.yaw) * step;
          const [rx, rz] = resolveStaticColliders(nx, nz, 0, 1.15);
          v.x = Math.max(-105, Math.min(105, rx));
          v.z = Math.max(-105, Math.min(105, rz));
        }
        v.vx = (v.x - prevX) / Math.max(0.001, dt);
        v.vz = (v.z - prevZ) / Math.max(0.001, dt);
        const gy = getGroundHeight(v.x, v.z);
        v.group.position.set(v.x, gy, v.z);
        v.group.rotation.y = v.yaw;
        for (const w of v.wheels) {
          w.rotation.x += chaseSpd * dt * 2.4;
        }
        if (v.redBarMat && v.blueBarMat) {
          const flash = Math.sin(t * 22.0) > 0;
          v.redBarMat.emissiveIntensity = flash ? 3.2 : 0.1;
          v.blueBarMat.emissiveIntensity = flash ? 0.1 : 3.2;
        }
        continue;
      }
      if (v.parked) {
        // Summoned by the valet or left parked by the player: stay put
        // instead of snapping back onto the traffic route curve.
        v.vx = 0;
        v.vz = 0;
        const gy = getGroundHeight(v.x, v.z);
        v.group.position.set(v.x, gy, v.z);
        v.group.rotation.y = v.yaw;
        continue;
      }
      v.u = (v.u + (v.speed * dt) / roadLen) % 1;
      roadCurve.getPointAt(v.u, _ptA);
      roadCurve.getPointAt((v.u + 0.004) % 1, _ptB);
      v.x = _ptA.x;
      v.z = _ptA.z;
      v.vx = (v.x - prevX) / Math.max(0.001, dt);
      v.vz = (v.z - prevZ) / Math.max(0.001, dt);
      v.yaw = Math.atan2(_ptB.x - _ptA.x, _ptB.z - _ptA.z);
      const gy = getGroundHeight(v.x, v.z);
      v.group.position.set(v.x, gy, v.z);
      v.group.rotation.y = v.yaw;
      for (const w of v.wheels) {
        w.rotation.x += v.speed * dt * 2.4;
      }
      if (v.redBarMat && v.blueBarMat) {
        const flash = Math.sin(t * 16.0) > 0;
        v.redBarMat.emissiveIntensity = flash ? 2.6 : 0.15;
        v.blueBarMat.emissiveIntensity = flash ? 0.15 : 2.6;
      }
    }

    // 2. Spin NDS Weather Tower Anemometer
    anemometer.rotation.y = t * 2.8;
    beaconPulseMat.emissiveIntensity = 0.7 + Math.max(0, Math.sin(t * 3.2)) * 1.9;

    // 3. Step Classic Noob NPCs (patrol + momentum knockdown + tumble/slide + get-up!)
    for (const n of noobNpcs) {
      if (n.hitCooldown > 0) n.hitCooldown = Math.max(0, n.hitCooldown - dt);

      // Check collision with Brookhaven cars!
      if (n.state === "patrol" && n.hitCooldown <= 0) {
        for (const v of brookhavenVehicles) {
          if (v.destroyedTimer > 0) continue;
          const hit = pushOutOBB(n.x, n.z, 0.5, v.x, v.z, v.yaw, v.hw, v.hl);
          if (hit) {
            n.x = hit[0];
            n.z = hit[1];
            knockNoobNpc(n, v.vx * 1.15, 7.2, v.vz * 1.15, 1.45);
            break;
          }
        }
      }

      // Check sprint impact from player!
      if (playerInfo && playerInfo.active && n.hitCooldown <= 0) {
        const dx = n.x - playerInfo.x;
        const dz = n.z - playerInfo.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.05 && Math.abs(playerInfo.feetY - n.y) < 1.8) {
          const pSpeed = Math.hypot(playerInfo.vx, playerInfo.vz);
          if (n.state === "patrol" && (playerInfo.sprinting || pSpeed > 5.0)) {
            const nx = dist > 0.01 ? dx / dist : Math.sin(playerInfo.yaw);
            const nz = dist > 0.01 ? dz / dist : Math.cos(playerInfo.yaw);
            const launch = Math.max(6.2, pSpeed * 1.28);
            knockNoobNpc(n, nx * launch + playerInfo.vx * 0.35, 3.8 + pSpeed * 0.25, nz * launch + playerInfo.vz * 0.35, 1.0);
            callbacks.onPhysicsEvent?.(`Knocked down ${n.name}!`);
          }
        }
      }

      if (n.state === "knocked") {
        n.vy += GRAVITY * dt;
        const drag = Math.exp(-dt * 0.35);
        n.vx *= drag;
        n.vz *= drag;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.z += n.vz * dt;
        n.pitch += n.spinX * dt;
        n.roll += n.spinZ * dt;

        const gy = getGroundHeight(n.x, n.z);
        if (n.y <= gy) {
          n.y = gy;
          if (n.vy < -1.4) {
            n.vy = -n.vy * n.restitution;
            sfx.playPlasticClack(0.5);
          } else {
            n.vy = 0;
          }
          const fric = Math.exp(-dt * 4.8);
          n.vx *= fric;
          n.vz *= fric;
          n.spinX *= fric;
          n.spinZ *= fric;
          // Settle flat on back/front when sliding slows
          if (Math.hypot(n.vx, n.vz) < 0.7) {
            n.pitch += (Math.PI * 0.48 - n.pitch) * (1 - Math.exp(-dt * 6));
            n.roll += (0 - n.roll) * (1 - Math.exp(-dt * 6));
          }
        }

        n.stateTimer -= dt;
        if (n.stateTimer <= 0 && n.y <= gy + 0.06 && Math.hypot(n.vx, n.vz) < 0.4) {
          n.state = "getup";
          n.stateTimer = 1.25;
        }

        n.rig.root.position.set(n.x, n.y + 0.32 * Math.abs(Math.sin(n.pitch)), n.z);
        n.rig.root.rotation.set(n.pitch, n.yaw, n.roll);
        n.rig.applyPose({ dt, t, yaw: n.yaw - Math.PI, speed: 0, anim: "tumble", isFirstPerson: false });
        // Re-apply tumble pitch/roll after applyPose sets root.rotation.y
        n.rig.root.rotation.set(n.pitch, n.yaw, n.roll);
      } else if (n.state === "getup") {
        n.stateTimer -= dt;
        const damp = 1 - Math.exp(-dt * 7.5);
        n.pitch += (0 - n.pitch) * damp;
        n.roll += (0 - n.roll) * damp;
        const gy = getGroundHeight(n.x, n.z);
        n.y = gy;
        n.rig.root.position.set(n.x, gy, n.z);
        n.rig.applyPose({ dt, t, yaw: n.yaw - Math.PI, speed: 0, anim: "getup", isFirstPerson: false });
        n.rig.root.rotation.set(n.pitch, n.yaw, n.roll);
        if (n.stateTimer <= 0) {
          n.state = "patrol";
          n.pitch = 0;
          n.roll = 0;
        }
      } else {
        // Cheerful sidewalk patrol (per-noob speed + occasional hang-out pause)
        let moveSpeed = 0;
        if (n.pauseT > 0) {
          n.pauseT -= dt;
        } else {
          const wp = n.waypoints[n.wpIdx % n.waypoints.length];
          const dx = wp[0] - n.x;
          const dz = wp[1] - n.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.7) {
            n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
            if (Math.random() < 0.28) n.pauseT = 0.8 + Math.random() * 1.8;
          } else {
            const spd = n.speed || 2.15;
            n.x += (dx / d) * spd * dt;
            n.z += (dz / d) * spd * dt;
            n.yaw = Math.atan2(dx, dz);
            moveSpeed = spd;
          }
        }
        const gy = getGroundHeight(n.x, n.z);
        n.y = gy;
        n.rig.root.position.set(n.x, gy, n.z);
        n.rig.applyPose({ dt, t: t + n.phase, yaw: n.yaw - Math.PI, speed: moveSpeed > 0 ? 2.3 : 0, anim: "walk", isFirstPerson: false });
        n.rig.root.rotation.set(0, n.yaw, 0);
      }
    }

    // 4. Collide Player & Vehicles with Dynamic Rigid Bodies (Stud Blocks, Bloxy Cola Cans, Pizza Boxes)
    let blocksDirty = false;
    let cansDirty = false;
    let pizzaDirty = false;

    const pActive = Boolean(playerInfo && playerInfo.active);
    const pSpd = pActive ? Math.hypot(playerInfo.vx, playerInfo.vz) : 0;

    for (let i = 0; i < blockBodies.length; i++) {
      const b = blockBodies[i];
      if (pActive && Math.abs(playerInfo.feetY + 0.9 - b.y) < 1.15) {
        const d = Math.hypot(playerInfo.x - b.x, playerInfo.z - b.z);
        if (d < b.radius + 0.45 && pSpd > 0.65) {
          impulseDynamicBody(b, playerInfo.vx * 1.15, playerInfo.vz * 1.15, 70, 2.2 + pSpd * 0.22, false);
          wakeTowerAbove(b.towerIdx, b.layer);
        }
      }
      if (!b.asleep) {
        stepDynamicBody(b, dt, false);
        blocksDirty = true;
      }
    }

    for (let i = 0; i < canBodies.length; i++) {
      const c = canBodies[i];
      if (!c.active) continue;
      if (pActive && Math.abs(playerInfo.feetY + 0.4 - c.y) < 0.95) {
        const d = Math.hypot(playerInfo.x - c.x, playerInfo.z - c.z);
        if (d < c.radius + 0.55 && pSpd > 0.4) {
          impulseDynamicBody(c, playerInfo.vx * 1.45, playerInfo.vz * 1.45, 70, 2.6 + pSpd * 0.35, true);
        }
      }
      for (const v of brookhavenVehicles) {
        const d = Math.hypot(v.x - c.x, v.z - c.z);
        if (d < 2.2) {
          impulseDynamicBody(c, v.vx * 1.25, v.vz * 1.25, v.mass, 4.5, true);
        }
      }
      stepDynamicBody(c, dt, true);
      cansDirty = true;
    }

    for (let i = 0; i < pizzaBodies.length; i++) {
      const p = pizzaBodies[i];
      if (pActive && Math.abs(playerInfo.feetY + 0.8 - p.y) < 1.1) {
        const d = Math.hypot(playerInfo.x - p.x, playerInfo.z - p.z);
        if (d < p.radius + 0.5 && pSpd > 0.55) {
          impulseDynamicBody(p, playerInfo.vx * 1.3, playerInfo.vz * 1.3, 70, 2.8 + pSpd * 0.25, false);
          // Wake entire pizza box stack on collision!
          for (const sib of pizzaBodies) {
            if (sib.stackIdx === p.stackIdx && sib.asleep) {
              sib.asleep = false;
              sib.vx = playerInfo.vx * (0.45 + Math.random() * 0.65);
              sib.vz = playerInfo.vz * (0.45 + Math.random() * 0.65);
              sib.vy = 1.6 + Math.random() * 2.4;
              sib.wx = (Math.random() - 0.5) * 8;
              sib.wz = (Math.random() - 0.5) * 8;
            }
          }
        }
      }
      if (!p.asleep) {
        stepDynamicBody(p, dt, false);
        pizzaDirty = true;
      }
    }

    if (blocksDirty) syncInstancedBodies(blockBodies, blockInst, false);
    if (cansDirty) syncInstancedBodies(canBodies, canInst, true);
    if (pizzaDirty) syncInstancedBodies(pizzaBodies, pizzaInst, false);
  }

  // Zero-Clipping Static Collider Resolution for Player & NPCs
  function resolveStaticColliders(rawX, rawZ, feetY = 0, radius = 0.36) {
    let x = rawX;
    let z = rawZ;
    for (const c of staticColliders) {
      if (feetY > c.maxY) continue;
      if (c.type === "obb") {
        const pushed = pushOutOBB(x, z, radius, c.x, c.z, c.yaw, c.hx, c.hz);
        if (pushed) {
          x = pushed[0];
          z = pushed[1];
        }
      } else if (c.type === "cyl") {
        const dx = x - c.x;
        const dz = z - c.z;
        const d = Math.hypot(dx, dz);
        const minR = c.r + radius;
        if (d < minR && d > 1e-4) {
          x = c.x + (dx / d) * minR;
          z = c.z + (dz / d) * minR;
        }
      }
    }
    // Solid personal-space push-out vs standing Noob NPCs (zero clipping!)
    for (const n of noobNpcs) {
      if (n.state !== "patrol") continue;
      const dx = x - n.x;
      const dz = z - n.z;
      const d = Math.hypot(dx, dz);
      const minR = 0.68;
      if (d < minR && d > 1e-4 && Math.abs(feetY - n.y) < 1.6) {
        x = n.x + (dx / d) * minR;
        z = n.z + (dz / d) * minR;
      }
    }
    return [x, z];
  }

  // Find nearby sandbox interaction prompt ([E] Dispense Bloxy Cola / Rebuild Towers)
  function getNearbyInteraction(px, pz) {
    for (const spot of interactSpots) {
      if (Math.hypot(px - spot.x, pz - spot.z) <= spot.r) {
        return spot;
      }
    }
    return null;
  }

  function triggerInteractionAt(px, pz) {
    const spot = getNearbyInteraction(px, pz);
    if (!spot) return null;
    return spot.action();
  }

  // Allow clicking directly on the Bloxy Cola machine from any camera mode!
  function handleClickPoint(worldX, worldZ) {
    if (Math.hypot(worldX - COLA_POS.x, worldZ - COLA_POS.z) < 2.2) {
      return dispenseBloxyCola();
    }
    return null;
  }

  function dispose() {
    scene.remove(root);
    noobNpcs.forEach((n) => n.rig.dispose());
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((tx) => tx.dispose());
  }

  return {
    root,
    SPAWN_PAD_POS,
    COLA_POS,
    EPIC_POS,
    WEATHER_POS,
    PIZZA_POS,
    getKinematicVehicles: () => brookhavenVehicles,
    getNoobNpcs: () => noobNpcs,
    resolveStaticColliders,
    getStaticColliders: () => staticColliders,
    getNearbyInteraction,
    triggerInteractionAt,
    handleClickPoint,
    dispenseBloxyCola,
    resetBlockTowers,
    playOofImpact: sfx.playOofImpact,
    playPlasticClack: sfx.playPlasticClack,
    update,
    dispose,
  };
}
