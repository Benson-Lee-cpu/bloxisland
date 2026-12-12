// Sky dome: time-of-day presets plus sky texture / first-person dome builders.
// Extracted from meadow_engine.js.

import * as THREE from "three";

export const TIME_OF_DAY_PRESETS = {
  huss: {
    skyStops: ["#1a1638", "#4d275b", "#c95b63", "#f29d66"],
    zenith: [26, 22, 56],
    mid: [82, 42, 96],
    horizon: [218, 108, 104],
    sunTint: [255, 168, 102],
    nightMix: 0.42,
    sunColor: 0xffa463,
    sunIntensity: 1.92,
    sunOffset: [-88, 36, 62],
    hemiSky: 0x8e86d8,
    hemiGround: 0x42334f,
    hemiIntensity: 0.88,
    rimColor: 0xff5a99,
    rimIntensity: 0.46,
    exposure: 1.06,
    fogColor: 0x3b264e,
    fogDensity: 0.0022,
  },
  day: {
    skyStops: ["#4da3f5", "#86c8fa", "#c2e6ff", "#a5d8f8"],
    zenith: [66, 148, 232],
    mid: [116, 188, 246],
    horizon: [194, 230, 255],
    sunTint: [255, 244, 212],
    nightMix: 0.0,
    sunColor: 0xfff5e0,
    sunIntensity: 2.35,
    sunOffset: [64, 118, 76],
    hemiSky: 0xedf7ff,
    hemiGround: 0x62a84c,
    hemiIntensity: 1.15,
    rimColor: 0xffe8c4,
    rimIntensity: 0.36,
    exposure: 1.08,
    fogColor: 0xb6defc,
    fogDensity: 0.0012,
  },
  sunset: {
    skyStops: ["#3c437a", "#b85c6c", "#f69c5b", "#ffd08a"],
    zenith: [58, 66, 122],
    mid: [184, 92, 108],
    horizon: [252, 178, 108],
    sunTint: [255, 190, 115],
    nightMix: 0.18,
    sunColor: 0xffa663,
    sunIntensity: 2.05,
    sunOffset: [-98, 42, 68],
    hemiSky: 0xffcfb0,
    hemiGround: 0x5c4a48,
    hemiIntensity: 0.92,
    rimColor: 0x8ea8ff,
    rimIntensity: 0.42,
    exposure: 1.04,
    fogColor: 0x9b5a68,
    fogDensity: 0.0018,
  },
  night: {
    skyStops: ["#0b1024", "#121c3a", "#1c2c54", "#182648"],
    zenith: [11, 16, 36],
    mid: [20, 32, 66],
    horizon: [34, 52, 92],
    sunTint: [185, 214, 255],
    nightMix: 1.0,
    sunColor: 0x8eb8ff,
    sunIntensity: 0.72,
    sunOffset: [-56, 98, -64],
    hemiSky: 0x3b5894,
    hemiGround: 0x1a2638,
    hemiIntensity: 0.62,
    rimColor: 0x5d8fff,
    rimIntensity: 0.34,
    exposure: 0.94,
    fogColor: 0x141f3d,
    fogDensity: 0.0026,
  },
};

export function makeMeadowSkyTexture(presetName = "huss") {
  const cfg = TIME_OF_DAY_PRESETS[presetName] || TIME_OF_DAY_PRESETS.huss;
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, cfg.skyStops[0]);
  grad.addColorStop(0.52, cfg.skyStops[1]);
  grad.addColorStop(0.84, cfg.skyStops[2]);
  grad.addColorStop(1.0, cfg.skyStops[3]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFirstPersonSkyDome(uTimeUniform) {
  const geo = new THREE.SphereGeometry(460, 24, 16);
  const initCfg = TIME_OF_DAY_PRESETS.huss;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uTimeUniform,
      uSunDir: { value: new THREE.Vector3(...initCfg.sunOffset).normalize() },
      uZenith: { value: new THREE.Vector3(...initCfg.zenith) },
      uMidSky: { value: new THREE.Vector3(...initCfg.mid) },
      uHorizon: { value: new THREE.Vector3(...initCfg.horizon) },
      uSunTint: { value: new THREE.Vector3(...initCfg.sunTint) },
      uNightMix: { value: initCfg.nightMix },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: true,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunTint;
      uniform float uNightMix;
      varying vec3 vLocalDir;

      vec3 srgb2lin(vec3 c) {
        return pow(c / 255.0, vec3(2.2));
      }
      float sHash(vec2 p) {
        vec2 q = fract(p * vec2(127.1, 311.7));
        q += dot(q, q + 34.23);
        return fract(q.x * q.y);
      }
      float sNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),
          mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 cHorizon = srgb2lin(uHorizon);
        vec3 cMidSky  = srgb2lin(uMidSky);
        vec3 cZenith  = srgb2lin(uZenith);

        vec3 col = mix(cHorizon, cMidSky, smoothstep(0.02, 0.45, h));
        col = mix(col, cZenith, smoothstep(0.42, 0.94, h));

        float sunAmt = max(0.0, dot(dir, uSunDir));
        col += srgb2lin(uSunTint) * (pow(sunAmt, 12.0) * 0.18 + pow(sunAmt, 200.0) * 0.72) * smoothstep(0.0, 0.08, h);

        if (h > 0.055) {
          vec2 cuv = dir.xz / (h + 0.22) * 1.45 + vec2(uTime * 0.0055, uTime * 0.0028);
          float c1 = sNoise(cuv);
          float c2 = sNoise(cuv * 2.15 + vec2(7.3, -4.1));
          float cloud = smoothstep(0.54, 0.82, c1 * 0.68 + c2 * 0.32);
          float cloudFade = smoothstep(0.06, 0.24, h) * (1.0 - smoothstep(0.75, 0.99, h) * 0.35);
          vec3 cloudCol = mix(srgb2lin(vec3(250.0, 252.0, 255.0)), srgb2lin(vec3(54.0, 72.0, 112.0)), uNightMix);
          col = mix(col, cloudCol, cloud * cloudFade * mix(0.48, 0.25, uNightMix));
        }

        if (uNightMix > 0.2 && h > 0.12) {
          vec2 starCell = floor(dir.xz / (h + 0.35) * 62.0);
          float starRand = sHash(starCell);
          if (starRand > 0.985) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.8 + starRand * 40.0);
            col += vec3(0.9, 0.95, 1.0) * twinkle * uNightMix * smoothstep(0.12, 0.4, h);
          }
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  return mesh;
}
