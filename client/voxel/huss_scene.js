import * as THREE from "three";
import { buildCharacterAvatarRig } from "./character_system.js";

/**
 * Viral AI Roblox "HUSS! HUSS! HUSS!" Scene System
 * Inspired by the viral Roblox meme:
 *   "In this town, everybody goes out partying except me... HUSS! HUSS! HUSS!"
 *
 * Zero external assets (100% procedural CanvasTextures + Web Audio phonk/breath synth).
 * Zero extra dynamic PointLights (uses emissive materials + additive warm glow sprites/halos).
 * Uses InstancedMesh for repeating streetlamp poles, stanchions, and barbell plates.
 */

const COURT_POS = { x: 10.6, z: 8.6 };
const PARTY_POS = { x: -9.6, z: 8.6 };

function makeCanvasTex(width, height, drawFn, maxAniso = 4, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 4);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeBillboardTexture(lines, accent = "#ffe600", subAccent = "#ff3b6b", maxAniso = 4) {
  return makeCanvasTex(
    1024,
    384,
    (ctx, w, h) => {
      // Moody phonk dark purple-slate gradient background
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#141028");
      grad.addColorStop(0.55, "#23143d");
      grad.addColorStop(1, "#35163a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal grind stripes
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 12;
      for (let x = -h; x < w + h; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }

      // Bold neon frame border
      ctx.strokeStyle = accent;
      ctx.lineWidth = 12;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = subAccent;
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, w - 56, h - 56);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const total = lines.length;
      lines.forEach((line, idx) => {
        const y = ((idx + 1) / (total + 1)) * h;
        const size = line.size || (idx === 0 ? 54 : 68);
        ctx.font = `900 ${size}px "Impact", "Arial Black", system-ui, sans-serif`;
        ctx.lineWidth = Math.max(8, Math.round(size * 0.16));
        ctx.strokeStyle = "#08060f";
        ctx.lineJoin = "round";
        ctx.strokeText(line.text, w * 0.5, y);
        ctx.fillStyle = line.color || (idx % 2 === 0 ? "#ffffff" : accent);
        ctx.fillText(line.text, w * 0.5, y);
      });
    },
    maxAniso
  );
}

function makeCourtTexture(maxAniso = 4) {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      // Asphalt court base
      ctx.fillStyle = "#2b2a37";
      ctx.fillRect(0, 0, w, h);

      // Subtle asphalt grain
      for (let i = 0; i < 1200; i++) {
        const gx = (i * 97) % w;
        const gy = (i * 193) % h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.08)";
        ctx.fillRect(gx, gy, 3, 3);
      }

      // Painted half-court key (amber/crimson viral streetball vibe)
      ctx.fillStyle = "#9c2f3f";
      ctx.fillRect(w * 0.28, h * 0.04, w * 0.44, h * 0.46);

      // Outer court lines
      ctx.strokeStyle = "#f4efe4";
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      // Key box & free-throw arc
      ctx.strokeRect(w * 0.28, 18, w * 0.44, h * 0.46);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, w * 0.16, 0, Math.PI * 2);
      ctx.stroke();

      // Three-point arc
      ctx.strokeStyle = "#ffc847";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.12, w * 0.4, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();

      // Painted street slogan
      ctx.font = '900 42px "Impact", "Arial Black", sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 226, 76, 0.88)";
      ctx.fillText("HUSS! HUSS! HUSS!", w * 0.5, h * 0.84);
    },
    maxAniso
  );
}

function makeDanceFloorTexture(maxAniso = 4) {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const palette = ["#ff3b9a", "#00e5ff", "#ffe600", "#8b5cf6", "#ff6b35", "#34d399"];
      const cells = 4;
      const s = w / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          ctx.fillStyle = palette[(r * 3 + c * 2) % palette.length];
          ctx.fillRect(c * s, r * s, s, s);
          ctx.strokeStyle = "#161024";
          ctx.lineWidth = 5;
          ctx.strokeRect(c * s, r * s, s, s);
        }
      }
    },
    maxAniso,
    2,
    2
  );
}

function makeBasketballTexture(maxAniso = 4) {
  return makeCanvasTex(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = "#e8631a";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#181414";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();
      for (let x = 0; x < w; x += w * 0.25) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    },
    maxAniso
  );
}

/**
 * Procedural Web Audio synth for the viral "HUSS! HUSS! HUSS!" 3-beat phonk + workout exhale
 */
function createHussAudioSynth() {
  let ctx = null;
  let noiseBuf = null;

  function ensureContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    if (!noiseBuf && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
      }
    }
    return ctx;
  }

  function playBeat(audioCtx, atTime, pitchMul = 1.0, heavy = false) {
    // 1) Deep Phonk 808 Bass Punch
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(heavy ? 128 : 112, atTime);
    osc.frequency.exponentialRampToValueAtTime(38, atTime + 0.24);
    gain.gain.setValueAtTime(0.001, atTime);
    gain.gain.linearRampToValueAtTime(heavy ? 0.34 : 0.26, atTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, atTime + 0.28);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(atTime);
    osc.stop(atTime + 0.3);

    // 2) Iconic Memphis Phonk Cowbell Synth
    const bell1 = audioCtx.createOscillator();
    const bell2 = audioCtx.createOscillator();
    const bellFilter = audioCtx.createBiquadFilter();
    const bellGain = audioCtx.createGain();
    bell1.type = "square";
    bell2.type = "square";
    bell1.frequency.setValueAtTime(540 * pitchMul, atTime);
    bell2.frequency.setValueAtTime(810 * pitchMul, atTime);
    bellFilter.type = "bandpass";
    bellFilter.frequency.setValueAtTime(1150 * pitchMul, atTime);
    bellFilter.Q.value = 3.2;
    bellGain.gain.setValueAtTime(0.001, atTime);
    bellGain.gain.linearRampToValueAtTime(0.14, atTime + 0.008);
    bellGain.gain.exponentialRampToValueAtTime(0.001, atTime + 0.16);
    bell1.connect(bellFilter);
    bell2.connect(bellFilter);
    bellFilter.connect(bellGain);
    bellGain.connect(audioCtx.destination);
    bell1.start(atTime);
    bell2.start(atTime);
    bell1.stop(atTime + 0.18);
    bell2.stop(atTime + 0.18);

    // 3) Rhythmic "HUSS!" Exhale Burst (bandpassed breathy noise + gritty formant)
    if (noiseBuf) {
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1350 * pitchMul, atTime);
      bp.frequency.exponentialRampToValueAtTime(620, atTime + 0.18);
      bp.Q.value = 2.4;
      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.001, atTime);
      nGain.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.22, atTime + 0.015);
      nGain.gain.exponentialRampToValueAtTime(0.001, atTime + 0.21);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(audioCtx.destination);
      noise.start(atTime);
    }
  }

  return {
    playHussSequence() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime + 0.04;
      // Opening moody cowbell riff + 3 heavy HUSS! hits + final slam
      playBeat(audioCtx, now + 0.0, 1.0, false);
      playBeat(audioCtx, now + 0.55, 1.06, false);
      playBeat(audioCtx, now + 1.15, 0.94, false);
      playBeat(audioCtx, now + 1.75, 1.0, true);  // HUSS!
      playBeat(audioCtx, now + 2.35, 1.12, true); // HUSS!
      playBeat(audioCtx, now + 2.95, 1.25, true); // HUSS!
    },
    playBounce() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.11);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    },
  };
}

export function createHussSceneSystem(scene, maxAniso = 4) {
  const root = new THREE.Group();
  root.name = "HussViralScene";
  scene.add(root);

  const disposableGeos = [];
  const disposableMats = [];
  const disposableTexs = [];

  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = (t) => {
    disposableTexs.push(t);
    return t;
  };

  // Shared materials (SmoothPlastic Roblox aesthetic)
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x222634, roughness: 0.36, metalness: 0.65 })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcfd6e6, roughness: 0.22, metalness: 0.85 })
  );
  const redVelvetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c4a, roughness: 0.55, metalness: 0.05 })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffc83d,
      emissive: 0x5c3a00,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.72,
    })
  );
  const neonPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b9a,
      emissive: 0xff2a88,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    })
  );
  const neonCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22e3ff,
      emissive: 0x00c8ff,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  const neonAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffcb5c,
      emissive: 0xff9b26,
      emissiveIntensity: 1.45,
      roughness: 0.15,
    })
  );
  const lampHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffaa44,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  // =========================================================================
  // 1) STREET BASKETBALL GRIND COURT + BARBELL GYM (East Plaza — x: 10.6, z: 8.6)
  // =========================================================================
  const courtGroup = new THREE.Group();
  courtGroup.position.set(COURT_POS.x, 0, COURT_POS.z);
  root.add(courtGroup);

  const courtTex = trackTex(makeCourtTexture(maxAniso));
  const courtMat = trackMat(
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.72, metalness: 0.05 })
  );
  const courtSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.12, 8.2)), courtMat);
  courtSlab.position.y = 0.06;
  courtSlab.receiveShadow = true;
  courtGroup.add(courtSlab);

  // Basketball Stanchion + Backboard + Glowing Orange Rim (north side of court)
  const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 4.4, 10)), darkMetalMat);
  pole.position.set(0, 2.2, -3.55);
  pole.castShadow = true;
  courtGroup.add(pole);

  const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.22, 1.05)), darkMetalMat);
  arm.position.set(0, 4.05, -3.05);
  courtGroup.add(arm);

  const backboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6f2ff,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    })
  );
  const backboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.45, 0.1)), backboardMat);
  backboard.position.set(0, 4.05, -2.5);
  backboard.castShadow = true;
  courtGroup.add(backboard);

  // Red target square on backboard
  const targetSquare = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.84, 0.62, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.3 }))
  );
  targetSquare.position.set(0, 3.85, -2.5);
  courtGroup.add(targetSquare);

  const rim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.42, 0.055, 8, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5500,
        emissive: 0x8a2200,
        emissiveIntensity: 0.4,
        roughness: 0.3,
      })
    )
  );
  rim.rotation.x = Math.PI * 0.5;
  rim.position.set(0, 3.55, -2.02);
  courtGroup.add(rim);

  const netMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.4, 0.26, 0.62, 10, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f4f8,
        roughness: 0.8,
        wireframe: true,
      })
    )
  );
  netMesh.position.set(0, 3.22, -2.02);
  courtGroup.add(netMesh);

  // Interactive Bouncing Street Basketball
  const ballTex = trackTex(makeBasketballTexture(maxAniso));
  const basketball = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.32, 14, 12)),
    trackMat(new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.55 }))
  );
  basketball.position.set(0.25, 0.44, 0.65);
  basketball.castShadow = true;
  courtGroup.add(basketball);

  // Outdoor "NO DAYS OFF" Barbell Bench & Squat Rack (east edge of court)
  const gymGroup = new THREE.Group();
  gymGroup.position.set(2.95, 0.12, 1.4);
  courtGroup.add(gymGroup);

  const benchPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.75, 0.18, 1.85)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c26, roughness: 0.42 }))
  );
  benchPad.position.set(0, 0.62, 0);
  benchPad.castShadow = true;
  gymGroup.add(benchPad);

  const legGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.62, 0.12));
  [
    [-0.28, 0.31, -0.72],
    [0.28, 0.31, -0.72],
    [-0.28, 0.31, 0.72],
    [0.28, 0.31, 0.72],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, darkMetalMat);
    leg.position.set(lx, ly, lz);
    gymGroup.add(leg);
  });

  // Animated Barbell (held & pumped by Grind Bacon NPC!)
  const barbell = new THREE.Group();
  barbell.position.set(-1.35, 1.45, 0.45);
  courtGroup.add(barbell);

  const barShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8)), chromeMat);
  barShaft.rotation.z = Math.PI * 0.5;
  barbell.add(barShaft);

  const plateGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.11, 14));
  const plateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x151720, roughness: 0.45, metalness: 0.35 }));
  const plateOffsets = [-0.94, -0.78, 0.78, 0.94];
  const plateInst = new THREE.InstancedMesh(plateGeo, plateMat, plateOffsets.length);
  const dummy = new THREE.Object3D();
  plateOffsets.forEach((px, i) => {
    dummy.position.set(px, 0, 0);
    dummy.rotation.set(0, 0, Math.PI * 0.5);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plateInst.setMatrixAt(i, dummy.matrix);
  });
  plateInst.instanceMatrix.needsUpdate = true;
  barbell.add(plateInst);

  // Dedicated "HUSS!" Grind Bacon Hair NPC pumping iron right on the court!
  const grindNpc = buildCharacterAvatarRig({
    name: "HUSS GRINDER",
    skin: "#f4cba6",
    hairStyle: "spiky",
    hairColor: "#7a4b2a",
    hatStyle: "none",
    hatColor: "#2d323b",
    eyeStyle: "classic",
    accessory: "none",
    accessoryColor: "#2d323b",
    topStyle: "jacket",
    topColor: "#232730",
    bottomStyle: "jeans",
    bottomColor: "#2f3848",
    shoeColor: "#e8edf5",
  });
  grindNpc.root.position.set(-1.35, 0.12, 0.45);
  courtGroup.add(grindNpc.root);

  // =========================================================================
  // 2) "MAYOR'S GOLDFISH B-DAY PARTY" VIP DISCO STAGE (West Plaza — x: -9.6, z: 8.6)
  // =========================================================================
  const partyGroup = new THREE.Group();
  partyGroup.position.set(PARTY_POS.x, 0, PARTY_POS.z);
  root.add(partyGroup);

  const danceTex = trackTex(makeDanceFloorTexture(maxAniso));
  const danceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: danceTex,
      emissive: 0x3b185f,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.12,
    })
  );
  const stagePlatform = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.0, 0.24, 7.6)), danceMat);
  stagePlatform.position.y = 0.12;
  stagePlatform.receiveShadow = true;
  partyGroup.add(stagePlatform);

  // Neon stage trim border
  const trimFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.16, 0.12, 0.14)), neonPinkMat);
  trimFront.position.set(0, 0.24, 3.84);
  partyGroup.add(trimFront);
  const trimBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.16, 0.12, 0.14)), neonCyanMat);
  trimBack.position.set(0, 0.24, -3.84);
  partyGroup.add(trimBack);

  // Giant Center Pedestal + Absurd Blocky Goldfish Birthday Cake
  const cakeGroup = new THREE.Group();
  cakeGroup.position.set(0, 0.24, -0.5);
  partyGroup.add(cakeGroup);

  const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.55, 0.85, 12)), goldMat);
  pedestal.position.y = 0.425;
  pedestal.castShadow = true;
  cakeGroup.add(pedestal);

  const cakeBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.72, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffd6ec, roughness: 0.45 }))
  );
  cakeBase.position.y = 1.2;
  cakeGroup.add(cakeBase);

  const cakeFrost = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.14, 1.14, 0.18, 14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8fb, roughness: 0.35 }))
  );
  cakeFrost.position.y = 1.54;
  cakeGroup.add(cakeFrost);

  // Blocky Roblox Goldfish Sculpture on top of the Birthday Cake!
  const goldfishGroup = new THREE.Group();
  goldfishGroup.position.set(0, 2.38, 0);
  cakeGroup.add(goldfishGroup);

  const fishMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff7b1c,
      emissive: 0x7c2d00,
      emissiveIntensity: 0.38,
      roughness: 0.28,
    })
  );
  const fishBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.82, 0.72)), fishMat);
  fishBody.castShadow = true;
  goldfishGroup.add(fishBody);
  const fishTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.78, 0.18)), fishMat);
  fishTail.position.set(-0.82, 0.05, 0);
  goldfishGroup.add(fishTail);
  // Googly cartoon fish eyes
  const eyeWhiteGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.22));
  const eyeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
  const eyePupilGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.11, 0.24));
  const eyePupilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 }));
  [-0.3, 0.3].forEach((ez) => {
    const ew = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
    ew.position.set(0.36, 0.14, ez * 1.08);
    goldfishGroup.add(ew);
    const ep = new THREE.Mesh(eyePupilGeo, eyePupilMat);
    ep.position.set(0.41, 0.14, ez * 1.12);
    goldfishGroup.add(ep);
  });
  // Mini Party Hat on the Goldfish!
  const fishHat = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.62, 8)), neonPinkMat);
  fishHat.position.set(0.08, 0.7, 0);
  goldfishGroup.add(fishHat);

  // Two Thumping Giant Boombox Speakers
  const speakerCones = [];
  const speakerBodyGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.95, 0.95));
  const coneGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.26, 0.12, 12));
  [-3.15, 3.15].forEach((sx) => {
    const spk = new THREE.Mesh(speakerBodyGeo, darkMetalMat);
    spk.position.set(sx, 1.22, -2.55);
    spk.castShadow = true;
    partyGroup.add(spk);

    const cone = new THREE.Mesh(coneGeo, neonCyanMat);
    cone.rotation.x = Math.PI * 0.5;
    cone.position.set(sx, 1.48, -2.04);
    partyGroup.add(cone);
    speakerCones.push(cone);

    const coneLow = new THREE.Mesh(coneGeo, neonPinkMat);
    coneLow.rotation.x = Math.PI * 0.5;
    coneLow.position.set(sx, 0.76, -2.04);
    partyGroup.add(coneLow);
    speakerCones.push(coneLow);
  });

  // Velvet Rope Stanchions (InstancedMesh)
  const stanchionGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.92, 8));
  const stanchionPos = [
    [-3.85, 0.46, 3.65],
    [-1.45, 0.46, 3.65],
    [1.45, 0.46, 3.65],
    [3.85, 0.46, 3.65],
  ];
  const stanchionInst = new THREE.InstancedMesh(stanchionGeo, goldMat, stanchionPos.length);
  stanchionPos.forEach(([sx, sy, sz], i) => {
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stanchionInst.setMatrixAt(i, dummy.matrix);
  });
  stanchionInst.instanceMatrix.needsUpdate = true;
  partyGroup.add(stanchionInst);

  // Two velvet ropes flanking the VIP entrance
  [-2.65, 2.65].forEach((rx) => {
    const rope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 6)), redVelvetMat);
    rope.rotation.z = Math.PI * 0.5;
    rope.position.set(rx, 0.76, 3.65);
    partyGroup.add(rope);
  });

  // Floating Party Balloons (additive glow, zero lights)
  const balloons = [];
  const balloonGeo = trackGeo(new THREE.SphereGeometry(0.36, 10, 10));
  const balloonColors = [0xff3b9a, 0x00e5ff, 0xffe600, 0xa855f7, 0x34d399, 0xff6b35];
  balloonColors.forEach((col, i) => {
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      })
    );
    const b = new THREE.Mesh(balloonGeo, bMat);
    const angle = (i / balloonColors.length) * Math.PI * 2;
    const baseY = 3.2 + (i % 3) * 0.45;
    b.position.set(Math.cos(angle) * 2.8, baseY, Math.sin(angle) * 2.3 - 0.5);
    b.userData.baseY = baseY;
    b.userData.phase = i * 1.15;
    partyGroup.add(b);
    balloons.push(b);
  });

  // 2 Absurdly Happy R6 Party NPCs dancing around the Goldfish Cake!
  const partyDancers = [
    {
      rig: buildCharacterAvatarRig({
        name: "PARTY NOOB",
        skin: "#f5cd30",
        hairStyle: "none",
        hairColor: "#242024",
        hatStyle: "crown",
        hatColor: "#ffd23f",
        eyeStyle: "happy",
        accessory: "none",
        accessoryColor: "#4c82d4",
        topStyle: "tee",
        topColor: "#0d69ac",
        bottomStyle: "jeans",
        bottomColor: "#4b974b",
        shoeColor: "#4b974b",
      }),
      x: -2.05,
      z: 1.45,
      yaw: Math.PI + 0.4,
      phase: 0.0,
    },
    {
      rig: buildCharacterAvatarRig({
        name: "GOLDFISH VIP",
        skin: "#f4cba6",
        hairStyle: "bob",
        hairColor: "#ff3b9a",
        hatStyle: "none",
        hatColor: "#ff3b9a",
        eyeStyle: "shades",
        accessory: "cape",
        accessoryColor: "#ff3b9a",
        topStyle: "hoodie",
        topColor: "#9333ea",
        bottomStyle: "jeans",
        bottomColor: "#2b303a",
        shoeColor: "#ffffff",
      }),
      x: 2.05,
      z: 1.45,
      yaw: Math.PI - 0.4,
      phase: 1.8,
    },
  ];
  partyDancers.forEach((d) => {
    d.rig.root.position.set(d.x, 0.24, d.z);
    partyGroup.add(d.rig.root);
  });

  // =========================================================================
  // 3) 3 VIRAL TIKTOK-STYLE MEME BILLBOARDS FRAMING SPAWN PLAZA
  // =========================================================================
  function buildMemeBillboard(x, z, rotY, width, height, poleH, lines, accent, subAccent) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);

    const tex = trackTex(makeBillboardTexture(lines, accent, subAccent, maxAniso));
    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.58,
        roughness: 0.35,
      })
    );

    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width + 0.32, height + 0.32, 0.24)),
      darkMetalMat
    );
    frame.position.y = poleH + height * 0.5;
    frame.castShadow = true;
    g.add(frame);

    const faceFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, height)), boardMat);
    faceFront.position.set(0, poleH + height * 0.5, 0.13);
    g.add(faceFront);

    const faceBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, height)), boardMat);
    faceBack.rotation.y = Math.PI;
    faceBack.position.set(0, poleH + height * 0.5, -0.13);
    g.add(faceBack);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, poleH + 0.3, 8));
    [-width * 0.38, width * 0.38].forEach((px) => {
      const p = new THREE.Mesh(postGeo, darkMetalMat);
      p.position.set(px, (poleH + 0.3) * 0.5, 0);
      p.castShadow = true;
      g.add(p);
    });
  }

  // Main Viral Overhead Plaza Billboard (North-Center, facing south toward Spawn)
  buildMemeBillboard(
    0.4,
    -15.4,
    0,
    11.4,
    4.1,
    3.4,
    [
      { text: "IN THIS TOWN, EVERYBODY GOES OUT", size: 42, color: "#ffffff" },
      { text: "PARTYING EXCEPT ME...", size: 54, color: "#ffe600" },
      { text: "HUSS!  HUSS!  HUSS!", size: 78, color: "#ff3b6b" },
    ],
    "#ffe600",
    "#ff3b6b"
  );

  // Party Zone Billboard (South edge of Party Stage)
  buildMemeBillboard(
    PARTY_POS.x,
    PARTY_POS.z + 5.1,
    Math.PI,
    6.4,
    2.4,
    2.5,
    [
      { text: "MAYOR'S GOLDFISH", size: 58, color: "#00e5ff" },
      { text: "B-DAY PARTY (VIP ONLY)", size: 50, color: "#ff3b9a" },
    ],
    "#00e5ff",
    "#ff3b9a"
  );

  // Grind Zone Billboard (South edge of Basketball Court)
  buildMemeBillboard(
    COURT_POS.x,
    COURT_POS.z + 5.1,
    Math.PI,
    6.4,
    2.4,
    2.5,
    [
      { text: "NO DAYS OFF · LOCK IN", size: 52, color: "#ffffff" },
      { text: "HUSS! HUSS! HUSS! [H]", size: 58, color: "#ffe600" },
    ],
    "#ffe600",
    "#ff5500"
  );

  // =========================================================================
  // 4) CINEMATIC MOODY STREETLAMPS (InstancedMesh, ZERO PointLights!)
  // =========================================================================
  const lampCoords = [
    [-16.2, -16.2],
    [16.2, -16.2],
    [-16.2, 16.2],
    [16.2, 16.2],
    [-16.2, 0.0],
    [16.2, 0.0],
    [-6.0, -16.2],
    [6.0, -16.2],
    [0.0, 16.2],
    [16.2, 8.6],
    [-16.2, 8.6],
  ];

  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.16, 5.4, 8));
  const lampBulbGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.42, 0.55));
  const lampHaloGeo = trackGeo(new THREE.SphereGeometry(1.45, 10, 8));

  const poleInst = new THREE.InstancedMesh(lampPoleGeo, darkMetalMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(lampBulbGeo, neonAmberMat, lampCoords.length);
  const haloInst = new THREE.InstancedMesh(lampHaloGeo, lampHaloMat, lampCoords.length);
  poleInst.castShadow = false;

  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.7, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 5.55, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 5.45, lz);
    dummy.updateMatrix();
    haloInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  haloInst.instanceMatrix.needsUpdate = true;
  root.add(poleInst, bulbInst, haloInst);

  // =========================================================================
  // 5) INTERACTIVE HUSS EMOTE STATE + COURT & PARTY TRIGGERS
  // =========================================================================
  const synth = createHussAudioSynth();
  let hussTimer = 0;
  let hussElapsed = 0;
  let lastCaptionIndex = -1;
  let activeCaptionCallback = null;
  let courtCooldown = 0;
  let partyCooldown = 0;
  let shotArcTimer = 0;
  let frameTick = 0;

  const HUSS_TIMELINE = [
    { at: 0.0, top: "IN THIS TOWN...", main: "EVERYBODY GOES OUT PARTYING", accent: "EXCEPT ME.", color: "#ffffff" },
    { at: 1.65, top: "LOCK IN · NO DAYS OFF", main: "HUSS!", accent: "💪", color: "#ffe600" },
    { at: 2.3, top: "GRIND NEVER STOPS", main: "HUSS!  HUSS!", accent: "🏀", color: "#ff7b1c" },
    { at: 2.95, top: "BACON HAIR SIGMA GRINDSET", main: "HUSS!  HUSS!  HUSS!", accent: "🔥", color: "#ff3b6b" },
  ];
  const HUSS_DURATION = 4.65;

  function triggerHussEmote(callbacks = {}) {
    hussTimer = HUSS_DURATION;
    hussElapsed = 0;
    lastCaptionIndex = -1;
    activeCaptionCallback = callbacks.onHussCaption || null;
    synth.playHussSequence();
    if (callbacks.onReward) {
      callbacks.onReward(150, "HUSS! HUSS! HUSS! 💪 (+150 Grind XP)");
    }
    // Fire first caption immediately
    lastCaptionIndex = 0;
    if (activeCaptionCallback) {
      activeCaptionCallback(HUSS_TIMELINE[0]);
    }
    return true;
  }

  function update(dt, t, focusX = 0, focusZ = 0) {
    frameTick++;

    // Advance active HUSS emote timeline
    if (hussTimer > 0) {
      hussTimer = Math.max(0, hussTimer - dt);
      hussElapsed += dt;
      let idx = 0;
      for (let i = HUSS_TIMELINE.length - 1; i >= 0; i--) {
        if (hussElapsed >= HUSS_TIMELINE[i].at) {
          idx = i;
          break;
        }
      }
      if (idx !== lastCaptionIndex) {
        lastCaptionIndex = idx;
        if (activeCaptionCallback) activeCaptionCallback(HUSS_TIMELINE[idx]);
      }
      if (hussTimer <= 0) {
        lastCaptionIndex = -1;
        if (activeCaptionCallback) activeCaptionCallback(null);
      }
    }

    if (courtCooldown > 0) courtCooldown = Math.max(0, courtCooldown - dt);
    if (partyCooldown > 0) partyCooldown = Math.max(0, partyCooldown - dt);

    // Distance-throttle ambient animations when camera is far away from Spawn Plaza
    const distSq = (focusX - 0) * (focusX - 0) + (focusZ - 8.6) * (focusZ - 8.6);
    if (distSq > 64 * 64 && frameTick % 4 !== 0) return;

    // 1) Grind Bacon NPC pumping barbell with HUSS rhythm
    const pump = Math.sin(t * 7.2);
    grindNpc.applyPose({
      dt,
      t,
      yaw: Math.PI + 0.14,
      pitch: 0,
      speed: 0,
      anim: "huss",
      jumpY: 0,
      waveTimer: 0,
      isFirstPerson: false,
    });
    barbell.position.y = 1.48 + Math.max(0, pump) * 0.56;
    barbell.rotation.z = Math.sin(t * 3.6) * 0.04;

    // 2) Basketball dribble or shot arc into the hoop!
    if (shotArcTimer > 0) {
      shotArcTimer = Math.max(0, shotArcTimer - dt);
      const u = 1 - shotArcTimer / 1.1; // 0 -> 1
      basketball.position.set(
        THREE.MathUtils.lerp(0.25, 0.0, u),
        0.44 + Math.sin(u * Math.PI) * 3.85,
        THREE.MathUtils.lerp(0.65, -2.02, u)
      );
      basketball.rotation.x -= dt * 9;
    } else {
      const bounce = Math.abs(Math.sin(t * 5.8));
      basketball.position.set(0.25, 0.44 + bounce * 1.15, 0.65);
      basketball.rotation.x += dt * 4.2;
      basketball.rotation.y += dt * 1.8;
    }

    // 3) Goldfish Birthday Party animations (rotating fish, thumping speakers, floating balloons, dancing NPCs)
    goldfishGroup.rotation.y = t * 1.15;
    goldfishGroup.position.y = 2.38 + Math.sin(t * 3.4) * 0.14;

    const beatScale = 1 + Math.pow(Math.abs(Math.sin(t * 6.5)), 4) * 0.22;
    for (let i = 0; i < speakerCones.length; i++) {
      speakerCones[i].scale.set(beatScale, 1, beatScale);
    }

    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i];
      b.position.y = b.userData.baseY + Math.sin(t * 2.2 + b.userData.phase) * 0.24;
    }

    for (let i = 0; i < partyDancers.length; i++) {
      const d = partyDancers[i];
      const hop = Math.sin(t * 6.2 + d.phase);
      d.rig.applyPose({
        dt,
        t: t + d.phase,
        yaw: d.yaw + Math.sin(t * 2.4 + d.phase) * 0.28,
        pitch: 0,
        speed: 0,
        anim: hop > 0.5 ? "jump" : "wave",
        jumpY: hop > 0.5 ? 0.12 : 0,
        waveTimer: 1,
        isFirstPerson: false,
      });
    }
  }

  function stepPlayer(dt, t, px, pz, callbacks = {}) {
    // Shoot the street basketball when walking near the ball on the Grind Court
    const dBall = Math.hypot(px - (COURT_POS.x + 0.25), pz - (COURT_POS.z + 0.65));
    if (dBall < 1.9 && courtCooldown <= 0) {
      courtCooldown = 3.2;
      shotArcTimer = 1.1;
      synth.playBounce();
      if (callbacks.onReward) {
        callbacks.onReward(100, "SWISH! 🏀 Streetball Grind +100 Coins · HUSS!");
      }
      if (callbacks.onToast) {
        callbacks.onToast("SWISH! 🏀 Press H to HUSS! HUSS! HUSS!");
      }
    }

    // Walk onto Mayor's Goldfish B-Day Party stage for comedic toast!
    const dParty = Math.hypot(px - PARTY_POS.x, pz - (PARTY_POS.z + 1.8));
    if (dParty < 2.35 && partyCooldown <= 0) {
      partyCooldown = 7.5;
      if (callbacks.onToast) {
        callbacks.onToast("🐟 Mayor's Goldfish B-Day Party! Skip the party & hit H to HUSS!");
      }
    }
  }

  function dispose() {
    scene.remove(root);
    grindNpc.dispose();
    partyDancers.forEach((d) => d.rig.dispose());
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  }

  return {
    root,
    COURT_POS,
    PARTY_POS,
    update,
    stepPlayer,
    triggerHussEmote,
    isHussActive: () => hussTimer > 0,
    dispose,
  };
}
