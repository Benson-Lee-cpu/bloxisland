// GTA-Style Vehicle & Aircraft Driving System for Bloxisland
// Integrates seamlessly with Brookhaven Sports Car, Police Cruiser, and a playable Skyhawk Stunt Plane.
// Modules:
//  1. Enter / Drive / Exit State Machine (safe obstacle-checked exit + mid-air parachute)
//  2. Sub-stepped Ground Vehicle Physics (speed-sensitive steering, handbrake drift, momentum impacts)
//  3. Arcade-Realistic Aircraft Flight Physics (throttle, pitch, roll/yaw, lift/stall, soft airspace boundary)
//  4. Water Splash Particle Pool & Buoyancy

import * as THREE from "three";

const SUBSTEPS = 5;
const GRAVITY = 16.5;
const AIRCRAFT_TAKEOFF_SPEED = 10.5;
const AIRCRAFT_STALL_SPEED = 7.2;
const AIRSPACE_SOFT_RADIUS = 128;
const AIRSPACE_MAX_Y = 72;
const WATER_SURFACE_Y = -0.56;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapPi(rad) {
  let a = Number(rad) || 0;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createGtaVehicleSystem({
  scene,
  physicsSandbox,
  getIslandGroundHeight,
  getWalkSurfaceHeight,
  resolveWalkPosition,
  audioEngine,
}) {
  const root = new THREE.Group();
  root.name = "gta-vehicles-root";
  scene.add(root);

  const geos = [];
  const mats = [];
  const tGeo = (g) => {
    geos.push(g);
    return g;
  };
  const tMat = (m) => {
    mats.push(m);
    return m;
  };

  // ---------------- 1. Build Parked Voxel Stunt Plane + Runway Pad ----------------
  const PLANE_HOME = { x: 52, z: 36, yaw: -Math.PI * 0.72 };
  const planeGroup = new THREE.Group();
  planeGroup.name = "gta-skyhawk-plane";

  const bodyMat = tMat(new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.42, metalness: 0.18 }));
  const accentMat = tMat(new THREE.MeshStandardMaterial({ color: 0xff4b3e, roughness: 0.38, metalness: 0.22 }));
  const wingMat = tMat(new THREE.MeshStandardMaterial({ color: 0x00a2ff, roughness: 0.45, metalness: 0.15 }));
  const glassMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x9be7ff,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const darkMat = tMat(new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.65, metalness: 0.25 }));

  // Fuselage
  const fuselage = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.35, 1.05, 4.4)), bodyMat);
  fuselage.position.set(0, 1.08, 0);
  fuselage.castShadow = true;
  planeGroup.add(fuselage);

  // Nose & Cowling
  const nose = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.08, 0.85, 0.85)), accentMat);
  nose.position.set(0, 1.04, 2.5);
  planeGroup.add(nose);

  // Cockpit Canopy
  const canopy = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.95, 0.56, 1.55)), glassMat);
  canopy.position.set(0, 1.72, 0.25);
  planeGroup.add(canopy);

  // Main Wings
  const mainWing = new THREE.Mesh(tGeo(new THREE.BoxGeometry(6.8, 0.18, 1.45)), wingMat);
  mainWing.position.set(0, 1.15, 0.45);
  mainWing.castShadow = true;
  planeGroup.add(mainWing);

  // Wingtip Stripes + Navigation Strobe Lights
  const navRedMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xff2b3d, emissive: 0xff2b3d, emissiveIntensity: 1.5 }),
  );
  const navGreenMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x22e56b, emissive: 0x22e56b, emissiveIntensity: 1.5 }),
  );
  for (const sx of [-3.25, 3.25]) {
    const tip = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.45, 0.22, 1.48)), accentMat);
    tip.position.set(sx, 1.16, 0.45);
    const navLed = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.16, 0.16, 0.22)),
      sx < 0 ? navRedMat : navGreenMat,
    );
    navLed.position.set(sx < 0 ? -3.48 : 3.48, 1.18, 0.45);
    planeGroup.add(tip, navLed);
  }

  // Tail Stabilizers
  const tailH = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.5, 0.14, 0.72)), wingMat);
  tailH.position.set(0, 1.22, -2.05);
  planeGroup.add(tailH);
  const tailV = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 1.05, 0.85)), accentMat);
  tailV.position.set(0, 1.78, -2.0);
  planeGroup.add(tailV);

  // Landing Gear Wheels
  const gearWheelGeo = tGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10));
  gearWheelGeo.rotateZ(Math.PI * 0.5);
  for (const [gx, gz] of [
    [-0.85, 1.1],
    [0.85, 1.1],
    [0, -1.85],
  ]) {
    const strut = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.1, 0.52, 0.1)), darkMat);
    strut.position.set(gx, 0.55, gz);
    const wheel = new THREE.Mesh(gearWheelGeo, darkMat);
    wheel.position.set(gx, 0.28, gz);
    planeGroup.add(strut, wheel);
  }

  // Spinning Propeller
  const propGroup = new THREE.Group();
  propGroup.position.set(0, 1.04, 3.0);
  const blade1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.1, 0.16, 0.08)), darkMat);
  const blade2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 2.1, 0.08)), darkMat);
  const spinner = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.3, 0.3, 0.28)), accentMat);
  propGroup.add(blade1, blade2, spinner);
  planeGroup.add(propGroup);

  const planeHomeY = getIslandGroundHeight(PLANE_HOME.x, PLANE_HOME.z);
  planeGroup.position.set(PLANE_HOME.x, planeHomeY, PLANE_HOME.z);
  planeGroup.rotation.y = PLANE_HOME.yaw;
  root.add(planeGroup);

  // Helipad / Airstrip Pad Marker
  const padGeo = tGeo(new THREE.CylinderGeometry(4.6, 4.8, 0.14, 24));
  const padMat = tMat(new THREE.MeshStandardMaterial({ color: 0x3b4250, roughness: 0.85 }));
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(PLANE_HOME.x, planeHomeY + 0.05, PLANE_HOME.z);
  padMesh.receiveShadow = true;
  root.add(padMesh);

  const padRingGeo = tGeo(new THREE.RingGeometry(3.5, 3.9, 24));
  padRingGeo.rotateX(-Math.PI * 0.5);
  const padRingMat = tMat(
    new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide }),
  );
  const padRing = new THREE.Mesh(padRingGeo, padRingMat);
  padRing.position.set(PLANE_HOME.x, planeHomeY + 0.13, PLANE_HOME.z);
  root.add(padRing);

  const aircraftState = {
    id: "gta-skyhawk-plane",
    kind: "aircraft",
    name: "Bloxisland Skyhawk Plane",
    group: planeGroup,
    propGroup,
    playerDriven: false,
    x: PLANE_HOME.x,
    y: planeHomeY,
    z: PLANE_HOME.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: PLANE_HOME.yaw,
    pitch: 0,
    roll: 0,
    forwardSpeed: 0,
    throttle: 0,
    propAngle: 0,
    grounded: true,
    hw: 3.1,
    hl: 2.5,
  };

  // ---------------- 1B. Build Leonida Swamp Airboat (Amphibious Water + Beach Vehicle) ----------------
  const AIRBOAT_HOME = { x: 68, z: 52, yaw: Math.PI * 0.25 };
  const airboatGroup = new THREE.Group();
  airboatGroup.name = "gta-leonida-airboat";
  const hullMat = tMat(new THREE.MeshStandardMaterial({ color: 0x35d0ba, roughness: 0.36, metalness: 0.25 }));
  const stripeMat = tMat(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4, metalness: 0.15 }));
  const cageMat = tMat(new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.55, metalness: 0.5 }));

  // Flat-bottom airboat hull + upturned bow
  const boatHull = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.15, 0.44, 4.1)), hullMat);
  boatHull.position.set(0, 0.28, 0);
  boatHull.castShadow = true;
  const boatBow = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.9, 0.42, 0.85)), stripeMat);
  boatBow.position.set(0, 0.36, 2.25);
  boatBow.rotation.x = -0.22;
  const boatDeck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.75, 0.14, 3.6)), darkMat);
  boatDeck.position.set(0, 0.52, -0.05);
  // Elevated captain seat + console
  const boatSeat = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.86, 0.72, 0.76)), accentMat);
  boatSeat.position.set(0, 0.92, 0.35);
  const boatConsole = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.74, 0.52, 0.42)), cageMat);
  boatConsole.position.set(0, 0.84, 1.2);
  // Rear giant fan cage & twin rudders
  const fanShroud = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.06, 1.06, 0.28, 16, 1, true)), cageMat);
  fanShroud.rotation.x = Math.PI * 0.5;
  fanShroud.position.set(0, 1.48, -1.55);
  const fanMount = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.32, 1.05, 0.35)), cageMat);
  fanMount.position.set(0, 0.98, -1.55);
  const rudderL = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.9, 0.42)), stripeMat);
  rudderL.position.set(-0.42, 1.48, -1.85);
  const rudderR = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.08, 0.9, 0.42)), stripeMat);
  rudderR.position.set(0.42, 1.48, -1.85);

  const airboatFanGroup = new THREE.Group();
  airboatFanGroup.position.set(0, 1.48, -1.52);
  const fanB1 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.78, 0.16, 0.06)), stripeMat);
  const fanB2 = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.16, 1.78, 0.06)), stripeMat);
  const fanHub = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 10)), accentMat);
  fanHub.rotation.x = Math.PI * 0.5;
  airboatFanGroup.add(fanB1, fanB2, fanHub);

  airboatGroup.add(
    boatHull,
    boatBow,
    boatDeck,
    boatSeat,
    boatConsole,
    fanShroud,
    fanMount,
    rudderL,
    rudderR,
    airboatFanGroup,
  );
  const airboatHomeY = Math.max(WATER_SURFACE_Y + 0.12, getIslandGroundHeight(AIRBOAT_HOME.x, AIRBOAT_HOME.z));
  airboatGroup.position.set(AIRBOAT_HOME.x, airboatHomeY, AIRBOAT_HOME.z);
  airboatGroup.rotation.y = AIRBOAT_HOME.yaw;
  root.add(airboatGroup);

  const airboatState = {
    id: "gta-airboat",
    kind: "airboat",
    name: "Leonida Swamp Airboat",
    group: airboatGroup,
    fanGroup: airboatFanGroup,
    playerDriven: false,
    x: AIRBOAT_HOME.x,
    y: airboatHomeY,
    z: AIRBOAT_HOME.z,
    vx: 0,
    vz: 0,
    yaw: AIRBOAT_HOME.yaw,
    forwardSpeed: 0,
    lateralSpeed: 0,
    fanAngle: 0,
    hw: 1.15,
    hl: 2.15,
  };

  // ---------------- 2. Parachute Canopy Rig (shown during mid-air exit) ----------------
  const parachuteGroup = new THREE.Group();
  parachuteGroup.visible = false;
  const canopyMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.55, side: THREE.DoubleSide }),
  );
  const canopyTrimMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
  );
  const chuteDome = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.2, 0.45, 2.2)), canopyMat);
  chuteDome.position.set(0, 3.2, 0);
  const chuteStripe = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.1, 0.48, 2.24)), canopyTrimMat);
  chuteStripe.position.set(0, 3.22, 0);
  parachuteGroup.add(chuteDome, chuteStripe);
  for (const [cx, cz] of [
    [-1.4, -0.9],
    [1.4, -0.9],
    [-1.4, 0.9],
    [1.4, 0.9],
  ]) {
    const cord = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.04, 1.9, 0.04)), darkMat);
    cord.position.set(cx * 0.55, 2.25, cz * 0.55);
    cord.rotation.z = cx > 0 ? -0.32 : 0.32;
    cord.rotation.x = cz > 0 ? 0.22 : -0.22;
    parachuteGroup.add(cord);
  }
  root.add(parachuteGroup);

  // ---------------- 3. Pooled Water Splash Droplets ----------------
  const SPLASH_POOL = 48;
  const splashGeo = tGeo(new THREE.BoxGeometry(0.22, 0.22, 0.22));
  const splashMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x8be4ff,
      emissive: 0x2a88c8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const splashParticles = [];
  for (let i = 0; i < SPLASH_POOL; i++) {
    const m = new THREE.Mesh(splashGeo, splashMat);
    m.visible = false;
    root.add(m);
    splashParticles.push({ mesh: m, active: false, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  }
  let splashCooldown = 0;

  function spawnSplash(x, y, z, count = 8, intensity = 1) {
    let spawned = 0;
    for (let i = 0; i < splashParticles.length && spawned < count; i++) {
      const p = splashParticles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0.45 + Math.random() * 0.35;
      p.x = x + (Math.random() - 0.5) * 1.6;
      p.y = Math.max(WATER_SURFACE_Y + 0.15, y);
      p.z = z + (Math.random() - 0.5) * 1.6;
      const ang = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 3.2) * intensity;
      p.vx = Math.cos(ang) * spd;
      p.vy = (3.4 + Math.random() * 3.6) * intensity;
      p.vz = Math.sin(ang) * spd;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.visible = true;
      spawned++;
    }
  }

  function stepSplashes(dt) {
    if (splashCooldown > 0) splashCooldown = Math.max(0, splashCooldown - dt);
    for (const p of splashParticles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14.0 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      const s = clamp(p.life * 2.0, 0.25, 1.1);
      p.mesh.scale.setScalar(s);
    }
  }

  // ---------------- 4. Vehicle Registry & State Machine ----------------
  let activeDrive = null; // { kind: "car" | "aircraft", id, vehicle, speed, lateralSpeed, steerAngle, ... }
  let collisionSfxCooldown = 0;
  let skidSfxCooldown = 0;
  let boundaryWarnCooldown = 0;
  let waterWarnCooldown = 0;

  function getDrivableEntries() {
    const entries = [];
    const bVehs = physicsSandbox?.getKinematicVehicles?.() || [];
    for (let i = 0; i < bVehs.length; i++) {
      const v = bVehs[i];
      entries.push({
        id: `gta-car-${v.kind || i}`,
        kind: "car",
        name: v.name || "Sports Car",
        vehicle: v,
      });
    }
    entries.push({
      id: aircraftState.id,
      kind: "aircraft",
      name: aircraftState.name,
      vehicle: aircraftState,
    });
    entries.push({
      id: airboatState.id,
      kind: "airboat",
      name: airboatState.name,
      vehicle: airboatState,
    });
    return entries;
  }

  function findNearestInteractableVehicle(px, pz, maxDist = 4.6) {
    if (activeDrive) {
      return {
        kind: "exit_gta_vehicle",
        id: activeDrive.id,
        label: activeDrive.kind === "aircraft" && activeDrive.vehicle.y - getIslandGroundHeight(activeDrive.vehicle.x, activeDrive.vehicle.z) > 2.2
          ? "Parachute / Exit Plane"
          : `Exit ${activeDrive.name}`,
        keyHint: "E",
      };
    }
    let best = null;
    let bestDist = maxDist;
    for (const entry of getDrivableEntries()) {
      const v = entry.vehicle;
      if (v.destroyedTimer > 0) continue;
      const d = Math.hypot(px - v.x, pz - v.z);
      const reach = entry.kind === "aircraft" ? maxDist + 1.4 : maxDist;
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = {
          kind: "enter_gta_vehicle",
          id: entry.id,
          vehicleKind: entry.kind,
          label:
            entry.kind === "aircraft"
              ? `Fly ${entry.name}`
              : entry.kind === "airboat"
                ? `Pilot ${entry.name}`
                : `Drive ${entry.name}`,
          keyHint: "E",
        };
      }
    }
    return best;
  }

  function pickVehicleByRaycaster(raycaster) {
    const entries = getDrivableEntries();
    const groups = entries.map((e) => e.vehicle.group).filter(Boolean);
    if (groups.length === 0) return null;
    const hits = raycaster.intersectObjects(groups, true);
    if (!hits || hits.length === 0) return null;
    const hitObj = hits[0].object;
    for (const entry of entries) {
      let cur = hitObj;
      while (cur) {
        if (cur === entry.vehicle.group) return entry;
        cur = cur.parent;
      }
    }
    return null;
  }

  function enterVehicle(vehicleId) {
    const entry = getDrivableEntries().find((e) => e.id === vehicleId);
    if (!entry) return { ok: false };
    if (activeDrive && activeDrive.id === vehicleId) return { ok: true, kind: activeDrive.kind };
    if (activeDrive) exitVehicle();

    const v = entry.vehicle;
    v.playerDriven = true;
    v.parked = false;

    if (entry.kind === "car") {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const initSpeed = (v.vx || 0) * fwdX + (v.vz || 0) * fwdZ;
      activeDrive = {
        id: entry.id,
        kind: "car",
        name: entry.name,
        vehicle: v,
        forwardSpeed: clamp(initSpeed, -8, 22),
        lateralSpeed: 0,
        steerAngle: 0,
        y: getIslandGroundHeight(v.x, v.z),
        vy: 0,
      };
    } else if (entry.kind === "airboat") {
      activeDrive = {
        id: entry.id,
        kind: "airboat",
        name: entry.name,
        vehicle: v,
        steerAngle: 0,
      };
    } else {
      activeDrive = {
        id: entry.id,
        kind: "aircraft",
        name: entry.name,
        vehicle: v,
        steerAngle: 0,
      };
    }

    audioEngine?.playUiClick?.();
    return {
      ok: true,
      kind: activeDrive.kind,
      name: activeDrive.name,
      yaw: v.yaw,
      x: v.x,
      z: v.z,
    };
  }

  function computeSafeExitPose(v, kind) {
    const gy = getIslandGroundHeight(v.x, v.z);
    if (kind === "aircraft" && v.y - gy > 2.2) {
      return {
        x: v.x,
        y: v.y - 0.5,
        z: v.z,
        yaw: v.yaw,
        parachute: true,
      };
    }
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const sideDist = kind === "aircraft" ? 3.8 : 2.3;
    const candidates = [
      [v.x + rightX * sideDist, v.z + rightZ * sideDist],
      [v.x - rightX * sideDist, v.z - rightZ * sideDist],
      [v.x - fwdX * 3.2, v.z - fwdZ * 3.2],
      [v.x + fwdX * 3.2, v.z + fwdZ * 3.2],
      [v.x, v.z],
    ];
    for (const [cx, cz] of candidates) {
      const [rx, rz] = resolveWalkPosition(cx, cz, gy);
      const resolvedStatic = physicsSandbox?.resolveStaticColliders
        ? physicsSandbox.resolveStaticColliders(rx, rz, gy, 0.45)
        : [rx, rz];
      const distFromAttempt = Math.hypot(resolvedStatic[0] - cx, resolvedStatic[1] - cz);
      if (distFromAttempt < 0.75) {
        const sy = getWalkSurfaceHeight(resolvedStatic[0], resolvedStatic[1], gy);
        return { x: resolvedStatic[0], y: sy, z: resolvedStatic[1], yaw: v.yaw, parachute: false };
      }
    }
    const fallbackY = getWalkSurfaceHeight(v.x, v.z, gy);
    return { x: v.x, y: fallbackY + 1.8, z: v.z, yaw: v.yaw, parachute: false };
  }

  function exitVehicle() {
    if (!activeDrive) return null;
    const { vehicle: v, kind, name } = activeDrive;
    const exitPose = computeSafeExitPose(v, kind);
    v.playerDriven = false;
    if (kind === "car") {
      // Keep car parked where left; slow down smoothly. The parked flag
      // stops the traffic-route update from snapping it back to the loop.
      v.vx = 0;
      v.vz = 0;
      v.parked = true;
    } else if (exitPose.parachute) {
      // Return unmanned plane smoothly to airstrip if exited mid-air
      v.x = PLANE_HOME.x;
      v.z = PLANE_HOME.z;
      v.y = getIslandGroundHeight(PLANE_HOME.x, PLANE_HOME.z);
      v.vx = 0;
      v.vy = 0;
      v.vz = 0;
      v.forwardSpeed = 0;
      v.throttle = 0;
      v.pitch = 0;
      v.roll = 0;
      v.yaw = PLANE_HOME.yaw;
      v.grounded = true;
      v.group.position.set(v.x, v.y, v.z);
      v.group.rotation.set(0, v.yaw, 0, "YXZ");
    }
    activeDrive = null;
    audioEngine?.setVehicleEngineSound?.(false);
    audioEngine?.playUiClick?.();
    return { ...exitPose, vehicleName: name };
  }

  // ---------------- 5. Ground Vehicle Physics Step ----------------
  function stepCar(dt, t, input, cachedVillagers, callbacks, cachedCreatures) {
    const drv = activeDrive;
    const v = drv.vehicle;
    const throttle = clamp(input.inFwd || 0, -1, 1);
    const steerIn = clamp(-(input.inRight || 0), -1, 1); // A (+1 left), D (-1 right)
    const handbrake = Boolean(input.handbrake);

    const maxFwd = 22.5;
    const maxRev = 9.5;
    const accel = 16.5;
    const brakeDecel = 26.0;

    if (handbrake) {
      drv.forwardSpeed *= Math.exp(-dt * 4.2);
      if (Math.abs(drv.forwardSpeed) > 6.5 && skidSfxCooldown <= 0) {
        skidSfxCooldown = 0.28;
        audioEngine?.playSkid?.();
      }
    } else if (throttle > 0.05) {
      if (drv.forwardSpeed < -0.5) {
        drv.forwardSpeed += brakeDecel * dt;
      } else {
        drv.forwardSpeed = Math.min(maxFwd, drv.forwardSpeed + accel * throttle * dt);
      }
    } else if (throttle < -0.05) {
      if (drv.forwardSpeed > 0.5) {
        drv.forwardSpeed -= brakeDecel * dt;
      } else {
        drv.forwardSpeed = Math.max(-maxRev, drv.forwardSpeed + accel * throttle * 0.75 * dt);
      }
    } else {
      drv.forwardSpeed *= Math.exp(-dt * 2.4);
      if (Math.abs(drv.forwardSpeed) < 0.08) drv.forwardSpeed = 0;
    }

    // Speed-dependent steering sensitivity + controlled drift
    const speedAbs = Math.abs(drv.forwardSpeed);
    const speedFactor = clamp(speedAbs / 3.5, 0, 1);
    const highSpeedStability = 1.0 - clamp((speedAbs - 10) / 22, 0, 0.45);
    const steerRate = (handbrake ? 2.85 : 2.25) * speedFactor * highSpeedStability;
    const dirSign = drv.forwardSpeed >= -0.2 ? 1 : -1;
    v.yaw = wrapPi(v.yaw + steerIn * steerRate * dirSign * dt);

    // Lateral slip (drift)
    const driftTransfer = (handbrake ? 0.55 : 0.22) * steerIn * speedAbs * 0.14;
    drv.lateralSpeed = (drv.lateralSpeed + driftTransfer * dt * 8) * Math.exp(-dt * (handbrake ? 3.2 : 8.5));

    const subDt = Math.min(dt, 0.05) / SUBSTEPS;
    let hitBuilding = false;
    for (let s = 0; s < SUBSTEPS; s++) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);

      const stepVx = fwdX * drv.forwardSpeed + rightX * drv.lateralSpeed;
      const stepVz = fwdZ * drv.forwardSpeed + rightZ * drv.lateralSpeed;
      const nx = v.x + stepVx * subDt;
      const nz = v.z + stepVz * subDt;

      // Building & obstacle collision check (when moving at speed, smash through objects & buildings!)
      const [rx, rz] = resolveWalkPosition(nx, nz, drv.y, speedAbs > 2.6);
      const [sx, sz] = physicsSandbox?.resolveStaticColliders
        ? physicsSandbox.resolveStaticColliders(rx, rz, drv.y, 1.15)
        : [rx, rz];

      const pushDist = Math.hypot(sx - nx, sz - nz);
      v.x = clamp(sx, -118, 118);
      v.z = clamp(sz, -118, 118);
      if (pushDist > 0.02) {
        hitBuilding = true;
        // Clamp bounce & bleed speed to prevent flying out of bounds
        drv.forwardSpeed *= 0.56;
        drv.lateralSpeed *= 0.45;
      }
    }

    if (speedAbs > 2.6 && callbacks?.smashAt) {
      const smashRes = callbacks.smashAt(v.x, v.z, v.vx, v.vz, speedAbs, 1.05);
      if (smashRes?.hitBuilding) {
        drv.forwardSpeed *= 0.68;
      }
    }

    if (hitBuilding && speedAbs > 4.5 && collisionSfxCooldown <= 0) {
      collisionSfxCooldown = 0.28;
      audioEngine?.playBlockCrash?.();
    }

    // Ground & Ocean Water Buoyancy
    const gy = getIslandGroundHeight(v.x, v.z);
    const inWater = gy < WATER_SURFACE_Y + 0.15;
    if (inWater) {
      const floatY = WATER_SURFACE_Y + 0.08 + Math.sin(t * 4.2) * 0.06;
      drv.y += (floatY - drv.y) * (1 - Math.exp(-dt * 6));
      drv.forwardSpeed *= Math.exp(-dt * 3.5);
      if (speedAbs > 2.2 && splashCooldown <= 0) {
        splashCooldown = 0.18;
        spawnSplash(v.x, WATER_SURFACE_Y + 0.2, v.z, 6, clamp(speedAbs / 10, 0.5, 1.3));
        audioEngine?.playSplash?.();
      }
      if (waterWarnCooldown <= 0) {
        waterWarnCooldown = 3.5;
        callbacks?.onGameEvent?.("Car in water — steer back to shore or press E to exit!");
      }
    } else {
      drv.y += (gy - drv.y) * (1 - Math.exp(-dt * 18));
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    v.vx = fwdX * drv.forwardSpeed;
    v.vz = fwdZ * drv.forwardSpeed;

    v.group.position.set(v.x, drv.y, v.z);
    const bodyRoll = clamp(-steerIn * speedAbs * 0.008, -0.09, 0.09);
    v.group.rotation.set(0, v.yaw, bodyRoll, "YXZ");

    if (v.wheels) {
      for (const w of v.wheels) {
        w.rotation.x += drv.forwardSpeed * dt * 2.4;
      }
    }

    // Momentum knockdown vs Town Villagers & Creature Shatter
    if (speedAbs > 2.6 && cachedCreatures) {
      for (let i = 0; i < cachedCreatures.length; i++) {
        const cr = cachedCreatures[i];
        if (!cr || cr.shatterState?.active || cr.shatterState?.cooldown > 0) continue;
        const dist = Math.hypot(cr.x - v.x, cr.z - v.z);
        if (dist < 1.95 && Math.abs(drv.y - (cr.y || 0)) < 2.0) {
          const nx = dist > 0.01 ? (cr.x - v.x) / dist : fwdX;
          const nz = dist > 0.01 ? (cr.z - v.z) / dist : fwdZ;
          const launch = Math.max(7.2, speedAbs * 1.1);
          if (cr.triggerShatter?.(nx * launch + v.vx * 0.45, 5.2 + speedAbs * 0.25, nz * launch + v.vz * 0.45)) {
            audioEngine?.playBlockCrash?.(0.9);
            callbacks?.onGameEvent?.(`Shattered ${cr.data?.name || "character"}!`);
            callbacks?.onCreatureShattered?.(cr.data?.name);
          }
        }
      }
    }
    if (speedAbs > 3.2 && cachedVillagers) {
      for (let i = 0; i < cachedVillagers.length; i++) {
        const vil = cachedVillagers[i];
        if (!vil || !vil.group?.visible || vil.knockedState !== "normal") continue;
        const dist = Math.hypot(vil.x - v.x, vil.z - v.z);
        if (dist < 1.85 && Math.abs(drv.y - (vil.y || 0)) < 1.8) {
          const nx = dist > 0.01 ? (vil.x - v.x) / dist : fwdX;
          const nz = dist > 0.01 ? (vil.z - v.z) / dist : fwdZ;
          const launch = Math.max(7.5, speedAbs * 1.1);
          const knocked = vil.applyImpactImpulse?.(
            nx * launch + v.vx * 0.4,
            4.5 + speedAbs * 0.22,
            nz * launch + v.vz * 0.4,
            1.25,
          );
          if (knocked) {
            audioEngine?.playNpcKnock?.();
          }
        }
      }
    }

    audioEngine?.setVehicleEngineSound?.(true, "car", speedAbs / maxFwd, Math.abs(throttle));
    return {
      x: v.x,
      y: drv.y,
      z: v.z,
      vx: v.vx,
      vz: v.vz,
      yaw: v.yaw,
      speed: speedAbs,
      kind: "car",
      name: drv.name,
      inWater,
    };
  }

  // ---------------- 6. Aircraft Flight Physics Step ----------------
  function stepAircraft(dt, t, input, callbacks) {
    const v = aircraftState;
    const throttleIn = clamp(input.inFwd || 0, -1, 1);
    const steerIn = clamp(-(input.inRight || 0), -1, 1); // A/Left (+1), D/Right (-1)
    const pitchIn = clamp(input.pitchIn || 0, -1, 1); // Up/Pull (+1), Down/Dive (-1)
    const boost = Boolean(input.boost);

    // Throttle control
    if (throttleIn > 0.05) {
      v.throttle = clamp(v.throttle + 0.55 * dt, 0, 1);
    } else if (throttleIn < -0.05) {
      v.throttle = clamp(v.throttle - 0.65 * dt, 0, 1);
    }
    const effectiveThrottle = boost ? Math.min(1, v.throttle + 0.35) : v.throttle;

    const maxAirSpeed = boost ? 34.0 : 27.5;
    const targetSpeed = effectiveThrottle * maxAirSpeed;
    const speedAccel = targetSpeed > v.forwardSpeed ? 9.5 : 5.5;
    v.forwardSpeed += (targetSpeed - v.forwardSpeed) * (1 - Math.exp(-dt * speedAccel * 0.28));

    // Pitch & Roll / Yaw controls
    const groundY = Math.max(WATER_SURFACE_Y + 0.1, getIslandGroundHeight(v.x, v.z));
    v.grounded = v.y <= groundY + 0.12 && v.vy <= 0.25;

    if (v.grounded) {
      v.roll += (0 - v.roll) * (1 - Math.exp(-dt * 8));
      const groundTurn = steerIn * clamp(v.forwardSpeed / 4.5, 0, 1) * 1.45;
      v.yaw = wrapPi(v.yaw + groundTurn * dt);
      if (pitchIn > 0.1 && v.forwardSpeed > AIRCRAFT_TAKEOFF_SPEED * 0.72) {
        v.pitch = clamp(v.pitch + pitchIn * 0.9 * dt, -0.06, 0.34);
      } else {
        v.pitch += (0 - v.pitch) * (1 - Math.exp(-dt * 7));
      }
      // Takeoff lift check
      if (v.forwardSpeed > AIRCRAFT_TAKEOFF_SPEED && v.pitch > 0.04) {
        v.vy = Math.max(v.vy, (v.forwardSpeed - AIRCRAFT_TAKEOFF_SPEED) * 0.48 + v.pitch * 8.0);
        v.grounded = false;
      }
    } else {
      // Airborne flight
      const targetRoll = clamp(steerIn * 0.68, -0.78, 0.78);
      v.roll += (targetRoll - v.roll) * (1 - Math.exp(-dt * 5.2));
      v.yaw = wrapPi(v.yaw + steerIn * 1.15 * dt);
      v.pitch = clamp(v.pitch + pitchIn * 1.05 * dt, -0.62, 0.68);
      if (Math.abs(pitchIn) < 0.05) {
        v.pitch *= Math.exp(-dt * 0.8);
      }
    }

    // Lift vs Gravity + Stall behavior
    const horizSpeed = Math.max(0, v.forwardSpeed * Math.cos(v.pitch));
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    v.vx = fwdX * horizSpeed;
    v.vz = fwdZ * horizSpeed;

    if (!v.grounded) {
      const liftRatio = clamp(v.forwardSpeed / AIRCRAFT_TAKEOFF_SPEED, 0, 1.4);
      const lift = GRAVITY * clamp(liftRatio * 0.92 + v.pitch * 0.85, 0, 1.35);
      const pitchClimb = Math.sin(v.pitch) * v.forwardSpeed * 0.82;
      if (v.forwardSpeed < AIRCRAFT_STALL_SPEED) {
        // Gentle stall sink
        v.vy -= GRAVITY * 0.55 * dt;
        v.pitch = Math.max(-0.35, v.pitch - 0.35 * dt);
      } else {
        const targetVy = pitchClimb + (lift - GRAVITY) * 0.25;
        v.vy += (targetVy - v.vy) * (1 - Math.exp(-dt * 3.5));
      }
    }

    // Integrate position with sub-stepped ground/water check
    v.x += v.vx * dt;
    v.y += v.vy * dt;
    v.z += v.vz * dt;

    // Soft Airspace Boundary
    const radialDist = Math.hypot(v.x, v.z);
    if (radialDist > AIRSPACE_SOFT_RADIUS) {
      const toCenterYaw = Math.atan2(-v.x, -v.z);
      const diff = wrapPi(toCenterYaw - v.yaw);
      v.yaw = wrapPi(v.yaw + diff * clamp(dt * 1.8, 0, 0.2));
      v.x = (v.x / radialDist) * Math.min(radialDist, AIRSPACE_SOFT_RADIUS + 8);
      v.z = (v.z / radialDist) * Math.min(radialDist, AIRSPACE_SOFT_RADIUS + 8);
      if (boundaryWarnCooldown <= 0) {
        boundaryWarnCooldown = 3.5;
        callbacks?.onGameEvent?.("Airspace boundary — turning back toward Bloxisland!");
      }
    }
    if (v.y > AIRSPACE_MAX_Y) {
      v.y = AIRSPACE_MAX_Y;
      v.vy = Math.min(0, v.vy);
      v.pitch = Math.min(0, v.pitch);
    }

    // Ground & Ocean surface clamping
    const newGroundY = getIslandGroundHeight(v.x, v.z);
    const minSurfaceY = Math.max(WATER_SURFACE_Y + 0.08, newGroundY);
    if (v.y <= minSurfaceY) {
      v.y = minSurfaceY;
      if (v.vy < -6.0 && collisionSfxCooldown <= 0) {
        collisionSfxCooldown = 0.4;
        audioEngine?.playBlockCrash?.();
      }
      v.vy = 0;
      v.grounded = true;
      v.forwardSpeed *= Math.exp(-dt * 0.9);
      if (newGroundY < WATER_SURFACE_Y + 0.15 && v.forwardSpeed > 3.0 && splashCooldown <= 0) {
        splashCooldown = 0.16;
        spawnSplash(v.x, WATER_SURFACE_Y + 0.2, v.z, 8, 1.2);
        audioEngine?.playSplash?.();
      }
    } else if (v.y < WATER_SURFACE_Y + 2.2 && newGroundY < WATER_SURFACE_Y + 0.2 && v.forwardSpeed > 8.0 && splashCooldown <= 0) {
      // Low-altitude sea skim spray!
      splashCooldown = 0.22;
      spawnSplash(v.x, WATER_SURFACE_Y + 0.15, v.z, 5, 0.85);
    }

    // Ground building collision while taxiing
    if (v.y < newGroundY + 2.4) {
      const [rx, rz] = resolveWalkPosition(v.x, v.z, v.y);
      if (Math.hypot(rx - v.x, rz - v.z) > 0.03) {
        v.x = rx;
        v.z = rz;
        v.forwardSpeed *= 0.45;
        if (collisionSfxCooldown <= 0) {
          collisionSfxCooldown = 0.3;
          audioEngine?.playBlockCrash?.();
        }
      }
    }

    v.propAngle += (4.0 + effectiveThrottle * 36.0 + v.forwardSpeed * 1.1) * dt;
    v.propGroup.rotation.z = v.propAngle;
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.set(-v.pitch, v.yaw, v.roll, "YXZ");

    audioEngine?.setVehicleEngineSound?.(true, "aircraft", v.forwardSpeed / maxAirSpeed, effectiveThrottle);
    return {
      x: v.x,
      y: v.y,
      z: v.z,
      vx: v.vx,
      vz: v.vz,
      yaw: v.yaw,
      speed: v.forwardSpeed,
      throttle: effectiveThrottle,
      altitude: Math.max(0, v.y - Math.max(0, newGroundY)),
      grounded: v.grounded,
      kind: "aircraft",
      name: v.name,
    };
  }

  function stepAirboat(dt, t, input, cachedVillagers, callbacks, cachedCreatures) {
    const v = airboatState;
    const throttle = clamp(input.inFwd || 0, -1, 1);
    const steerIn = clamp(-(input.inRight || 0), -1, 1);
    const handbrake = Boolean(input.handbrake);

    const maxFwd = 20.5;
    const maxRev = 7.5;
    const accel = 14.0;

    if (handbrake) {
      v.forwardSpeed *= Math.exp(-dt * 3.8);
    } else if (throttle > 0.05) {
      v.forwardSpeed = Math.min(maxFwd, v.forwardSpeed + accel * throttle * dt);
    } else if (throttle < -0.05) {
      v.forwardSpeed = Math.max(-maxRev, v.forwardSpeed + accel * throttle * 0.7 * dt);
    } else {
      v.forwardSpeed *= Math.exp(-dt * 1.8);
      if (Math.abs(v.forwardSpeed) < 0.06) v.forwardSpeed = 0;
    }

    const speedAbs = Math.abs(v.forwardSpeed);
    const steerRate = 2.05 * clamp(0.35 + speedAbs / 6.0, 0.35, 1.0);
    v.yaw = wrapPi(v.yaw + steerIn * steerRate * (v.forwardSpeed >= -0.2 ? 1 : -1) * dt);

    // Classic airboat smooth lateral slide
    v.lateralSpeed = (v.lateralSpeed + steerIn * speedAbs * 0.16 * dt * 8) * Math.exp(-dt * 4.2);

    const subDt = Math.min(dt, 0.05) / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);
      const nx = v.x + (fwdX * v.forwardSpeed + rightX * v.lateralSpeed) * subDt;
      const nz = v.z + (fwdZ * v.forwardSpeed + rightZ * v.lateralSpeed) * subDt;

      const [rx, rz] = resolveWalkPosition(nx, nz, v.y, speedAbs > 2.6);
      const [sx, sz] = physicsSandbox?.resolveStaticColliders
        ? physicsSandbox.resolveStaticColliders(rx, rz, v.y, 1.1)
        : [rx, rz];
      v.x = clamp(sx, -142, 142);
      v.z = clamp(sz, -142, 142);
      if (Math.hypot(sx - nx, sz - nz) > 0.03) {
        v.forwardSpeed *= 0.56;
      }
    }

    if (speedAbs > 2.6 && callbacks?.smashAt) {
      const smashRes = callbacks.smashAt(v.x, v.z, v.vx, v.vz, speedAbs, 1.05);
      if (smashRes?.hitBuilding) {
        v.forwardSpeed *= 0.68;
      }
    }

    const gy = getIslandGroundHeight(v.x, v.z);
    const onWater = gy < WATER_SURFACE_Y + 0.16;
    const targetY = onWater
      ? WATER_SURFACE_Y + 0.12 + Math.sin(t * 4.0 + v.x * 0.2) * 0.07
      : gy;
    v.y += (targetY - v.y) * (1 - Math.exp(-dt * 12));

    if (onWater && speedAbs > 1.8 && splashCooldown <= 0) {
      splashCooldown = 0.12;
      spawnSplash(
        v.x - Math.sin(v.yaw) * 1.9,
        WATER_SURFACE_Y + 0.18,
        v.z - Math.cos(v.yaw) * 1.9,
        6,
        clamp(speedAbs / 11, 0.55, 1.35),
      );
      if (speedAbs > 5.5) audioEngine?.playSplash?.();
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    v.vx = fwdX * v.forwardSpeed;
    v.vz = fwdZ * v.forwardSpeed;
    v.fanAngle += (6.0 + (Math.abs(throttle) * 28.0 + speedAbs * 1.4)) * dt;
    v.fanGroup.rotation.z = v.fanAngle;

    const pitchBob = onWater ? Math.sin(t * 3.8) * 0.04 - clamp(v.forwardSpeed * 0.004, -0.05, 0.08) : 0;
    const rollLean = clamp(-steerIn * speedAbs * 0.011, -0.14, 0.14);
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.set(pitchBob, v.yaw, rollLean, "YXZ");

    if (speedAbs > 2.6 && cachedCreatures) {
      for (let i = 0; i < cachedCreatures.length; i++) {
        const cr = cachedCreatures[i];
        if (!cr || cr.shatterState?.active || cr.shatterState?.cooldown > 0) continue;
        const dist = Math.hypot(cr.x - v.x, cr.z - v.z);
        if (dist < 1.95) {
          cr.triggerShatter?.(v.vx * 0.9, 5.4, v.vz * 0.9);
          audioEngine?.playBlockCrash?.(0.85);
          callbacks?.onGameEvent?.(`Shattered ${cr.data?.name || "character"}!`);
          callbacks?.onCreatureShattered?.(cr.data?.name);
        }
      }
    }

    audioEngine?.setVehicleEngineSound?.(true, "aircraft", speedAbs / maxFwd, Math.abs(throttle) * 0.75 + 0.2);
    return {
      x: v.x,
      y: v.y,
      z: v.z,
      vx: v.vx,
      vz: v.vz,
      yaw: v.yaw,
      speed: speedAbs,
      kind: "airboat",
      name: v.name,
      inWater: onWater,
    };
  }

  function update(dt, t, input, cachedVillagers, callbacks, cachedCreatures = null) {
    if (collisionSfxCooldown > 0) collisionSfxCooldown = Math.max(0, collisionSfxCooldown - dt);
    if (skidSfxCooldown > 0) skidSfxCooldown = Math.max(0, skidSfxCooldown - dt);
    if (boundaryWarnCooldown > 0) boundaryWarnCooldown = Math.max(0, boundaryWarnCooldown - dt);
    if (waterWarnCooldown > 0) waterWarnCooldown = Math.max(0, waterWarnCooldown - dt);

    stepSplashes(dt);

    // Step temporary destruction / respawn timers for aircraft & airboat (5s wreck recovery)
    for (const dv of [aircraftState, airboatState]) {
      if (dv.destroyedTimer > 0) {
        dv.destroyedTimer = Math.max(0, dv.destroyedTimer - dt);
        dv.vx = 0;
        dv.vz = 0;
        dv.forwardSpeed = 0;
        if (dv.group.visible) dv.group.visible = false;
        if (dv.destroyedTimer <= 0) {
          dv.group.visible = true;
          dv._hp = 80;
          if (dv.kind === "aircraft") {
            resetAircraftToHome();
          }
        }
      }
    }

    // Blink aircraft wingtip navigation strobes
    const strobeOn = Math.sin(t * 7.5) > 0.15;
    navRedMat.emissiveIntensity = strobeOn ? 2.2 : 0.35;
    navGreenMat.emissiveIntensity = strobeOn ? 2.2 : 0.35;

    if (!activeDrive) {
      // Gentle idle propeller spin when parked
      aircraftState.propGroup.rotation.z += 0.8 * dt;
      airboatState.fanGroup.rotation.z += 0.9 * dt;
      return null;
    }

    if (activeDrive.kind === "car") {
      return stepCar(dt, t, input, cachedVillagers, callbacks, cachedCreatures);
    }
    if (activeDrive.kind === "airboat") {
      return stepAirboat(dt, t, input, cachedVillagers, callbacks, cachedCreatures);
    }
    return stepAircraft(dt, t, input, callbacks);
  }

  function updateParachuteVisual(active, px, py, pz, yaw) {
    parachuteGroup.visible = Boolean(active);
    if (active) {
      parachuteGroup.position.set(px, py, pz);
      parachuteGroup.rotation.y = yaw;
    }
  }

  function getVehicleLocation(kindOrId) {
    const entries = getDrivableEntries();
    const found = entries.find((e) => e.id === kindOrId || e.kind === kindOrId || e.vehicle?.kind === kindOrId);
    if (!found) return null;
    return { x: found.vehicle.x, z: found.vehicle.z, yaw: found.vehicle.yaw || 0, name: found.name };
  }

  function resetAircraftToHome() {
    const v = aircraftState;
    v.x = PLANE_HOME.x;
    v.z = PLANE_HOME.z;
    v.y = getIslandGroundHeight(PLANE_HOME.x, PLANE_HOME.z);
    v.vx = 0;
    v.vy = 0;
    v.vz = 0;
    v.forwardSpeed = 0;
    v.throttle = 0;
    v.pitch = 0;
    v.roll = 0;
    v.yaw = PLANE_HOME.yaw;
    v.grounded = true;
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.set(0, v.yaw, 0, "YXZ");
  }

  function resetActiveVehicle() {
    if (!activeDrive) return false;
    if (activeDrive.kind === "aircraft") {
      resetAircraftToHome();
      audioEngine?.playUiClick?.();
      return true;
    }
    if (activeDrive.kind === "airboat") {
      const v = airboatState;
      const gy = Math.max(WATER_SURFACE_Y + 0.12, getIslandGroundHeight(AIRBOAT_HOME.x, AIRBOAT_HOME.z));
      v.x = AIRBOAT_HOME.x;
      v.z = AIRBOAT_HOME.z;
      v.y = gy;
      v.vx = 0;
      v.vz = 0;
      v.forwardSpeed = 0;
      v.lateralSpeed = 0;
      v.yaw = AIRBOAT_HOME.yaw;
      v.group.position.set(v.x, gy, v.z);
      v.group.rotation.set(0, v.yaw, 0, "YXZ");
      audioEngine?.playUiClick?.();
      return true;
    }
    const v = activeDrive.vehicle;
    const safeX = v.kind === "police" ? -14 : 14;
    const safeZ = 0;
    const gy = getIslandGroundHeight(safeX, safeZ);
    v.x = safeX;
    v.z = safeZ;
    v.vx = 0;
    v.vz = 0;
    v.yaw = v.kind === "police" ? Math.PI * 0.5 : -Math.PI * 0.5;
    activeDrive.forwardSpeed = 0;
    activeDrive.lateralSpeed = 0;
    activeDrive.y = gy;
    v.group.position.set(v.x, gy, v.z);
    v.group.rotation.set(0, v.yaw, 0, "YXZ");
    audioEngine?.playUiClick?.();
    return true;
  }

  function summonVehicleNear(kindOrId, px, pz, pyaw = 0) {
    const entries = getDrivableEntries();
    const found = entries.find((e) => e.id === kindOrId || e.kind === kindOrId || e.vehicle?.kind === kindOrId);
    if (!found) return null;
    if (activeDrive) exitVehicle();
    const v = found.vehicle;
    // Deliver in FRONT of the player (within interact reach and plainly
    // visible) instead of beside them, where walls/signs often hid it.
    const offX = px - Math.sin(pyaw) * 4.2;
    const offZ = pz - Math.cos(pyaw) * 4.2;
    const [rx, rz] = resolveWalkPosition(offX, offZ, 0, true);
    const gy = Math.max(WATER_SURFACE_Y + 0.12, getIslandGroundHeight(rx, rz));
    v.x = rx;
    v.z = rz;
    v.vx = 0;
    v.vz = 0;
    v.yaw = wrapPi(pyaw + Math.PI);
    if (found.kind === "car") v.parked = true;
    if (found.kind === "aircraft") {
      v.y = gy;
      v.vy = 0;
      v.forwardSpeed = 0;
      v.throttle = 0;
      v.pitch = 0;
      v.roll = 0;
      v.grounded = true;
    } else if (found.kind === "airboat") {
      v.y = gy;
      v.forwardSpeed = 0;
      v.lateralSpeed = 0;
    }
    v.group.position.set(v.x, gy, v.z);
    v.group.rotation.set(0, v.yaw, 0, "YXZ");
    audioEngine?.playUiClick?.();
    return { id: found.id, name: found.name, x: v.x, z: v.z };
  }

  function setPoliceChaseTarget(target) {
    const bVehs = physicsSandbox?.getKinematicVehicles?.() || [];
    for (const bv of bVehs) {
      if (bv.kind === "police") {
        bv.chaseTarget = bv.playerDriven ? null : target || null;
      }
    }
  }

  function getVehicleMarkers() {
    return getDrivableEntries().map((e) => ({
      id: e.id,
      kind: e.kind,
      subKind: e.vehicle?.kind || e.kind,
      x: e.vehicle.x,
      z: e.vehicle.z,
      yaw: e.vehicle.yaw || 0,
      driven: Boolean(e.vehicle.playerDriven),
      chasing: Boolean(e.vehicle.chaseTarget),
    }));
  }

  function dispose() {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  return {
    root,
    isDriving: () => Boolean(activeDrive),
    getActiveDrive: () => activeDrive,
    getVehicleLocation,
    getVehicleMarkers,
    getDestructibleVehicles: getDrivableEntries,
    resetActiveVehicle,
    resetAircraftToHome,
    summonVehicleNear,
    setPoliceChaseTarget,
    findNearestInteractableVehicle,
    pickVehicleByRaycaster,
    enterVehicle,
    exitVehicle,
    update,
    updateParachuteVisual,
    spawnSplash,
    dispose,
  };
}
