import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Reflector } from "three/addons/objects/Reflector.js";

/**
 * Online GLB 3D Asset Showcase, Reflective Resort Swimming Pool & Roblox Easter Eggs
 *
 * Online verified CORS-enabled GLB 3D Models (Khronos glTF-Sample-Assets & Three.js official CDN):
 *   - Fox.glb              -> Adopt Me! animated skeletal Pet Companion (follows player!)
 *   - Duck.glb             -> Giant floating Rubber Duck inside the Resort Swimming Pool
 *   - CesiumMilkTruck.glb  -> Animated Brookhaven Delivery/Camper Truck (cruising outer loop w/ momentum launch!)
 *   - ToyCar.glb           -> Glossy PBR Showcase Sports Car (honk horn interaction!)
 *   - Lantern.glb          -> DOORS mysterious hanging lantern beside DOOR 050 + Key Pickup
 *   - SheenChair.glb       -> Luxury PBR Poolside Lounge Chairs on the sun deck
 *   - Parrot.glb & Flamingo.glb -> Animated soaring tropical birds gliding above pool & coast
 *
 * Swimming Pool & Real-Time Water Reflection:
 *   - Real planar THREE.Reflector beneath an animated GLSL caustic/ripple translucent water surface.
 *   - Raised travertine deck, diving board, stainless ladder, umbrellas & wading/splash interaction.
 */

THREE.Cache.enabled = true;

const CDN_MODELS = {
  fox: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Fox/glTF-Binary/Fox.glb",
  duck: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Duck/glTF-Binary/Duck.glb",
  truck: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMilkTruck/glTF-Binary/CesiumMilkTruck.glb",
  toyCar: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/ToyCar/glTF-Binary/ToyCar.glb",
  lantern: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Lantern/glTF-Binary/Lantern.glb",
  chair: "https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenChair/glTF-Binary/SheenChair.glb",
  parrot: "https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Parrot.glb",
  flamingo: "https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Flamingo.glb",
};

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _ptA = new THREE.Vector3();
const _ptB = new THREE.Vector3();

function normalizeGltfRoot(model, targetMaxDim = 1.6, groundFlush = true) {
  model.updateMatrixWorld(true);
  _box.setFromObject(model);
  _box.getSize(_size);
  _box.getCenter(_center);
  const maxDim = Math.max(0.001, _size.x, _size.y, _size.z);
  const s = targetMaxDim / maxDim;
  model.scale.multiplyScalar(s);
  model.updateMatrixWorld(true);
  _box.setFromObject(model);
  _box.getCenter(_center);
  model.position.x -= _center.x;
  model.position.z -= _center.z;
  if (groundFlush) {
    model.position.y -= _box.min.y;
  } else {
    model.position.y -= _center.y;
  }
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material && typeof child.material.envMapIntensity === "number") {
        child.material.envMapIntensity = Math.max(1.0, child.material.envMapIntensity);
      }
    }
  });
  return model;
}

function makePoolTileTexture(maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1aa7c8";
  ctx.fillRect(0, 0, 256, 256);
  const n = 8;
  const step = 256 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = (x * 7 + y * 13) % 4;
      ctx.fillStyle = v === 0 ? "#20b7d8" : v === 1 ? "#179ec0" : v === 2 ? "#2bc6e6" : "#1592b4";
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeDoor50Texture(maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5b351e";
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = "#3b2112";
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 22, 220, 468);
  ctx.strokeRect(36, 46, 184, 188);
  ctx.strokeRect(36, 260, 184, 200);
  // Gold brass plaque "0050"
  ctx.fillStyle = "#d9a441";
  ctx.fillRect(66, 98, 124, 56);
  ctx.strokeStyle = "#7a5216";
  ctx.lineWidth = 4;
  ctx.strokeRect(66, 98, 124, 56);
  ctx.fillStyle = "#2b1608";
  ctx.font = "900 34px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("0050", 128, 127);
  // Brass knob
  ctx.fillStyle = "#f2c94c";
  ctx.beginPath();
  ctx.arc(198, 274, 14, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeAdoptSignTexture(maxAniso = 4) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, "#ff5fa2");
  grad.addColorStop(1, "#ff9a3c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 56px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ADOPT ME! PET", 256, 74);
  ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
  ctx.fillStyle = "#fff4d6";
  ctx.fillText("Press [E] or Click Fox to Follow!", 256, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildRoundedLoop(halfSize = 37.5, cornerR = 6.5, segs = 8) {
  const pts = [];
  const corners = [
    { cx: halfSize - cornerR, cz: -halfSize + cornerR, a0: -Math.PI / 2, a1: 0 },
    { cx: halfSize - cornerR, cz: halfSize - cornerR, a0: 0, a1: Math.PI / 2 },
    { cx: -halfSize + cornerR, cz: halfSize - cornerR, a0: Math.PI / 2, a1: Math.PI },
    { cx: -halfSize + cornerR, cz: -halfSize + cornerR, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = c.a0 + ((c.a1 - c.a0) * i) / segs;
      pts.push(new THREE.Vector3(c.cx + Math.cos(a) * cornerR, 0, c.cz + Math.sin(a) * cornerR));
    }
  }
  return new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.2);
}

function pushOutOBB(px, pz, radius, cx, cz, yaw, hx, hz) {
  const dx = px - cx;
  const dz = pz - cz;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const rx = hx + radius;
  const rz = hz + radius;
  if (Math.abs(lx) >= rx || Math.abs(lz) >= rz) return null;
  const penX = rx - Math.abs(lx);
  const penZ = rz - Math.abs(lz);
  let nlx = lx;
  let nlz = lz;
  if (penX < penZ) {
    nlx = lx >= 0 ? rx : -rx;
  } else {
    nlz = lz >= 0 ? rz : -rz;
  }
  return [cx + nlx * cos + nlz * sin, cz - nlx * sin + nlz * cos];
}

export function createOnlineAssetsAndPoolSystem(scene, options = {}) {
  const maxAniso = options.maxAniso || 4;
  const isSoftwareGpu = Boolean(options.isSoftwareGpu);
  const getGroundHeight = options.getGroundHeight || (() => 0);
  const audio = options.audio || null;

  const root = new THREE.Group();
  root.name = "OnlineAssetsAndPoolRoot";
  scene.add(root);

  const geos = [];
  const mats = [];
  const texs = [];
  const mixers = [];
  const staticColliders = [];
  const interactSpots = [];

  const tGeo = (g) => {
    geos.push(g);
    return g;
  };
  const tMat = (m) => {
    mats.push(m);
    return m;
  };
  const tTex = (tx) => {
    texs.push(tx);
    return tx;
  };

  const gltfLoader = new GLTFLoader();
  gltfLoader.setCrossOrigin("anonymous");

  function loadOnlineModel(url, onSuccess) {
    gltfLoader.load(
      url,
      (gltf) => {
        try {
          onSuccess(gltf);
        } catch {
          // Guard against scene disposal race
        }
      },
      undefined,
      () => {
        // Silent graceful fallback if offline/blocked — zero console noise
      },
    );
  }

  // =========================================================================
  // 1) RESORT SWIMMING POOL WITH REAL-TIME PLANAR WATER REFLECTIONS (x: 42, z: 22)
  // =========================================================================
  const POOL_POS = { x: 42.0, z: 22.0 };
  const POOL_WATER_W = 15.2;
  const POOL_WATER_D = 9.4;
  const DECK_W = 22.4;
  const DECK_D = 15.6;
  const DECK_H = 0.24;

  const poolGroup = new THREE.Group();
  poolGroup.position.set(POOL_POS.x, 0, POOL_POS.z);
  root.add(poolGroup);

  const travertineMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xf0e8d9, roughness: 0.72, metalness: 0.04 }),
  );
  const copingMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 }),
  );
  const tileTex = tTex(makePoolTileTexture(maxAniso));
  const poolTileMat = tMat(
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35, metalness: 0.08 }),
  );
  const chromeMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.16, metalness: 0.92 }),
  );

  // Raised Sun Deck Surround (4 perimeter slabs framing the recessed pool basin so there is zero Z-fighting!)
  const sideBandW = (DECK_W - POOL_WATER_W) * 0.5;
  const sideBandD = (DECK_D - POOL_WATER_D) * 0.5;

  const northDeck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(DECK_W, DECK_H, sideBandD)), travertineMat);
  northDeck.position.set(0, DECK_H * 0.5, -(POOL_WATER_D * 0.5 + sideBandD * 0.5));
  northDeck.receiveShadow = true;
  const southDeck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(DECK_W, DECK_H, sideBandD)), travertineMat);
  southDeck.position.set(0, DECK_H * 0.5, POOL_WATER_D * 0.5 + sideBandD * 0.5);
  southDeck.receiveShadow = true;
  const westDeck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(sideBandW, DECK_H, POOL_WATER_D)), travertineMat);
  westDeck.position.set(-(POOL_WATER_W * 0.5 + sideBandW * 0.5), DECK_H * 0.5, 0);
  westDeck.receiveShadow = true;
  const eastDeck = new THREE.Mesh(tGeo(new THREE.BoxGeometry(sideBandW, DECK_H, POOL_WATER_D)), travertineMat);
  eastDeck.position.set(POOL_WATER_W * 0.5 + sideBandW * 0.5, DECK_H * 0.5, 0);
  eastDeck.receiveShadow = true;
  poolGroup.add(northDeck, southDeck, westDeck, eastDeck);

  // Crisp White Pool Coping Rim
  const rimH = 0.08;
  const rimThick = 0.38;
  const rimN = new THREE.Mesh(tGeo(new THREE.BoxGeometry(POOL_WATER_W + rimThick * 2, rimH, rimThick)), copingMat);
  rimN.position.set(0, DECK_H + rimH * 0.5, -(POOL_WATER_D * 0.5 + rimThick * 0.5));
  const rimS = new THREE.Mesh(tGeo(new THREE.BoxGeometry(POOL_WATER_W + rimThick * 2, rimH, rimThick)), copingMat);
  rimS.position.set(0, DECK_H + rimH * 0.5, POOL_WATER_D * 0.5 + rimThick * 0.5);
  const rimW = new THREE.Mesh(tGeo(new THREE.BoxGeometry(rimThick, rimH, POOL_WATER_D)), copingMat);
  rimW.position.set(-(POOL_WATER_W * 0.5 + rimThick * 0.5), DECK_H + rimH * 0.5, 0);
  const rimE = new THREE.Mesh(tGeo(new THREE.BoxGeometry(rimThick, rimH, POOL_WATER_D)), copingMat);
  rimE.position.set(POOL_WATER_W * 0.5 + rimThick * 0.5, DECK_H + rimH * 0.5, 0);
  poolGroup.add(rimN, rimS, rimW, rimE);

  // Turquoise Mosaic Pool Basin Floor (sits just above baseplate y=0.03)
  const poolFloor = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(POOL_WATER_W, POOL_WATER_D)), poolTileMat);
  poolFloor.rotation.x = -Math.PI * 0.5;
  poolFloor.position.y = 0.03;
  poolFloor.receiveShadow = true;
  poolGroup.add(poolFloor);

  // Real-Time Planar Water Reflection Layer (THREE.Reflector on hardware GPU)
  let poolReflector = null;
  if (!isSoftwareGpu) {
    const reflGeo = tGeo(new THREE.PlaneGeometry(POOL_WATER_W - 0.06, POOL_WATER_D - 0.06));
    poolReflector = new Reflector(reflGeo, {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x8be2f7,
    });
    poolReflector.rotation.x = -Math.PI * 0.5;
    poolReflector.position.y = 0.165;
    poolGroup.add(poolReflector);
  }

  // Animated Translucent Water Surface Overlay (Caustics, Ripples, Fresnel Specular & Edge Foam)
  const poolWaterUniforms = {
    uTime: { value: 0 },
    uHasReflector: { value: poolReflector ? 1.0 : 0.0 },
    uWinterIce: { value: 0.0 },
  };
  const poolWaterMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: poolWaterUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(p.x * 1.4 + uTime * 2.2) * 0.018 + cos(p.y * 1.8 - uTime * 1.8) * 0.016;
          p.z += wave;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uHasReflector;
        uniform float uWinterIce;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float causticPattern(vec2 p, float t) {
          float c1 = sin(p.x * 3.8 + t * 1.7 + sin(p.y * 3.1 - t * 1.3));
          float c2 = cos(p.y * 4.4 - t * 1.5 + cos(p.x * 3.5 + t * 1.1));
          return pow(max(0.0, (c1 * c2) * 0.5 + 0.5), 3.0);
        }

        void main() {
          vec2 wp = vWorldPos.xz;
          float caustics = causticPattern(wp * 0.65, uTime) * 0.65 + causticPattern(wp * 1.15 + 2.4, -uTime * 0.8) * 0.35;

          // Edge foam along coping walls
          vec2 edge = min(vUv, 1.0 - vUv);
          float edgeDist = min(edge.x * 15.2, edge.y * 9.4);
          float foam = (1.0 - smoothstep(0.0, 0.36, edgeDist)) * (0.65 + 0.35 * sin(wp.x * 4.0 + wp.y * 3.0 + uTime * 2.5));

          // Fresnel angle for realistic water sheen
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 N = normalize(vec3(
            sin(wp.x * 2.6 + uTime * 2.4) * 0.06,
            1.0,
            cos(wp.y * 2.9 - uTime * 2.0) * 0.06
          ));
          float fresnel = pow(1.0 - max(0.0, dot(V, N)), 3.2);

          // Crisp sunlit specular sparkle
          vec3 L = normalize(vec3(0.45, 0.82, 0.35));
          vec3 H = normalize(L + V);
          float spec = pow(max(0.0, dot(N, H)), 96.0) * 0.95;

          vec3 aquaDeep = vec3(0.06, 0.62, 0.84);
          vec3 aquaBright = vec3(0.38, 0.92, 0.98);
          vec3 col = mix(aquaDeep, aquaBright, clamp(caustics * 0.85 + fresnel * 0.5, 0.0, 1.0));
          col += vec3(0.95, 0.99, 1.0) * (spec + foam * 0.42);
          col = mix(col, vec3(0.84, 0.93, 1.0), uWinterIce * 0.55);

          // Translucent over Reflector so real reflections shine crisply through ripples!
          float baseAlpha = mix(0.76, 0.44, uHasReflector);
          float alpha = clamp(baseAlpha + fresnel * 0.24 + foam * 0.35 + spec * 0.3, 0.38, 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const poolWaterMesh = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(POOL_WATER_W, POOL_WATER_D, 28, 18)), poolWaterMat);
  poolWaterMesh.rotation.x = -Math.PI * 0.5;
  poolWaterMesh.position.y = 0.19;
  poolWaterMesh.renderOrder = 3;
  poolGroup.add(poolWaterMesh);

  // Diving Board on West Side of Pool
  const divBase = new THREE.Mesh(tGeo(new THREE.BoxGeometry(1.1, 0.76, 0.72)), copingMat);
  divBase.position.set(-POOL_WATER_W * 0.5 - 1.0, DECK_H + 0.38, 0);
  divBase.castShadow = true;
  const divBoard = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(2.8, 0.1, 0.68)),
    tMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.1 })),
  );
  divBoard.position.set(-POOL_WATER_W * 0.5 - 0.15, DECK_H + 0.8, 0);
  divBoard.castShadow = true;
  poolGroup.add(divBase, divBoard);

  // Chrome Pool Ladder on South-East corner
  const railGeo = tGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8));
  for (const offset of [-0.28, 0.28]) {
    const rail = new THREE.Mesh(railGeo, chromeMat);
    rail.position.set(POOL_WATER_W * 0.5 - 1.4 + offset, DECK_H + 0.36, POOL_WATER_D * 0.5 + 0.15);
    poolGroup.add(rail);
  }

  // Two Striped Resort Umbrellas
  const umbColors = [0xf43f5e, 0x0284c7];
  const umbPositions = [
    [-6.6, -6.2],
    [6.6, -6.2],
  ];
  for (let i = 0; i < umbPositions.length; i++) {
    const [ux, uz] = umbPositions[i];
    const pole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.06, 2.8, 8)), chromeMat);
    pole.position.set(ux, DECK_H + 1.4, uz);
    pole.castShadow = true;
    const canopy = new THREE.Mesh(
      tGeo(new THREE.ConeGeometry(2.15, 0.78, 8)),
      tMat(new THREE.MeshStandardMaterial({ color: umbColors[i], roughness: 0.58 })),
    );
    canopy.position.set(ux, DECK_H + 2.85, uz);
    canopy.castShadow = true;
    poolGroup.add(pole, canopy);
    staticColliders.push({ type: "cyl", x: POOL_POS.x + ux, z: POOL_POS.z + uz, r: 0.22, maxY: 3.2 });
  }

  // Load Online GLB Giant Rubber Duck floating inside the reflective pool!
  const duckPivot = new THREE.Group();
  duckPivot.position.set(POOL_POS.x + 2.2, 0.16, POOL_POS.z - 0.5);
  root.add(duckPivot);
  loadOnlineModel(CDN_MODELS.duck, (gltf) => {
    const duckModel = normalizeGltfRoot(gltf.scene, 1.65, true);
    duckModel.position.y -= 0.12; // Slightly buoyant in the water
    duckPivot.add(duckModel);
  });

  // Load Online GLB Luxury Lounge Chairs (SheenChair.glb) along the North Sun Deck!
  const chairSpots = [
    { x: POOL_POS.x - 4.4, z: POOL_POS.z - 6.2, yaw: 0.15 },
    { x: POOL_POS.x, z: POOL_POS.z - 6.35, yaw: 0 },
    { x: POOL_POS.x + 4.4, z: POOL_POS.z - 6.2, yaw: -0.15 },
  ];
  loadOnlineModel(CDN_MODELS.chair, (gltf) => {
    const proto = normalizeGltfRoot(gltf.scene, 1.35, true);
    chairSpots.forEach((sp) => {
      const clone = proto.clone(true);
      clone.position.set(sp.x, DECK_H, sp.z);
      clone.rotation.y = sp.yaw;
      root.add(clone);
      staticColliders.push({ type: "cyl", x: sp.x, z: sp.z, r: 0.58, maxY: 1.5 });
    });
  });

  // =========================================================================
  // 2) ADOPT ME! ANIMATED GLB FOX PET COMPANION (x: -11.5, z: 2.2)
  // =========================================================================
  const ADOPT_POS = { x: -11.5, z: 2.2 };
  const adoptPadGroup = new THREE.Group();
  adoptPadGroup.position.set(ADOPT_POS.x, 0, ADOPT_POS.z);
  root.add(adoptPadGroup);

  const adoptBase = new THREE.Mesh(
    tGeo(new THREE.CylinderGeometry(1.75, 1.9, 0.14, 24)),
    tMat(new THREE.MeshStandardMaterial({ color: 0xff6b9d, roughness: 0.42 })),
  );
  adoptBase.position.y = 0.07;
  adoptBase.receiveShadow = true;
  const adoptInner = new THREE.Mesh(
    tGeo(new THREE.CylinderGeometry(1.4, 1.4, 0.16, 24)),
    tMat(new THREE.MeshStandardMaterial({ color: 0xfff1f5, roughness: 0.5 })),
  );
  adoptInner.position.y = 0.08;
  adoptPadGroup.add(adoptBase, adoptInner);

  const adoptSignTex = tTex(makeAdoptSignTexture(maxAniso));
  const adoptPost = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 8)), copingMat);
  adoptPost.position.set(-1.6, 1.1, -1.2);
  const adoptBoard = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(2.5, 0.95, 0.12)),
    tMat(new THREE.MeshStandardMaterial({ map: adoptSignTex, roughness: 0.35 })),
  );
  adoptBoard.position.set(-1.6, 2.25, -1.2);
  adoptBoard.rotation.y = 0.45;
  adoptPadGroup.add(adoptPost, adoptBoard);
  staticColliders.push({ type: "cyl", x: ADOPT_POS.x - 1.6, z: ADOPT_POS.z - 1.2, r: 0.25, maxY: 2.6 });

  const foxState = {
    pivot: new THREE.Group(),
    x: ADOPT_POS.x,
    z: ADOPT_POS.z,
    yaw: 0.4,
    following: false,
    mixer: null,
    actions: {},
    activeClip: "",
  };
  foxState.pivot.position.set(foxState.x, 0.14, foxState.z);
  root.add(foxState.pivot);

  function setFoxAnim(name) {
    if (!foxState.actions[name] || foxState.activeClip === name) return;
    const prev = foxState.actions[foxState.activeClip];
    const next = foxState.actions[name];
    next.reset().fadeIn(0.25).play();
    if (prev) prev.fadeOut(0.25);
    foxState.activeClip = name;
  }

  loadOnlineModel(CDN_MODELS.fox, (gltf) => {
    const foxModel = normalizeGltfRoot(gltf.scene, 1.45, true);
    foxState.pivot.add(foxModel);
    if (gltf.animations && gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(foxModel);
      mixers.push(mixer);
      foxState.mixer = mixer;
      gltf.animations.forEach((clip) => {
        foxState.actions[clip.name] = mixer.clipAction(clip);
      });
      const idleClip = gltf.animations[0].name;
      foxState.actions[idleClip].play();
      foxState.activeClip = idleClip;
    }
  });

  function toggleAdoptFox() {
    foxState.following = !foxState.following;
    audio?.playPickup?.();
    return foxState.following
      ? "Adopted Fox Pet! Your 3D Fox is now following you!"
      : "Fox Pet resting back at the Adopt Me! Sanctuary.";
  }

  interactSpots.push({
    id: "adopt-fox",
    x: ADOPT_POS.x,
    z: ADOPT_POS.z,
    r: 3.1,
    label: "Adopt / Follow Fox Pet",
    action: toggleAdoptFox,
  });

  // =========================================================================
  // 3) DOORS MYSTERIOUS DOOR #050 + ONLINE GLB LANTERN + GOLDEN KEY PICKUP
  // =========================================================================
  const DOOR50_POS = { x: -23.5, z: 5.2 };
  const KEY_POS = { x: -20.2, z: 2.3 };
  const doorGroup = new THREE.Group();
  doorGroup.position.set(DOOR50_POS.x, 0, DOOR50_POS.z);
  doorGroup.rotation.y = Math.PI * 0.5;
  root.add(doorGroup);

  const frameMat = tMat(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72 }));
  const leftJamb = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.32, 3.5, 0.42)), frameMat);
  leftJamb.position.set(-1.12, 1.75, 0);
  const rightJamb = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.32, 3.5, 0.42)), frameMat);
  rightJamb.position.set(1.12, 1.75, 0);
  const topLint = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.6, 0.36, 0.48)), frameMat);
  topLint.position.set(0, 3.55, 0);
  doorGroup.add(leftJamb, rightJamb, topLint);

  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.95, 0, 0);
  doorGroup.add(doorHinge);

  const doorLeaf = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(1.9, 3.32, 0.14)),
    tMat(new THREE.MeshStandardMaterial({ map: tTex(makeDoor50Texture(maxAniso)), roughness: 0.6 })),
  );
  doorLeaf.position.set(0.95, 1.66, 0);
  doorLeaf.castShadow = true;
  doorHinge.add(doorLeaf);

  // Load Online GLB Medieval Lantern hanging right beside DOOR 050!
  const lanternMount = new THREE.Group();
  lanternMount.position.set(1.52, 0, 0.35);
  doorGroup.add(lanternMount);
  loadOnlineModel(CDN_MODELS.lantern, (gltf) => {
    const lanternModel = normalizeGltfRoot(gltf.scene, 2.35, true);
    lanternMount.add(lanternModel);
  });

  // Glowing Collectible Golden Key nearby
  const keyGroup = new THREE.Group();
  keyGroup.position.set(KEY_POS.x, 0.85, KEY_POS.z);
  root.add(keyGroup);
  const goldMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffa600,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const keyRing = new THREE.Mesh(tGeo(new THREE.TorusGeometry(0.24, 0.06, 10, 20)), goldMat);
  const keyShaft = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.1, 0.65, 0.08)), goldMat);
  keyShaft.position.y = -0.48;
  const keyTooth = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.24, 0.12, 0.08)), goldMat);
  keyTooth.position.set(0.12, -0.68, 0);
  keyGroup.add(keyRing, keyShaft, keyTooth);

  let hasDoorKey = false;
  let doorOpen = false;
  let doorAngle = 0;

  staticColliders.push({ type: "obb", x: DOOR50_POS.x, z: DOOR50_POS.z, yaw: Math.PI * 0.5, hx: 1.32, hz: 0.35, maxY: 3.7 });

  interactSpots.push({
    id: "doors-key",
    x: KEY_POS.x,
    z: KEY_POS.z,
    r: 2.3,
    label: "Pick up DOORS Key #050",
    action: () => {
      if (hasDoorKey) return "You already have Key #050! Unlock DOOR 0050!";
      hasDoorKey = true;
      keyGroup.visible = false;
      audio?.playPickup?.();
      return "Picked up Golden Key #050! Unlock the DOORS portal!";
    },
  });

  interactSpots.push({
    id: "doors-050",
    x: DOOR50_POS.x + 1.4,
    z: DOOR50_POS.z,
    r: 2.8,
    label: "Open DOORS #0050",
    action: () => {
      if (!hasDoorKey && !doorOpen) {
        audio?.playUiClick?.();
        return "DOOR 0050 is locked! Grab the glowing Golden Key nearby!";
      }
      doorOpen = !doorOpen;
      audio?.playPickup?.();
      return doorOpen ? "Unlocked DOOR 0050! +100 Blox Coins!" : "Closed DOOR 0050.";
    },
  });

  // =========================================================================
  // 4) BROOKHAVEN ONLINE GLB SHOWCASE CAR (ToyCar.glb) + HONK HORN
  // =========================================================================
  const SHOWCASE_CAR_POS = { x: 11.2, z: -13.2 };
  const showcaseCarPivot = new THREE.Group();
  showcaseCarPivot.position.set(SHOWCASE_CAR_POS.x, 0.14, SHOWCASE_CAR_POS.z);
  showcaseCarPivot.rotation.y = -0.58;
  root.add(showcaseCarPivot);

  const carPad = new THREE.Mesh(
    tGeo(new THREE.CylinderGeometry(2.35, 2.5, 0.14, 24)),
    tMat(new THREE.MeshStandardMaterial({ color: 0x262c3a, roughness: 0.45, metalness: 0.25 })),
  );
  carPad.position.set(SHOWCASE_CAR_POS.x, 0.07, SHOWCASE_CAR_POS.z);
  carPad.receiveShadow = true;
  root.add(carPad);

  loadOnlineModel(CDN_MODELS.toyCar, (gltf) => {
    const carModel = normalizeGltfRoot(gltf.scene, 3.65, true);
    showcaseCarPivot.add(carModel);
  });
  staticColliders.push({ type: "cyl", x: SHOWCASE_CAR_POS.x, z: SHOWCASE_CAR_POS.z, r: 1.55, maxY: 1.7 });

  interactSpots.push({
    id: "showcase-horn",
    x: SHOWCASE_CAR_POS.x,
    z: SHOWCASE_CAR_POS.z,
    r: 3.4,
    label: "Honk Brookhaven Car Horn",
    action: () => {
      audio?.playHornSiren?.(false);
      return "Beep Beep! Brookhaven Showcase Car Horn!";
    },
  });

  // =========================================================================
  // 5) BROOKHAVEN ONLINE GLB DELIVERY / CAMPER TRUCK (CesiumMilkTruck.glb)
  //    Cruises outer boulevard loop (halfSize = 37.5) with real momentum launch!
  // =========================================================================
  const outerCurve = buildRoundedLoop(37.5, 6.5, 8);
  const outerLen = outerCurve.getLength();

  const milkTruck = {
    kind: "camper",
    name: "Brookhaven Camper Truck",
    group: new THREE.Group(),
    u: 0.08,
    speed: 11.2,
    mass: 2450,
    restitution: 0.58,
    hw: 1.28,
    hl: 2.55,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
  };
  root.add(milkTruck.group);

  // Emergency roof beacon bar on the camper/delivery truck
  const camperBeaconMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );
  const camperBeacon = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.75, 0.16, 0.28)), camperBeaconMat);
  camperBeacon.position.set(0, 2.52, 0.4);
  milkTruck.group.add(camperBeacon);

  loadOnlineModel(CDN_MODELS.truck, (gltf) => {
    const truckModel = normalizeGltfRoot(gltf.scene, 4.85, true);
    // CesiumMilkTruck faces +X by default -> rotate -PI/2 so it drives nose-first along +Z
    truckModel.rotation.y = -Math.PI * 0.5;
    milkTruck.group.add(truckModel);
    if (gltf.animations && gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(truckModel);
      mixers.push(mixer);
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
    }
  });

  // =========================================================================
  // 6) SOARING ONLINE GLB TROPICAL BIRDS (Parrot.glb & Flamingo.glb)
  // =========================================================================
  const skyBirds = [
    { url: CDN_MODELS.parrot, pivot: new THREE.Group(), cx: 32, cz: 18, rx: 28, rz: 20, y: 15.5, speed: 0.28, phase: 0.2 },
    { url: CDN_MODELS.flamingo, pivot: new THREE.Group(), cx: -12, cz: -10, rx: 38, rz: 30, y: 18.2, speed: -0.22, phase: 2.4 },
  ];
  for (const bird of skyBirds) {
    root.add(bird.pivot);
    loadOnlineModel(bird.url, (gltf) => {
      const bm = normalizeGltfRoot(gltf.scene, 2.1, false);
      bird.pivot.add(bm);
      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(bm);
        mixers.push(mixer);
        gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
      }
    });
  }

  // =========================================================================
  // 7) BOBBING COASTAL BUOYS REACTING TO OCEAN WAVES
  // =========================================================================
  const buoyCount = 10;
  const buoys = [];
  const buoyRedMat = tMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
  const buoyWhiteMat = tMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  const buoyLampMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.5, roughness: 0.2 }),
  );
  const bHullGeo = tGeo(new THREE.CylinderGeometry(0.45, 0.72, 0.95, 10));
  const bBandGeo = tGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.42, 10));
  const bTipGeo = tGeo(new THREE.SphereGeometry(0.18, 8, 6));

  for (let i = 0; i < buoyCount; i++) {
    const ang = (i / buoyCount) * Math.PI * 2 + 0.35;
    const dist = 166 + (i % 3) * 4.5;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const g = new THREE.Group();
    const hull = new THREE.Mesh(bHullGeo, buoyRedMat);
    hull.position.y = 0.2;
    const band = new THREE.Mesh(bBandGeo, buoyWhiteMat);
    band.position.y = 0.82;
    const lamp = new THREE.Mesh(bTipGeo, buoyLampMat);
    lamp.position.y = 1.15;
    g.add(hull, band, lamp);
    g.position.set(bx, -0.45, bz);
    root.add(g);
    buoys.push({ group: g, bx, bz, phase: i * 1.13 });
  }

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  let wasInPool = false;

  function update(dt, t, playerInfo, callbacks = {}) {
    // 1. Update GLB skeletal/wheel AnimationMixers
    for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(dt);
    }

    // 2. Pool water shader + floating Giant Rubber Duck
    poolWaterUniforms.uTime.value = t;
    if (typeof callbacks.snowAmount === "number") {
      poolWaterUniforms.uWinterIce.value = callbacks.snowAmount;
    }
    duckPivot.position.set(
      POOL_POS.x + Math.sin(t * 0.42) * 3.8,
      0.16 + Math.sin(t * 2.4) * 0.045,
      POOL_POS.z + Math.sin(t * 0.84) * 1.9,
    );
    duckPivot.rotation.set(
      Math.sin(t * 2.1) * 0.055,
      Math.atan2(Math.cos(t * 0.42) * 3.8 * 0.42, Math.cos(t * 0.84) * 1.9 * 0.84) - Math.PI * 0.5,
      Math.cos(t * 1.9) * 0.045,
    );

    // 3. Swimming pool wading / splash detection!
    if (playerInfo && playerInfo.active) {
      const lx = playerInfo.x - POOL_POS.x;
      const lz = playerInfo.z - POOL_POS.z;
      const inWater = Math.abs(lx) < POOL_WATER_W * 0.5 - 0.3 && Math.abs(lz) < POOL_WATER_D * 0.5 - 0.3 && playerInfo.feetY < 0.65;
      if (inWater && !wasInPool) {
        audio?.playSplash?.();
        callbacks.onPhysicsEvent?.("Splash! Enjoying the Bloxisland Resort Pool!");
      }
      wasInPool = inWater;
    }

    // 4. Adopt Me! Fox Companion following behavior
    if (foxState.following && playerInfo && playerInfo.active) {
      const targetX = playerInfo.x - Math.sin(playerInfo.yaw) * 1.9 + Math.cos(playerInfo.yaw) * 1.25;
      const targetZ = playerInfo.z - Math.cos(playerInfo.yaw) * 1.9 - Math.sin(playerInfo.yaw) * 1.25;
      const dx = targetX - foxState.x;
      const dz = targetZ - foxState.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.65) {
        const spd = dist > 5.5 ? 9.4 : dist > 2.4 ? 6.2 : 3.2;
        foxState.x += (dx / dist) * spd * dt;
        foxState.z += (dz / dist) * spd * dt;
        const desiredYaw = Math.atan2(dx, dz);
        let dYaw = desiredYaw - foxState.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        foxState.yaw += dYaw * (1 - Math.exp(-dt * 9));
        setFoxAnim(spd > 6.5 ? "Run" : "Walk");
      } else {
        setFoxAnim("Survey");
      }
      const gy = Math.max(0, getGroundHeight(foxState.x, foxState.z));
      foxState.pivot.position.set(foxState.x, gy, foxState.z);
      foxState.pivot.rotation.y = foxState.yaw;
    } else if (!foxState.following) {
      // Gently return to Adopt Me! pad
      const dx = ADOPT_POS.x - foxState.x;
      const dz = ADOPT_POS.z - foxState.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        foxState.x += (dx / d) * Math.min(d, 4.5 * dt);
        foxState.z += (dz / d) * Math.min(d, 4.5 * dt);
        foxState.yaw = Math.atan2(dx, dz);
        setFoxAnim("Walk");
      } else {
        setFoxAnim("Survey");
      }
      foxState.pivot.position.set(foxState.x, 0.14, foxState.z);
      foxState.pivot.rotation.y = foxState.yaw;
    }

    // 5. DOORS #050 golden key spin + door swing animation
    if (keyGroup.visible) {
      keyGroup.rotation.y = t * 2.2;
      keyGroup.position.y = 0.85 + Math.sin(t * 3.1) * 0.14;
      if (playerInfo && playerInfo.active && Math.hypot(playerInfo.x - KEY_POS.x, playerInfo.z - KEY_POS.z) < 1.35) {
        hasDoorKey = true;
        keyGroup.visible = false;
        audio?.playPickup?.();
        callbacks.onPhysicsEvent?.("Picked up Golden Key #050! Go unlock DOOR 0050!");
      }
    }
    const targetDoorAngle = doorOpen ? -Math.PI * 0.58 : 0;
    doorAngle += (targetDoorAngle - doorAngle) * (1 - Math.exp(-dt * 7));
    doorHinge.rotation.y = doorAngle;

    // 6. Brookhaven Online GLB Delivery / Camper Truck driving outer boulevard
    const prevX = milkTruck.x;
    const prevZ = milkTruck.z;
    milkTruck.u = (milkTruck.u + (milkTruck.speed * dt) / outerLen) % 1;
    outerCurve.getPointAt(milkTruck.u, _ptA);
    outerCurve.getPointAt((milkTruck.u + 0.004) % 1, _ptB);
    milkTruck.x = _ptA.x;
    milkTruck.z = _ptA.z;
    milkTruck.vx = prevX === 0 && prevZ === 0 ? 0 : (milkTruck.x - prevX) / Math.max(0.001, dt);
    milkTruck.vz = prevX === 0 && prevZ === 0 ? 0 : (milkTruck.z - prevZ) / Math.max(0.001, dt);
    milkTruck.yaw = Math.atan2(_ptB.x - _ptA.x, _ptB.z - _ptA.z);
    milkTruck.group.position.set(milkTruck.x, 0, milkTruck.z);
    milkTruck.group.rotation.y = milkTruck.yaw;
    camperBeaconMat.emissiveIntensity = 0.7 + 0.9 * Math.abs(Math.sin(t * 7.5));

    // 7. Soaring Online GLB Birds
    for (let i = 0; i < skyBirds.length; i++) {
      const b = skyBirds[i];
      const ang = t * b.speed + b.phase;
      const nx = b.cx + Math.cos(ang) * b.rx;
      const nz = b.cz + Math.sin(ang) * b.rz;
      const tx = -Math.sin(ang) * b.rx * b.speed;
      const tz = Math.cos(ang) * b.rz * b.speed;
      b.pivot.position.set(nx, b.y + Math.sin(t * 1.4 + b.phase) * 0.85, nz);
      b.pivot.rotation.y = Math.atan2(tx, tz);
    }

    // 8. Bobbing Coastal Buoys
    for (let i = 0; i < buoys.length; i++) {
      const bu = buoys[i];
      bu.group.position.y = -0.42 + Math.sin(t * 2.0 + bu.phase) * 0.16;
      bu.group.rotation.x = Math.sin(t * 1.7 + bu.phase) * 0.14;
      bu.group.rotation.z = Math.cos(t * 1.5 + bu.phase) * 0.12;
    }
  }

  function getSurfaceHeight(x, z, feetY = 0) {
    const lx = x - POOL_POS.x;
    const lz = z - POOL_POS.z;
    // Diving board platform
    if (lx > -POOL_WATER_W * 0.5 - 1.55 && lx < -POOL_WATER_W * 0.5 + 1.25 && Math.abs(lz) < 0.45 && feetY >= DECK_H + 0.4) {
      return DECK_H + 0.85;
    }
    // Pool water wading floor vs raised travertine sun deck
    if (Math.abs(lx) < DECK_W * 0.5 && Math.abs(lz) < DECK_D * 0.5) {
      if (Math.abs(lx) < POOL_WATER_W * 0.5 - 0.1 && Math.abs(lz) < POOL_WATER_D * 0.5 - 0.1) {
        return 0.04;
      }
      return DECK_H;
    }
    return -999;
  }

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
    return [x, z];
  }

  function getNearbyInteraction(px, pz) {
    // Allow clicking/interacting with Fox wherever it currently is
    if (Math.hypot(px - foxState.x, pz - foxState.z) <= 2.6) {
      return {
        id: "adopt-fox",
        label: foxState.following ? "Rest Fox Pet" : "Adopt / Follow Fox Pet",
        action: toggleAdoptFox,
      };
    }
    for (const spot of interactSpots) {
      if (spot.id === "doors-key" && hasDoorKey) continue;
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

  function handleClickPoint(wx, wz) {
    if (Math.hypot(wx - foxState.x, wz - foxState.z) < 1.9) {
      return toggleAdoptFox();
    }
    if (Math.hypot(wx - SHOWCASE_CAR_POS.x, wz - SHOWCASE_CAR_POS.z) < 2.6) {
      audio?.playHornSiren?.(false);
      return "Beep Beep! Brookhaven Showcase Car Horn!";
    }
    if (Math.hypot(wx - DOOR50_POS.x, wz - DOOR50_POS.z) < 2.4) {
      const spot = interactSpots.find((s) => s.id === "doors-050");
      return spot ? spot.action() : null;
    }
    if (Math.hypot(wx - duckPivot.position.x, wz - duckPivot.position.z) < 2.0) {
      audio?.playSplash?.();
      return "Quack! Giant Rubber Duck splashing in the Resort Pool!";
    }
    return null;
  }

  function dispose() {
    scene.remove(root);
    if (poolReflector) {
      poolReflector.dispose?.();
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((tx) => tx.dispose());
  }

  return {
    root,
    POOL_POS,
    ADOPT_POS,
    DOOR50_POS,
    SHOWCASE_CAR_POS,
    getKinematicVehicles: () => [milkTruck],
    getSurfaceHeight,
    resolveStaticColliders,
    getNearbyInteraction,
    triggerInteractionAt,
    handleClickPoint,
    update,
    dispose,
  };
}
