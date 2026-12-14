// Authentic Classic Roblox R6 Player Avatar Rig (Default: Iconic Roblox Bacon Hair / Pal Hair),
// Appearance Schema/Storage, Procedural Roblox Face & Shirt Decals, and Multiplayer Remote Avatar Manager.

import * as THREE from "three";

export const AVATAR_STORAGE_KEY = "bloxisland_roblox_avatar_v2";

export const DEFAULT_BACON_APPEARANCE = Object.freeze({
  name: "Bacon Hair",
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

export const ROBLOX_AVATAR_PRESETS = Object.freeze([
  {
    id: "bacon",
    label: "Bacon Hair",
    appearance: { ...DEFAULT_BACON_APPEARANCE },
  },
  {
    id: "noob",
    label: "Noob",
    appearance: {
      name: "Classic Noob",
      skin: "#f5cd30",
      hairStyle: "none",
      hairColor: "#242024",
      hatStyle: "none",
      hatColor: "#f5b82e",
      eyeStyle: "happy",
      accessory: "none",
      accessoryColor: "#4c82d4",
      topStyle: "tee",
      topColor: "#0d69ac",
      bottomStyle: "jeans",
      bottomColor: "#4b974b",
      shoeColor: "#4b974b",
    },
  },
  {
    id: "guest",
    label: "Guest",
    appearance: {
      name: "Guest 666",
      skin: "#fcfaf5",
      hairStyle: "none",
      hairColor: "#242024",
      hatStyle: "cap",
      hatColor: "#2d323b",
      eyeStyle: "shades",
      accessory: "cape",
      accessoryColor: "#df5246",
      topStyle: "jacket",
      topColor: "#232730",
      bottomStyle: "jeans",
      bottomColor: "#2b303a",
      shoeColor: "#df5246",
    },
  },
  {
    id: "builder",
    label: "Builder",
    appearance: {
      name: "Builderman",
      skin: "#f5cd30",
      hairStyle: "short",
      hairColor: "#4a3121",
      hatStyle: "hard_hat",
      hatColor: "#ec8438",
      eyeStyle: "classic",
      accessory: "backpack",
      accessoryColor: "#4c82d4",
      topStyle: "hoodie",
      topColor: "#2d323b",
      bottomStyle: "cargo",
      bottomColor: "#364d73",
      shoeColor: "#262930",
    },
  },
  {
    id: "pirate",
    label: "Pirate",
    appearance: {
      name: "Blox Pirate",
      skin: "#eab586",
      hairStyle: "short",
      hairColor: "#242024",
      hatStyle: "sunhat",
      hatColor: "#f5b82e",
      eyeStyle: "happy",
      accessory: "cape",
      accessoryColor: "#df5246",
      topStyle: "tunic",
      topColor: "#df5246",
      bottomStyle: "shorts",
      bottomColor: "#364d73",
      shoeColor: "#8f5e36",
    },
  },
  {
    id: "jason",
    label: "Jason (Vice)",
    appearance: {
      name: "Jason (Blox)",
      skin: "#eab586",
      hairStyle: "short",
      hairColor: "#4a3121",
      hatStyle: "cap",
      hatColor: "#2d323b",
      eyeStyle: "classic",
      accessory: "none",
      accessoryColor: "#2d323b",
      topStyle: "tee",
      topColor: "#47b0a3",
      bottomStyle: "jeans",
      bottomColor: "#2f3848",
      shoeColor: "#e8edf5",
    },
  },
  {
    id: "lucia",
    label: "Lucia (Vice)",
    appearance: {
      name: "Lucia (Blox)",
      skin: "#d99866",
      hairStyle: "long",
      hairColor: "#242024",
      hatStyle: "none",
      hatColor: "#d95ca3",
      eyeStyle: "cute",
      accessory: "none",
      accessoryColor: "#f4c44e",
      topStyle: "tunic",
      topColor: "#d95ca3",
      bottomStyle: "jeans",
      bottomColor: "#364d73",
      shoeColor: "#fcfaf5",
    },
  },
]);

export const AVATAR_OPTIONS = Object.freeze({
  skinColors: Object.freeze([
    "#f5cd30", // classic roblox yellow
    "#fae0cb", // porcelain peach
    "#f4cba6", // warm fair (bacon hair)
    "#eab586", // golden honey
    "#d99866", // warm tan
    "#c27d4c", // amber bronze
    "#9e5e36", // rich chestnut
    "#764226", // deep espresso
    "#522c1a", // warm cacao
    "#c5d3de", // robot chrome
    "#8fe0be", // roblox mint
  ]),
  hairStyles: Object.freeze([
    "spiky",
    "short",
    "parted",
    "long",
    "ponytail",
    "buns",
    "curly",
    "mohawk",
    "bob",
    "none",
  ]),
  hairColors: Object.freeze([
    "#7a4b2a", // classic bacon chestnut
    "#4a3121", // dark espresso
    "#242024", // jet black
    "#c9823b", // ginger copper
    "#e8c468", // golden blonde
    "#b8432e", // auburn
    "#d8dce3", // silver frost
    "#4c82d4", // cobalt blue
    "#d95ca3", // berry pink
    "#47b0a3", // seafoam teal
  ]),
  hatStyles: Object.freeze([
    "none",
    "cap",
    "beanie",
    "sunhat",
    "wizard",
    "crown",
    "cowboy",
    "headphones",
    "hard_hat",
    "sprout",
    "party",
    "beret",
  ]),
  hatColors: Object.freeze([
    "#df5246",
    "#f5b82e",
    "#4c82d4",
    "#47b0a3",
    "#58ad52",
    "#7a56b8",
    "#2d323b",
    "#f2eadb",
    "#d9773b",
    "#ec8db0",
  ]),
  eyeStyles: Object.freeze([
    "classic",
    "happy",
    "wink",
    "shades",
    "glasses",
    "visor",
    "starry",
  ]),
  accessories: Object.freeze([
    "none",
    "backpack",
    "cape",
    "wings",
    "scarf",
    "bowtie",
    "guitar",
    "jetpack",
  ]),
  accessoryColors: Object.freeze([
    "#d9773b",
    "#df5246",
    "#4c82d4",
    "#f4c44e",
    "#58ad52",
    "#7a56b8",
    "#2d323b",
    "#fcfaf5",
    "#47b0a3",
    "#c86d49",
  ]),
  topStyles: Object.freeze([
    "jacket",
    "tee",
    "hoodie",
    "overalls",
    "striped",
    "suit",
    "tunic",
  ]),
  topColors: Object.freeze([
    "#232730",
    "#4c82d4",
    "#df5246",
    "#58ad52",
    "#f5b82e",
    "#47b0a3",
    "#7a56b8",
    "#ec8438",
    "#ec8db0",
    "#fcfaf5",
    "#2f5696",
    "#be3438",
  ]),
  bottomStyles: Object.freeze([
    "jeans",
    "shorts",
    "cuffed",
    "skirt",
    "cargo",
  ]),
  bottomColors: Object.freeze([
    "#2f3848",
    "#364d73",
    "#2b303a",
    "#6e553e",
    "#cbb894",
    "#3d6b5e",
    "#5b527a",
    "#8a94a0",
    "#a8443a",
  ]),
  shoeColors: Object.freeze([
    "#e8edf5",
    "#262930",
    "#fcfaf5",
    "#8f5e36",
    "#df5246",
    "#4c82d4",
    "#f5b82e",
    "#47b0a3",
    "#65469c",
  ]),
});

export const AVATAR_LABELS = Object.freeze({
  none: "None",
  spiky: "Bacon Hair",
  short: "Short",
  parted: "Parted",
  long: "Long",
  ponytail: "Ponytail",
  buns: "Buns",
  curly: "Curly",
  mohawk: "Mohawk",
  bob: "Bob",
  cap: "Cap",
  beanie: "Beanie",
  sunhat: "Sunhat",
  wizard: "Wizard",
  crown: "Crown",
  cowboy: "Cowboy",
  headphones: "Headphones",
  hard_hat: "Hard Hat",
  sprout: "Sprout",
  party: "Party",
  beret: "Beret",
  classic: "Classic",
  happy: "Happy",
  wink: "Wink",
  shades: "Shades",
  glasses: "Glasses",
  visor: "Visor",
  starry: "Starry",
  backpack: "Backpack",
  cape: "Cape",
  wings: "Wings",
  scarf: "Scarf",
  bowtie: "Bowtie",
  guitar: "Guitar",
  jetpack: "Jetpack",
  tee: "Tee",
  hoodie: "Hoodie",
  jacket: "Bacon Jacket",
  overalls: "Overalls",
  striped: "Striped",
  suit: "Suit",
  tunic: "Tunic",
  jeans: "Jeans",
  shorts: "Shorts",
  cuffed: "Cuffed",
  skirt: "Skirt",
  cargo: "Cargo",
});

function sanitizeName(val) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 16);
}

function sanitizeHex(val, fallbackHex) {
  if (typeof val === "string") {
    const clean = val.replace(/[\u0000-\u001f\u007f]/g, "").trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
    if (/^#[0-9a-f]{3}$/.test(clean)) {
      return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
  }
  return fallbackHex;
}

function sanitizeEnum(val, allowed, fallbackVal) {
  if (typeof val === "string" && allowed.includes(val)) return val;
  return fallbackVal;
}

export function sanitizeAppearance(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const d = DEFAULT_BACON_APPEARANCE;
  return {
    name: sanitizeName(src.name !== undefined ? src.name : d.name),
    skin: sanitizeHex(src.skin, d.skin),
    hairStyle: sanitizeEnum(src.hairStyle, AVATAR_OPTIONS.hairStyles, d.hairStyle),
    hairColor: sanitizeHex(src.hairColor, d.hairColor),
    hatStyle: sanitizeEnum(src.hatStyle, AVATAR_OPTIONS.hatStyles, d.hatStyle),
    hatColor: sanitizeHex(src.hatColor, d.hatColor),
    eyeStyle: sanitizeEnum(src.eyeStyle, AVATAR_OPTIONS.eyeStyles, d.eyeStyle),
    accessory: sanitizeEnum(src.accessory, AVATAR_OPTIONS.accessories, d.accessory),
    accessoryColor: sanitizeHex(src.accessoryColor, d.accessoryColor),
    topStyle: sanitizeEnum(src.topStyle, AVATAR_OPTIONS.topStyles, d.topStyle),
    topColor: sanitizeHex(src.topColor, d.topColor),
    bottomStyle: sanitizeEnum(src.bottomStyle, AVATAR_OPTIONS.bottomStyles, d.bottomStyle),
    bottomColor: sanitizeHex(src.bottomColor, d.bottomColor),
    shoeColor: sanitizeHex(src.shoeColor, d.shoeColor),
  };
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomizeAppearance(keepName = true, currentName = "") {
  const naturalSkins = AVATAR_OPTIONS.skinColors.slice(0, 8);
  const playfulSkins = AVATAR_OPTIONS.skinColors.slice(8);
  const skin = Math.random() < 0.88 ? pickRandom(naturalSkins) : pickRandom(playfulSkins);

  const styledHairs = AVATAR_OPTIONS.hairStyles.filter((h) => h !== "none");
  const hairStyle = Math.random() < 0.93 ? pickRandom(styledHairs) : "none";
  const hairColor = pickRandom(AVATAR_OPTIONS.hairColors);

  const nonNoneHats = AVATAR_OPTIONS.hatStyles.filter((h) => h !== "none");
  const hatStyle = Math.random() < 0.4 ? "none" : pickRandom(nonNoneHats);
  const hatColor = pickRandom(AVATAR_OPTIONS.hatColors);

  const eyeStyle =
    Math.random() < 0.42
      ? pickRandom(["classic", "happy"])
      : pickRandom(AVATAR_OPTIONS.eyeStyles);

  const nonNoneAcc = AVATAR_OPTIONS.accessories.filter((a) => a !== "none");
  const accessory = Math.random() < 0.35 ? "none" : pickRandom(nonNoneAcc);
  const accessoryColor = pickRandom(AVATAR_OPTIONS.accessoryColors);

  const topStyle = pickRandom(AVATAR_OPTIONS.topStyles);
  const topColor = pickRandom(AVATAR_OPTIONS.topColors);
  const bottomStyle = pickRandom(AVATAR_OPTIONS.bottomStyles);

  let bottomColor = pickRandom(AVATAR_OPTIONS.bottomColors);
  if (bottomColor === topColor && topStyle !== "suit") {
    bottomColor =
      AVATAR_OPTIONS.bottomColors[0] === topColor
        ? AVATAR_OPTIONS.bottomColors[1]
        : AVATAR_OPTIONS.bottomColors[0];
  }
  const shoeColor = pickRandom(AVATAR_OPTIONS.shoeColors);

  return sanitizeAppearance({
    name: keepName ? sanitizeName(currentName) : "Bloxxer",
    skin,
    hairStyle,
    hairColor,
    hatStyle,
    hatColor,
    eyeStyle,
    accessory,
    accessoryColor,
    topStyle,
    topColor,
    bottomStyle,
    bottomColor,
    shoeColor,
  });
}

export function appearanceSignature(appearance) {
  const a = sanitizeAppearance(appearance);
  return [
    a.skin,
    a.hairStyle,
    a.hairColor,
    a.hatStyle,
    a.hatColor,
    a.eyeStyle,
    a.accessory,
    a.accessoryColor,
    a.topStyle,
    a.topColor,
    a.bottomStyle,
    a.bottomColor,
    a.shoeColor,
  ].join("|");
}

export function saveAppearance(appearance) {
  const clean = sanitizeAppearance(appearance);
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
  return clean;
}

export function loadSavedAppearance() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (raw) {
        return sanitizeAppearance(JSON.parse(raw));
      }
    }
  } catch {
    // Fall through to default Roblox Bacon Hair
  }
  const bacon = sanitizeAppearance(DEFAULT_BACON_APPEARANCE);
  saveAppearance(bacon);
  return bacon;
}

// ---------------- Color Utilities ----------------

function hexToRgb(hex) {
  const h = (hex || "#ffffff").startsWith("#") ? hex.slice(1) : hex || "ffffff";
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [220, 210, 200];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    ((1 << 24) | (clamp(r) << 16) | (clamp(g) << 8) | clamp(b))
      .toString(16)
      .slice(1)
  );
}

function shadeHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

// ---------------- Shared Classic Roblox R6 Geometry & Material Caches ----------------
// All base R6 geometries and procedural SmoothPlastic materials are cached & shared
// so rendering local + remote avatars + customizer preview costs near-zero GPU memory.

const BASE_U = 0.305; // 1 Roblox stud = 0.305m (~1.65m tall R6 avatar)

let _r6Geos = null;
function getR6Geos() {
  if (_r6Geos) return _r6Geos;
  const U = BASE_U;

  // Classic Roblox R6 rounded-bevel cylinder head (phiStart=PI puts u=0.5 cleanly on +Z front face!)
  const r = 0.61 * U;
  const h = 1.24 * U;
  const profile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(r * 0.74, 0.0),
    new THREE.Vector2(r * 0.94, 0.09 * U),
    new THREE.Vector2(r, 0.22 * U),
    new THREE.Vector2(r, 0.45 * U),
    new THREE.Vector2(r, 0.78 * U),
    new THREE.Vector2(r, 1.02 * U),
    new THREE.Vector2(r * 0.94, 1.15 * U),
    new THREE.Vector2(r * 0.74, h),
    new THREE.Vector2(0.001, h),
  ];
  const headGeo = new THREE.LatheGeometry(profile, 24, Math.PI, Math.PI * 2);
  headGeo.computeVertexNormals();

  const neckGeo = new THREE.CylinderGeometry(0.3 * U, 0.33 * U, 0.24 * U, 12);

  // R6 Torso: 2.0U x 2.0U x 1.0U (centered at torsoPivot y = +1.0U)
  const torsoGeo = new THREE.BoxGeometry(2.0 * U, 2.0 * U, 1.0 * U);

  // R6 Arms: 0.96U x 2.0U x 0.98U, shoulder pivot at y = 0
  const armSleeveLong = new THREE.BoxGeometry(0.96 * U, 1.34 * U, 0.98 * U);
  armSleeveLong.translate(0, -0.49 * U, 0);
  const armHandShort = new THREE.BoxGeometry(0.95 * U, 0.66 * U, 0.97 * U);
  armHandShort.translate(0, -1.49 * U, 0);

  const armSleeveShort = new THREE.BoxGeometry(0.96 * U, 0.84 * U, 0.98 * U);
  armSleeveShort.translate(0, -0.24 * U, 0);
  const armHandLong = new THREE.BoxGeometry(0.95 * U, 1.16 * U, 0.97 * U);
  armHandLong.translate(0, -1.24 * U, 0);

  // R6 Legs: 0.96U x 2.0U x 0.98U, hip pivot at y = 0
  const legPantsFull = new THREE.BoxGeometry(0.96 * U, 1.66 * U, 0.98 * U);
  legPantsFull.translate(0, -0.83 * U, 0);
  const legPantsShorts = new THREE.BoxGeometry(0.96 * U, 1.0 * U, 0.98 * U);
  legPantsShorts.translate(0, -0.5 * U, 0);
  const legShinSkin = new THREE.BoxGeometry(0.94 * U, 0.66 * U, 0.96 * U);
  legShinSkin.translate(0, -1.33 * U, 0);
  const legCuff = new THREE.BoxGeometry(0.97 * U, 0.24 * U, 0.99 * U);
  legCuff.translate(0, -1.54 * U, 0);
  const legShoe = new THREE.BoxGeometry(0.98 * U, 0.34 * U, 1.04 * U);
  legShoe.translate(0, -1.83 * U, 0.03 * U);
  const legSole = new THREE.BoxGeometry(0.99 * U, 0.09 * U, 1.06 * U);
  legSole.translate(0, -1.955 * U, 0.03 * U);
  const cargoPocket = new THREE.BoxGeometry(0.16 * U, 0.52 * U, 0.52 * U);
  const skirtBlock = new THREE.BoxGeometry(1.06 * U, 0.88 * U, 1.06 * U);
  skirtBlock.translate(0, -0.44 * U, 0);

  // Molded classic Roblox stud
  const studGeo = new THREE.CylinderGeometry(0.22 * U, 0.24 * U, 0.08 * U, 10);

  // Reusable primitive geometries for hair / hats / accessories
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const unitCone = new THREE.ConeGeometry(0.5, 1, 12);
  const unitSphere = new THREE.SphereGeometry(0.5, 12, 10);

  _r6Geos = {
    headGeo,
    neckGeo,
    torsoGeo,
    armSleeveLong,
    armHandShort,
    armSleeveShort,
    armHandLong,
    legPantsFull,
    legPantsShorts,
    legShinSkin,
    legCuff,
    legShoe,
    legSole,
    cargoPocket,
    skirtBlock,
    studGeo,
    unitBox,
    unitCyl,
    unitCone,
    unitSphere,
  };
  return _r6Geos;
}

const _plasticMatCache = new Map();
function getPlasticMat(hex, extra = {}) {
  const rough = extra.roughness ?? 0.28;
  const metal = extra.metalness ?? 0.04;
  const emissive = extra.emissive || "";
  const ei = extra.emissiveIntensity ?? 0;
  const key = `${(hex || "#ffffff").toLowerCase()}|${rough}|${metal}|${emissive}|${ei}`;
  if (_plasticMatCache.has(key)) return _plasticMatCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex || "#ffffff"),
    roughness: rough,
    metalness: metal,
    ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity: ei } : {}),
  });
  _plasticMatCache.set(key, mat);
  return mat;
}

const _faceMatCache = new Map();
function getRobloxFaceMat(skinHex, eyeStyle = "classic") {
  const key = `${(skinHex || "#f4cba6").toLowerCase()}|${eyeStyle}`;
  if (_faceMatCache.has(key)) return _faceMatCache.get(key);

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle classic SmoothPlastic bevel shading
    const topGrad = ctx.createLinearGradient(0, 0, 0, 56);
    topGrad.addColorStop(0, "rgba(255,255,255,0.16)");
    topGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 512, 56);

    const botGrad = ctx.createLinearGradient(0, 200, 0, 256);
    botGrad.addColorStop(0, "rgba(0,0,0,0)");
    botGrad.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 200, 512, 56);

    const cx = 256;
    const eyeY = 117;
    const eyeSep = 25;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (eyeStyle === "shades") {
      // Classic Roblox wraparound shades + cool smirk
      ctx.fillStyle = "#12151c";
      ctx.beginPath();
      ctx.roundRect(cx - 56, eyeY - 13, 50, 26, 6);
      ctx.roundRect(cx + 6, eyeY - 13, 50, 26, 6);
      ctx.fill();
      ctx.fillRect(cx - 8, eyeY - 8, 16, 7);
      ctx.strokeStyle = "rgba(130, 205, 255, 0.55)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - 45, eyeY - 4);
      ctx.lineTo(cx - 33, eyeY + 6);
      ctx.moveTo(cx + 17, eyeY - 4);
      ctx.lineTo(cx + 29, eyeY + 6);
      ctx.stroke();

      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - 16, 150);
      ctx.quadraticCurveTo(cx + 3, 157, cx + 22, 144);
      ctx.stroke();
    } else if (eyeStyle === "visor") {
      // Glowing cyan Roblox cyber visor
      ctx.fillStyle = "#1c2029";
      ctx.beginPath();
      ctx.roundRect(cx - 62, eyeY - 14, 124, 28, 8);
      ctx.fill();
      ctx.fillStyle = "#4ff2e3";
      ctx.beginPath();
      ctx.roundRect(cx - 55, eyeY - 9, 110, 18, 5);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 44, eyeY - 5, 52, 5);

      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 150);
      ctx.quadraticCurveTo(cx, 162, cx + 18, 150);
      ctx.stroke();
    } else if (eyeStyle === "glasses") {
      // Classic Roblox eyes + nerd/geek glasses frame
      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 7.5, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 7.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2, eyeY - 3, 2.5, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2, eyeY - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#222630";
      ctx.lineWidth = 5;
      ctx.strokeRect(cx - 47, eyeY - 15, 38, 30);
      ctx.strokeRect(cx + 9, eyeY - 15, 38, 30);
      ctx.beginPath();
      ctx.moveTo(cx - 9, eyeY - 2);
      ctx.lineTo(cx + 9, eyeY - 2);
      ctx.stroke();

      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.arc(cx, 134, 24, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    } else if (eyeStyle === "happy") {
      // Classic Roblox Super Happy open toothy grin!
      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY - 2, 8.5, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY - 2, 8.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2.5, eyeY - 6, 3, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2.5, eyeY - 6, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#1c1217";
      ctx.beginPath();
      ctx.arc(cx, 141, 24, 0.06 * Math.PI, 0.94 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 19, 143, 38, 7);
      ctx.fillStyle = "#e05a6d";
      ctx.beginPath();
      ctx.ellipse(cx, 159, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (eyeStyle === "wink") {
      // Classic Roblox cheeky wink
      ctx.strokeStyle = "#14171e";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - eyeSep - 11, eyeY + 2);
      ctx.quadraticCurveTo(cx - eyeSep, eyeY - 7, cx - eyeSep + 11, eyeY + 2);
      ctx.stroke();

      ctx.fillStyle = "#14171e";
      ctx.beginPath();
      ctx.ellipse(cx + eyeSep, eyeY, 8.2, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx + eyeSep - 2.4, eyeY - 4, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 148);
      ctx.quadraticCurveTo(cx + 2, 160, cx + 22, 144);
      ctx.stroke();
    } else if (eyeStyle === "starry") {
      // Shiny Roblox anime eyes + cute smile
      ctx.fillStyle = "#151a2e";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 10, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffdf5c";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2, eyeY - 4, 4.2, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2, eyeY - 4, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep + 3, eyeY + 4, 2.4, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep + 3, eyeY + 4, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#16181f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 134, 22, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    } else {
      // "classic" — Iconic Roblox Bacon Hair / Classic Smile face!
      ctx.fillStyle = "#12151c";
      ctx.beginPath();
      ctx.ellipse(cx - eyeSep, eyeY, 8.2, 12.6, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + eyeSep, eyeY, 8.2, 12.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glossy specular eye highlights
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - eyeSep - 2.3, eyeY - 4.0, 2.7, 0, Math.PI * 2);
      ctx.arc(cx + eyeSep - 2.3, eyeY - 4.0, 2.7, 0, Math.PI * 2);
      ctx.fill();
      // Classic Roblox curved smile
      ctx.strokeStyle = "#14171e";
      ctx.lineWidth = 5.6;
      ctx.beginPath();
      ctx.arc(cx, 132, 26, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.25,
    metalness: 0.04,
  });
  _faceMatCache.set(key, mat);
  return mat;
}

const _torsoMatCache = new Map();
function getRobloxTorsoMaterials(a) {
  const key = `${a.topStyle}|${a.topColor}|${a.bottomColor}|${a.skin}|${a.accessoryColor}`;
  if (_torsoMatCache.has(key)) return _torsoMatCache.get(key);

  const sideMat = getPlasticMat(a.topColor);
  const makeShirtSide = (isFront) => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = a.topColor;
      ctx.fillRect(0, 0, 256, 256);

      if (a.topStyle === "jacket") {
        // Iconic Roblox Bacon Hair Blue & Black Motorcycle Jacket!
        const jacketDark = shadeHex(a.topColor, 0.82);
        const jacketLight = shadeHex(a.topColor, 1.24);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(0, 232, 256, 24); // bottom waist hem
        ctx.fillStyle = jacketLight;
        ctx.fillRect(0, 0, 256, 12);

        if (isFront) {
          // Inner cyan-blue Bacon Hair graphic shirt panel!
          ctx.fillStyle = "#1e78c8";
          ctx.fillRect(72, 0, 112, 244);
          // Neck skin V-collar
          ctx.fillStyle = a.skin;
          ctx.beginPath();
          ctx.moveTo(96, 0);
          ctx.lineTo(160, 0);
          ctx.lineTo(128, 30);
          ctx.closePath();
          ctx.fill();
          // Graphic Roblox emblem on inner blue tee (classic Bacon guitar/bolt graphic)
          ctx.fillStyle = "#0e223d";
          ctx.beginPath();
          ctx.roundRect(96, 66, 64, 96, 10);
          ctx.fill();
          ctx.fillStyle = "#6ed6ff";
          ctx.beginPath();
          ctx.moveTo(132, 80);
          ctx.lineTo(110, 120);
          ctx.lineTo(128, 120);
          ctx.lineTo(120, 152);
          ctx.lineTo(148, 110);
          ctx.lineTo(130, 110);
          ctx.closePath();
          ctx.fill();
          // Jacket open lapels + metallic silver zippers!
          ctx.fillStyle = a.topColor;
          ctx.fillRect(0, 0, 74, 248);
          ctx.fillRect(182, 0, 74, 248);
          ctx.fillStyle = jacketLight;
          ctx.beginPath();
          ctx.moveTo(74, 0);
          ctx.lineTo(44, 58);
          ctx.lineTo(74, 92);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(182, 0);
          ctx.lineTo(212, 58);
          ctx.lineTo(182, 92);
          ctx.closePath();
          ctx.fill();
          // Silver vertical zippers
          ctx.fillStyle = "#cfd8e3";
          ctx.fillRect(68, 86, 6, 154);
          ctx.fillRect(182, 86, 6, 154);
          ctx.fillRect(18, 174, 38, 6);
          ctx.fillRect(200, 174, 38, 6);
          // Belt buckle at bottom
          ctx.fillStyle = "#14171d";
          ctx.fillRect(72, 232, 112, 24);
          ctx.fillStyle = "#d8dee6";
          ctx.fillRect(114, 235, 28, 18);
        } else {
          // Back of motorcycle jacket — clean leather seams + Roblox emblem
          ctx.strokeStyle = jacketLight;
          ctx.lineWidth = 6;
          ctx.strokeRect(24, 24, 208, 198);
          ctx.fillStyle = "rgba(255,255,255,0.16)";
          ctx.save();
          ctx.translate(128, 118);
          ctx.rotate(-0.22);
          ctx.fillRect(-34, -34, 68, 68);
          ctx.fillStyle = a.topColor;
          ctx.fillRect(-12, -12, 24, 24);
          ctx.restore();
        }
      } else if (a.topStyle === "hoodie") {
        const dark = shadeHex(a.topColor, 0.78);
        if (isFront) {
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.roundRect(42, 156, 172, 74, 14);
          ctx.fill();
          // White drawstrings
          ctx.fillStyle = "#f2f5fa";
          ctx.fillRect(104, 12, 8, 72);
          ctx.fillRect(144, 12, 8, 72);
        } else {
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.roundRect(48, 0, 160, 74, 18);
          ctx.fill();
        }
      } else if (a.topStyle === "striped") {
        const alt = a.topColor === "#fcfaf5" ? "#2f5696" : "#fcfaf5";
        ctx.fillStyle = alt;
        for (let y = 26; y < 240; y += 52) {
          ctx.fillRect(0, y, 256, 22);
        }
      } else if (a.topStyle === "suit") {
        if (isFront) {
          ctx.fillStyle = "#f7f9fc";
          ctx.beginPath();
          ctx.moveTo(82, 0);
          ctx.lineTo(174, 0);
          ctx.lineTo(128, 118);
          ctx.closePath();
          ctx.fill();
          // Red/accent tie
          ctx.fillStyle = a.accessoryColor || "#df5246";
          ctx.beginPath();
          ctx.moveTo(118, 12);
          ctx.lineTo(138, 12);
          ctx.lineTo(142, 108);
          ctx.lineTo(128, 132);
          ctx.lineTo(114, 108);
          ctx.closePath();
          ctx.fill();
        }
      } else if (a.topStyle === "overalls") {
        ctx.fillStyle = a.bottomColor;
        ctx.fillRect(36, 94, 184, 162);
        ctx.fillRect(48, 0, 30, 100);
        ctx.fillRect(178, 0, 30, 100);
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath();
        ctx.arc(63, 104, 10, 0, Math.PI * 2);
        ctx.arc(193, 104, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.topStyle === "tunic") {
        ctx.fillStyle = "#5c3921";
        ctx.fillRect(0, 178, 256, 30);
        ctx.fillStyle = "#ffd23f";
        ctx.fillRect(108, 174, 40, 38);
      } else {
        // Classic Roblox Tee (with subtle tilted Roblox R square icon on chest)
        if (isFront) {
          ctx.fillStyle = shadeHex(a.topColor, 0.85);
          ctx.beginPath();
          ctx.arc(128, 0, 42, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.save();
          ctx.translate(128, 118);
          ctx.rotate(-0.22);
          ctx.fillRect(-30, -30, 60, 60);
          ctx.fillStyle = a.topColor;
          ctx.fillRect(-10, -10, 20, 20);
          ctx.restore();
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.04 });
  };

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z (Front), -Z (Back)
  const mats = [sideMat, sideMat, sideMat, sideMat, makeShirtSide(true), makeShirtSide(false)];
  _torsoMatCache.set(key, mats);
  return mats;
}

// ---------------- Authentic Roblox Hair, Hats & Accessories ----------------

function addHairToHead(headGroup, a, U, castShadow) {
  if (a.hairStyle === "none") return;
  const fullCoverHats = new Set(["cap", "beanie", "sunhat", "wizard", "cowboy", "hard_hat", "beret"]);
  const hasFullHat = fullCoverHats.has(a.hatStyle);

  const geos = getR6Geos();
  const hairMain = getPlasticMat(a.hairColor, { roughness: 0.36 });
  const hairLight = getPlasticMat(shadeHex(a.hairColor, 1.18), { roughness: 0.34 });
  const hairDark = getPlasticMat(shadeHex(a.hairColor, 0.78), { roughness: 0.4 });

  const addPart = (geo, mat, px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px * U, py * U, pz * U);
    m.scale.set(sx * U, sy * U, sz * U);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castShadow;
    headGroup.add(m);
    return m;
  };

  if (a.hairStyle === "spiky") {
    // ICONIC ROBLOX BACON HAIR (Pal Hair / 培根頭)!
    // Sculpted layered brown crispy bacon-strip locks sweeping across crown, forehead, sides, and back!
    // Base snug cap
    addPart(geos.unitBox, hairDark, 0, 1.14, -0.06, 1.32, 0.32, 1.34);
    // Back layered hair drape (very prominent in 3rd-person view!)
    addPart(geos.unitBox, hairMain, 0, 0.76, -0.62, 1.34, 0.92, 0.28);
    addPart(geos.unitBox, hairLight, -0.34, 0.62, -0.7, 0.34, 0.72, 0.18, 0.12, 0, -0.14);
    addPart(geos.unitBox, hairDark, 0.0, 0.56, -0.72, 0.36, 0.76, 0.18, 0.14, 0, 0);
    addPart(geos.unitBox, hairLight, 0.34, 0.62, -0.7, 0.34, 0.72, 0.18, 0.12, 0, 0.14);
    // Sideburn bacon strips framing left & right of head
    addPart(geos.unitBox, hairMain, -0.64, 0.78, -0.04, 0.22, 0.76, 0.96);
    addPart(geos.unitBox, hairMain, 0.64, 0.78, -0.04, 0.22, 0.76, 0.96);
    addPart(geos.unitBox, hairLight, -0.66, 0.56, 0.22, 0.18, 0.44, 0.26, 0, 0, 0.1);
    addPart(geos.unitBox, hairLight, 0.66, 0.56, 0.22, 0.18, 0.44, 0.26, 0, 0, -0.1);

    if (!hasFullHat) {
      // Iconic sweeping top bacon strips (angled wavy spikes!)
      const baconStrips = [
        // [x, y, z, sx, sy, sz, rx, ry, rz, mat]
        [0.0, 1.46, 0.12, 0.42, 0.44, 0.86, -0.32, 0.0, 0.0, hairLight],
        [-0.36, 1.4, 0.08, 0.36, 0.4, 0.84, -0.26, -0.18, 0.28, hairMain],
        [0.36, 1.4, 0.08, 0.36, 0.4, 0.84, -0.26, 0.18, -0.28, hairMain],
        [-0.52, 1.24, -0.18, 0.32, 0.36, 0.78, -0.18, -0.24, 0.48, hairDark],
        [0.52, 1.24, -0.18, 0.32, 0.36, 0.78, -0.18, 0.24, -0.48, hairDark],
        [0.0, 1.38, -0.38, 0.46, 0.38, 0.76, -0.52, 0.0, 0.0, hairMain],
        [-0.28, 1.34, -0.42, 0.36, 0.34, 0.72, -0.46, -0.16, 0.22, hairLight],
        [0.28, 1.34, -0.42, 0.36, 0.34, 0.72, -0.46, 0.16, -0.22, hairLight],
        // Iconic front spiky bangs over forehead (leaves eyes & smile 100% clear!)
        [-0.34, 1.12, 0.56, 0.32, 0.34, 0.26, 0.22, 0, 0.18, hairMain],
        [0.04, 1.16, 0.62, 0.38, 0.3, 0.26, 0.28, 0, -0.12, hairLight],
        [0.38, 1.1, 0.56, 0.3, 0.34, 0.26, 0.22, 0, -0.22, hairDark],
      ];
      for (const [x, y, z, sx, sy, sz, rx, ry, rz, m] of baconStrips) {
        addPart(geos.unitBox, m, x, y, z, sx, sy, sz, rx, ry, rz);
      }
    }
  } else if (a.hairStyle === "short" || a.hairStyle === "parted") {
    addPart(geos.unitBox, hairMain, 0, 1.18, -0.04, 1.34, 0.32, 1.34);
    addPart(geos.unitBox, hairDark, 0, 0.82, -0.62, 1.34, 0.76, 0.22);
    addPart(geos.unitBox, hairMain, -0.64, 0.88, -0.12, 0.18, 0.56, 0.92);
    addPart(geos.unitBox, hairMain, 0.64, 0.88, -0.12, 0.18, 0.56, 0.92);
    if (!hasFullHat) {
      addPart(geos.unitBox, hairLight, a.hairStyle === "parted" ? 0.18 : 0, 1.24, 0.42, 0.96, 0.24, 0.46, 0.12, 0, -0.06);
    }
  } else if (a.hairStyle === "long" || a.hairStyle === "bob") {
    const drop = a.hairStyle === "long" ? 1.55 : 1.0;
    const midY = a.hairStyle === "long" ? 0.48 : 0.72;
    addPart(geos.unitBox, hairMain, 0, 1.18, -0.02, 1.38, 0.32, 1.38);
    addPart(geos.unitBox, hairMain, 0, midY, -0.64, 1.42, drop, 0.28);
    addPart(geos.unitBox, hairLight, -0.68, midY + 0.08, -0.04, 0.24, drop * 0.88, 1.04);
    addPart(geos.unitBox, hairLight, 0.68, midY + 0.08, -0.04, 0.24, drop * 0.88, 1.04);
  } else if (a.hairStyle === "ponytail") {
    addPart(geos.unitBox, hairMain, 0, 1.16, -0.06, 1.34, 0.32, 1.34);
    addPart(geos.unitBox, hairDark, 0, 0.82, -0.62, 1.34, 0.72, 0.24);
    addPart(geos.unitBox, hairLight, 0, 0.68, -0.94, 0.44, 1.1, 0.42, 0.26, 0, 0);
  } else if (a.hairStyle === "buns") {
    addPart(geos.unitBox, hairMain, 0, 1.16, -0.04, 1.34, 0.3, 1.34);
    if (!hasFullHat) {
      addPart(geos.unitSphere, hairLight, -0.66, 1.28, -0.1, 0.56, 0.56, 0.56);
      addPart(geos.unitSphere, hairLight, 0.66, 1.28, -0.1, 0.56, 0.56, 0.56);
    }
  } else if (a.hairStyle === "curly") {
    addPart(geos.unitBox, hairDark, 0, 1.16, -0.06, 1.38, 0.36, 1.38);
    if (!hasFullHat) {
      const puffs = [
        [-0.45, 1.36, 0.24],
        [0, 1.44, 0.28],
        [0.45, 1.36, 0.24],
        [-0.54, 1.24, -0.24],
        [0, 1.42, -0.26],
        [0.54, 1.24, -0.24],
      ];
      for (const [px, py, pz] of puffs) {
        addPart(geos.unitSphere, hairMain, px, py, pz, 0.56, 0.5, 0.56);
      }
    }
  } else if (a.hairStyle === "mohawk") {
    if (!hasFullHat) {
      addPart(geos.unitBox, hairLight, 0, 1.46, 0.16, 0.28, 0.58, 0.56, -0.2, 0, 0);
      addPart(geos.unitBox, hairMain, 0, 1.42, -0.28, 0.28, 0.52, 0.58, -0.35, 0, 0);
      addPart(geos.unitBox, hairDark, 0, 0.92, -0.62, 0.28, 0.68, 0.28);
    }
  }
}

function addHatToHead(headGroup, a, U, castShadow) {
  if (a.hatStyle === "none") return;
  const geos = getR6Geos();
  const hatMat = getPlasticMat(a.hatColor, { roughness: 0.3 });
  const hatDark = getPlasticMat(shadeHex(a.hatColor, 0.78), { roughness: 0.34 });
  const goldMat = getPlasticMat("#ffd23f", { roughness: 0.22, metalness: 0.45 });

  const addPart = (geo, mat, px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px * U, py * U, pz * U);
    m.scale.set(sx * U, sy * U, sz * U);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castShadow;
    headGroup.add(m);
  };

  if (a.hatStyle === "cap") {
    addPart(geos.unitCyl, hatMat, 0, 1.22, 0, 1.38, 0.44, 1.38);
    addPart(geos.unitBox, hatDark, 0, 1.06, 0.56, 1.18, 0.11, 0.72, 0.08, 0, 0);
  } else if (a.hatStyle === "hard_hat") {
    addPart(geos.unitSphere, hatMat, 0, 1.15, 0, 1.46, 0.82, 1.46);
    addPart(geos.unitCyl, hatDark, 0, 1.08, 0.08, 1.62, 0.12, 1.68);
    addPart(geos.unitBox, hatDark, 0, 1.48, 0, 0.24, 0.2, 1.18);
  } else if (a.hatStyle === "beanie") {
    addPart(geos.unitSphere, hatMat, 0, 1.2, 0, 1.42, 0.84, 1.42);
    addPart(geos.unitCyl, hatDark, 0, 1.08, 0, 1.48, 0.22, 1.48);
    addPart(geos.unitSphere, hatDark, 0, 1.62, 0, 0.34, 0.34, 0.34);
  } else if (a.hatStyle === "crown") {
    addPart(geos.unitCyl, goldMat, 0, 1.34, 0, 1.2, 0.38, 1.2);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      addPart(geos.unitCone, goldMat, Math.cos(ang) * 0.44, 1.62, Math.sin(ang) * 0.44, 0.26, 0.34, 0.26);
    }
  } else if (a.hatStyle === "wizard") {
    addPart(geos.unitCyl, hatDark, 0, 1.18, 0, 2.0, 0.1, 2.0);
    addPart(geos.unitCone, hatMat, 0, 1.82, -0.08, 1.28, 1.3, 1.28, -0.14, 0, 0);
  } else if (a.hatStyle === "sunhat" || a.hatStyle === "cowboy") {
    addPart(geos.unitCyl, hatDark, 0, 1.16, 0, 2.15, 0.1, 2.15);
    addPart(geos.unitCyl, hatMat, 0, 1.42, 0, 1.24, 0.46, 1.24);
  } else if (a.hatStyle === "headphones") {
    addPart(geos.unitBox, hatDark, 0, 1.36, 0, 1.42, 0.14, 0.22);
    addPart(geos.unitBox, hatMat, -0.7, 0.72, 0, 0.22, 0.58, 0.52);
    addPart(geos.unitBox, hatMat, 0.7, 0.72, 0, 0.22, 0.58, 0.52);
  } else if (a.hatStyle === "party") {
    addPart(geos.unitCone, hatMat, 0, 1.66, 0, 0.88, 0.96, 0.88);
    addPart(geos.unitSphere, goldMat, 0, 2.14, 0, 0.24, 0.24, 0.24);
  } else if (a.hatStyle === "sprout") {
    const green = getPlasticMat("#34c759");
    addPart(geos.unitCyl, green, 0, 1.42, 0, 0.1, 0.44, 0.1);
    addPart(geos.unitBox, green, 0.2, 1.58, 0, 0.38, 0.1, 0.22, 0, 0, 0.32);
    addPart(geos.unitBox, green, -0.2, 1.58, 0, 0.38, 0.1, 0.22, 0, 0, -0.32);
  } else if (a.hatStyle === "beret") {
    addPart(geos.unitCyl, hatMat, 0.1, 1.28, -0.04, 1.58, 0.26, 1.52, 0, 0, -0.14);
  }
}

function addAccessoryToTorso(torsoGroup, a, U, castShadow) {
  if (a.accessory === "none") return;
  const geos = getR6Geos();
  const accMat = getPlasticMat(a.accessoryColor, { roughness: 0.32 });
  const accDark = getPlasticMat(shadeHex(a.accessoryColor, 0.76), { roughness: 0.36 });

  const addPart = (geo, mat, px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px * U, py * U, pz * U);
    m.scale.set(sx * U, sy * U, sz * U);
    m.rotation.set(rx, ry, rz);
    m.castShadow = castShadow;
    torsoGroup.add(m);
  };

  if (a.accessory === "backpack") {
    addPart(geos.unitBox, accMat, 0, 1.04, -0.78, 1.38, 1.36, 0.56);
    addPart(geos.unitBox, accDark, 0, 0.74, -1.08, 1.06, 0.56, 0.18);
  } else if (a.accessory === "cape") {
    addPart(geos.unitBox, accMat, 0, 0.68, -0.62, 1.88, 2.35, 0.1, 0.12, 0, 0);
  } else if (a.accessory === "wings") {
    addPart(geos.unitBox, accMat, -1.35, 1.25, -0.64, 1.65, 1.05, 0.12, 0, 0.28, 0.22);
    addPart(geos.unitBox, accMat, 1.35, 1.25, -0.64, 1.65, 1.05, 0.12, 0, -0.28, -0.22);
  } else if (a.accessory === "scarf") {
    addPart(geos.unitBox, accMat, 0, 2.02, 0, 1.56, 0.28, 1.18);
    addPart(geos.unitBox, accDark, 0.42, 1.54, 0.56, 0.34, 0.84, 0.14);
  } else if (a.accessory === "bowtie") {
    addPart(geos.unitBox, accMat, -0.24, 1.88, 0.55, 0.34, 0.24, 0.12, 0, 0, 0.12);
    addPart(geos.unitBox, accMat, 0.24, 1.88, 0.55, 0.34, 0.24, 0.12, 0, 0, -0.12);
  } else if (a.accessory === "guitar") {
    addPart(geos.unitBox, accMat, -0.25, 0.78, -0.68, 0.92, 1.05, 0.22, 0, 0, -0.52);
    addPart(geos.unitBox, accDark, 0.48, 1.66, -0.68, 0.24, 1.45, 0.14, 0, 0, -0.52);
  } else if (a.accessory === "jetpack") {
    const metal = getPlasticMat("#9aa6b5", { roughness: 0.24, metalness: 0.55 });
    const flame = getPlasticMat("#ff8c00", { emissive: "#ff5500", emissiveIntensity: 0.85 });
    addPart(geos.unitCyl, metal, -0.42, 1.12, -0.78, 0.56, 1.38, 0.56);
    addPart(geos.unitCyl, metal, 0.42, 1.12, -0.78, 0.56, 1.38, 0.56);
    addPart(geos.unitCone, flame, -0.42, 0.28, -0.78, 0.34, 0.4, 0.34, Math.PI, 0, 0);
    addPart(geos.unitCone, flame, 0.42, 0.28, -0.78, 0.34, 0.4, 0.34, Math.PI, 0, 0);
  }
}

// ---------------- Articulated Classic Roblox R6 Character Rig ----------------

function clearGroupChildren(group) {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export function buildCharacterAvatarRig(appearance, options = {}) {
  const {
    isLocalPlayer = false,
    scale = 0.145,
    castShadow = true,
  } = options;

  const scaleRatio = scale / 0.145;
  const U = BASE_U;

  const root = new THREE.Group();
  root.name = isLocalPlayer ? "local-avatar-rig" : "remote-avatar-rig";

  const bodyPivot = new THREE.Group();
  bodyPivot.name = "bodyPivot";
  bodyPivot.scale.setScalar(scaleRatio);
  root.add(bodyPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.name = "torsoPivot";
  torsoPivot.position.set(0, 2.0 * U, 0);
  bodyPivot.add(torsoPivot);

  const headPivot = new THREE.Group();
  headPivot.name = "headPivot";
  headPivot.position.set(0, 4.02 * U, 0);
  bodyPivot.add(headPivot);

  const leftArm = new THREE.Group();
  leftArm.name = "leftArm";
  leftArm.position.set(1.5 * U, 3.84 * U, 0);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = "rightArm";
  rightArm.position.set(-1.5 * U, 3.84 * U, 0);
  bodyPivot.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.name = "leftLeg";
  leftLeg.position.set(0.51 * U, 2.0 * U, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = "rightLeg";
  rightLeg.position.set(-0.51 * U, 2.0 * U, 0);
  bodyPivot.add(rightLeg);

  let currentAppearance = sanitizeAppearance(appearance);
  let currentSig = "";
  let fpMode = false;
  let gaitPhase = 0;
  let smoothBodyLift = 0;
  let smoothTorsoRx = 0;
  let smoothLeftLegRx = 0;
  let smoothRightLegRx = 0;
  let smoothLeftArmRx = 0;
  let smoothLeftArmRz = 0;
  let smoothRightArmRx = 0;
  let smoothRightArmRy = 0;
  let smoothRightArmRz = 0;

  function rebuildParts(cleanApp) {
    clearGroupChildren(torsoPivot);
    clearGroupChildren(headPivot);
    clearGroupChildren(leftArm);
    clearGroupChildren(rightArm);
    clearGroupChildren(leftLeg);
    clearGroupChildren(rightLeg);

    const geos = getR6Geos();
    const doCast = Boolean(castShadow);
    const limbCast = Boolean(castShadow && isLocalPlayer);

    const skinMat = getPlasticMat(cleanApp.skin, { roughness: 0.25 });
    const sleeveMat = getPlasticMat(cleanApp.topColor, { roughness: 0.3 });
    const pantsMat = getPlasticMat(cleanApp.bottomColor, { roughness: 0.36 });
    const pantsDarkMat = getPlasticMat(shadeHex(cleanApp.bottomColor, 0.8), { roughness: 0.4 });
    const pantsLightMat = getPlasticMat(shadeHex(cleanApp.bottomColor, 1.18), { roughness: 0.36 });
    const shoeMat = getPlasticMat(cleanApp.shoeColor, { roughness: 0.32 });
    const soleMat = getPlasticMat(cleanApp.shoeColor === "#fcfaf5" || cleanApp.shoeColor === "#e8edf5" ? "#262a33" : "#f2eadb", { roughness: 0.45 });

    // 1. Torso (2U x 2U x 1U) + molded neck peg + classic shoulder studs + back accessory
    const torsoMesh = new THREE.Mesh(geos.torsoGeo, getRobloxTorsoMaterials(cleanApp));
    torsoMesh.position.y = 1.0 * U;
    torsoMesh.castShadow = doCast;
    torsoMesh.receiveShadow = true;
    torsoPivot.add(torsoMesh);

    const neckMesh = new THREE.Mesh(geos.neckGeo, skinMat);
    neckMesh.position.y = 2.04 * U;
    torsoPivot.add(neckMesh);

    for (const sx of [-0.55, 0.55]) {
      const stud = new THREE.Mesh(geos.studGeo, sleeveMat);
      stud.position.set(sx * U, 2.04 * U, 0);
      torsoPivot.add(stud);
    }

    addAccessoryToTorso(torsoPivot, cleanApp, U, doCast);

    // 2. Classic Roblox Beveled Cylinder Head + Face Decal + Hair (Bacon Hair!) + Hat
    const headMesh = new THREE.Mesh(geos.headGeo, getRobloxFaceMat(cleanApp.skin, cleanApp.eyeStyle));
    headMesh.castShadow = doCast;
    headMesh.receiveShadow = true;
    headPivot.add(headMesh);

    addHairToHead(headPivot, cleanApp, U, doCast);
    addHatToHead(headPivot, cleanApp, U, doCast);

    // 3. Classic Roblox R6 Blocky Arms (sleeve + skin hand)
    const isShortSleeve = cleanApp.topStyle === "tee" || cleanApp.topStyle === "overalls";
    const sGeo = isShortSleeve ? geos.armSleeveShort : geos.armSleeveLong;
    const hGeo = isShortSleeve ? geos.armHandLong : geos.armHandShort;

    for (const armGroup of [leftArm, rightArm]) {
      const sMesh = new THREE.Mesh(sGeo, sleeveMat);
      sMesh.castShadow = limbCast;
      sMesh.receiveShadow = true;
      const hMesh = new THREE.Mesh(hGeo, skinMat);
      hMesh.castShadow = limbCast;
      hMesh.receiveShadow = true;
      armGroup.add(sMesh, hMesh);
    }

    // 4. Classic Roblox R6 Blocky Legs (pants/shorts/skirt + sneakers)
    const buildLeg = (legGroup, isLeft) => {
      if (cleanApp.bottomStyle === "shorts") {
        const up = new THREE.Mesh(geos.legPantsShorts, pantsMat);
        const lo = new THREE.Mesh(geos.legShinSkin, skinMat);
        up.castShadow = limbCast;
        lo.castShadow = limbCast;
        legGroup.add(up, lo);
      } else if (cleanApp.bottomStyle === "skirt") {
        const sk = new THREE.Mesh(geos.skirtBlock, pantsMat);
        const lo = new THREE.Mesh(geos.legShinSkin, skinMat);
        sk.castShadow = limbCast;
        lo.castShadow = limbCast;
        legGroup.add(sk, lo);
      } else {
        const p = new THREE.Mesh(geos.legPantsFull, pantsMat);
        p.castShadow = limbCast;
        p.receiveShadow = true;
        legGroup.add(p);
        if (cleanApp.bottomStyle === "cuffed") {
          const cf = new THREE.Mesh(geos.legCuff, pantsLightMat);
          legGroup.add(cf);
        } else if (cleanApp.bottomStyle === "cargo") {
          const pkt = new THREE.Mesh(geos.cargoPocket, pantsDarkMat);
          pkt.position.set((isLeft ? 0.5 : -0.5) * U, -0.82 * U, 0);
          legGroup.add(pkt);
        }
      }
      const shoe = new THREE.Mesh(geos.legShoe, shoeMat);
      const sole = new THREE.Mesh(geos.legSole, soleMat);
      shoe.castShadow = limbCast;
      legGroup.add(shoe, sole);
    };

    buildLeg(leftLeg, true);
    buildLeg(rightLeg, false);
  }

  function setAppearance(nextAppearance) {
    const clean = sanitizeAppearance(nextAppearance);
    currentAppearance = clean;
    const nextSig = appearanceSignature(clean);
    if (nextSig !== currentSig) {
      currentSig = nextSig;
      rebuildParts(clean);
    }
    return clean;
  }

  function setFirstPersonMode(isFp) {
    fpMode = Boolean(isFp);
    headPivot.visible = !fpMode;
    bodyPivot.position.set(0, smoothBodyLift, 0);
  }

  function applyPose({
    dt = 0.016,
    t = 0,
    yaw = 0,
    pitch = 0,
    speed = 0,
    anim = "idle",
    jumpY = 0,
    waveTimer = 0,
    isFirstPerson,
  } = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    if (typeof isFirstPerson === "boolean" && isFirstPerson !== fpMode) {
      setFirstPersonMode(isFirstPerson);
    }

    // Characters face local +Z; camera looks along -Z, so add PI
    root.rotation.y = (Number(yaw) || 0) + Math.PI;

    if (!fpMode) {
      headPivot.rotation.x = Math.max(-0.55, Math.min(0.55, -(Number(pitch) || 0) * 0.55));
    } else {
      headPivot.rotation.x = 0;
    }

    const isSeated = anim === "sit" || anim === "ride";
    const isHuss = anim === "huss";
    const isTumble = anim === "tumble";
    const isGetUp = anim === "getup";
    const isJumping = !isSeated && !isHuss && !isTumble && !isGetUp && (anim === "jump" || jumpY > 0.03);
    const isWaving = !isHuss && !isTumble && !isGetUp && (waveTimer > 0 || anim === "wave");
    const effSpeed = isSeated || isTumble || isGetUp
      ? 0
      : Math.max(0, Number(speed) || (anim === "run" ? 8.2 : anim === "walk" ? 4.6 : 0));
    const moveFactor = Math.min(1.35, effSpeed / 5.4);
    const isSprinting = !isSeated && !isTumble && !isGetUp && (anim === "run" || effSpeed > 6.4);

    if (moveFactor > 0.04 && !isJumping) {
      gaitPhase += safeDt * (7.2 + effSpeed * 0.9);
    }

    let goalBodyLift = 0;
    let goalTorsoRx = 0;
    let goalLLegRx = 0;
    let goalRLegRx = 0;
    let goalLArmRx = 0;
    let goalLArmRz = 0.04;
    let goalRArmRx = 0;
    let goalRArmRy = 0;
    let goalRArmRz = -0.04;

    if (isTumble) {
      // Clamped ragdoll-lite impact pose: keeps shoulder/hip pivots intact with zero mesh tearing
      const flail = Math.sin(t * 13.0);
      goalBodyLift = 0.04;
      goalTorsoRx = Math.max(-0.32, Math.min(0.32, 0.18 + flail * 0.08));
      goalLArmRx = Math.max(-1.35, Math.min(1.05, -1.05 + flail * 0.28));
      goalRArmRx = Math.max(-1.35, Math.min(1.05, -1.05 - flail * 0.28));
      goalLArmRz = Math.max(-0.75, Math.min(0.75, 0.52 + flail * 0.16));
      goalRArmRz = Math.max(-0.75, Math.min(0.75, -0.52 + flail * 0.16));
      goalLLegRx = Math.max(-0.75, Math.min(0.75, -0.38 + flail * 0.28));
      goalRLegRx = Math.max(-0.75, Math.min(0.75, -0.38 - flail * 0.28));
    } else if (isGetUp) {
      // Smoothly standing up & brushing dust off shirt/arms!
      const brush = Math.sin(t * 13.0);
      goalBodyLift = Math.abs(brush) * 0.03;
      goalTorsoRx = 0.12;
      goalLArmRx = -0.88 + brush * 0.28;
      goalRArmRx = -0.88 - brush * 0.28;
      goalLArmRz = -0.2;
      goalRArmRz = 0.2;
      goalLLegRx = 0.06;
      goalRLegRx = -0.06;
    } else if (isHuss) {
      // Viral "HUSS! HUSS! HUSS!" intense pump/grind workout animation!
      const beat = Math.sin(t * 15.5);
      const bounce = Math.abs(beat);
      goalBodyLift = bounce * 0.14;
      goalTorsoRx = 0.16 + beat * 0.1;
      goalLArmRx = -1.35 + beat * 0.72;
      goalRArmRx = -1.35 - beat * 0.72;
      goalLArmRz = 0.24 + bounce * 0.16;
      goalRArmRz = -0.24 - bounce * 0.16;
      goalLLegRx = beat * 0.35;
      goalRLegRx = -beat * 0.35;
    } else if (isSeated) {
      goalBodyLift = -0.52 * U * scaleRatio;
      goalLLegRx = -1.35;
      goalRLegRx = -1.35;
      goalLArmRx = -0.42;
      goalRArmRx = -0.42;
      goalLArmRz = 0.06;
      goalRArmRz = -0.06;
    } else if (isJumping) {
      // Classic Roblox R6 Jump pose: right arm raised up!
      goalBodyLift = 0.02;
      goalTorsoRx = 0.05;
      goalLLegRx = -0.42;
      goalRLegRx = 0.26;
      goalLArmRx = -2.45;
      goalRArmRx = -2.45;
      goalLArmRz = 0.18;
      goalRArmRz = -0.18;
    } else if (moveFactor > 0.04) {
      // Crisp Classic Roblox R6 stiff pendulum walk/run!
      const strideAmp = (isSprinting ? 0.92 : 0.72) * Math.min(1.15, moveFactor);
      const sWave = Math.sin(gaitPhase);
      goalLLegRx = sWave * strideAmp;
      goalRLegRx = -sWave * strideAmp;
      const armSwing = -sWave * strideAmp * 0.92;
      goalLArmRx = armSwing;
      goalRArmRx = -armSwing;
      goalLArmRz = 0.05;
      goalRArmRz = -0.05;
      goalTorsoRx = isSprinting ? 0.08 : 0.025 * moveFactor;
      goalBodyLift = Math.abs(Math.cos(gaitPhase)) * 0.05 * Math.min(1, moveFactor);
    } else {
      const breathe = Math.sin(t * 2.1);
      goalBodyLift = breathe * 0.008;
      goalLArmRz = 0.04 + breathe * 0.015;
      goalRArmRz = -0.04 - breathe * 0.015;
      goalLArmRx = Math.sin(t * 1.4) * 0.02;
      goalRArmRx = -Math.sin(t * 1.4) * 0.02;
    }

    if (isWaving) {
      const waveOsc = Math.sin(t * 11.5);
      goalRArmRx = -2.58;
      goalRArmRz = -0.3 + waveOsc * 0.34;
    }

    const blend = 1 - Math.exp(-safeDt * 18);
    smoothBodyLift += (goalBodyLift - smoothBodyLift) * blend;
    smoothTorsoRx += (goalTorsoRx - smoothTorsoRx) * blend;
    smoothLeftLegRx += (goalLLegRx - smoothLeftLegRx) * blend;
    smoothRightLegRx += (goalRLegRx - smoothRightLegRx) * blend;
    smoothLeftArmRx += (goalLArmRx - smoothLeftArmRx) * blend;
    smoothLeftArmRz += (goalLArmRz - smoothLeftArmRz) * blend;
    smoothRightArmRx += (goalRArmRx - smoothRightArmRx) * blend;
    smoothRightArmRy += (goalRArmRy - smoothRightArmRy) * blend;
    smoothRightArmRz += (goalRArmRz - smoothRightArmRz) * blend;

    torsoPivot.rotation.x = smoothTorsoRx;
    leftLeg.rotation.x = smoothLeftLegRx;
    rightLeg.rotation.x = smoothRightLegRx;
    leftArm.rotation.set(smoothLeftArmRx, 0, smoothLeftArmRz);
    rightArm.rotation.set(smoothRightArmRx, smoothRightArmRy, smoothRightArmRz);
    bodyPivot.position.set(0, smoothBodyLift, 0);
  }

  function dispose() {
    clearGroupChildren(torsoPivot);
    clearGroupChildren(headPivot);
    clearGroupChildren(leftArm);
    clearGroupChildren(rightArm);
    clearGroupChildren(leftLeg);
    clearGroupChildren(rightLeg);
  }

  setAppearance(currentAppearance);
  root.userData.dispose = dispose;

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    getAppearance: () => ({ ...currentAppearance }),
    setAppearance,
    setFirstPersonMode,
    applyPose,
    dispose,
  };
}

// ---------------- Multiplayer Remote Avatar Manager ----------------

function wrapPi(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(from, to, alpha) {
  return from + wrapPi(to - from) * alpha;
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function createNameplateSprite(rawName) {
  if (typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 56;
  const ctx = canvas.getContext("2d");
  const labelFont = "600 28px -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif";

  let tex = null;
  const mat = new THREE.SpriteMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.raycast = () => {};

  function renderLabel(nameStr) {
    const clean = sanitizeName(nameStr);
    const label = clean || "Bacon Hair";
    const isCustom = Boolean(clean);

    ctx.font = labelFont;
    const textWidth = Math.ceil(ctx.measureText(label).width);
    const dotSpace = 22;
    const padX = 22;
    const pillW = Math.min(340, Math.max(92, textWidth + dotSpace + padX * 2));
    const pillH = 50;
    const nextW = Math.ceil(pillW + 6);
    const nextH = pillH + 6;
    const dimsChanged = canvas.width !== nextW || canvas.height !== nextH || !tex;

    if (canvas.width !== nextW) canvas.width = nextW;
    if (canvas.height !== nextH) canvas.height = nextH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pillX = 3;
    const pillY = 3;

    drawRoundedPill(ctx, pillX, pillY, pillW, pillH, pillH * 0.5);
    ctx.fillStyle = isCustom ? "rgba(18, 24, 20, 0.82)" : "rgba(18, 24, 20, 0.68)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    ctx.stroke();

    const dotX = pillX + padX + 5;
    const dotY = pillY + pillH * 0.5;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#3fb963";
    ctx.fill();

    ctx.font = labelFont;
    ctx.fillStyle = isCustom ? "#ffffff" : "rgba(255, 255, 255, 0.88)";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(label, dotX + 14, dotY + 1);

    if (dimsChanged) {
      if (tex) tex.dispose();
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      tex.needsUpdate = true;
    }

    const worldH = 0.22;
    const worldW = worldH * (canvas.width / canvas.height);
    sprite.scale.set(worldW, worldH, 1);
  }

  let currentRendered = null;
  sprite.userData.setLabel = (nextName) => {
    const key = sanitizeName(nextName);
    if (key === currentRendered) return;
    currentRendered = key;
    renderLabel(key);
  };
  sprite.userData.dispose = () => {
    if (tex) {
      tex.dispose();
      tex = null;
    }
    mat.dispose();
  };

  sprite.userData.setLabel(rawName);
  return sprite;
}

function computeNameplateHeight(app, scale = 0.145) {
  const ratio = scale / 0.145;
  const hat = app?.hatStyle || "none";
  if (hat === "wizard" || hat === "party") return 2.35 * ratio;
  return 2.1 * ratio;
}

export class RemotePlayerManager {
  constructor(options = {}) {
    this.options = options;
    this.group = new THREE.Group();
    this.group.name = "remote-player-group";
    this.peers = new Map();
  }

  upsertPeer(peerData) {
    if (!peerData || !peerData.id) return null;
    const id = String(peerData.id);
    let peer = this.peers.get(id);

    const cleanName = sanitizeName(peerData.name ?? peerData.appearance?.name ?? "");
    const cleanApp = sanitizeAppearance({
      ...(peerData.appearance || {}),
      name: cleanName,
    });

    const tx = Number.isFinite(peerData.x) ? Number(peerData.x) : 0;
    const ty = Number.isFinite(peerData.y) ? Number(peerData.y) : 0;
    const tz = Number.isFinite(peerData.z) ? Number(peerData.z) : 0;
    const tyaw = Number.isFinite(peerData.yaw) ? Number(peerData.yaw) : 0;
    const tpitch = Number.isFinite(peerData.pitch) ? Number(peerData.pitch) : 0;
    const vx = Number.isFinite(peerData.vx) ? Number(peerData.vx) : 0;
    const vz = Number.isFinite(peerData.vz) ? Number(peerData.vz) : 0;

    if (!peer) {
      const scale = this.options.scale ?? 0.145;
      const rig = buildCharacterAvatarRig(cleanApp, {
        isLocalPlayer: false,
        scale,
        castShadow: true,
      });

      const nameplate = createNameplateSprite(cleanName);
      if (nameplate) {
        nameplate.position.set(0, computeNameplateHeight(cleanApp, scale), 0);
        rig.root.add(nameplate);
      }

      peer = {
        id,
        scale,
        name: cleanName,
        appearance: cleanApp,
        rig,
        nameplate,
        mode: peerData.mode === "aerial" ? "aerial" : "walk",
        tx,
        ty,
        tz,
        tyaw,
        tpitch,
        vx,
        vz,
        anim: typeof peerData.anim === "string" ? peerData.anim : "idle",
        ride: peerData.ride || null,
        seat: Number.isInteger(peerData.seat) ? peerData.seat : 0,
        room: peerData.room || null,
        curX: tx,
        curY: ty,
        curZ: tz,
        curYaw: tyaw,
        curPitch: tpitch,
        packetAge: 0,
        waveTimer: 0,
        emoteJumpY: 0,
        emoteJumpVy: 0,
        needsSnap: true,
        phaseOffset: (this.peers.size * 1.618) % (Math.PI * 2),
      };

      rig.root.position.set(tx, ty, tz);
      this.group.add(rig.root);
      this.peers.set(id, peer);
      return peer;
    }

    if (peerData.appearance || typeof peerData.name === "string") {
      this.updatePeerProfile(id, cleanName, cleanApp);
    }
    this.updatePeerPose(peerData);
    return peer;
  }

  updatePeerPose(poseMsg) {
    if (!poseMsg || !poseMsg.id) return;
    const id = String(poseMsg.id);
    let peer = this.peers.get(id);
    if (!peer) {
      this.upsertPeer(poseMsg);
      return;
    }

    const nextRoom = poseMsg.room || null;
    const nextRide = poseMsg.ride || null;
    const nextMode = poseMsg.mode === "aerial" ? "aerial" : "walk";
    const nx = Number.isFinite(poseMsg.x) ? Number(poseMsg.x) : peer.tx;
    const ny = Number.isFinite(poseMsg.y) ? Number(poseMsg.y) : peer.ty;
    const nz = Number.isFinite(poseMsg.z) ? Number(poseMsg.z) : peer.tz;

    const jumpedFar = Math.hypot(nx - peer.tx, nz - peer.tz) > 18;
    if (nextRoom !== peer.room || nextRide !== peer.ride || nextMode !== peer.mode || jumpedFar) {
      peer.needsSnap = true;
    }

    peer.mode = nextMode;
    peer.tx = nx;
    peer.ty = ny;
    peer.tz = nz;
    if (Number.isFinite(poseMsg.yaw)) peer.tyaw = Number(poseMsg.yaw);
    if (Number.isFinite(poseMsg.pitch)) peer.tpitch = Number(poseMsg.pitch);
    peer.vx = Number.isFinite(poseMsg.vx) ? Number(poseMsg.vx) : 0;
    peer.vz = Number.isFinite(poseMsg.vz) ? Number(poseMsg.vz) : 0;
    if (typeof poseMsg.anim === "string") peer.anim = poseMsg.anim;
    peer.ride = nextRide;
    peer.seat = Number.isInteger(poseMsg.seat) ? poseMsg.seat : 0;
    peer.room = nextRoom;
    peer.packetAge = 0;

    if (peer.anim === "wave" && peer.waveTimer <= 0.1) {
      peer.waveTimer = 0.35;
    }
  }

  updatePeerProfile(idOrObj, name, appearance) {
    const isObj = idOrObj && typeof idOrObj === "object";
    const id = String(isObj ? idOrObj.id : idOrObj || "");
    if (!id) return;
    const nextName = isObj ? idOrObj.name : name;
    const nextApp = isObj ? idOrObj.appearance : appearance;

    const peer = this.peers.get(id);
    if (!peer) {
      this.upsertPeer({ id, name: nextName, appearance: nextApp });
      return;
    }

    if (typeof nextName === "string") {
      peer.name = sanitizeName(nextName);
      peer.nameplate?.userData?.setLabel?.(peer.name);
    }
    if (nextApp && typeof nextApp === "object") {
      peer.appearance = peer.rig.setAppearance({
        ...peer.appearance,
        ...nextApp,
        name: peer.name,
      });
      if (peer.nameplate) {
        peer.nameplate.position.y = computeNameplateHeight(
          peer.appearance,
          peer.scale ?? this.options.scale ?? 0.145,
        );
      }
    }
  }

  triggerPeerEmote(idOrObj, kindArg) {
    const isObj = idOrObj && typeof idOrObj === "object";
    const id = String(isObj ? idOrObj.id : idOrObj || "");
    const kind = isObj ? idOrObj.kind : kindArg;
    const peer = this.peers.get(id);
    if (!peer) return;

    if (kind === "wave") {
      peer.waveTimer = 2.2;
    } else if (kind === "jump") {
      peer.emoteJumpVy = 5.4;
      peer.emoteJumpY = Math.max(peer.emoteJumpY, 0.02);
    } else if (kind === "cheer") {
      peer.waveTimer = 2.4;
      peer.emoteJumpVy = 5.0;
      peer.emoteJumpY = Math.max(peer.emoteJumpY, 0.02);
    }
  }

  removePeer(idOrObj) {
    const key = String(idOrObj && typeof idOrObj === "object" ? idOrObj.id : idOrObj || "");
    const peer = this.peers.get(key);
    if (!peer) return;
    if (peer.nameplate) {
      peer.rig.root.remove(peer.nameplate);
      peer.nameplate.userData?.dispose?.();
    }
    this.group.remove(peer.rig.root);
    peer.rig.dispose();
    this.peers.delete(key);
  }

  clear() {
    for (const id of Array.from(this.peers.keys())) {
      this.removePeer(id);
    }
  }

  getPeerCount() {
    return this.peers.size;
  }

  step(dt = 0.016, t = 0, ctx = {}) {
    const safeDt = Math.max(0.0005, Math.min(0.1, Number(dt) || 0.016));
    const localRoomId = ctx.localRoomId || null;
    const io = ctx.interiorOrigin || { x: 0, y: 520, z: 0 };
    const resolveRidePose = ctx.resolveRidePose || null;
    const getGroundHeight = ctx.getGroundHeight || null;

    for (const peer of this.peers.values()) {
      peer.packetAge = Math.min(2.0, peer.packetAge + safeDt);
      peer.waveTimer = Math.max(0, peer.waveTimer - safeDt);

      if (peer.emoteJumpY > 0 || peer.emoteJumpVy > 0) {
        peer.emoteJumpY += peer.emoteJumpVy * safeDt;
        peer.emoteJumpVy -= 15.5 * safeDt;
        if (peer.emoteJumpY <= 0) {
          peer.emoteJumpY = 0;
          peer.emoteJumpVy = 0;
        }
      }

      if (peer.room) {
        const vis = localRoomId === peer.room;
        peer.rig.root.visible = vis;
        if (!vis) continue;
      } else {
        const vis = localRoomId === null;
        peer.rig.root.visible = vis;
        if (!vis) continue;
      }

      if (!peer.room && peer.ride && typeof resolveRidePose === "function") {
        const rPose = resolveRidePose(peer.ride, peer.seat || 0);
        if (rPose && Number.isFinite(rPose.x) && Number.isFinite(rPose.z)) {
          const ry = Number.isFinite(rPose.y) ? rPose.y : 0.45;
          const rideBlend = peer.needsSnap ? 1 : 1 - Math.exp(-safeDt * 28);
          peer.curX += (rPose.x - peer.curX) * rideBlend;
          peer.curY += (ry - peer.curY) * rideBlend;
          peer.curZ += (rPose.z - peer.curZ) * rideBlend;
          const targetYaw = Number.isFinite(peer.tyaw) ? peer.tyaw : (rPose.yaw || 0);
          peer.curYaw = peer.needsSnap
            ? targetYaw
            : lerpAngle(peer.curYaw, targetYaw, 1 - Math.exp(-safeDt * 18));
          peer.curPitch += (peer.tpitch - peer.curPitch) * (1 - Math.exp(-safeDt * 16));
          peer.needsSnap = false;

          peer.rig.root.position.set(peer.curX, peer.curY, peer.curZ);
          peer.rig.applyPose({
            dt: safeDt,
            t: t + peer.phaseOffset,
            yaw: peer.curYaw,
            pitch: peer.curPitch,
            speed: 0,
            anim: "ride",
            jumpY: 0,
            waveTimer: peer.waveTimer,
            isFirstPerson: false,
          });
          continue;
        }
      }

      const projSec = Math.min(0.14, peer.packetAge) * Math.exp(-peer.packetAge * 2.4);
      let goalX = peer.tx + peer.vx * projSec;
      let goalY = peer.ty;
      let goalZ = peer.tz + peer.vz * projSec;

      if (peer.room) {
        if (Math.abs(goalY - io.y) > 40) {
          goalX += io.x;
          goalY += io.y;
          goalZ += io.z;
        }
      } else if (typeof getGroundHeight === "function") {
        const gy = getGroundHeight(goalX, goalZ);
        if (peer.mode === "aerial") {
          goalY = gy;
        } else if (peer.anim !== "sit" && peer.anim !== "ride") {
          goalY = Math.max(gy, goalY);
        }
      }

      const prevX = peer.curX;
      const prevZ = peer.curZ;

      if (peer.needsSnap) {
        peer.curX = goalX;
        peer.curY = goalY;
        peer.curZ = goalZ;
        peer.curYaw = peer.tyaw;
        peer.curPitch = peer.tpitch;
        peer.needsSnap = false;
      } else {
        const posAlpha = 1 - Math.exp(-safeDt * 15);
        const rotAlpha = 1 - Math.exp(-safeDt * 16);
        peer.curX += (goalX - peer.curX) * posAlpha;
        peer.curY += (goalY - peer.curY) * posAlpha;
        peer.curZ += (goalZ - peer.curZ) * posAlpha;
        peer.curYaw = lerpAngle(peer.curYaw, peer.tyaw, rotAlpha);
        peer.curPitch += (peer.tpitch - peer.curPitch) * rotAlpha;
      }

      const movedSpeed = Math.hypot(peer.curX - prevX, peer.curZ - prevZ) / safeDt;
      const netSpeed = Math.hypot(peer.vx, peer.vz);
      const effSpeed = peer.mode === "aerial" ? 0 : Math.max(movedSpeed * 0.7 + netSpeed * 0.3, 0);

      let effAnim = peer.mode === "aerial" ? "idle" : peer.anim;
      if (peer.emoteJumpY > 0.03 && effAnim !== "sit" && effAnim !== "ride") {
        effAnim = "jump";
      } else if (effAnim !== "sit" && effAnim !== "ride" && effAnim !== "jump") {
        if (effSpeed > 6.5) effAnim = "run";
        else if (effSpeed > 0.35) effAnim = "walk";
        else if (effAnim === "walk" || effAnim === "run") effAnim = "idle";
      }

      peer.rig.root.position.set(peer.curX, peer.curY + peer.emoteJumpY, peer.curZ);
      peer.rig.applyPose({
        dt: safeDt,
        t: t + peer.phaseOffset,
        yaw: peer.curYaw,
        pitch: peer.curPitch,
        speed: effSpeed,
        anim: effAnim,
        jumpY: Math.max(0, peer.emoteJumpY),
        waveTimer: peer.waveTimer,
        isFirstPerson: false,
      });
    }
  }

  dispose() {
    this.clear();
  }
}
