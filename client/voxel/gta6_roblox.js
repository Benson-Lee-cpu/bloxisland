// GTA 6: Blox Leonida Systems (Roblox Style)
//  1. Vice Beach & Neon Nightclub + Beach Gym Zone (x: 68, z: 36)
//  2. 5-Star Roblox Wanted Level & Police Pursuit / Evasion Economy
//  3. BloxTok Live Social Media Feed & Cash / Crime Record Stats

import * as THREE from "three";

export const VICE_BEACH_POS = { x: 68, z: 36 };
const STATS_STORAGE_KEY = "bloxisland_gta6_stats_v1";

const NPC_HANDLES = [
  { handle: "@NoobCam_99", color: "#f5cd30" },
  { handle: "@BaconVlogs", color: "#7a4b2a" },
  { handle: "@OfficerRex_PD", color: "#1d5fd6" },
  { handle: "@LanaDTI_Live", color: "#ff7aa8" },
  { handle: "@BloxNews24", color: "#00a2ff" },
  { handle: "@GubbyOfficial", color: "#ffffff" },
];

function makeViceSignTex(maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 160);
    grad.addColorStop(0, "#1c0e2e");
    grad.addColorStop(0.5, "#33144a");
    grad.addColorStop(1, "#122940");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = "#ff4db8";
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);

    ctx.fillStyle = "#ff5ecb";
    ctx.font = "900 54px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VICE BLOX", 256, 66);

    ctx.fillStyle = "#48e5ff";
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText("CLUB & BEACH GYM", 256, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createGta6RobloxSystem({
  scene,
  getIslandGroundHeight,
  audioEngine,
  maxAniso = 4,
}) {
  const root = new THREE.Group();
  root.name = "gta6-vice-beach";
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

  // ---------------- 1. Build 3D Vice Beach & Neon Nightclub Deck ----------------
  const baseY = getIslandGroundHeight(VICE_BEACH_POS.x, VICE_BEACH_POS.z);
  const deckGroup = new THREE.Group();
  deckGroup.position.set(VICE_BEACH_POS.x, baseY, VICE_BEACH_POS.z);
  root.add(deckGroup);

  const darkDeckMat = tMat(new THREE.MeshStandardMaterial({ color: 0x1a1e2a, roughness: 0.7 }));
  const pinkNeonMat = tMat(new THREE.MeshStandardMaterial({ color: 0xff4db8, emissive: 0xff3ba7, emissiveIntensity: 1.8 }));
  const cyanNeonMat = tMat(new THREE.MeshStandardMaterial({ color: 0x3ae8ff, emissive: 0x2bd4ff, emissiveIntensity: 1.8 }));
  const goldMat = tMat(new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.35, metalness: 0.35 }));
  const steelMat = tMat(new THREE.MeshStandardMaterial({ color: 0x9aa5b5, roughness: 0.3, metalness: 0.7 }));
  const palmTrunkMat = tMat(new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.8 }));

  // Wooden / Neon Club Platform
  const deckMesh = new THREE.Mesh(tGeo(new THREE.BoxGeometry(11.5, 0.24, 9.5)), darkDeckMat);
  deckMesh.position.set(0, 0.12, 0);
  deckMesh.receiveShadow = true;
  deckGroup.add(deckMesh);

  // Neon Perimeter Trim
  for (const [tx, tz, sx, sz, mat] of [
    [0, -4.7, 11.6, 0.2, pinkNeonMat],
    [0, 4.7, 11.6, 0.2, cyanNeonMat],
    [-5.7, 0, 0.2, 9.5, pinkNeonMat],
    [5.7, 0, 0.2, 9.5, cyanNeonMat],
  ]) {
    const trim = new THREE.Mesh(tGeo(new THREE.BoxGeometry(sx, 0.28, sz)), mat);
    trim.position.set(tx, 0.16, tz);
    deckGroup.add(trim);
  }

  // Pulsing Neon Dancefloor Tiles
  const danceTiles = [];
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const tileMat = tMat(
        new THREE.MeshStandardMaterial({
          color: (gx + gz) % 2 === 0 ? 0xff4db8 : 0x3ae8ff,
          emissive: (gx + gz) % 2 === 0 ? 0xff3ba7 : 0x2bd4ff,
          emissiveIntensity: 1.1,
        }),
      );
      const tile = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.35, 0.08, 1.35)), tileMat);
      tile.position.set(gx * 1.48 - 1.5, 0.26, gz * 1.48 + 0.6);
      deckGroup.add(tile);
      danceTiles.push({ mesh: tile, mat: tileMat, idx: (gx + 1) * 3 + (gz + 1) });
    }
  }

  // DJ Booth + Twin Pulsing Speaker Towers + Overhead Vice Arch Sign
  const djDesk = new THREE.Mesh(tGeo(new THREE.BoxGeometry(3.2, 1.1, 1.1)), darkDeckMat);
  djDesk.position.set(-1.5, 0.78, -3.1);
  const turntable1 = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12)), cyanNeonMat);
  turntable1.position.set(-2.1, 1.36, -3.1);
  const turntable2 = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12)), pinkNeonMat);
  turntable2.position.set(-0.9, 1.36, -3.1);
  deckGroup.add(djDesk, turntable1, turntable2);

  const speakers = [];
  for (const sx of [-3.7, 0.7]) {
    const cab = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.0, 2.0, 0.9)), darkDeckMat);
    cab.position.set(sx, 1.24, -3.1);
    const cone = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12)), sx < 0 ? pinkNeonMat : cyanNeonMat);
    cone.rotation.x = Math.PI * 0.5;
    cone.position.set(sx, 1.45, -2.6);
    deckGroup.add(cab, cone);
    speakers.push(cone);
  }

  // Neon Palm Trees & Arch Signboard
  for (const [px, pz, mat] of [
    [-5.0, -3.9, pinkNeonMat],
    [5.0, -3.9, cyanNeonMat],
  ]) {
    const trunk = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.35, 3.8, 0.35)), palmTrunkMat);
    trunk.position.set(px, 2.1, pz);
    deckGroup.add(trunk);
    for (let f = 0; f < 4; f++) {
      const frond = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.8, 0.14, 0.5)), mat);
      frond.position.set(px, 4.05, pz);
      frond.rotation.y = (f * Math.PI) / 2 + 0.3;
      frond.rotation.z = 0.22;
      deckGroup.add(frond);
    }
  }

  const signTex = makeViceSignTex(maxAniso);
  texs.push(signTex);
  const signMat = tMat(new THREE.MeshBasicMaterial({ map: signTex }));
  const signBoard = new THREE.Mesh(tGeo(new THREE.BoxGeometry(5.6, 1.7, 0.24)), [
    darkDeckMat,
    darkDeckMat,
    darkDeckMat,
    darkDeckMat,
    signMat,
    signMat,
  ]);
  signBoard.position.set(-1.5, 3.8, -3.6);
  deckGroup.add(signBoard);

  // Vice Beach Dumbbell Gym Bench & Rack (right side of deck)
  const gymRack = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.2, 1.0, 0.6)), steelMat);
  gymRack.position.set(3.4, 0.72, -1.6);
  const barbell = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8)), steelMat);
  barbell.rotation.z = Math.PI * 0.5;
  barbell.position.set(3.4, 1.32, -1.6);
  for (const wx of [2.5, 4.3]) {
    const plate = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 12)), pinkNeonMat);
    plate.rotation.z = Math.PI * 0.5;
    plate.position.set(wx, 1.32, -1.6);
    deckGroup.add(plate);
  }
  const bench = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.1, 0.45, 2.2)), goldMat);
  bench.position.set(3.4, 0.45, 0.8);
  deckGroup.add(gymRack, barbell, bench);

  // ---------------- 2. Wanted Level, Cash & BloxTok Social Feed State ----------------
  let cash = 500;
  let shatteredCount = 0;
  let topSpeedKmh = 0;
  let protagonist = "jason";
  try {
    const raw = typeof window !== "undefined" ? window.localStorage?.getItem(STATS_STORAGE_KEY) : null;
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.cash === "number") cash = p.cash;
      if (typeof p.shatteredCount === "number") shatteredCount = p.shatteredCount;
      if (typeof p.topSpeedKmh === "number") topSpeedKmh = p.topSpeedKmh;
      if (p.protagonist === "jason" || p.protagonist === "lucia") protagonist = p.protagonist;
    }
  } catch {
    // ignore
  }

  function persistStats() {
    try {
      window.localStorage?.setItem(
        STATS_STORAGE_KEY,
        JSON.stringify({ cash, shatteredCount, topSpeedKmh, protagonist }),
      );
    } catch {
      // ignore
    }
  }

  let wantedStars = 0;
  let heatTimer = 0; // time since last crime
  let evadeTimer = 0;
  let evading = false;
  let gymBoostTimer = 0;
  let partyBurstTimer = 0;
  let lastSpeedClipAt = 0;
  let lastActivityCooldown = 0;
  let onChangeCb = null;

  const feedPosts = [
    {
      id: "seed-1",
      handle: "@BloxNews24",
      color: "#00a2ff",
      text: "Welcome to Blox Leonida! Visit Vice Blox Beach or cruise the Swamp Airboat!",
      likes: 412,
      timeLabel: "Just now",
    },
    {
      id: "seed-2",
      handle: "@LanaDTI_Live",
      color: "#ff7aa8",
      text: "DJ set going CRAZY at Vice Blox Club tonight!! ✨🌴 #ViceBlox",
      likes: 189,
      timeLabel: "1m",
    },
  ];

  function notifyChange() {
    onChangeCb?.(getStateSnapshot());
  }

  function postSocialClip(text, customHandle = null) {
    const npc = customHandle || NPC_HANDLES[Math.floor(Math.random() * NPC_HANDLES.length)];
    feedPosts.unshift({
      id: `post-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      handle: npc.handle,
      color: npc.color,
      text,
      likes: 24 + Math.floor(Math.random() * 380),
      timeLabel: "Just now",
    });
    if (feedPosts.length > 16) feedPosts.length = 16;
    notifyChange();
  }

  function addCash(amount) {
    cash = Math.max(0, Math.round(cash + amount));
    persistStats();
    notifyChange();
  }

  function addHeat(starsDelta, reason = "", postClip = true) {
    const prev = wantedStars;
    wantedStars = Math.min(5, Math.max(wantedStars, 0) + starsDelta);
    heatTimer = 0;
    evadeTimer = 0;
    evading = false;
    if (wantedStars > prev && postClip && reason) {
      postSocialClip(`🚨 ${wantedStars}★ WANTED! ${reason} #BloxLeonida`, {
        handle: "@OfficerRex_PD",
        color: "#1d5fd6",
      });
    }
    notifyChange();
  }

  function clearHeat(escaped = false) {
    if (wantedStars <= 0) return false;
    const prev = wantedStars;
    wantedStars = 0;
    heatTimer = 0;
    evadeTimer = 0;
    evading = false;
    if (escaped) {
      const reward = prev * 100 + 150;
      addCash(reward);
      postSocialClip(`Suspect vanished into Bloxisland! Escaped ${prev}★ chase (+B$${reward})!`, {
        handle: "@BloxNews24",
        color: "#00a2ff",
      });
      return reward;
    }
    notifyChange();
    return true;
  }

  function payBribe() {
    const cost = Math.max(100, wantedStars * 80);
    if (wantedStars <= 0) return { ok: false, error: "No active wanted level." };
    if (cash < cost) return { ok: false, error: `Need B$${cost} to clear heat!` };
    addCash(-cost);
    clearHeat(false);
    audioEngine?.playUiClick?.();
    return { ok: true, cost };
  }

  function recordShatter(creatureName) {
    shatteredCount++;
    addCash(35);
    if (Math.random() < 0.45) {
      postSocialClip(`BRO JUST SHATTERED ${String(creatureName || "SOMEONE").toUpperCase()} INTO LEGO BRICKS 💀🧱`);
    }
    persistStats();
    notifyChange();
  }

  function recordSpeed(speedKmh, vehicleKind) {
    const rounded = Math.round(speedKmh);
    if (rounded > topSpeedKmh) {
      topSpeedKmh = rounded;
      persistStats();
    }
    const now = performance.now();
    if (rounded >= 74 && now - lastSpeedClipAt > 14_000) {
      lastSpeedClipAt = now;
      if (vehicleKind === "airboat") {
        postSocialClip(`Airboat ripping across Blox Ocean at ${rounded} km/h!! 🐊🚤 #Leonida`);
      } else if (vehicleKind === "aircraft") {
        postSocialClip(`Low flyby over Bloxisland at ${rounded} km/h! ✈️🔥`);
      } else {
        postSocialClip(`Street racer clocked at ${rounded} km/h down Downtown Ave! 🏎️💨`);
      }
    }
  }

  function setProtagonist(id) {
    if (id === "jason" || id === "lucia") {
      protagonist = id;
      persistStats();
      postSocialClip(
        id === "jason"
          ? "Jason just hit the streets of Blox Leonida! 🧢🌴"
          : "Lucia is taking over Vice Blox tonight! 💖✨",
      );
      notifyChange();
    }
  }

  function getNearbyInteraction(px, pz) {
    const dGym = Math.hypot(px - (VICE_BEACH_POS.x + 3.4), pz - VICE_BEACH_POS.z);
    if (dGym < 2.6) {
      return { kind: "gta6_gym", id: "vice_gym", label: "Pump Iron (+B$50)", keyHint: "E" };
    }
    const dClub = Math.hypot(px - (VICE_BEACH_POS.x - 1.5), pz - (VICE_BEACH_POS.z - 0.6));
    if (dClub < 2.8) {
      return { kind: "gta6_club", id: "vice_club", label: "Dance at Vice Club (+B$40)", keyHint: "E" };
    }
    return null;
  }

  function triggerInteraction(kind) {
    if (lastActivityCooldown > 0) {
      return { ok: true, message: "Catch your breath a moment!" };
    }
    lastActivityCooldown = 3.0;
    if (kind === "gta6_gym") {
      gymBoostTimer = 14.0;
      addCash(50);
      audioEngine?.playPickup?.();
      postSocialClip("Getting swole at Vice Blox Beach Gym! 💪🏖️ (+B$50)");
      return { ok: true, message: "Pumped Iron! +B$50 & Beach Muscle Speed Boost!" };
    }
    if (kind === "gta6_club") {
      partyBurstTimer = 8.0;
      addCash(40);
      audioEngine?.playPickup?.();
      postSocialClip("Vice Blox Nightclub lighting up!! 🪩🔥 (+B$40)");
      return { ok: true, message: "Vice Club Party! +B$40 & Neon Dance Boost!" };
    }
    return { ok: false };
  }

  function step(dt, t, { px, pz, isInside, policeDist, setPoliceTarget, onEscaped }) {
    if (lastActivityCooldown > 0) lastActivityCooldown = Math.max(0, lastActivityCooldown - dt);
    if (gymBoostTimer > 0) gymBoostTimer = Math.max(0, gymBoostTimer - dt);
    if (partyBurstTimer > 0) partyBurstTimer = Math.max(0, partyBurstTimer - dt);

    // Animate Vice Club dancefloor & pulsing speakers
    const pulseSpeed = partyBurstTimer > 0 ? 11.0 : 4.2;
    const pulse = 0.5 + 0.5 * Math.sin(t * pulseSpeed);
    for (const sp of speakers) {
      sp.scale.setScalar(0.95 + pulse * 0.14);
    }
    for (const tile of danceTiles) {
      const wave = 0.5 + 0.5 * Math.sin(t * pulseSpeed + tile.idx * 0.85);
      tile.mat.emissiveIntensity = 0.55 + wave * (partyBurstTimer > 0 ? 1.8 : 0.95);
    }

    // Wanted Level Chase & Fair Evasion Logic (auto-cools down so police never camp forever)
    if (wantedStars > 0) {
      heatTimer += dt;
      const canEvade = isInside || policeDist > 22 || heatTimer >= 10.0;
      if (heatTimer >= 2.0 && canEvade) {
        if (!evading) {
          evading = true;
          notifyChange();
        }
        evadeTimer += dt;
        const neededEvade = 5.0;
        if (evadeTimer >= neededEvade || heatTimer >= 18.0) {
          const reward = clearHeat(true);
          setPoliceTarget?.(null);
          onEscaped?.(reward);
          return;
        }
      } else {
        if (evading) {
          evading = false;
          evadeTimer = 0;
          notifyChange();
        }
      }
      setPoliceTarget?.(
        isInside || evading ? null : { x: px, z: pz, speedMult: 1.0 + wantedStars * 0.08 },
      );
    } else {
      setPoliceTarget?.(null);
    }
  }

  function getStateSnapshot() {
    return {
      wantedStars,
      evading,
      cash,
      shatteredCount,
      topSpeedKmh,
      protagonist,
      bribeCost: Math.max(100, wantedStars * 80),
      feedPosts: feedPosts.slice(0, 12),
    };
  }

  function dispose() {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((tx) => tx.dispose());
  }

  return {
    root,
    VICE_BEACH_POS,
    setOnChange: (cb) => {
      onChangeCb = cb;
    },
    getStateSnapshot,
    postSocialClip,
    addCash,
    addHeat,
    clearHeat,
    payBribe,
    recordShatter,
    recordSpeed,
    setProtagonist,
    getNearbyInteraction,
    triggerInteraction,
    getSpeedBonusMult: () => (gymBoostTimer > 0 || partyBurstTimer > 0 ? 1.18 : 1.0),
    step,
    dispose,
  };
}
