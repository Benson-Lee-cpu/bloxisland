import * as THREE from "three";

/**
 * Collectible Melee & Firearms Subsystem (Step 1 + Step 2)
 *
 * Implements the standard Bloxisland subsystem contract:
 *   { root, getNearbyInteraction, triggerInteractionAt, update, dispose, ... }
 */

export const WEAPON_SPECS = Object.freeze({
  bat: {
    id: "bat",
    name: "Bloxy Bat",
    kind: "melee",
    damage: 25,
    swingDuration: 0.45,
    windupSec: 0.1,
    recoverySec: 0.15,
    range: 2.4,
    knockbackMult: 1.0,
    ammoDisplay: "∞",
    accentHex: "#e6533c",
  },
  hammer: {
    id: "hammer",
    name: "Stud Hammer",
    kind: "melee",
    damage: 40,
    swingDuration: 0.8,
    windupSec: 0.1,
    recoverySec: 0.15,
    range: 2.4,
    knockbackMult: 2.0,
    ammoDisplay: "∞",
    accentHex: "#ffd23f",
  },
  sword: {
    id: "sword",
    name: "Neon Katana",
    kind: "melee",
    damage: 30,
    swingDuration: 0.35,
    windupSec: 0.1,
    recoverySec: 0.15,
    range: 2.4,
    knockbackMult: 1.0,
    ammoDisplay: "∞",
    accentHex: "#00e5ff",
  },
  pistol: {
    id: "pistol",
    name: "Stud Pistol",
    kind: "gun",
    damage: 18,
    magSize: 12,
    initialReserve: Infinity,
    ammoDisplay: "∞",
    fireInterval: 0.25,
    pellets: 1,
    spreadDeg: 0.8,
    bloomMaxDeg: 1.6,
    range: 110,
    knockbackMult: 0.75,
    accentHex: "#ff9f1c",
  },
  smg: {
    id: "smg",
    name: "Blox SMG",
    kind: "gun",
    damage: 9,
    magSize: 30,
    initialReserve: Infinity,
    ammoDisplay: "∞",
    fireInterval: 0.08,
    pellets: 1,
    spreadDeg: 1.8,
    bloomMaxDeg: 6.5,
    range: 95,
    knockbackMult: 0.42,
    accentHex: "#7c4dff",
  },
  shotgun: {
    id: "shotgun",
    name: "Brick Shotgun",
    kind: "gun",
    damage: 8,
    magSize: 6,
    initialReserve: Infinity,
    ammoDisplay: "∞",
    fireInterval: 0.9,
    pellets: 6,
    spreadDeg: 12.0,
    bloomMaxDeg: 0,
    range: 62,
    knockbackMult: 1.45,
    accentHex: "#ff4d6d",
  },
});

const PEDESTAL_SPAWNS = [
  { id: "pedestal_bat", weaponId: "bat", x: -6.5, z: 3.5 },
  { id: "pedestal_hammer", weaponId: "hammer", x: 7.5, z: 3.5 },
  { id: "pedestal_sword", weaponId: "sword", x: -4.2, z: -8.5 },
  { id: "pedestal_pistol", weaponId: "pistol", x: -2.5, z: 8.5 },
  { id: "pedestal_smg", weaponId: "smg", x: 10.5, z: -2.5 },
  { id: "pedestal_shotgun", weaponId: "shotgun", x: -10.5, z: -2.5 },
];

const PICKUP_RADIUS = 3.0;
const PEDESTAL_RESPAWN_SEC = 30.0;
const DROP_DESPAWN_SEC = 10.0;
const RELOAD_DURATION_SEC = 1.2;
const MELEE_FAN_HALF_COS = Math.cos((50 * Math.PI) / 180);
const HIT_FLASH_SEC = 0.14;
const RECOIL_JUMP_RAD = (1.5 * Math.PI) / 180;
const RECOIL_RECOVER_SEC = 0.12;
const MAX_DECALS = 30;
const MAX_SPARKS = 64;
const MAX_TRACERS = 24;
const MAX_WRECK_BRICKS = 48;
const DESTROY_RESPAWN_SEC = 5.0;

// Pre-allocated scratch math objects (zero per-shot heap allocations)
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _pelletDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _hitPt = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _tracerMid = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _upAxis = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _normalMat = new THREE.Matrix3();
const _ndcCenter = new THREE.Vector2(0, 0);

function createBulletHoleTexture() {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half - 2);
  grad.addColorStop(0.0, "rgba(10, 10, 12, 0.96)");
  grad.addColorStop(0.32, "rgba(22, 22, 26, 0.9)");
  grad.addColorStop(0.62, "rgba(48, 44, 40, 0.48)");
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Synthesizes punchy Web Audio gunshot SFX respecting audioEngine mute state.
 */
function playSynthGunshot(gunId, audioEngine) {
  if (audioEngine?.isMuted?.()) return;
  if (typeof window === "undefined") return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!playSynthGunshot._ctx) {
    try {
      playSynthGunshot._ctx = new AC();
    } catch {
      return;
    }
  }
  const c = playSynthGunshot._ctx;
  if (c.state === "suspended") c.resume().catch(() => {});

  const volScale = typeof audioEngine?.getVolume === "function" ? audioEngine.getVolume() : 0.65;
  const t0 = c.currentTime;
  const isShotgun = gunId === "shotgun";
  const isSmg = gunId === "smg";

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = isShotgun ? "sawtooth" : "triangle";
  osc.frequency.setValueAtTime(isShotgun ? 160 : isSmg ? 340 : 260, t0);
  osc.frequency.exponentialRampToValueAtTime(isShotgun ? 34 : 52, t0 + (isShotgun ? 0.16 : 0.08));
  const peak = Math.min(0.28, (isShotgun ? 0.28 : isSmg ? 0.12 : 0.19) * Math.max(0.15, volScale));
  g.gain.setValueAtTime(0.001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + (isShotgun ? 0.18 : 0.095));
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + (isShotgun ? 0.19 : 0.1));
}

/**
 * Creates the collectible melee & firearms subsystem attached to the main Three.js scene.
 */
export function createWeaponsSystem(scene, callbacks = {}) {
  const root = new THREE.Group();
  root.name = "weapons-system-root";
  scene.add(root);

  const getGroundHeight =
    typeof callbacks.getGroundHeight === "function" ? callbacks.getGroundHeight : () => 0;
  const audioEngine = callbacks.audioEngine || null;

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
  const tTex = (tx) => {
    if (tx) texs.push(tx);
    return tx;
  };

  const hitFlashMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));

  // Shared materials
  const plinthDarkMat = tMat(new THREE.MeshStandardMaterial({ color: 0x202633, roughness: 0.65, metalness: 0.15 }));
  const plinthMidMat = tMat(new THREE.MeshStandardMaterial({ color: 0x353f52, roughness: 0.55, metalness: 0.2 }));
  const gripDarkMat = tMat(new THREE.MeshStandardMaterial({ color: 0x1a1e28, roughness: 0.55 }));
  const gripWoodMat = tMat(new THREE.MeshStandardMaterial({ color: 0x9b643b, roughness: 0.52 }));
  const batWoodMat = tMat(new THREE.MeshStandardMaterial({ color: 0xc8874b, roughness: 0.44 }));
  const batStripeMat = tMat(new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 }));
  const steelMat = tMat(new THREE.MeshStandardMaterial({ color: 0xb7c2d0, roughness: 0.28, metalness: 0.65 }));
  const gunMetalDarkMat = tMat(new THREE.MeshStandardMaterial({ color: 0x272d3a, roughness: 0.34, metalness: 0.58 }));
  const smgPurpleMat = tMat(new THREE.MeshStandardMaterial({ color: 0x6236ff, roughness: 0.32, metalness: 0.28 }));
  const shotgunRedMat = tMat(new THREE.MeshStandardMaterial({ color: 0xd6384f, roughness: 0.34, metalness: 0.2 }));
  const hammerGoldMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd23f,
      emissive: 0xffa800,
      emissiveIntensity: 0.18,
      roughness: 0.28,
      metalness: 0.35,
    }),
  );
  const katanaGuardMat = tMat(new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.26, metalness: 0.6 }));
  const katanaBladeMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x7ff5ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.4,
    }),
  );

  // Melee geometries (grip at origin, extends along +Y)
  const batHandleGeo = tGeo(new THREE.BoxGeometry(0.065, 0.28, 0.065));
  const batPommelGeo = tGeo(new THREE.BoxGeometry(0.095, 0.055, 0.095));
  const batMidGeo = tGeo(new THREE.BoxGeometry(0.085, 0.24, 0.085));
  const batBarrelGeo = tGeo(new THREE.BoxGeometry(0.125, 0.42, 0.125));
  const batStripeGeo = tGeo(new THREE.BoxGeometry(0.132, 0.07, 0.132));

  const hammerShaftGeo = tGeo(new THREE.BoxGeometry(0.075, 0.72, 0.075));
  const hammerGripGeo = tGeo(new THREE.BoxGeometry(0.095, 0.22, 0.095));
  const hammerHeadGeo = tGeo(new THREE.BoxGeometry(0.28, 0.26, 0.48));
  const hammerFaceGeo = tGeo(new THREE.BoxGeometry(0.3, 0.28, 0.08));
  const hammerStudGeo = tGeo(new THREE.CylinderGeometry(0.045, 0.048, 0.032, 10));

  const katanaHiltGeo = tGeo(new THREE.BoxGeometry(0.058, 0.26, 0.068));
  const katanaGuardGeo = tGeo(new THREE.BoxGeometry(0.16, 0.04, 0.18));
  const katanaSpineGeo = tGeo(new THREE.BoxGeometry(0.042, 0.84, 0.035));
  const katanaEdgeGeo = tGeo(new THREE.BoxGeometry(0.026, 0.88, 0.072));
  const katanaTipGeo = tGeo(new THREE.BoxGeometry(0.024, 0.12, 0.05));

  // Gun geometries (grip at origin, barrel points along +Y so hand-tilt aims along forward axis!)
  const pistolGripGeo = tGeo(new THREE.BoxGeometry(0.065, 0.18, 0.09));
  const pistolSlideGeo = tGeo(new THREE.BoxGeometry(0.078, 0.34, 0.095));
  const pistolBarrelGeo = tGeo(new THREE.BoxGeometry(0.052, 0.08, 0.052));
  const pistolSightGeo = tGeo(new THREE.BoxGeometry(0.025, 0.03, 0.025));

  const smgGripGeo = tGeo(new THREE.BoxGeometry(0.068, 0.18, 0.09));
  const smgBodyGeo = tGeo(new THREE.BoxGeometry(0.098, 0.46, 0.14));
  const smgMagGeo = tGeo(new THREE.BoxGeometry(0.058, 0.12, 0.22));
  const smgBarrelGeo = tGeo(new THREE.BoxGeometry(0.048, 0.18, 0.048));

  const shotgunStockGeo = tGeo(new THREE.BoxGeometry(0.076, 0.26, 0.11));
  const shotgunBodyGeo = tGeo(new THREE.BoxGeometry(0.096, 0.34, 0.12));
  const shotgunPumpGeo = tGeo(new THREE.BoxGeometry(0.105, 0.2, 0.09));
  const shotgunBarrelGeo = tGeo(new THREE.BoxGeometry(0.056, 0.52, 0.075));

  const plinthBaseGeo = tGeo(new THREE.BoxGeometry(1.15, 0.22, 1.15));
  const plinthTopGeo = tGeo(new THREE.BoxGeometry(0.86, 0.18, 0.86));
  const plinthStudGeo = tGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 10));
  const plinthRingGeo = tGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.035, 16));

  function buildWeaponMesh(weaponId) {
    const g = new THREE.Group();
    g.name = `weapon-model-${weaponId}`;
    if (weaponId === "bat") {
      const pommel = new THREE.Mesh(batPommelGeo, gripDarkMat);
      pommel.position.y = -0.08;
      const handle = new THREE.Mesh(batHandleGeo, gripDarkMat);
      handle.position.y = 0.08;
      const mid = new THREE.Mesh(batMidGeo, gripWoodMat);
      mid.position.y = 0.32;
      const barrel = new THREE.Mesh(batBarrelGeo, batWoodMat);
      barrel.position.y = 0.62;
      const stripe = new THREE.Mesh(batStripeGeo, batStripeMat);
      stripe.position.y = 0.72;
      g.add(pommel, handle, mid, barrel, stripe);
    } else if (weaponId === "hammer") {
      const grip = new THREE.Mesh(hammerGripGeo, gripDarkMat);
      grip.position.y = 0.06;
      const shaft = new THREE.Mesh(hammerShaftGeo, gripWoodMat);
      shaft.position.y = 0.38;
      const head = new THREE.Mesh(hammerHeadGeo, steelMat);
      head.position.y = 0.74;
      const faceF = new THREE.Mesh(hammerFaceGeo, hammerGoldMat);
      faceF.position.set(0, 0.74, 0.23);
      const faceB = new THREE.Mesh(hammerFaceGeo, hammerGoldMat);
      faceB.position.set(0, 0.74, -0.23);
      g.add(grip, shaft, head, faceF, faceB);
      for (const sz of [-0.11, 0.11]) {
        for (const sx of [-0.07, 0.07]) {
          const stud = new THREE.Mesh(hammerStudGeo, hammerGoldMat);
          stud.position.set(sx, 0.885, sz);
          g.add(stud);
        }
      }
    } else if (weaponId === "sword") {
      const hilt = new THREE.Mesh(katanaHiltGeo, gripDarkMat);
      hilt.position.y = 0.05;
      const guard = new THREE.Mesh(katanaGuardGeo, katanaGuardMat);
      guard.position.y = 0.19;
      const spine = new THREE.Mesh(katanaSpineGeo, steelMat);
      spine.position.set(0, 0.63, -0.02);
      const edge = new THREE.Mesh(katanaEdgeGeo, katanaBladeMat);
      edge.position.set(0, 0.65, 0.014);
      const tip = new THREE.Mesh(katanaTipGeo, katanaBladeMat);
      tip.position.set(0, 1.11, 0.005);
      tip.rotation.x = -0.28;
      g.add(hilt, guard, spine, edge, tip);
    } else if (weaponId === "pistol") {
      const grip = new THREE.Mesh(pistolGripGeo, gripDarkMat);
      grip.position.set(0, 0.03, -0.05);
      grip.rotation.x = -0.22;
      const slide = new THREE.Mesh(pistolSlideGeo, steelMat);
      slide.position.set(0, 0.16, 0.035);
      const barrel = new THREE.Mesh(pistolBarrelGeo, gunMetalDarkMat);
      barrel.position.set(0, 0.35, 0.025);
      const sight = new THREE.Mesh(pistolSightGeo, hammerGoldMat);
      sight.position.set(0, 0.31, 0.09);
      g.add(grip, slide, barrel, sight);
    } else if (weaponId === "smg") {
      const grip = new THREE.Mesh(smgGripGeo, gripDarkMat);
      grip.position.set(0, 0.02, -0.05);
      const body = new THREE.Mesh(smgBodyGeo, smgPurpleMat);
      body.position.set(0, 0.18, 0.02);
      const mag = new THREE.Mesh(smgMagGeo, gunMetalDarkMat);
      mag.position.set(0, 0.25, -0.14);
      mag.rotation.x = 0.18;
      const barrel = new THREE.Mesh(smgBarrelGeo, steelMat);
      barrel.position.set(0, 0.48, 0.025);
      g.add(grip, body, mag, barrel);
    } else {
      const stock = new THREE.Mesh(shotgunStockGeo, gripWoodMat);
      stock.position.set(0, -0.06, -0.03);
      const body = new THREE.Mesh(shotgunBodyGeo, shotgunRedMat);
      body.position.set(0, 0.2, 0.02);
      const pump = new THREE.Mesh(shotgunPumpGeo, gripWoodMat);
      pump.position.set(0, 0.45, -0.02);
      const barrel = new THREE.Mesh(shotgunBarrelGeo, gunMetalDarkMat);
      barrel.position.set(0, 0.56, 0.045);
      g.add(stock, body, pump, barrel);
    }
    g.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return g;
  }

  // ---------------- Pooled Projectile Tracers, Sparks & 30-Slot Decal Ring ----------------
  const fxRoot = new THREE.Group();
  fxRoot.name = "weapons-fx-pool";
  root.add(fxRoot);

  // 1) Bullet tracer pool (no runtime new Mesh)
  const tracerGeo = tGeo(new THREE.BoxGeometry(0.032, 0.032, 1.0));
  const tracerMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 }));
  const tracerPool = [];
  for (let i = 0; i < MAX_TRACERS; i++) {
    const m = new THREE.Mesh(tracerGeo, tracerMat);
    m.visible = false;
    m.frustumCulled = false;
    fxRoot.add(m);
    tracerPool.push({ mesh: m, timer: 0 });
  }
  let tracerCursor = 0;

  function spawnTracer(startPt, endPt) {
    const slot = tracerPool[tracerCursor];
    tracerCursor = (tracerCursor + 1) % MAX_TRACERS;
    const dist = startPt.distanceTo(endPt);
    if (dist < 0.08) return;
    _tracerMid.addVectors(startPt, endPt).multiplyScalar(0.5);
    slot.mesh.position.copy(_tracerMid);
    slot.mesh.lookAt(endPt);
    slot.mesh.scale.set(1, 1, Math.max(0.2, dist));
    slot.mesh.visible = true;
    slot.timer = 0.075;
  }

  // 2) Spark particle InstancedMesh pool (1 draw call)
  const sparkGeo = tGeo(new THREE.BoxGeometry(0.06, 0.06, 0.06));
  const sparkMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffd147 }));
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkInst.frustumCulled = false;
  sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxRoot.add(sparkInst);
  const sparks = [];
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparks.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, timer: 0 });
    _dummy.position.set(0, -999, 0);
    _dummy.scale.setScalar(0.0001);
    _dummy.updateMatrix();
    sparkInst.setMatrixAt(i, _dummy.matrix);
  }
  sparkInst.instanceMatrix.needsUpdate = true;
  let sparkCursor = 0;
  let sparksDirty = false;

  function spawnSparks(point, normal, count = 6) {
    for (let i = 0; i < count; i++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      s.active = true;
      s.x = point.x + normal.x * 0.04;
      s.y = point.y + normal.y * 0.04;
      s.z = point.z + normal.z * 0.04;
      const spd = 2.6 + Math.random() * 4.2;
      s.vx = normal.x * spd + (Math.random() - 0.5) * 3.8;
      s.vy = Math.max(1.2, normal.y * spd + Math.random() * 3.2);
      s.vz = normal.z * spd + (Math.random() - 0.5) * 3.8;
      s.timer = 0.22 + Math.random() * 0.14;
    }
    sparksDirty = true;
  }

  // 3) Bullet-hole decal pool (max 30 active; oldest evicted FIFO via ring buffer)
  const decalTex = tTex(createBulletHoleTexture());
  const decalGeo = tGeo(new THREE.PlaneGeometry(0.24, 0.24));
  const decalMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x1c1e22,
      map: decalTex || null,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide,
    }),
  );
  const decalPool = [];
  for (let i = 0; i < MAX_DECALS; i++) {
    const m = new THREE.Mesh(decalGeo, decalMat);
    m.visible = false;
    m.frustumCulled = false;
    fxRoot.add(m);
    decalPool.push({ mesh: m, active: false });
  }
  let decalCursor = 0;
  let activeDecalCount = 0;

  function spawnDecal(point, normal) {
    const slot = decalPool[decalCursor];
    decalCursor = (decalCursor + 1) % MAX_DECALS;
    if (!slot.active) {
      slot.active = true;
      activeDecalCount = Math.min(MAX_DECALS, activeDecalCount + 1);
    }
    slot.mesh.position.set(
      point.x + normal.x * 0.018,
      point.y + normal.y * 0.018,
      point.z + normal.z * 0.018,
    );
    _quat.setFromUnitVectors(_zAxis, normal);
    slot.mesh.quaternion.copy(_quat);
    slot.mesh.rotateZ(Math.random() * Math.PI * 2);
    slot.mesh.visible = true;
  }

  // 4) Vehicle wreck debris brick pool (1 draw call, zero per-hit allocations)
  const wreckGeo = tGeo(new THREE.BoxGeometry(0.42, 0.3, 0.42));
  const wreckMat = tMat(new THREE.MeshStandardMaterial({ color: 0x3b4250, roughness: 0.74, metalness: 0.2 }));
  const wreckInst = new THREE.InstancedMesh(wreckGeo, wreckMat, MAX_WRECK_BRICKS);
  wreckInst.frustumCulled = false;
  wreckInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxRoot.add(wreckInst);
  const wreckBricks = [];
  for (let i = 0; i < MAX_WRECK_BRICKS; i++) {
    wreckBricks.push({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      wx: 0,
      wy: 0,
      wz: 0,
      timer: 0,
    });
    _dummy.position.set(0, -999, 0);
    _dummy.scale.setScalar(0.0001);
    _dummy.updateMatrix();
    wreckInst.setMatrixAt(i, _dummy.matrix);
  }
  wreckInst.instanceMatrix.needsUpdate = true;
  let wreckCursor = 0;
  let wrecksDirty = false;

  function spawnWreckBurst(cx, cy, cz, dirX = 0, dirZ = 0, count = 18) {
    for (let i = 0; i < count; i++) {
      const b = wreckBricks[wreckCursor];
      wreckCursor = (wreckCursor + 1) % MAX_WRECK_BRICKS;
      b.active = true;
      b.x = cx + (Math.random() - 0.5) * 1.4;
      b.y = cy + 0.5 + Math.random() * 0.9;
      b.z = cz + (Math.random() - 0.5) * 1.4;
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const rad = 3.2 + Math.random() * 5.2;
      b.vx = dirX * 4.0 + Math.cos(ang) * rad;
      b.vy = 5.0 + Math.random() * 6.5;
      b.vz = dirZ * 4.0 + Math.sin(ang) * rad;
      b.rx = Math.random() * Math.PI;
      b.ry = Math.random() * Math.PI;
      b.rz = Math.random() * Math.PI;
      b.wx = (Math.random() - 0.5) * 14;
      b.wy = (Math.random() - 0.5) * 14;
      b.wz = (Math.random() - 0.5) * 14;
      b.timer = 2.6 + Math.random() * 1.2;
    }
    wrecksDirty = true;
  }

  // ---------------- Fixed Respawning Weapon Pedestals ----------------
  const pedestals = PEDESTAL_SPAWNS.map((sp, idx) => {
    const spec = WEAPON_SPECS[sp.weaponId];
    const gy = getGroundHeight(sp.x, sp.z);
    const group = new THREE.Group();
    group.position.set(sp.x, gy, sp.z);

    const base = new THREE.Mesh(plinthBaseGeo, plinthDarkMat);
    base.position.y = 0.11;
    base.castShadow = true;
    base.receiveShadow = true;
    const top = new THREE.Mesh(plinthTopGeo, plinthMidMat);
    top.position.y = 0.31;
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(base, top);

    const accentMat = tMat(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        emissive: spec.accentHex,
        emissiveIntensity: 0.72,
        roughness: 0.32,
      }),
    );
    const ring = new THREE.Mesh(plinthRingGeo, accentMat);
    ring.position.y = 0.415;
    group.add(ring);

    for (const sx of [-0.3, 0.3]) {
      for (const sz of [-0.3, 0.3]) {
        const stud = new THREE.Mesh(plinthStudGeo, plinthMidMat);
        stud.position.set(sx, 0.425, sz);
        group.add(stud);
      }
    }

    const displayPivot = new THREE.Group();
    displayPivot.position.y = 0.78;
    const weaponMesh = buildWeaponMesh(sp.weaponId);
    weaponMesh.position.y = spec.kind === "gun" ? -0.1 : -0.32;
    weaponMesh.rotation.z = spec.kind === "gun" ? 0.35 : -0.24;
    displayPivot.add(weaponMesh);
    group.add(displayPivot);

    root.add(group);
    return {
      uid: sp.id,
      kind: "pedestal",
      weaponId: sp.weaponId,
      spec,
      x: sp.x,
      y: gy,
      z: sp.z,
      phase: idx * 1.9,
      group,
      displayPivot,
      accentMat,
      available: true,
      respawnTimer: 0,
    };
  });

  // ---------------- Dropped Weapons on Ground (10s TTL) ----------------
  let dropSeq = 0;
  const drops = [];
  const dropRingGeo = tGeo(new THREE.RingGeometry(0.28, 0.42, 18));

  function spawnDroppedWeapon(weaponId, x, z, ammoState = null) {
    const spec = WEAPON_SPECS[weaponId];
    if (!spec) return null;
    const gy = getGroundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, gy + 0.18, z);

    const mesh = buildWeaponMesh(weaponId);
    mesh.rotation.x = Math.PI * 0.46;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.position.y = 0.08;
    group.add(mesh);

    const dropRingMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(dropRingGeo, dropRingMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = -0.14;
    group.add(ring);

    root.add(group);
    const entry = {
      uid: `drop_${++dropSeq}`,
      kind: "drop",
      weaponId,
      spec,
      ammoState: ammoState ? { ...ammoState } : null,
      x,
      y: gy,
      z,
      ttl: DROP_DESPAWN_SEC,
      group,
      mesh,
      localMats: [dropRingMat],
    };
    drops.push(entry);
    return entry;
  }

  function removeDropAt(index) {
    const d = drops[index];
    if (!d) return;
    root.remove(d.group);
    d.localMats.forEach((m) => m.dispose());
    drops.splice(index, 1);
  }

  // ---------------- Equipped Weapon Mounts (3P Hand + 1P Camera) ----------------
  const rightArmMount = new THREE.Group();
  rightArmMount.name = "equipped-weapon-hand-mount";
  rightArmMount.position.set(0, -0.47, 0.14);
  rightArmMount.rotation.set(Math.PI * 0.46, 0, 0);

  const fpViewMount = new THREE.Group();
  fpViewMount.name = "equipped-weapon-fp-mount";
  // 1P viewmodel base transform. It must stay inside the camera frustum:
  // at 62° FOV / z=-0.52 the right edge is x≈0.315, so the old x=0.34 put
  // the whole gun off-screen (invisible hands, shots looked "from nowhere").
  const fpBasePos = { x: 0.26, y: -0.26, z: -0.5 };
  const fpBaseRot = { x: -0.28, y: 0.18, z: 0.16 };
  fpViewMount.position.set(fpBasePos.x, fpBasePos.y, fpBasePos.z);
  fpViewMount.rotation.set(fpBaseRot.x, fpBaseRot.y, fpBaseRot.z);
  fpViewMount.scale.setScalar(0.68);
  fpViewMount.visible = false;

  let equipped = null; // { weaponId, spec, armMesh, fpMesh, ammoInMag, reserveAmmo }
  let swingState = {
    active: false,
    elapsed: 0,
    duration: 0.45,
    windupSec: 0.1,
    recoverySec: 0.15,
    hitChecked: false,
    spec: null,
  };

  let fireCooldown = 0;
  let smgBloom = 0;
  let gunKickTimer = 0;
  let reloadState = {
    active: false,
    elapsed: 0,
    duration: RELOAD_DURATION_SEC,
  };

  let pendingRecoilAdd = 0;
  let recoilRecoverRemaining = 0;
  let recoilRecoverTimer = 0;

  let latestCtx = {};
  let simTimeSec = 0;

  // Reusable raycaster & scratch world target array
  const raycaster = new THREE.Raycaster();
  const hitResults = [];
  const worldTargetsScratch = [];

  // ---------------- Isolated White Hit-Flash Manager ----------------
  const activeFlashes = [];

  function flashTargetWhite(targetRoot, durationSec = HIT_FLASH_SEC) {
    if (!targetRoot) return;
    for (let i = activeFlashes.length - 1; i >= 0; i--) {
      if (activeFlashes[i].targetRoot === targetRoot) {
        for (const item of activeFlashes[i].entries) {
          item.mesh.material = item.origMat;
        }
        activeFlashes.splice(i, 1);
      }
    }
    const entries = [];
    targetRoot.traverse((obj) => {
      if (obj.isMesh && obj.material && !obj.isSprite) {
        entries.push({ mesh: obj, origMat: obj.material });
        obj.material = hitFlashMat;
      }
    });
    if (entries.length > 0) {
      activeFlashes.push({ targetRoot, entries, timer: durationSec });
    }
  }

  function stepFlashes(dt) {
    for (let i = activeFlashes.length - 1; i >= 0; i--) {
      const f = activeFlashes[i];
      f.timer -= dt;
      if (f.timer <= 0) {
        for (const item of f.entries) {
          item.mesh.material = item.origMat;
        }
        activeFlashes.splice(i, 1);
      }
    }
  }

  function clearEquippedMeshes() {
    while (rightArmMount.children.length > 0) {
      rightArmMount.remove(rightArmMount.children[0]);
    }
    while (fpViewMount.children.length > 0) {
      fpViewMount.remove(fpViewMount.children[0]);
    }
  }

  function getHudState() {
    if (!equipped) return null;
    const isGun = equipped.spec.kind === "gun";
    return {
      weaponId: equipped.weaponId,
      name: equipped.spec.name,
      kind: equipped.spec.kind,
      ammoDisplay: equipped.spec.ammoDisplay || "∞",
      ammoInMag: isGun ? Infinity : null,
      reserveAmmo: isGun ? Infinity : null,
      magSize: isGun ? equipped.spec.magSize : null,
      reloading: false,
      swinging: swingState.active,
      cooldownProgress: swingState.active
        ? Math.max(0, Math.min(1, swingState.elapsed / Math.max(0.01, swingState.duration)))
        : 1,
    };
  }

  function notifyHudChange() {
    callbacks.onWeaponStateChange?.(getHudState());
  }

  function equipWeapon(weaponId, ammoState = null) {
    const spec = WEAPON_SPECS[weaponId];
    if (!spec) return false;
    clearEquippedMeshes();
    const armMesh = buildWeaponMesh(weaponId);
    const fpMesh = buildWeaponMesh(weaponId);
    rightArmMount.add(armMesh);
    fpViewMount.add(fpMesh);
    const isGun = spec.kind === "gun";
    // Gun meshes are modelled with the barrel along +Y. In 1P we need a real
    // -90° X rotation or the gun points straight up. In 3P the hand mount's
    // +83° tilt is only right for melee (upright bat); for guns it cancels the
    // raised-arm pose and the barrel points at the sky, so level the mount.
    rightArmMount.rotation.set(isGun ? 0 : Math.PI * 0.46, 0, isGun ? 0.45 : 0);
    if (isGun) {
      fpBasePos.x = 0.24;
      fpBasePos.y = -0.2;
      fpBasePos.z = -0.5;
      fpBaseRot.x = -Math.PI * 0.5 + 0.08;
      fpBaseRot.y = 0.1;
      fpBaseRot.z = 0.04;
    } else {
      fpBasePos.x = 0.26;
      fpBasePos.y = -0.26;
      fpBasePos.z = -0.5;
      fpBaseRot.x = -0.28;
      fpBaseRot.y = 0.18;
      fpBaseRot.z = 0.16;
    }
    fpViewMount.position.set(fpBasePos.x, fpBasePos.y, fpBasePos.z);
    fpViewMount.rotation.set(fpBaseRot.x, fpBaseRot.y, fpBaseRot.z);
    equipped = {
      weaponId,
      spec,
      armMesh,
      fpMesh,
      ammoInMag: isGun ? (ammoState?.ammoInMag ?? spec.magSize) : 0,
      reserveAmmo: isGun ? (ammoState?.reserveAmmo ?? spec.initialReserve) : 0,
    };
    swingState.active = false;
    swingState.hitChecked = false;
    reloadState.active = false;
    reloadState.elapsed = 0;
    fireCooldown = 0;
    smgBloom = 0;
    notifyHudChange();
    return true;
  }

  function unequipWeapon() {
    clearEquippedMeshes();
    equipped = null;
    swingState.active = false;
    reloadState.active = false;
    fpViewMount.visible = false;
    rightArmMount.visible = false;
    notifyHudChange();
  }

  // ---------------- Subsystem Interaction Contract ----------------
  function getNearbyInteraction(px, pz) {
    let best = null;
    let bestDist = Infinity;

    for (const ped of pedestals) {
      if (!ped.available) continue;
      const d = Math.hypot(px - ped.x, pz - ped.z);
      if (d <= PICKUP_RADIUS && d < bestDist) {
        bestDist = d;
        best = {
          kind: "weapon_pickup",
          id: ped.uid,
          label: `Pick up ${ped.spec.name}`,
          keyHint: "E",
          weaponId: ped.weaponId,
          _source: ped,
        };
      }
    }

    for (const drop of drops) {
      const d = Math.hypot(px - drop.x, pz - drop.z);
      if (d <= PICKUP_RADIUS && d < bestDist) {
        bestDist = d;
        best = {
          kind: "weapon_pickup",
          id: drop.uid,
          label: `Pick up ${drop.spec.name}`,
          keyHint: "E",
          weaponId: drop.weaponId,
          _source: drop,
        };
      }
    }

    return best;
  }

  function triggerInteractionAt(px, pz, playerYaw = 0) {
    const hit = getNearbyInteraction(px, pz);
    if (!hit) return null;

    const prevWeaponId = equipped ? equipped.weaponId : null;
    const prevAmmoState =
      equipped && equipped.spec.kind === "gun"
        ? { ammoInMag: equipped.ammoInMag, reserveAmmo: equipped.reserveAmmo }
        : null;
    const src = hit._source;

    let incomingAmmo = null;
    if (src.kind === "pedestal") {
      src.available = false;
      src.respawnTimer = PEDESTAL_RESPAWN_SEC;
      src.displayPivot.visible = false;
      src.accentMat.emissiveIntensity = 0.14;
    } else if (src.kind === "drop") {
      incomingAmmo = src.ammoState ? { ...src.ammoState } : null;
      const idx = drops.indexOf(src);
      if (idx >= 0) removeDropAt(idx);
    }

    if (prevWeaponId) {
      const dropOffX = px - Math.sin(playerYaw) * 0.45;
      const dropOffZ = pz - Math.cos(playerYaw) * 0.45;
      spawnDroppedWeapon(prevWeaponId, dropOffX, dropOffZ, prevAmmoState);
    }

    equipWeapon(hit.weaponId, incomingAmmo);
    audioEngine?.playPlasticClack?.(0.8);
    return {
      ok: true,
      weaponId: hit.weaponId,
      name: hit.label.replace(/^Pick up /, ""),
      kind: WEAPON_SPECS[hit.weaponId]?.kind || "melee",
      replacedWeaponId: prevWeaponId,
    };
  }

  // ---------------- NPC / Player Damage & Knockback Helper ----------------
  function applyCombatHitToTarget(target, damage, dirX, dirZ, kbMult) {
    const kbHoriz = 8.4 * kbMult;
    const kbVert = 4.2 + 2.2 * Math.max(0, kbMult - 0.8);

    if (target.kind === "villager") {
      target.ref._hp = Math.max(0, (target.ref._hp ?? 100) - damage);
      if (typeof target.ref.applyImpactImpulse === "function") {
        target.ref.applyImpactImpulse(dirX * kbHoriz, kbVert, dirZ * kbHoriz, 1.25 * kbMult);
      }
    } else if (target.kind === "noob") {
      const n = target.ref;
      n._hp = Math.max(0, (n._hp ?? 100) - damage);
      n.state = "knocked";
      n.stateTimer = 2.8 + Math.random() * 0.9;
      n.hitCooldown = 0.65;
      n.vx = dirX * kbHoriz;
      n.vy = Math.max(2.6, kbVert);
      n.vz = dirZ * kbHoriz;
      n.spinX = (6.5 + Math.random() * 4.0) * kbMult * (Math.random() > 0.5 ? 1 : -1);
      n.spinZ = (4.5 + Math.random() * 4.0) * kbMult * (Math.random() > 0.5 ? 1 : -1);
    } else if (target.kind === "remote_player") {
      const peer = target.ref;
      peer.emoteJumpVy = Math.max(peer.emoteJumpVy || 0, kbVert);
      peer.emoteJumpY = Math.max(peer.emoteJumpY || 0, 0.05);
      peer.curX = (peer.curX || 0) + dirX * 0.65 * kbMult;
      peer.curZ = (peer.curZ || 0) + dirZ * 0.65 * kbMult;
      if (peer.rig?.root) {
        peer.rig.root.position.set(peer.curX, (peer.curY || 0) + peer.emoteJumpY, peer.curZ);
      }
    } else if (target.kind === "non_humanoid_entity") {
      const ent = target.ref;
      ent._hp = Math.max(0, (ent._hp ?? 35) - damage);
      flashTargetWhite(ent.group, HIT_FLASH_SEC);
      audioEngine?.playOofImpact?.(kbMult >= 1.4 || ent._hp <= 0);
      if (ent._hp <= 0) {
        ent._hp = 35;
        ent.triggerShatter?.(dirX * 9.5, 6.2, dirZ * 9.5, true);
        audioEngine?.playBlockCrash?.(0.95);
        callbacks.onGameEvent?.(`Shattered ${target.name}! Reassembling in 5s`);
      }
      return;
    } else if (target.kind === "vehicle_entity") {
      const ent = target.ref;
      ent._hp = Math.max(0, (ent._hp ?? 80) - damage);
      flashTargetWhite(ent.group, HIT_FLASH_SEC);
      audioEngine?.playPlasticClack?.(0.9);
      if (ent._hp <= 0) {
        ent._hp = 80;
        ent.triggerShatter?.(dirX * 10.5, 6.8, dirZ * 10.5, true);
        spawnSparks({ x: ent.x, y: (ent.y || 0) + 0.9, z: ent.z }, _upAxis, 14);
        audioEngine?.playCarLaunch?.();
        audioEngine?.playBlockCrash?.(1.0);
        callbacks.onGameEvent?.(`Destroyed ${target.name}! Respawning in 5s`);
      }
      return;
    } else if (target.kind === "gta_vehicle") {
      const v = target.ref;
      v._hp = Math.max(0, (v._hp ?? 80) - damage);
      flashTargetWhite(v.group, HIT_FLASH_SEC);
      audioEngine?.playPlasticClack?.(0.95);
      if (v._hp <= 0) {
        v._hp = 80;
        v.destroyedTimer = DESTROY_RESPAWN_SEC;
        v.chaseTarget = null;
        v.vx = 0;
        v.vz = 0;
        if (v.group) v.group.visible = false;
        const vy = typeof v.y === "number" ? v.y : getGroundHeight(v.x || 0, v.z || 0);
        spawnWreckBurst(v.x || 0, vy, v.z || 0, dirX, dirZ, 18);
        spawnSparks({ x: v.x || 0, y: vy + 0.9, z: v.z || 0 }, _upAxis, 18);
        audioEngine?.playCarLaunch?.();
        audioEngine?.playBlockCrash?.(1.0);
        callbacks.onGameEvent?.(`Destroyed ${target.name}! Respawning in 5s`);
      }
      return;
    }

    flashTargetWhite(target.flashRoot, HIT_FLASH_SEC);
    audioEngine?.playOofImpact?.(kbMult >= 1.5);
  }

  function findAncestorEntityOrVehicle(obj, ctx) {
    if (!obj) return null;
    const nhList = Array.isArray(ctx?.nonHumanoidEntities) ? ctx.nonHumanoidEntities : [];
    const veList = Array.isArray(ctx?.vehicleEntities) ? ctx.vehicleEntities : [];
    const gtaList = Array.isArray(ctx?.gtaVehiclesList) ? ctx.gtaVehiclesList : [];

    let cur = obj;
    while (cur) {
      for (let i = 0; i < gtaList.length; i++) {
        const entry = gtaList[i];
        const v = entry?.vehicle;
        if (v && v.group === cur && !(v.destroyedTimer > 0) && !v.playerDriven) {
          return {
            kind: "gta_vehicle",
            ref: v,
            name: entry.name || v.name || "Vehicle",
            flashRoot: v.group,
          };
        }
      }
      for (let i = 0; i < veList.length; i++) {
        const ent = veList[i];
        if (ent && ent.group === cur && !ent.shatterState?.active && !(ent.shatterState?.cooldown > 0)) {
          return {
            kind: "vehicle_entity",
            ref: ent,
            name: ent.data?.name || "Vehicle",
            flashRoot: ent.group,
          };
        }
      }
      for (let i = 0; i < nhList.length; i++) {
        const ent = nhList[i];
        if (ent && ent.group === cur && !ent.shatterState?.active && !(ent.shatterState?.cooldown > 0)) {
          return {
            kind: "non_humanoid_entity",
            ref: ent,
            name: ent.data?.name || "Creature",
            flashRoot: ent.group,
          };
        }
      }
      cur = cur.parent;
    }
    return null;
  }

  // ---------------- Melee Combat (100° Fan Cone) ----------------
  function performMeleeHit(ctx, spec) {
    if (!ctx) return null;
    const px = ctx.px;
    const py = ctx.feetY ?? 0;
    const pz = ctx.pz;
    const yaw = ctx.charYaw ?? ctx.yaw ?? 0;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    let best = null;
    let bestDist = Infinity;

    const considerCandidate = (cand) => {
      const dx = cand.x - px;
      const dz = cand.z - pz;
      if (Math.abs((cand.y ?? 0) - py) > 2.2) return;
      const dist = Math.hypot(dx, dz);
      if (dist > spec.range) return;
      if (dist >= 0.45) {
        const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
        if (dot < MELEE_FAN_HALF_COS) return;
      }
      if (dist < bestDist) {
        bestDist = dist;
        best = { ...cand, dx, dz, dist };
      }
    };

    if (Array.isArray(ctx.villagers)) {
      for (const v of ctx.villagers) {
        if (!v || !v.group?.visible || v.knockedState !== "normal" || v.hitCooldown > 0) continue;
        considerCandidate({
          kind: "villager",
          ref: v,
          name: v.data?.name || "Villager",
          x: v.x,
          y: v.y || 0,
          z: v.z,
          flashRoot: v.group,
        });
      }
    }

    if (Array.isArray(ctx.noobNpcs)) {
      for (const n of ctx.noobNpcs) {
        if (!n || n.state === "knocked" || n.hitCooldown > 0) continue;
        considerCandidate({
          kind: "noob",
          ref: n,
          name: n.name || "Classic Noob",
          x: n.x,
          y: n.y || 0,
          z: n.z,
          flashRoot: n.rig?.root,
        });
      }
    }

    if (ctx.remotePlayers && typeof ctx.remotePlayers.forEach === "function") {
      ctx.remotePlayers.forEach((peer) => {
        if (!peer || !peer.rig?.root) return;
        considerCandidate({
          kind: "remote_player",
          ref: peer,
          name: peer.name || "Player",
          x: peer.curX ?? 0,
          y: peer.curY ?? 0,
          z: peer.curZ ?? 0,
          flashRoot: peer.rig.root,
        });
      });
    }

    const considerDestructible = (cand, hitPad) => {
      const dx = cand.x - px;
      const dz = cand.z - pz;
      if (Math.abs((cand.y ?? 0) - py) > 3.2) return;
      const dist = Math.hypot(dx, dz);
      const effDist = Math.max(0, dist - hitPad);
      if (effDist > spec.range) return;
      if (dist >= 0.45) {
        const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
        if (dot < MELEE_FAN_HALF_COS) return;
      }
      if (effDist < bestDist) {
        bestDist = effDist;
        best = { ...cand, dx, dz, dist };
      }
    };

    if (Array.isArray(ctx.nonHumanoidEntities)) {
      for (const ent of ctx.nonHumanoidEntities) {
        if (!ent || !ent.group?.visible || ent.shatterState?.active || ent.shatterState?.cooldown > 0) continue;
        considerDestructible(
          {
            kind: "non_humanoid_entity",
            ref: ent,
            name: ent.data?.name || "Creature",
            x: ent.x,
            y: ent.y || 0,
            z: ent.z,
            flashRoot: ent.group,
          },
          Math.min(1.5, ent.footprintRadius || 0.7),
        );
      }
    }

    if (Array.isArray(ctx.vehicleEntities)) {
      for (const ent of ctx.vehicleEntities) {
        if (!ent || !ent.group?.visible || ent.shatterState?.active || ent.shatterState?.cooldown > 0) continue;
        considerDestructible(
          {
            kind: "vehicle_entity",
            ref: ent,
            name: ent.data?.name || "Vehicle",
            x: ent.x,
            y: ent.y || 0,
            z: ent.z,
            flashRoot: ent.group,
          },
          Math.min(2.6, ent.footprintRadius || 1.8),
        );
      }
    }

    if (Array.isArray(ctx.gtaVehiclesList)) {
      for (const entry of ctx.gtaVehiclesList) {
        const v = entry?.vehicle;
        if (!v || !v.group?.visible || v.destroyedTimer > 0 || v.playerDriven) continue;
        considerDestructible(
          {
            kind: "gta_vehicle",
            ref: v,
            name: entry.name || v.name || "Vehicle",
            x: v.x || 0,
            y: typeof v.y === "number" ? v.y : 0,
            z: v.z || 0,
            flashRoot: v.group,
          },
          entry.kind === "aircraft" ? 2.6 : 1.9,
        );
      }
    }

    if (!best) return null;

    const dirX = best.dist > 0.01 ? best.dx / best.dist : fwdX;
    const dirZ = best.dist > 0.01 ? best.dz / best.dist : fwdZ;
    applyCombatHitToTarget(best, spec.damage, dirX, dirZ, spec.knockbackMult || 1.0);
    callbacks.onWeaponHit?.({
      weaponId: spec.id,
      weaponName: spec.name,
      targetName: best.name,
      damage: spec.damage,
      knockbackMult: spec.knockbackMult || 1.0,
    });
    return best;
  }

  // ---------------- Firearms Raycaster Shooting ----------------
  function rayIntersectsNpcCylinder(rayOrig, rayDir, minT, maxT, cx, cy, cz, radius = 0.48, height = 1.78) {
    const ocX = rayOrig.x - cx;
    const ocZ = rayOrig.z - cz;
    const a = rayDir.x * rayDir.x + rayDir.z * rayDir.z;
    let tCand;
    if (a < 1e-6) {
      if (Math.hypot(ocX, ocZ) > radius) return -1;
      tCand = rayDir.y < 0 ? (cy + height - rayOrig.y) / rayDir.y : (cy - rayOrig.y) / rayDir.y;
    } else {
      const b = 2 * (ocX * rayDir.x + ocZ * rayDir.z);
      const c = ocX * ocX + ocZ * ocZ - radius * radius;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return -1;
      const sqrtD = Math.sqrt(disc);
      const t0 = (-b - sqrtD) / (2 * a);
      const t1 = (-b + sqrtD) / (2 * a);
      tCand = t0 >= minT ? t0 : t1;
    }
    if (tCand < minT || tCand > maxT) return -1;
    const yAt = rayOrig.y + rayDir.y * tCand;
    if (yAt < cy - 0.1 || yAt > cy + height) return -1;
    return tCand;
  }

  function hasExcludedAncestor(obj, excludeRoots) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false || excludeRoots.includes(cur)) return true;
      cur = cur.parent;
    }
    return false;
  }

  function collectWorldHitTargets(ctx) {
    worldTargetsScratch.length = 0;
    if (Array.isArray(ctx.worldHitTargets) && ctx.worldHitTargets.length > 0) {
      for (const tgt of ctx.worldHitTargets) {
        if (tgt && tgt.visible !== false) worldTargetsScratch.push(tgt);
      }
      return worldTargetsScratch;
    }
    const skip = ctx.excludeHitRoots || [];
    for (const child of scene.children) {
      if (!child || child === root || child.visible === false || child.isLight) continue;
      if (skip.includes(child)) continue;
      worldTargetsScratch.push(child);
    }
    return worldTargetsScratch;
  }

  function fireGun(ctx) {
    if (!equipped || equipped.spec.kind !== "gun" || reloadState.active) return false;
    const spec = equipped.spec;
    if (fireCooldown > 0) return false;

    const cam = ctx?.fpCamera;
    if (!cam) return false;

    equipped.ammoInMag = Infinity;
    equipped.reserveAmmo = Infinity;
    fireCooldown = spec.fireInterval;
    gunKickTimer = 0.085;
    playSynthGunshot(spec.id, audioEngine);

    // Trigger 1.5° pitch kick recovered within 0.12s
    pendingRecoilAdd += RECOIL_JUMP_RAD;
    recoilRecoverRemaining = RECOIL_JUMP_RAD;
    recoilRecoverTimer = RECOIL_RECOVER_SEC;

    // Update SMG consecutive-shot bloom
    if (spec.id === "smg") {
      smgBloom = Math.min(1.0, smgBloom + 0.22);
    }

    cam.updateMatrixWorld();
    _ndcCenter.set(
      Number.isFinite(ctx?.aimNdcX) ? ctx.aimNdcX : 0,
      Number.isFinite(ctx?.aimNdcY) ? ctx.aimNdcY : 0,
    );
    raycaster.setFromCamera(_ndcCenter, cam);
    _rayOrigin.copy(raycaster.ray.origin);
    _rayDir.copy(raycaster.ray.direction).normalize();

    const isFpView = Boolean(ctx?.isFirstPersonView);
    const camToPlayerDist =
      ctx && typeof ctx.px === "number" && typeof ctx.pz === "number"
        ? Math.hypot(_rayOrigin.x - ctx.px, _rayOrigin.z - ctx.pz)
        : 0;
    const minHitDist = isFpView ? 0.15 : Math.max(0.25, camToPlayerDist - 0.22);

    raycaster.near = minHitDist;
    raycaster.far = spec.range;

    // Determine muzzle tracer start position
    if (isFpView && fpViewMount.visible) {
      fpViewMount.getWorldPosition(_muzzlePos);
    } else if (rightArmMount.visible) {
      rightArmMount.getWorldPosition(_muzzlePos);
    } else {
      _muzzlePos.copy(_rayOrigin).addScaledVector(_rayDir, minHitDist + 0.3);
    }

    // Orthonormal basis around camera center ray for cone spread
    _camRight.crossVectors(_rayDir, _upAxis);
    if (_camRight.lengthSq() < 1e-6) {
      _camRight.set(1, 0, 0);
    } else {
      _camRight.normalize();
    }
    _camUp.crossVectors(_camRight, _rayDir).normalize();

    const effSpreadDeg =
      spec.id === "smg" ? spec.spreadDeg + smgBloom * (spec.bloomMaxDeg || 5.5) : spec.spreadDeg || 0;
    const halfSpreadRad = (effSpreadDeg * 0.5 * Math.PI) / 180;
    const maxOffsetRadius = Math.tan(halfSpreadRad);

    const worldTargets = collectWorldHitTargets(ctx || {});
    const noobRoots = [];
    if (Array.isArray(ctx?.noobNpcs)) {
      for (const n of ctx.noobNpcs) {
        if (n?.rig?.root) noobRoots.push(n.rig.root);
      }
    }
    const excludeRoots = [...(ctx?.excludeHitRoots || []), ...noobRoots];

    const npcHitDamageAcc = new Map();
    const pellets = spec.pellets || 1;

    for (let p = 0; p < pellets; p++) {
      _pelletDir.copy(_rayDir);
      if (maxOffsetRadius > 1e-5) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * maxOffsetRadius;
        _pelletDir
          .addScaledVector(_camRight, Math.cos(ang) * rad)
          .addScaledVector(_camUp, Math.sin(ang) * rad)
          .normalize();
      }

      raycaster.ray.origin.copy(_rayOrigin);
      raycaster.ray.direction.copy(_pelletDir);
      hitResults.length = 0;
      if (worldTargets.length > 0) {
        raycaster.intersectObjects(worldTargets, true, hitResults);
      }

      let wallHit = null;
      for (let i = 0; i < hitResults.length; i++) {
        const h = hitResults[i];
        if (!h || h.distance < minHitDist) continue;
        if (hasExcludedAncestor(h.object, excludeRoots)) continue;
        wallHit = h;
        break;
      }
      const maxSearchDist = wallHit ? wallHit.distance : spec.range;

      // Test ray against NPCs & Remote Players closer than wallHit
      let bestNpc = null;
      let bestNpcT = maxSearchDist;

      if (Array.isArray(ctx?.villagers)) {
        for (const v of ctx.villagers) {
          if (!v || !v.group?.visible) continue;
          const tHit = rayIntersectsNpcCylinder(_rayOrigin, _pelletDir, minHitDist, bestNpcT, v.x, v.y || 0, v.z);
          if (tHit > 0 && tHit < bestNpcT) {
            bestNpcT = tHit;
            bestNpc = { kind: "villager", ref: v, name: v.data?.name || "Villager", flashRoot: v.group };
          }
        }
      }

      if (Array.isArray(ctx?.noobNpcs)) {
        for (const n of ctx.noobNpcs) {
          if (!n || !n.rig?.root) continue;
          const tHit = rayIntersectsNpcCylinder(_rayOrigin, _pelletDir, minHitDist, bestNpcT, n.x, n.y || 0, n.z);
          if (tHit > 0 && tHit < bestNpcT) {
            bestNpcT = tHit;
            bestNpc = { kind: "noob", ref: n, name: n.name || "Classic Noob", flashRoot: n.rig.root };
          }
        }
      }

      if (ctx?.remotePlayers && typeof ctx.remotePlayers.forEach === "function") {
        ctx.remotePlayers.forEach((peer) => {
          if (!peer || !peer.rig?.root) return;
          const tHit = rayIntersectsNpcCylinder(
            _rayOrigin,
            _pelletDir,
            minHitDist,
            bestNpcT,
            peer.curX ?? 0,
            peer.curY ?? 0,
            peer.curZ ?? 0,
          );
          if (tHit > 0 && tHit < bestNpcT) {
            bestNpcT = tHit;
            bestNpc = { kind: "remote_player", ref: peer, name: peer.name || "Player", flashRoot: peer.rig.root };
          }
        });
      }

      if (bestNpc) {
        _hitPt.copy(_rayOrigin).addScaledVector(_pelletDir, bestNpcT);
        spawnTracer(_muzzlePos, _hitPt);
        const prev = npcHitDamageAcc.get(bestNpc.ref);
        if (prev) {
          prev.totalDamage += spec.damage;
        } else {
          npcHitDamageAcc.set(bestNpc.ref, {
            target: bestNpc,
            totalDamage: spec.damage,
            dirX: _pelletDir.x,
            dirZ: _pelletDir.z,
          });
        }
      } else if (wallHit) {
        _hitPt.copy(wallHit.point);
        if (wallHit.face && wallHit.object) {
          _normalMat.getNormalMatrix(wallHit.object.matrixWorld);
          _hitNormal.copy(wallHit.face.normal).applyMatrix3(_normalMat).normalize();
        } else {
          _hitNormal.copy(_pelletDir).negate();
        }
        spawnTracer(_muzzlePos, _hitPt);
        const destructible = findAncestorEntityOrVehicle(wallHit.object, ctx);
        if (destructible) {
          spawnSparks(_hitPt, _hitNormal, pellets > 1 ? 3 : 5);
          const prev = npcHitDamageAcc.get(destructible.ref);
          if (prev) {
            prev.totalDamage += spec.damage;
          } else {
            npcHitDamageAcc.set(destructible.ref, {
              target: destructible,
              totalDamage: spec.damage,
              dirX: _pelletDir.x,
              dirZ: _pelletDir.z,
            });
          }
        } else {
          spawnSparks(_hitPt, _hitNormal, pellets > 1 ? 3 : 6);
          spawnDecal(_hitPt, _hitNormal);
        }
      } else {
        _hitPt.copy(_rayOrigin).addScaledVector(_pelletDir, spec.range);
        spawnTracer(_muzzlePos, _hitPt);
      }
    }

    // Apply aggregated pellet damage + knockback + white flash per hit NPC
    npcHitDamageAcc.forEach(({ target, totalDamage, dirX, dirZ }) => {
      const hLen = Math.hypot(dirX, dirZ) || 1;
      applyCombatHitToTarget(target, totalDamage, dirX / hLen, dirZ / hLen, spec.knockbackMult || 0.8);
      callbacks.onWeaponHit?.({
        weaponId: spec.id,
        weaponName: spec.name,
        targetName: target.name,
        damage: totalDamage,
        knockbackMult: spec.knockbackMult || 0.8,
      });
    });

    notifyHudChange();
    return true;
  }

  function triggerReload() {
    // All guns have infinite bottomless ammo; reload is not needed.
    return false;
  }

  function triggerAttack(overrideCtx = null) {
    if (!equipped) return false;
    if (equipped.spec.kind === "gun") {
      return fireGun(overrideCtx ? { ...latestCtx, ...overrideCtx } : latestCtx);
    }
    if (swingState.active) return false;
    swingState = {
      active: true,
      elapsed: 0,
      duration: equipped.spec.swingDuration,
      windupSec: equipped.spec.windupSec,
      recoverySec: equipped.spec.recoverySec,
      hitChecked: false,
      spec: equipped.spec,
    };
    audioEngine?.playPlasticClack?.(0.45);
    return true;
  }

  function computeEquippedPoseAngles() {
    if (!equipped) return null;
    if (equipped.spec.kind === "gun") {
      if (reloadState.active) {
        const p = Math.min(1, reloadState.elapsed / Math.max(0.01, reloadState.duration));
        const dip = Math.sin(p * Math.PI);
        const latch = p > 0.35 && p < 0.75 ? Math.sin((p - 0.35) * 28) * 0.08 : 0;
        return {
          rx: -1.15 - dip * 0.42 + latch,
          ry: 0.45 * dip,
          rz: -0.45 + 0.25 * dip,
          fpX: -0.05 * dip,
          fpY: -0.15 * dip + latch * 0.12,
          fpRx: -0.58 * dip,
          fpRy: 0.28 * dip,
          fpRz: 0.42 * dip,
        };
      }
      const kick = gunKickTimer > 0 ? gunKickTimer / 0.085 : 0;
      return {
        rx: -1.52 - kick * 0.24,
        ry: 0.02,
        rz: -0.45,
        fpX: 0,
        fpY: kick * 0.02,
        fpRx: kick * 0.16,
        fpRy: 0,
        fpRz: 0,
      };
    }

    if (!swingState.active) {
      return { rx: -0.64, ry: 0.05, rz: -0.06, fpX: 0, fpY: 0, fpRx: 0, fpRy: 0, fpRz: 0 };
    }
    const e = swingState.elapsed;
    const dur = Math.max(0.05, swingState.duration);
    const windup = swingState.windupSec;
    const recStart = Math.max(windup + 0.04, dur - swingState.recoverySec);

    if (e < windup) {
      const p = e / windup;
      return {
        rx: -0.64 - p * 1.68,
        ry: 0.05 + p * 0.28,
        rz: -0.06 + p * 0.26,
        fpX: p * 0.06,
        fpY: p * 0.1,
        fpRx: p * 0.45,
        fpRy: -p * 0.22,
        fpRz: -p * 0.28,
      };
    }
    if (e < recStart) {
      const p = (e - windup) / Math.max(0.02, recStart - windup);
      return {
        rx: -2.32 + p * 2.15,
        ry: 0.33 - p * 0.85,
        rz: 0.2 - p * 0.54,
        fpX: 0.06 - p * 0.28,
        fpY: 0.1 - p * 0.18,
        fpRx: 0.45 - p * 1.65,
        fpRy: -0.22 + p * 0.72,
        fpRz: -0.28 + p * 0.92,
      };
    }
    const p = Math.min(1, (e - recStart) / Math.max(0.02, dur - recStart));
    return {
      rx: -0.17 - p * 0.47,
      ry: -0.52 + p * 0.57,
      rz: -0.34 + p * 0.28,
      fpX: -0.22 + p * 0.22,
      fpY: -0.08 + p * 0.08,
      fpRx: -1.2 + p * 1.2,
      fpRy: 0.5 - p * 0.5,
      fpRz: 0.64 - p * 0.64,
    };
  }

  // ---------------- Frame Update (accepts `(dt, fp, extraCtx)` or `(dt, t, ctx)`) ----------------
  function update(dt, fpOrTime = {}, extraCtx = {}) {
    const safeDt = Math.max(0, Math.min(0.1, dt || 0.016));
    const hasFpObj = fpOrTime && typeof fpOrTime === "object";
    const fpObj = hasFpObj ? fpOrTime : null;
    const t = typeof extraCtx.t === "number" ? extraCtx.t : !hasFpObj && typeof fpOrTime === "number" ? fpOrTime : (simTimeSec += safeDt);

    const ctx = {
      ...extraCtx,
      px: extraCtx.px ?? fpObj?.x ?? 0,
      feetY: extraCtx.feetY ?? fpObj?.feetY ?? 0,
      pz: extraCtx.pz ?? fpObj?.z ?? 0,
      yaw: extraCtx.yaw ?? fpObj?.yaw ?? 0,
      charYaw: extraCtx.charYaw ?? fpObj?.charYaw ?? fpObj?.yaw ?? 0,
      walkActive: extraCtx.walkActive ?? Boolean(fpObj?.active),
    };
    latestCtx = ctx;

    // 1. Animate & respawn fixed weapon pedestals (30s)
    for (const ped of pedestals) {
      if (ped.available) {
        ped.displayPivot.visible = true;
        ped.displayPivot.rotation.y = t * 1.7 + ped.phase;
        ped.displayPivot.position.y = 0.78 + Math.sin(t * 2.6 + ped.phase) * 0.08;
      } else {
        ped.respawnTimer -= safeDt;
        if (ped.respawnTimer <= 0) {
          ped.available = true;
          ped.respawnTimer = 0;
          ped.displayPivot.visible = true;
          ped.accentMat.emissiveIntensity = 0.72;
        }
      }
    }

    // 2. Step & despawn ground drops after 10s
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.ttl -= safeDt;
      if (d.ttl <= 0) {
        removeDropAt(i);
      } else {
        d.mesh.rotation.z += safeDt * 1.1;
        d.group.position.y = d.y + 0.18 + Math.sin(t * 3.0 + i) * 0.03;
      }
    }

    // 3. Step tracer & spark pools
    for (let i = 0; i < MAX_TRACERS; i++) {
      const tr = tracerPool[i];
      if (tr.timer > 0) {
        tr.timer -= safeDt;
        if (tr.timer <= 0) tr.mesh.visible = false;
      }
    }

    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      s.timer -= safeDt;
      if (s.timer <= 0) {
        s.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        sparkInst.setMatrixAt(i, _dummy.matrix);
      } else {
        s.vy -= 9.81 * safeDt;
        s.x += s.vx * safeDt;
        s.y += s.vy * safeDt;
        s.z += s.vz * safeDt;
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.scale.setScalar(Math.max(0.25, s.timer * 3.2));
        _dummy.updateMatrix();
        sparkInst.setMatrixAt(i, _dummy.matrix);
      }
      sparksDirty = true;
    }
    if (sparksDirty) {
      sparkInst.instanceMatrix.needsUpdate = true;
      sparksDirty = false;
    }

    for (let i = 0; i < MAX_WRECK_BRICKS; i++) {
      const b = wreckBricks[i];
      if (!b.active) continue;
      b.timer -= safeDt;
      if (b.timer <= 0) {
        b.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        wreckInst.setMatrixAt(i, _dummy.matrix);
      } else {
        b.vy -= 14.5 * safeDt;
        b.x += b.vx * safeDt;
        b.y += b.vy * safeDt;
        b.z += b.vz * safeDt;
        const groundY = getGroundHeight(b.x, b.z) + 0.14;
        if (b.y < groundY) {
          b.y = groundY;
          b.vy = Math.abs(b.vy) * 0.32;
          b.vx *= 0.72;
          b.vz *= 0.72;
        }
        b.rx += b.wx * safeDt;
        b.ry += b.wy * safeDt;
        b.rz += b.wz * safeDt;
        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(b.rx, b.ry, b.rz);
        _dummy.scale.setScalar(Math.min(1, b.timer * 1.4));
        _dummy.updateMatrix();
        wreckInst.setMatrixAt(i, _dummy.matrix);
      }
      wrecksDirty = true;
    }
    if (wrecksDirty) {
      wreckInst.instanceMatrix.needsUpdate = true;
      wrecksDirty = false;
    }

    // 4. Step white hit flashes
    stepFlashes(safeDt);

    // 5. Step firearm cooldowns, bloom decay, recoil kick/recovery & reload timer
    if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - safeDt);
    if (gunKickTimer > 0) gunKickTimer = Math.max(0, gunKickTimer - safeDt);
    if (fireCooldown <= 0 && smgBloom > 0) {
      smgBloom = Math.max(0, smgBloom - safeDt * 2.6);
    }

    if (fpObj) {
      if (pendingRecoilAdd > 0) {
        fpObj.pitch = Math.max(-1.42, Math.min(1.42, (fpObj.pitch || 0) + pendingRecoilAdd));
        fpObj.goalPitch = Math.max(-1.42, Math.min(1.42, (fpObj.goalPitch || 0) + pendingRecoilAdd));
        pendingRecoilAdd = 0;
      }
      if (recoilRecoverTimer > 0 && recoilRecoverRemaining > 0) {
        const frac = Math.min(1, safeDt / recoilRecoverTimer);
        const stepDown = recoilRecoverRemaining * frac;
        fpObj.pitch = Math.max(-1.42, Math.min(1.42, (fpObj.pitch || 0) - stepDown));
        fpObj.goalPitch = Math.max(-1.42, Math.min(1.42, (fpObj.goalPitch || 0) - stepDown));
        recoilRecoverRemaining -= stepDown;
        recoilRecoverTimer = Math.max(0, recoilRecoverTimer - safeDt);
      }
    }

    if (reloadState.active) {
      reloadState.elapsed += safeDt;
      if (reloadState.elapsed >= reloadState.duration) {
        reloadState.active = false;
        reloadState.elapsed = 0;
        if (equipped && equipped.spec.kind === "gun") {
          const needed = Math.min(
            equipped.spec.magSize - equipped.ammoInMag,
            equipped.reserveAmmo,
          );
          equipped.ammoInMag += needed;
          equipped.reserveAmmo -= needed;
          audioEngine?.playPlasticClack?.(0.95);
        }
        notifyHudChange();
      }
    }

    // 6. Keep equipped mounts synced to rightArm (3P) / fpCamera (1P)
    const walkVisible = Boolean(ctx.walkActive && !ctx.hiddenInVehicleOrInterior);
    const isFpView = Boolean(ctx.isFirstPersonView);

    if (ctx.rightArm && rightArmMount.parent !== ctx.rightArm) {
      ctx.rightArm.add(rightArmMount);
    }
    if (ctx.fpCamera && fpViewMount.parent !== ctx.fpCamera) {
      ctx.fpCamera.add(fpViewMount);
    }

    rightArmMount.visible = Boolean(equipped && walkVisible && !isFpView);
    fpViewMount.visible = Boolean(equipped && walkVisible && isFpView);

    // 7. Advance melee swing windup / hitbox / recovery
    if (swingState.active) {
      swingState.elapsed += safeDt;
      if (!swingState.hitChecked && swingState.elapsed >= swingState.windupSec) {
        swingState.hitChecked = true;
        performMeleeHit(ctx, swingState.spec);
      }
      if (swingState.elapsed >= swingState.duration) {
        swingState.active = false;
        swingState.hitChecked = false;
      }
    }

    // 8. Continuous held-fire (e.g. SMG rapid fire while holding F or locked mouse 0)
    if (ctx.fireHeld && walkVisible && equipped?.spec?.kind === "gun" && !reloadState.active && fireCooldown <= 0) {
      fireGun(ctx);
    }

    // 9. Apply pose angles to rightArm and 1P viewmodel
    const pose = computeEquippedPoseAngles();
    if (pose && walkVisible) {
      if (isFpView) {
        fpViewMount.position.set(fpBasePos.x + pose.fpX, fpBasePos.y + pose.fpY, fpBasePos.z);
        fpViewMount.rotation.set(fpBaseRot.x + pose.fpRx, fpBaseRot.y + pose.fpRy, fpBaseRot.z + pose.fpRz);
      } else if (ctx.rightArm && (swingState.active || reloadState.active || equipped?.spec?.kind === "gun")) {
        // Match the third-person camera pitch + unlocked mouse aim offset so the barrel tracks the crosshair.
        const aimPitch = equipped?.spec?.kind === "gun" ? Number(ctx.aimPitch) || 0 : 0;
        const mousePitch = equipped?.spec?.kind === "gun" ? (Number(ctx.aimNdcY) || 0) * -0.35 : 0;
        const mouseYaw = equipped?.spec?.kind === "gun" ? (Number(ctx.aimNdcX) || 0) * -0.45 : 0;
        ctx.rightArm.rotation.set(pose.rx + aimPitch + mousePitch, pose.ry + mouseYaw, pose.rz);
      } else if (ctx.rightArm && ctx.isIdlePose) {
        ctx.rightArm.rotation.x = pose.rx;
        ctx.rightArm.rotation.z = pose.rz;
      }
    }
  }

  function dispose() {
    for (let i = activeFlashes.length - 1; i >= 0; i--) {
      for (const item of activeFlashes[i].entries) {
        item.mesh.material = item.origMat;
      }
      activeFlashes.splice(i, 1);
    }
    while (drops.length > 0) {
      removeDropAt(drops.length - 1);
    }
    clearEquippedMeshes();
    rightArmMount.parent?.remove(rightArmMount);
    fpViewMount.parent?.remove(fpViewMount);
    sparkInst.dispose();
    wreckInst.dispose();
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((tx) => tx.dispose());
  }

  return {
    root,
    WEAPON_SPECS,
    getNearbyInteraction,
    triggerInteractionAt,
    triggerAttack,
    triggerReload,
    equipWeapon,
    unequipWeapon,
    hasEquippedWeapon: () => Boolean(equipped),
    isGunEquipped: () => Boolean(equipped && equipped.spec.kind === "gun"),
    isSwinging: () => swingState.active,
    isReloading: () => reloadState.active,
    getHudState,
    getPedestals: () => pedestals,
    getDrops: () => drops,
    getActiveDecalCount: () => activeDecalCount,
    update,
    dispose,
  };
}

// TODO: sync weapon state via multiplayer hub
