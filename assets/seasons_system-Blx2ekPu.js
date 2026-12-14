import{E as e,a as t,i as n,l as r,nt as i,q as a,rt as o,z as s}from"./three-DCJ5nyuE.js";var c={spring:{id:`spring`,label:`Spring`,index:0,wind:[1.1,.35],fallSpeed:1.55,spiralAmp:1.45,snowAmount:0,groundTint:[1.04,1.07,.96],sunTint:new r(0xfff1dc),hemiTint:new r(0xfce7f3),fogTint:new r(0xd8c9df),particleColors:[[1,.78,.87],[1,.91,.95],[1,.88,.54]]},summer:{id:`summer`,label:`Summer`,index:1,wind:[.45,.2],fallSpeed:.22,spiralAmp:.65,snowAmount:0,groundTint:[1,1.02,.92],sunTint:new r(0xfff6d8),hemiTint:new r(0xdcf0ff),fogTint:new r(0xa6d8f5),particleColors:[[1,.93,.62],[1,.97,.8],[.74,1,.35]]},autumn:{id:`autumn`,label:`Autumn`,index:2,wind:[5.4,2.2],fallSpeed:2.35,spiralAmp:1.85,snowAmount:0,groundTint:[1.18,.86,.58],sunTint:new r(0xffbe7b),hemiTint:new r(0xfcd5b0),fogTint:new r(0xc48b6c),particleColors:[[.95,.34,.14],[.98,.62,.16],[.98,.82,.24]]},winter:{id:`winter`,label:`Winter`,index:3,wind:[1.85,.95],fallSpeed:2.65,spiralAmp:.95,snowAmount:1,groundTint:[.95,.98,1.04],sunTint:new r(0xdceeff),hemiTint:new r(0xcbe2ff),fogTint:new r(0xc8dcf0),particleColors:[[1,1,1],[.88,.95,1],[.8,.91,1]]}},l=`
  uniform float uTime;
  uniform vec2 uFocusXZ;
  uniform vec2 uWind;
  uniform float uFallSpeed;
  uniform float uSpiralAmp;
  uniform float uSeasonMode; // 0=spring, 1=summer, 2=autumn, 3=winter
  uniform float uNightMix;
  uniform float uPixelRatio;

  attribute vec3 aSeed;   // x: phase, y: speedMul, z: size/type
  attribute float aLayer; // 0..1 depth & color selector

  varying float vSeed;
  varying float vLayer;
  varying float vSeasonMode;
  varying float vNightMix;
  varying float vAlpha;
  varying float vSpin;

  const float BOX_XZ = 116.0;
  const float BOX_Y = 26.0;

  void main() {
    vSeed = aSeed.x;
    vLayer = aLayer;
    vSeasonMode = uSeasonMode;
    vNightMix = uNightMix;

    float phase = aSeed.x * 6.2831853;
    float spd = 0.65 + aSeed.y * 0.75;
    float t = uTime;

    // Base local coordinates
    vec3 p = position;

    // Summer night fireflies float near grass/coastline (y: 0.5 -> 5.8m)
    float isFirefly = step(0.5, uSeasonMode) * (1.0 - step(1.5, uSeasonMode)) * smoothstep(0.32, 0.75, uNightMix);
    float isSummerDay = step(0.5, uSeasonMode) * (1.0 - step(1.5, uSeasonMode)) * (1.0 - isFirefly);

    // Horizontal wind drift + helical spiral sway
    float driftX = uWind.x * t * spd;
    float driftZ = uWind.y * t * spd;
    float spiralFreq = mix(1.15, 2.1, step(1.5, uSeasonMode) * (1.0 - step(2.5, uSeasonMode)));
    float swayX = cos(t * spiralFreq * spd + phase) * uSpiralAmp;
    float swayZ = sin(t * spiralFreq * 0.87 * spd + phase * 1.3) * uSpiralAmp;

    // Vertical fall vs gentle buoyancy (summer dust/fireflies)
    float fallDist = uFallSpeed * t * spd;
    float rawY = mix(p.y - fallDist, p.y + sin(t * 0.85 * spd + phase) * 1.6, clamp(isSummerDay + isFirefly, 0.0, 1.0));
    float yWrapped = mod(rawY, BOX_Y);
    if (isFirefly > 0.05) {
      float lowY = 0.55 + mod(aSeed.z * 5.4 + sin(t * 1.3 + phase) * 0.75, 5.4);
      yWrapped = mix(yWrapped, lowY, isFirefly);
    }

    // Toroidal wrap around camera focus XZ so particles always fill the view
    float wx = mod(p.x + driftX + swayX - uFocusXZ.x + BOX_XZ * 0.5, BOX_XZ) - BOX_XZ * 0.5 + uFocusXZ.x;
    float wz = mod(p.z + driftZ + swayZ - uFocusXZ.y + BOX_XZ * 0.5, BOX_XZ) - BOX_XZ * 0.5 + uFocusXZ.y;

    vec3 worldPos = vec3(wx, max(0.25, yWrapped), wz);
    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Spin angle for petals / autumn leaves
    vSpin = t * (1.8 + aSeed.y * 2.6) + phase;

    // Perspective / Ortho safe point size with multi-depth layer sizing.
    // Sizes were roughly halved from the original (which clamped at 38px
    // and read as giant blobs near the camera) — see clamp below.
    float dist = max(6.0, -mvPos.z);
    float baseSize = mix(10.0, 25.0, aSeed.z);
    if (uSeasonMode < 0.5) {
      // Spring sakura petals (medium) + small pollen
      baseSize = mix(8.0, 19.0, aSeed.z);
    } else if (uSeasonMode < 1.5) {
      // Summer dust motes (delicate) / glowing fireflies (brighter)
      baseSize = mix(mix(7.0, 14.0, aSeed.z), mix(14.0, 26.0, aSeed.z), isFirefly);
    } else if (uSeasonMode < 2.5) {
      // Autumn maple leaves (bold silhouette)
      baseSize = mix(14.0, 27.0, aSeed.z);
    } else {
      // Winter multi-depth snowflakes
      baseSize = mix(8.0, 24.0, aLayer * 0.65 + aSeed.z * 0.35);
    }

    float perspScale = 34.0 / dist;
    float orthoFactor = step(abs(projectionMatrix[3][3] - 1.0), 0.01);
    float sz = mix(baseSize * perspScale, baseSize * 0.34, orthoFactor) * uPixelRatio;
    gl_PointSize = clamp(sz, 1.5, 20.0);

    // Distance fade near box boundary & gentle vertical fade near ground/top
    vec2 edgeD = abs(vec2(wx - uFocusXZ.x, wz - uFocusXZ.y)) / (BOX_XZ * 0.5);
    float edgeFade = 1.0 - smoothstep(0.72, 1.0, max(edgeD.x, edgeD.y));
    float yFade = smoothstep(0.2, 1.4, worldPos.y) * (1.0 - smoothstep(BOX_Y - 3.5, BOX_Y, worldPos.y));
    float fireflyPulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (2.6 + aSeed.y * 3.4) + phase * 2.0), 2.0);
    vAlpha = edgeFade * yFade * mix(1.0, fireflyPulse, isFirefly);
  }
`,u=`
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying float vSeed;
  varying float vLayer;
  varying float vSeasonMode;
  varying float vNightMix;
  varying float vAlpha;
  varying float vSpin;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    if (r > 0.5) discard;

    float cs = cos(vSpin);
    float sn = sin(vSpin);
    vec2 ruv = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);

    float shape = 0.0;
    vec3 col = uColorA;

    if (vSeasonMode < 0.5) {
      // Spring: Sakura petal (oval with subtle notch) + tiny golden pollen specks
      if (vLayer > 0.78) {
        // Golden pollen glow speck
        shape = smoothstep(0.42, 0.06, r);
        col = uColorC;
      } else {
        vec2 p = vec2(ruv.x * 1.15, ruv.y * 1.75);
        float d = length(p);
        float notch = smoothstep(0.08, 0.24, length(ruv - vec2(0.0, 0.34)));
        shape = (1.0 - smoothstep(0.32, 0.44, d)) * mix(0.65, 1.0, notch);
        col = mix(uColorA, uColorB, smoothstep(-0.25, 0.3, ruv.y));
      }
    } else if (vSeasonMode < 1.5) {
      // Summer: soft warm sunlit dust motes by day, glowing yellow-green fireflies at night
      float isFirefly = smoothstep(0.32, 0.75, vNightMix);
      float core = smoothstep(0.48, 0.04, r);
      float halo = pow(max(0.0, 1.0 - r * 2.0), 2.2);
      shape = mix(core * 0.78, halo * 1.25, isFirefly);
      vec3 dayCol = mix(uColorA, uColorB, vLayer);
      col = mix(dayCol, uColorC * 1.35, isFirefly);
    } else if (vSeasonMode < 2.5) {
      // Autumn: angled maple leaf diamond/lobed silhouette fluttering in wind
      float flutter = 0.58 + 0.42 * abs(sin(vSpin * 1.4));
      vec2 lp = vec2(ruv.x / max(0.35, flutter), ruv.y);
      float d = abs(lp.x) * 1.15 + abs(lp.y) * 0.95;
      float lobe = sin(atan(lp.y, lp.x) * 5.0) * 0.065;
      shape = 1.0 - smoothstep(0.30 + lobe, 0.42 + lobe, d);
      col = vLayer < 0.34 ? uColorA : (vLayer < 0.68 ? uColorB : uColorC);
    } else {
      // Winter: crisp multi-depth snowflake crystal with soft radial glow
      float ang = atan(ruv.y, ruv.x);
      float arms = 0.065 * cos(ang * 6.0);
      float flake = 1.0 - smoothstep(0.28 + arms, 0.44 + arms, r);
      float soft = smoothstep(0.48, 0.08, r) * 0.65;
      shape = max(flake, soft);
      col = mix(uColorC, uColorA, vLayer);
    }

    float finalAlpha = shape * vAlpha * 0.92;
    if (finalAlpha < 0.02) discard;

    gl_FragColor = vec4(col, finalAlpha);
  }
`;function d(d,f={}){let p=f.isSoftwareGpu?500:f.isLowTierGpu?800:1100,m=new Float32Array(p*3),h=new Float32Array(p*3),g=new Float32Array(p);for(let e=0;e<p;e++)m[e*3]=(Math.random()-.5)*116,m[e*3+1]=Math.random()*26,m[e*3+2]=(Math.random()-.5)*116,h[e*3]=Math.random(),h[e*3+1]=Math.random(),h[e*3+2]=Math.random(),g[e]=Math.random();let _=new t;_.setAttribute(`position`,new n(m,3)),_.setAttribute(`aSeed`,new n(h,3)),_.setAttribute(`aLayer`,new n(g,1));let v=f.initialSeason&&c[f.initialSeason]?f.initialSeason:`spring`,y=c[v],b={uTime:{value:0},uFocusXZ:{value:new i(0,0)},uWind:{value:new i(y.wind[0],y.wind[1])},uFallSpeed:{value:y.fallSpeed},uSpiralAmp:{value:y.spiralAmp},uSeasonMode:{value:y.index},uNightMix:{value:.35},uPixelRatio:{value:Math.min(window.devicePixelRatio||1,1.25)},uColorA:{value:new r(...y.particleColors[0])},uColorB:{value:new r(...y.particleColors[1])},uColorC:{value:new r(...y.particleColors[2])}},x=new a({uniforms:b,vertexShader:l,fragmentShader:u,transparent:!0,depthWrite:!1,blending:1}),S=new s(_,x);S.name=`SeasonalAirParticles`,S.frustumCulled=!1,S.renderOrder=8,d.add(S);let C=y.snowAmount,w=new o(...y.groundTint),T=new o(...y.groundTint),E=new r(...y.particleColors[0]),D=new r(...y.particleColors[1]),O=new r(...y.particleColors[2]),k=new i(y.wind[0],y.wind[1]),A=new Map,j=new r(0xeef6ff),M=-1;function N(t,n){t&&(Math.abs(n-M)<.015||(M=n,t.traverse(t=>{if(!t.isMesh||!t.material)return;let r=Array.isArray(t.material)?t.material:[t.material];for(let t of r){if(!t||!t.color||t.isShaderMaterial||t.transparent&&t.opacity<.75)continue;let r=A.get(t.uuid);r||(r={mat:t,origColor:t.color.clone(),origRoughness:typeof t.roughness==`number`?t.roughness:.6},A.set(t.uuid,r)),t.color.copy(r.origColor).lerp(j,n*.36),typeof t.roughness==`number`&&(t.roughness=e.lerp(r.origRoughness,.88,n*.75))}})))}function P(e){let t=c[e]||c.spring;return v=t.id,b.uSeasonMode.value=t.index,k.set(t.wind[0],t.wind[1]),T.set(t.groundTint[0],t.groundTint[1],t.groundTint[2]),E.setRGB(...t.particleColors[0]),D.setRGB(...t.particleColors[1]),O.setRGB(...t.particleColors[2]),x.blending=v===`summer`?2:1,x.needsUpdate=!0,v}function F(t,n,r,i,a={}){let o=c[v]||c.spring,s=1-Math.exp(-t*2.6);if(b.uTime.value=n,b.uFocusXZ.value.set(r,i),b.uWind.value.lerp(k,s),b.uFallSpeed.value=e.lerp(b.uFallSpeed.value,o.fallSpeed,s),b.uSpiralAmp.value=e.lerp(b.uSpiralAmp.value,o.spiralAmp,s),b.uColorA.value.lerp(E,s),b.uColorB.value.lerp(D,s),b.uColorC.value.lerp(O,s),typeof a.nightMix==`number`&&(b.uNightMix.value=e.lerp(b.uNightMix.value,a.nightMix,s)),typeof a.pixelRatio==`number`&&(b.uPixelRatio.value=a.pixelRatio),C=e.lerp(C,o.snowAmount,1-Math.exp(-t*1.8)),w.lerp(T,1-Math.exp(-t*2)),a.grassUniforms&&(a.grassUniforms.uSeasonSnow&&(a.grassUniforms.uSeasonSnow.value=C),a.grassUniforms.uSeasonTint&&a.grassUniforms.uSeasonTint.value.copy(w)),a.frostTargets)for(let e of a.frostTargets)N(e,C)}function I(){d.remove(S),_.dispose(),x.dispose(),A.clear()}return{points:S,setSeason:P,getSeason:()=>v,getSeasonConfig:()=>c[v]||c.spring,getSnowAmount:()=>C,update:F,dispose:I}}export{d as createSeasonsAtmosphereSystem};