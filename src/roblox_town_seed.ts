import type {
  WorldCreation,
  WorldPath,
  WorldProp,
  WorldStateSnapshot,
  WorldTerrainZone,
  WorldVillager,
} from "./types";
import { normalizeAndGroundBlueprint } from "./voxel_dsl";
import { buildRobloxCharacterCreations } from "./roblox_characters";

/**
 * Curated Roblox-style town ("Bloxisland") inspired by Brookhaven RP, Welcome to Bloxburg,
 * and classic studded Roblox towns: structured downtown grid with concrete sidewalks,
 * civic services (Police, Hospital, Fire Station, Town Hall, High School), commercial hubs
 * (Bloxburg Pizza Diner, BloxMart 24/7, BloxBank, BloxArcade), residential suburbs
 * (Classic Happy Home, Modern Brookhaven Villa, Pastel Townhouse), a central Spawn Plaza
 * with Rainbow Obby Tower, patrolling town vehicles, and blocky R6-inspired townsfolk.
 */
export function buildRobloxTownWorld(): Omit<WorldStateSnapshot, "myCreationId"> {
  const now = Date.now();

  // 1. Bloxisland Town Hall & Clocktower (North Civic Center)
  const townHallBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Town Hall",
    description: "Civic center and town clocktower overlooking Bloxisland Spawn Plaza.",
    category: "building",
    scaleClass: "large",
    palette: {
      brick: "#c95b45",
      brickDark: "#9e4130",
      white: "#f7f8fa",
      trim: "#dde3ec",
      slate: "#384152",
      roofBlue: "#2c5fa8",
      gold: "#f7c93b",
      glass: "#9ad9f7",
      dialGlow: "#fff6cc",
      doorDark: "#2d333d",
      pillar: "#eef2f7",
    },
    ops: [
      // Grand civic base & 2-story hall grounded directly at Y=0
      { op: "hollowBox", x0: -11, y0: 0, z0: -7, x1: 11, y1: 12, z1: 6, wall: 1, color: "brick", trim: "white" },
      { op: "box", x0: -12, y0: 11, z0: -8, x1: 12, y1: 13, z1: 7, color: "white" },
      { op: "roofGable", x0: -12, yBase: 13, z0: -8, x1: 12, z1: 7, rise: 4, axis: "x", color: "slate", trim: "white" },
      // Front colonnade portico + steps
      { op: "stairs", x0: -5, y0: 0, z0: 6, steps: 2, width: 10, dir: "+z", color: "trim" },
      { op: "pillars", x0: -8, y0: 1, z0: 6, x1: 8, y1: 11, z1: 9, color: "pillar" },
      { op: "box", x0: -9, y0: 11, z0: 5, x1: 9, y1: 12, z1: 10, color: "white" },
      { op: "roofGable", x0: -9, yBase: 12, z0: 5, x1: 9, z1: 10, rise: 3, axis: "z", color: "roofBlue", trim: "white" },
      // Front double doors + grand windows
      { op: "box", x0: -2, y0: 1, z0: 5, x1: 2, y1: 7, z1: 6, color: "doorDark" },
      { op: "box", x0: 5, y0: 3, z0: 5, x1: 9, y1: 8, z1: 6, color: "glass", emit: 0.75, mirrorX: true },
      { op: "box", x0: 5, y0: 9, z0: 5, x1: 9, y1: 11, z1: 6, color: "glass", emit: 0.6, mirrorX: true },
      // Tall white & brick Roblox clocktower shaft
      { op: "hollowBox", x0: -4, y0: 13, z0: -4, x1: 4, y1: 28, z1: 4, wall: 1, color: "white", trim: "trim" },
      { op: "clear", x0: -2, y0: 23, z0: -4, x1: 2, y1: 27, z1: 4 },
      { op: "clear", x0: -4, y0: 23, z0: -2, x1: 4, y1: 27, z1: 2 },
      // Glowing town clock dial
      { op: "cylinder", axis: "z", cx: 0, cy: 19, z0: -5, z1: 5, radius: 2.6, color: "dialGlow", emit: 1.25 },
      { op: "box", x0: 0, y0: 19, z0: 4, x1: 1, y1: 21, z1: 6, color: "doorDark" },
      { op: "box", x0: 0, y0: 19, z0: 4, x1: 2, y1: 20, z1: 6, color: "doorDark" },
      // Royal blue pyramidal spire + gold finial
      { op: "roofPyramid", x0: -5, yBase: 28, z0: -5, x1: 5, z1: 5, color: "roofBlue", trim: "gold" },
      { op: "cone", cx: 0, y0: 32, y1: 37, cz: 0, rBottom: 2.0, rTop: 0.4, color: "gold", emit: 0.4 },
      // Detail remodel: front dormers on the main gable roof
      { op: "box", x0: 4, y0: 13, z0: 4, x1: 8, y1: 16, z1: 6, color: "white" },
      { op: "box", x0: 5, y0: 14, z0: 6, x1: 7, y1: 15, z1: 6, color: "glass", emit: 0.7 },
      { op: "roofGable", x0: 3, yBase: 16, z0: 3, x1: 9, z1: 7, rise: 2, axis: "z", color: "roofBlue", trim: "white" },
      { op: "box", x0: -8, y0: 13, z0: 4, x1: -4, y1: 16, z1: 6, color: "white" },
      { op: "box", x0: -7, y0: 14, z0: 6, x1: -5, y1: 15, z1: 6, color: "glass", emit: 0.7 },
      { op: "roofGable", x0: -9, yBase: 16, z0: 3, x1: -3, z1: 7, rise: 2, axis: "z", color: "roofBlue", trim: "white" },
      // Brick chimney on the back slope + cap
      { op: "box", x0: 8, y0: 15, z0: -4, x1: 10, y1: 20, z1: -2, color: "brickDark" },
      { op: "box", x0: 7, y0: 20, z0: -5, x1: 11, y1: 21, z1: -1, color: "trim" },
      // Centre upper window with shutters above the doors
      { op: "box", x0: -1, y0: 9, z0: 5, x1: 1, y1: 11, z1: 6, color: "glass", emit: 0.6 },
      { op: "box", x0: -3, y0: 9, z0: 5, x1: -2, y1: 11, z1: 6, color: "roofBlue" },
      { op: "box", x0: 2, y0: 9, z0: 5, x1: 3, y1: 11, z1: 6, color: "roofBlue" },
      // Clocktower shaft slit windows (front + back)
      { op: "box", x0: -1, y0: 16, z0: 3, x1: 1, y1: 19, z1: 4, color: "glass", emit: 0.5 },
      { op: "box", x0: -1, y0: 16, z0: -4, x1: 1, y1: 19, z1: -3, color: "glass", emit: 0.5 },
      // Portico lanterns flanking the doors
      { op: "box", x0: -4, y0: 6, z0: 6, x1: -3, y1: 8, z1: 7, color: "gold", emit: 0.9 },
      { op: "box", x0: 3, y0: 6, z0: 6, x1: 4, y1: 8, z1: 7, color: "gold", emit: 0.9 },
    ],
    parts: [
      {
        name: "townhall-bell",
        kind: "swingZ",
        speed: 1.8,
        amp: 0.34,
        pivot: [0, 26, 0],
        ops: [{ op: "cone", cx: 0, y0: -3, y1: 0, cz: 0, rBottom: 1.5, rTop: 0.5, color: "gold", emit: 0.5 }],
      },
      {
        name: "townhall-vane",
        kind: "spinY",
        speed: 0.75,
        pivot: [0, 38, 0],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 3, z1: 1, color: "gold" },
          { op: "box", x0: -3, y0: 2, z0: 0, x1: 3, y1: 3, z1: 1, color: "gold" },
        ],
      },
    ],
  });

  // 2. Bloxisland Police Station (Iconic Brookhaven-style blue/white station + spinning roof siren)
  const policeBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Police Station",
    description: "Town police headquarters with dispatch hall, patrol garage, and roof beacon.",
    category: "building",
    scaleClass: "large",
    palette: {
      wall: "#eef2f8",
      wallShade: "#cfd8e6",
      policeBlue: "#1d5fd6",
      darkBlue: "#153d8a",
      slate: "#374152",
      glass: "#8cd4fa",
      gold: "#ffd23f",
      sirenRed: "#ff3344",
      sirenBlue: "#268bff",
      door: "#252b36",
      garage: "#bcc6d4",
    },
    ops: [
      // Main 2-story precinct wing
      { op: "hollowBox", x0: -10, y0: 0, z0: -7, x1: 4, y1: 14, z1: 6, wall: 1, color: "wall", trim: "wallShade" },
      // Blue civic roof fascia + trim stripe
      { op: "box", x0: -11, y0: 13, z0: -8, x1: 5, y1: 15, z1: 7, color: "policeBlue" },
      { op: "box", x0: -10, y0: 6, z0: -7, x1: 4, y1: 8, z1: 7, color: "policeBlue" },
      // Patrol garage wing on right (+X)
      { op: "hollowBox", x0: 4, y0: 0, z0: -6, x1: 11, y1: 9, z1: 6, wall: 1, color: "wallShade", trim: "policeBlue" },
      { op: "box", x0: 5, y0: 0, z0: 5, x1: 10, y1: 6, z1: 6, color: "garage" },
      { op: "box", x0: 4, y0: 9, z0: -7, x1: 12, y1: 10, z1: 7, color: "darkBlue" },
      // Glass double entrance + lobby awning
      { op: "box", x0: -5, y0: 0, z0: 5, x1: -1, y1: 5, z1: 6, color: "glass", emit: 0.7 },
      { op: "box", x0: -6, y0: 5, z0: 6, x1: 0, y1: 6, z1: 9, color: "darkBlue" },
      { op: "pillars", x0: -6, y0: 0, z0: 7, x1: 0, y1: 5, z1: 9, color: "wallShade" },
      // Precinct windows (1st and 2nd floor)
      { op: "box", x0: -9, y0: 2, z0: 5, x1: -7, y1: 5, z1: 6, color: "glass", emit: 0.75 },
      { op: "box", x0: 1, y0: 2, z0: 5, x1: 3, y1: 5, z1: 6, color: "glass", emit: 0.75 },
      { op: "box", x0: -9, y0: 9, z0: 5, x1: -6, y1: 12, z1: 6, color: "glass", emit: 0.8 },
      { op: "box", x0: -4, y0: 9, z0: 5, x1: -1, y1: 12, z1: 6, color: "glass", emit: 0.8 },
      { op: "box", x0: 1, y0: 9, z0: 5, x1: 3, y1: 12, z1: 6, color: "glass", emit: 0.8 },
      // Giant golden Police Shield crest above entrance
      { op: "box", x0: -5, y0: 15, z0: 4, x1: -1, y1: 19, z1: 6, color: "darkBlue" },
      { op: "box", x0: -4, y0: 16, z0: 5, x1: -2, y1: 18, z1: 7, color: "gold", emit: 0.9 },
      // Rooftop radio mast
      { op: "box", x0: -9, y0: 15, z0: -4, x1: -8, y1: 22, z1: -3, color: "slate" },
      { op: "box", x0: -10, y0: 20, z0: -4, x1: -7, y1: 21, z1: -3, color: "wallShade" },
      // Detail remodel: roof dormers with pyramid caps + glowing windows
      { op: "box", x0: -8, y0: 15, z0: 4, x1: -5, y1: 18, z1: 7, color: "white" },
      { op: "box", x0: -7, y0: 16, z0: 7, x1: -6, y1: 17, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: -8, yBase: 18, z0: 3, x1: -4, z1: 8, color: "darkBlue", trim: "wallShade" },
      { op: "box", x0: 0, y0: 15, z0: 4, x1: 3, y1: 18, z1: 7, color: "white" },
      { op: "box", x0: 1, y0: 16, z0: 7, x1: 2, y1: 17, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: -1, yBase: 18, z0: 3, x1: 4, z1: 8, color: "darkBlue", trim: "wallShade" },
      // Garage wing chimney + cap
      { op: "box", x0: 8, y0: 10, z0: -4, x1: 10, y1: 14, z1: -2, color: "slate" },
      { op: "box", x0: 7, y0: 14, z0: -5, x1: 11, y1: 15, z1: -1, color: "darkBlue" },
      // Signage band above entrance awning + gold stripe
      { op: "box", x0: -6, y0: 6, z0: 6, x1: 0, y1: 8, z1: 7, color: "policeBlue" },
      { op: "box", x0: -6, y0: 5, z0: 6, x1: 0, y1: 6, z1: 7, color: "gold", emit: 0.5 },
      // Centre upper window shutters
      { op: "box", x0: -5, y0: 9, z0: 6, x1: -4, y1: 12, z1: 6, color: "darkBlue" },
      { op: "box", x0: -1, y0: 9, z0: 6, x1: 0, y1: 12, z1: 6, color: "darkBlue" },
      // Roof fascia corner caps
      { op: "box", x0: -11, y0: 15, z0: 6, x1: -10, y1: 16, z1: 7, color: "gold", emit: 0.4 },
      { op: "box", x0: 4, y0: 15, z0: 6, x1: 5, y1: 16, z1: 7, color: "gold", emit: 0.4 },
    ],
    parts: [
      {
        name: "police-roof-beacon",
        kind: "spinY",
        speed: 4.2,
        pivot: [-3, 19.5, 5],
        ops: [
          { op: "box", x0: -2, y0: 0, z0: -1, x1: 0, y1: 2, z1: 1, color: "sirenRed", emit: 1.8 },
          { op: "box", x0: 0, y0: 0, z0: -1, x1: 2, y1: 2, z1: 1, color: "sirenBlue", emit: 1.8 },
        ],
      },
    ],
  });

  // 3. Bloxisland Hospital (Brookhaven modern white & red-cross medical center + helipad)
  const hospitalBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Hospital",
    description: "Modern town medical center with emergency canopy, bright wards, and rooftop helipad.",
    category: "building",
    scaleClass: "large",
    palette: {
      white: "#fafcff",
      concrete: "#dce3ed",
      teal: "#27a8b0",
      red: "#e53935",
      redGlow: "#ff5252",
      glass: "#9ce2ff",
      slate: "#3d4654",
      helipad: "#4a5363",
      yellow: "#ffd54f",
      door: "#1f2733",
    },
    ops: [
      // Clean 3-story modern hospital block
      { op: "hollowBox", x0: -10, y0: 0, z0: -7, x1: 10, y1: 17, z1: 6, wall: 1, color: "white", trim: "concrete" },
      { op: "box", x0: -11, y0: 17, z0: -8, x1: 11, y1: 18, z1: 7, color: "teal" },
      // Ambulance drop-off canopy on front (+Z)
      { op: "box", x0: -6, y0: 5, z0: 6, x1: 6, y1: 6, z1: 10, color: "white" },
      { op: "box", x0: -6, y0: 6, z0: 6, x1: 6, y1: 7, z1: 10, color: "red" },
      { op: "pillars", x0: -6, y0: 0, z0: 8, x1: 6, y1: 5, z1: 10, color: "concrete" },
      // Sliding glass ER entrance
      { op: "box", x0: -3, y0: 0, z0: 5, x1: 3, y1: 5, z1: 6, color: "glass", emit: 0.9 },
      { op: "box", x0: 0, y0: 0, z0: 5, x1: 1, y1: 5, z1: 6, color: "door" },
      // Wide modern cyan-glass ribbon windows
      { op: "box", x0: 5, y0: 2, z0: 5, x1: 9, y1: 5, z1: 6, color: "glass", emit: 0.75, mirrorX: true },
      { op: "box", x0: 4, y0: 8, z0: 5, x1: 9, y1: 11, z1: 6, color: "glass", emit: 0.85, mirrorX: true },
      { op: "box", x0: 4, y0: 13, z0: 5, x1: 9, y1: 16, z1: 6, color: "glass", emit: 0.85, mirrorX: true },
      // Iconic glowing red Hospital Cross on front facade
      { op: "box", x0: -1, y0: 8, z0: 6, x1: 2, y1: 16, z1: 7, color: "redGlow", emit: 1.35 },
      { op: "box", x0: -4, y0: 11, z0: 6, x1: 5, y1: 13, z1: 7, color: "redGlow", emit: 1.35 },
      // Rooftop Helipad with yellow "H"
      { op: "cylinder", axis: "y", cx: 0, y0: 18, y1: 19, cz: -1, radius: 6.2, color: "helipad" },
      { op: "ring", axis: "y", cx: 0, y0: 18, y1: 19, cz: -1, outerR: 5.5, innerR: 4.5, color: "yellow", emit: 0.5 },
      { op: "box", x0: -2, y0: 18, z0: -3, x1: -1, y1: 19, z1: 2, color: "white", emit: 0.6 },
      { op: "box", x0: 1, y0: 18, z0: -3, x1: 2, y1: 19, z1: 2, color: "white", emit: 0.6 },
      { op: "box", x0: -1, y0: 18, z0: -1, x1: 1, y1: 19, z1: 0, color: "white", emit: 0.6 },
      // Detail remodel: front roof dormers flanking the helipad
      { op: "box", x0: -9, y0: 18, z0: 4, x1: -6, y1: 21, z1: 7, color: "white" },
      { op: "box", x0: -8, y0: 19, z0: 7, x1: -7, y1: 20, z1: 7, color: "glass", emit: 0.7, mirrorX: true },
      { op: "roofPyramid", x0: -10, yBase: 21, z0: 3, x1: -5, z1: 8, color: "teal", trim: "white" },
      { op: "box", x0: 6, y0: 18, z0: 4, x1: 9, y1: 21, z1: 7, color: "white" },
      { op: "box", x0: 7, y0: 19, z0: 7, x1: 8, y1: 20, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: 5, yBase: 21, z0: 3, x1: 10, z1: 8, color: "teal", trim: "white" },
      // Vent stack at the back corner + cap
      { op: "box", x0: -9, y0: 18, z0: -6, x1: -7, y1: 23, z1: -4, color: "slate" },
      { op: "box", x0: -10, y0: 23, z0: -7, x1: -6, y1: 24, z1: -3, color: "teal" },
      // Glowing sign band under the red cross
      { op: "box", x0: -7, y0: 7, z0: 6, x1: 7, y1: 8, z1: 7, color: "red", emit: 0.6 },
      // Top-floor window shutters (mirrored pair)
      { op: "box", x0: 3, y0: 13, z0: 6, x1: 4, y1: 16, z1: 7, color: "teal", mirrorX: true },
      { op: "box", x0: 9, y0: 13, z0: 6, x1: 10, y1: 16, z1: 7, color: "teal", mirrorX: true },
      // ER canopy edge lights
      { op: "box", x0: -6, y0: 4, z0: 9, x1: -5, y1: 5, z1: 10, color: "redGlow", emit: 1.2, mirrorX: true },
      { op: "box", x0: -1, y0: 4, z0: 9, x1: 1, y1: 5, z1: 10, color: "redGlow", emit: 1.2 },
      // Fascia corner caps
      { op: "box", x0: -11, y0: 18, z0: 6, x1: -10, y1: 19, z1: 7, color: "yellow", emit: 0.4, mirrorX: true },
    ],
    parts: [
      {
        name: "helipad-beacon",
        kind: "spinY",
        speed: 2.2,
        pivot: [8, 19, 4],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 2, z1: 1, color: "slate" },
          { op: "box", x0: -1, y0: 2, z0: -1, x1: 2, y1: 3, z1: 2, color: "redGlow", emit: 1.5 },
        ],
      },
    ],
  });

  // 4. Bloxburg Pizza & Bloxy Diner (Iconic red/white striped diner + spinning roof pizza!)
  const pizzaDinerBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxburg Pizza Diner",
    description: "Classic neighborhood pizza & burger hangout with neon trim and spinning rooftop pizza sign.",
    category: "building",
    scaleClass: "large",
    palette: {
      cream: "#fff6e3",
      red: "#e63939",
      redDark: "#b32424",
      white: "#ffffff",
      checkerBlack: "#23262e",
      neonYellow: "#ffe047",
      neonCyan: "#4cf2ff",
      cheese: "#ffca3a",
      crust: "#d99242",
      pepperoni: "#c92a2a",
      glass: "#b3ecff",
      warmGlass: "#ffea99",
      chrome: "#cfd8e3",
    },
    ops: [
      // Retro Bloxy Diner hull
      { op: "hollowBox", x0: -10, y0: 0, z0: -7, x1: 10, y1: 11, z1: 6, wall: 1, color: "cream", trim: "red" },
      // Checkerboard base skirt along front & sides
      { op: "box", x0: -10, y0: 0, z0: 5, x1: 10, y1: 2, z1: 6, color: "checkerBlack" },
      { op: "box", x0: -8, y0: 1, z0: 5, x1: -6, y1: 2, z1: 6, color: "white", mirrorX: true },
      { op: "box", x0: -4, y0: 1, z0: 5, x1: -2, y1: 2, z1: 6, color: "white", mirrorX: true },
      // Bold red & glowing neon roof trim
      { op: "box", x0: -11, y0: 10, z0: -8, x1: 11, y1: 12, z1: 7, color: "red" },
      { op: "box", x0: -11, y0: 11, z0: 6, x1: 11, y1: 12, z1: 8, color: "neonCyan", emit: 1.45 },
      { op: "box", x0: -11, y0: 12, z0: -8, x1: 11, y1: 13, z1: 7, color: "white" },
      // Classic red & white striped diner awning over front sidewalk
      { op: "box", x0: -9, y0: 7, z0: 6, x1: 9, y1: 8, z1: 10, color: "red" },
      { op: "box", x0: -7, y0: 7, z0: 6, x1: -5, y1: 8, z1: 10, color: "white", mirrorX: true },
      { op: "box", x0: -3, y0: 7, z0: 6, x1: -1, y1: 8, z1: 10, color: "white", mirrorX: true },
      // Warm glowing panoramic diner booths & entrance door
      { op: "box", x0: -2, y0: 0, z0: 5, x1: 2, y1: 6, z1: 6, color: "glass", emit: 0.9 },
      { op: "box", x0: 4, y0: 3, z0: 5, x1: 9, y1: 7, z1: 6, color: "warmGlass", emit: 1.25, mirrorX: true },
      // Rooftop sign pedestal
      { op: "cylinder", axis: "y", cx: 0, y0: 13, y1: 16, cz: 1, radius: 1.4, color: "chrome" },
      // Detail remodel: front roof dormers flanking the pizza-sign pedestal
      { op: "box", x0: -9, y0: 13, z0: 3, x1: -6, y1: 16, z1: 7, color: "cream" },
      { op: "box", x0: -8, y0: 14, z0: 7, x1: -7, y1: 15, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: -10, yBase: 16, z0: 2, x1: -5, z1: 8, color: "red", trim: "white" },
      { op: "box", x0: 6, y0: 13, z0: 3, x1: 9, y1: 16, z1: 7, color: "cream" },
      { op: "box", x0: 7, y0: 14, z0: 7, x1: 8, y1: 15, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: 5, yBase: 16, z0: 2, x1: 10, z1: 8, color: "red", trim: "white" },
      // Back-right chimney + cap
      { op: "box", x0: 8, y0: 13, z0: -5, x1: 10, y1: 17, z1: -3, color: "redDark" },
      { op: "box", x0: 7, y0: 17, z0: -6, x1: 11, y1: 18, z1: -2, color: "white" },
      // Sign band + neon stripe above the striped awning
      { op: "box", x0: -5, y0: 8, z0: 6, x1: 5, y1: 9, z1: 7, color: "redDark" },
      { op: "box", x0: -5, y0: 9, z0: 6, x1: 5, y1: 10, z1: 7, color: "neonYellow", emit: 0.6 },
      // Booth shutters flanking the panoramic windows
      { op: "box", x0: 3, y0: 3, z0: 6, x1: 4, y1: 7, z1: 7, color: "checkerBlack", mirrorX: true },
      { op: "box", x0: 9, y0: 3, z0: 6, x1: 10, y1: 7, z1: 7, color: "checkerBlack", mirrorX: true },
      // Awning front-edge neon lights
      { op: "box", x0: -8, y0: 7, z0: 10, x1: -6, y1: 8, z1: 11, color: "neonCyan", emit: 1.0, mirrorX: true },
      { op: "box", x0: -1, y0: 7, z0: 10, x1: 1, y1: 8, z1: 11, color: "neonCyan", emit: 1.0 },
      // Roof corner caps
      { op: "box", x0: -11, y0: 13, z0: 6, x1: -10, y1: 14, z1: 7, color: "cheese", emit: 0.5, mirrorX: true },
    ],
    parts: [
      {
        name: "spinning-pizza-sign",
        kind: "spinY",
        speed: 1.35,
        pivot: [0, 17, 1],
        ops: [
          { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 1, cz: 0, radius: 5.5, color: "crust" },
          { op: "cylinder", axis: "y", cx: 0, y0: 1, y1: 2, cz: 0, radius: 4.5, color: "cheese", emit: 0.7 },
          { op: "box", x0: -2, y0: 2, z0: -2, x1: 0, y1: 3, z1: 0, color: "pepperoni" },
          { op: "box", x0: 1, y0: 2, z0: 1, x1: 3, y1: 3, z1: 3, color: "pepperoni" },
          { op: "box", x0: -3, y0: 2, z0: 1, x1: -1, y1: 3, z1: 3, color: "pepperoni" },
          { op: "box", x0: 1, y0: 2, z0: -3, x1: 3, y1: 3, z1: -1, color: "pepperoni" },
        ],
      },
    ],
  });

  // 5. Bloxisland Fire Station (Red brick firehouse with twin roll-up bays & bell tower)
  const fireStationBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Fire Station",
    description: "Brick firehouse with twin engine bays, brass bell tower, and emergency siren.",
    category: "building",
    scaleClass: "large",
    palette: {
      redBrick: "#c63932",
      brickDark: "#962822",
      white: "#f5f7fa",
      trim: "#d8dee8",
      garage: "#e8edf5",
      slate: "#343b48",
      gold: "#f7c93b",
      glass: "#9ad9f7",
      sirenRed: "#ff3838",
      door: "#252932",
    },
    ops: [
      // Main 2-story firehouse block
      { op: "hollowBox", x0: -10, y0: 0, z0: -7, x1: 10, y1: 14, z1: 6, wall: 1, color: "redBrick", trim: "white" },
      { op: "box", x0: -11, y0: 13, z0: -8, x1: 11, y1: 15, z1: 7, color: "white" },
      { op: "box", x0: -11, y0: 15, z0: -8, x1: 11, y1: 16, z1: 7, color: "slate" },
      // Twin roll-up engine garage doors on front
      { op: "box", x0: -8, y0: 0, z0: 5, x1: -2, y1: 7, z1: 6, color: "garage" },
      { op: "box", x0: 2, y0: 0, z0: 5, x1: 8, y1: 7, z1: 6, color: "garage" },
      { op: "box", x0: -8, y0: 5, z0: 5, x1: -2, y1: 6, z1: 6, color: "glass", emit: 0.8 },
      { op: "box", x0: 2, y0: 5, z0: 5, x1: 8, y1: 6, z1: 6, color: "glass", emit: 0.8 },
      // Center entry door + upper barracks windows
      { op: "box", x0: -1, y0: 0, z0: 5, x1: 1, y1: 5, z1: 6, color: "door" },
      { op: "box", x0: 4, y0: 9, z0: 5, x1: 8, y1: 12, z1: 6, color: "glass", emit: 0.85, mirrorX: true },
      { op: "box", x0: -2, y0: 9, z0: 5, x1: 2, y1: 12, z1: 6, color: "gold", emit: 0.55 },
      // Corner hose & bell tower on back-left
      { op: "hollowBox", x0: -10, y0: 15, z0: -7, x1: -4, y1: 25, z1: -1, wall: 1, color: "redBrick", trim: "white" },
      { op: "clear", x0: -9, y0: 20, z0: -7, x1: -5, y1: 24, z1: -1 },
      { op: "clear", x0: -10, y0: 20, z0: -6, x1: -4, y1: 24, z1: -2 },
      { op: "roofPyramid", x0: -11, yBase: 25, z0: -8, x1: -3, z1: 0, color: "slate", trim: "gold" },
      // Detail remodel: front roof dormers flanking the bell tower zone
      { op: "box", x0: -9, y0: 16, z0: 3, x1: -6, y1: 19, z1: 7, color: "white" },
      { op: "box", x0: -8, y0: 17, z0: 7, x1: -7, y1: 18, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: -10, yBase: 19, z0: 2, x1: -5, z1: 8, color: "slate", trim: "white" },
      { op: "box", x0: 6, y0: 16, z0: 3, x1: 9, y1: 19, z1: 7, color: "white" },
      { op: "box", x0: 7, y0: 17, z0: 7, x1: 8, y1: 18, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: 5, yBase: 19, z0: 2, x1: 10, z1: 8, color: "slate", trim: "white" },
      // Back-right chimney + cap
      { op: "box", x0: 8, y0: 16, z0: -5, x1: 10, y1: 20, z1: -3, color: "brickDark" },
      { op: "box", x0: 7, y0: 20, z0: -6, x1: 11, y1: 21, z1: -2, color: "slate" },
      // Signage band + gold stripe above the centre entry
      { op: "box", x0: -4, y0: 7, z0: 6, x1: 4, y1: 8, z1: 7, color: "redBrick" },
      { op: "box", x0: -4, y0: 6, z0: 6, x1: 4, y1: 7, z1: 7, color: "gold", emit: 0.5 },
      // Upper window shutters + garage door mullions
      { op: "box", x0: 3, y0: 9, z0: 6, x1: 4, y1: 12, z1: 7, color: "slate", mirrorX: true },
      { op: "box", x0: 9, y0: 9, z0: 6, x1: 10, y1: 12, z1: 7, color: "slate", mirrorX: true },
      { op: "box", x0: -6, y0: 0, z0: 6, x1: -5, y1: 7, z1: 6, color: "slate", mirrorX: true },
      // Fascia corner caps
      { op: "box", x0: -11, y0: 15, z0: 6, x1: -10, y1: 16, z1: 7, color: "gold", emit: 0.4, mirrorX: true },
    ],
    parts: [
      {
        name: "fire-bell",
        kind: "swingZ",
        speed: 2.2,
        amp: 0.4,
        pivot: [-7, 23, -4],
        ops: [{ op: "cone", cx: 0, y0: -3, y1: 0, cz: 0, rBottom: 1.4, rTop: 0.5, color: "gold", emit: 0.5 }],
      },
      {
        name: "fire-beacon",
        kind: "spinY",
        speed: 4.0,
        pivot: [0, 16.5, 5],
        ops: [{ op: "box", x0: -1, y0: 0, z0: -1, x1: 1, y1: 2, z1: 1, color: "sirenRed", emit: 1.7 }],
      },
    ],
  });

  // 6. BloxMart 24/7 Grocery & Convenience Store
  const bloxMartBlueprint = normalizeAndGroundBlueprint({
    name: "BloxMart 24/7 Store",
    description: "Neighborhood 24/7 grocery and convenience store with bright teal signage and glass storefront.",
    category: "building",
    scaleClass: "large",
    palette: {
      wall: "#f2f5f9",
      wallShade: "#d4dce8",
      teal: "#00a896",
      blue: "#00a2ff",
      yellow: "#ffd23f",
      orange: "#ff7b29",
      glass: "#b0ebff",
      warmGlass: "#fff2bd",
      slate: "#374151",
    },
    ops: [
      { op: "hollowBox", x0: -10, y0: 0, z0: -7, x1: 10, y1: 10, z1: 6, wall: 1, color: "wall", trim: "wallShade" },
      // Bold Brookhaven/Bloxburg supermarket fascia
      { op: "box", x0: -11, y0: 9, z0: -8, x1: 11, y1: 12, z1: 7, color: "teal" },
      { op: "box", x0: -11, y0: 12, z0: -8, x1: 11, y1: 13, z1: 7, color: "yellow", emit: 0.7 },
      // Raised central entrance marquee sign
      { op: "box", x0: -6, y0: 12, z0: 4, x1: 6, y1: 16, z1: 7, color: "blue" },
      { op: "box", x0: -5, y0: 13, z0: 6, x1: 5, y1: 15, z1: 8, color: "yellow", emit: 1.15 },
      // Wide glowing supermarket windows & automatic glass sliding doors
      { op: "box", x0: -3, y0: 0, z0: 5, x1: 3, y1: 6, z1: 6, color: "glass", emit: 0.9 },
      { op: "box", x0: 4, y0: 2, z0: 5, x1: 9, y1: 7, z1: 6, color: "warmGlass", emit: 1.0, mirrorX: true },
      // Entrance canopy
      { op: "box", x0: -8, y0: 7, z0: 6, x1: 8, y1: 8, z1: 9, color: "orange" },
      // Shopping cart bay on side
      { op: "box", x0: -9, y0: 0, z0: 6, x1: -6, y1: 2, z1: 8, color: "slate" },
      // Detail remodel: front roof dormers with pyramid caps
      { op: "box", x0: -10, y0: 13, z0: 4, x1: -7, y1: 16, z1: 7, color: "wall" },
      { op: "box", x0: -9, y0: 14, z0: 7, x1: -8, y1: 15, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: -11, yBase: 16, z0: 3, x1: -6, z1: 8, color: "teal", trim: "white" },
      { op: "box", x0: 7, y0: 13, z0: 4, x1: 10, y1: 16, z1: 7, color: "wall" },
      { op: "box", x0: 8, y0: 14, z0: 7, x1: 9, y1: 15, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: 6, yBase: 16, z0: 3, x1: 11, z1: 8, color: "teal", trim: "white" },
      // Vent stack on the back roof corner + cap
      { op: "box", x0: 8, y0: 13, z0: -5, x1: 10, y1: 17, z1: -3, color: "slate" },
      { op: "box", x0: 7, y0: 17, z0: -6, x1: 11, y1: 18, z1: -2, color: "teal" },
      // Side windows with teal shutters (both flanks)
      { op: "box", x0: 10, y0: 4, z0: 0, x1: 11, y1: 7, z1: 3, color: "warmGlass", emit: 0.8 },
      { op: "box", x0: -11, y0: 4, z0: 0, x1: -10, y1: 7, z1: 3, color: "warmGlass", emit: 0.8 },
      { op: "box", x0: 10, y0: 4, z0: -1, x1: 11, y1: 7, z1: 0, color: "teal" },
      { op: "box", x0: 10, y0: 4, z0: 3, x1: 11, y1: 7, z1: 4, color: "teal" },
      { op: "box", x0: -11, y0: 4, z0: -1, x1: -10, y1: 7, z1: 0, color: "teal" },
      { op: "box", x0: -11, y0: 4, z0: 3, x1: -10, y1: 7, z1: 4, color: "teal" },
      // Entrance canopy edge lights
      { op: "box", x0: -7, y0: 6, z0: 8, x1: -6, y1: 7, z1: 9, color: "yellow", emit: 1.1, mirrorX: true },
      { op: "box", x0: -1, y0: 6, z0: 8, x1: 1, y1: 7, z1: 9, color: "yellow", emit: 1.1 },
      // Fascia corner caps
      { op: "box", x0: -11, y0: 13, z0: 6, x1: -10, y1: 14, z1: 7, color: "yellow", emit: 0.4, mirrorX: true },
    ],
    parts: [
      {
        name: "mart-sign-star",
        kind: "spinY",
        speed: 1.6,
        pivot: [0, 17.5, 6],
        ops: [
          { op: "box", x0: -2, y0: -1, z0: -1, x1: 2, y1: 1, z1: 1, color: "yellow", emit: 1.2 },
          { op: "box", x0: -1, y0: -2, z0: -1, x1: 1, y1: 2, z1: 1, color: "orange", emit: 1.0 },
        ],
      },
    ],
  });

  // 7. BloxBank Vault (Classic Roblox Roleplay Bank!)
  const bloxBankBlueprint = normalizeAndGroundBlueprint({
    name: "BloxBank Vault",
    description: "Marble town bank with grand columns, glowing emerald emblem, and vault doors.",
    category: "building",
    scaleClass: "medium",
    palette: {
      marble: "#eef1f5",
      stone: "#c5cdd9",
      slate: "#2f3745",
      emerald: "#19b86b",
      gold: "#f5c542",
      glass: "#a2dff7",
      door: "#20252e",
    },
    ops: [
      { op: "hollowBox", x0: -8, y0: 0, z0: -6, x1: 8, y1: 12, z1: 5, wall: 1, color: "marble", trim: "stone" },
      { op: "box", x0: -9, y0: 11, z0: -7, x1: 9, y1: 13, z1: 7, color: "stone" },
      { op: "box", x0: -9, y0: 13, z0: -7, x1: 9, y1: 14, z1: 7, color: "slate" },
      // Classical front columns
      { op: "pillars", x0: -7, y0: 0, z0: 5, x1: 7, y1: 11, z1: 7, color: "marble" },
      { op: "box", x0: -3, y0: 0, z0: 5, x1: -2, y1: 11, z1: 7, color: "marble", mirrorX: true },
      // Vault entry + glowing emerald $ marquee
      { op: "box", x0: -2, y0: 0, z0: 4, x1: 2, y1: 6, z1: 5, color: "door" },
      { op: "box", x0: 4, y0: 3, z0: 4, x1: 7, y1: 8, z1: 5, color: "glass", emit: 0.75, mirrorX: true },
      { op: "box", x0: -4, y0: 14, z0: 4, x1: 4, y1: 17, z1: 6, color: "slate" },
      { op: "box", x0: -3, y0: 15, z0: 5, x1: 3, y1: 16, z1: 7, color: "emerald", emit: 1.4 },
      // Detail remodel: front roof dormers flanking the marquee
      { op: "box", x0: -7, y0: 14, z0: 4, x1: -4, y1: 17, z1: 7, color: "marble" },
      { op: "box", x0: -6, y0: 15, z0: 7, x1: -5, y1: 16, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: -8, yBase: 17, z0: 3, x1: -3, z1: 8, color: "slate", trim: "stone" },
      { op: "box", x0: 4, y0: 14, z0: 4, x1: 7, y1: 17, z1: 7, color: "marble" },
      { op: "box", x0: 5, y0: 15, z0: 7, x1: 6, y1: 16, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: 3, yBase: 17, z0: 3, x1: 8, z1: 8, color: "slate", trim: "stone" },
      // Back-right chimney + cap
      { op: "box", x0: 6, y0: 14, z0: -6, x1: 8, y1: 18, z1: -4, color: "stone" },
      { op: "box", x0: 5, y0: 18, z0: -7, x1: 9, y1: 19, z1: -3, color: "slate" },
      // Gold signage stripe below the emerald marquee
      { op: "box", x0: -4, y0: 13, z0: 6, x1: 4, y1: 14, z1: 7, color: "gold", emit: 0.7 },
      // Window shutters flanking the glass bays
      { op: "box", x0: 3, y0: 3, z0: 6, x1: 4, y1: 8, z1: 7, color: "slate", mirrorX: true },
      { op: "box", x0: 7, y0: 3, z0: 6, x1: 8, y1: 8, z1: 7, color: "slate", mirrorX: true },
      // Slab corner caps
      { op: "box", x0: -9, y0: 13, z0: 6, x1: -8, y1: 14, z1: 7, color: "gold", emit: 0.4, mirrorX: true },
    ],
    parts: [
      {
        name: "bank-gold-coin",
        kind: "spinY",
        speed: 1.4,
        pivot: [0, 19, 5],
        ops: [
          { op: "cylinder", axis: "z", cx: 0, cy: 0, z0: -1, z1: 1, radius: 2.2, color: "gold", emit: 0.9 },
        ],
      },
    ],
  });

  // 8. Bloxisland High School
  const schoolBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland High School",
    description: "Town schoolhouse with bright brick classrooms, blue entryway, and rooftop clock.",
    category: "building",
    scaleClass: "large",
    palette: {
      tanBrick: "#e6c38a",
      brickShade: "#c9a36b",
      schoolBlue: "#2667cc",
      white: "#f7f9fc",
      slate: "#384152",
      glass: "#a2dff7",
      warmGlass: "#ffecad",
      gold: "#ffd23f",
      door: "#252b36",
    },
    ops: [
      { op: "hollowBox", x0: -11, y0: 0, z0: -7, x1: 11, y1: 13, z1: 6, wall: 1, color: "tanBrick", trim: "white" },
      { op: "box", x0: -12, y0: 12, z0: -8, x1: 12, y1: 14, z1: 7, color: "schoolBlue" },
      // Central entrance pavilion + gable
      { op: "box", x0: -5, y0: 0, z0: 5, x1: 5, y1: 15, z1: 8, color: "white" },
      { op: "roofGable", x0: -6, yBase: 15, z0: 4, x1: 6, z1: 9, rise: 4, axis: "z", color: "schoolBlue", trim: "white" },
      { op: "box", x0: -2, y0: 0, z0: 7, x1: 2, y1: 6, z1: 8, color: "door" },
      { op: "cylinder", axis: "z", cx: 0, cy: 11, z0: 7, z1: 9, radius: 2.2, color: "warmGlass", emit: 1.05 },
      // Two rows of bright classroom windows
      { op: "box", x0: 6, y0: 2, z0: 5, x1: 10, y1: 5, z1: 6, color: "glass", emit: 0.7, mirrorX: true },
      { op: "box", x0: 6, y0: 7, z0: 5, x1: 10, y1: 10, z1: 6, color: "warmGlass", emit: 0.85, mirrorX: true },
      // Rooftop flagpole
      { op: "box", x0: 0, y0: 19, z0: 6, x1: 1, y1: 25, z1: 7, color: "white" },
      // Detail remodel: front roof dormers with pyramid caps
      { op: "box", x0: -10, y0: 14, z0: 4, x1: -7, y1: 17, z1: 7, color: "tanBrick" },
      { op: "box", x0: -9, y0: 15, z0: 7, x1: -8, y1: 16, z1: 7, color: "glass", emit: 0.7, mirrorX: true },
      { op: "roofPyramid", x0: -11, yBase: 17, z0: 3, x1: -6, z1: 8, color: "schoolBlue", trim: "white" },
      { op: "box", x0: 7, y0: 14, z0: 4, x1: 10, y1: 17, z1: 7, color: "tanBrick" },
      { op: "box", x0: 8, y0: 15, z0: 7, x1: 9, y1: 16, z1: 7, color: "glass", emit: 0.7 },
      { op: "roofPyramid", x0: 6, yBase: 17, z0: 3, x1: 11, z1: 8, color: "schoolBlue", trim: "white" },
      // Back-corner chimney + cap
      { op: "box", x0: -10, y0: 14, z0: -6, x1: -8, y1: 18, z1: -4, color: "brickShade" },
      { op: "box", x0: -11, y0: 18, z0: -7, x1: -7, y1: 19, z1: -3, color: "slate" },
      // Glowing sign band below the round window + gold stripe
      { op: "box", x0: -4, y0: 7, z0: 8, x1: 4, y1: 8, z1: 9, color: "schoolBlue" },
      { op: "box", x0: -4, y0: 8, z0: 8, x1: 4, y1: 9, z1: 9, color: "gold", emit: 0.5 },
      // Lower window shutters (mirrored pair)
      { op: "box", x0: 5, y0: 2, z0: 6, x1: 6, y1: 5, z1: 7, color: "schoolBlue", mirrorX: true },
      { op: "box", x0: 10, y0: 2, z0: 6, x1: 11, y1: 5, z1: 7, color: "schoolBlue", mirrorX: true },
      // Fascia corner caps
      { op: "box", x0: -12, y0: 14, z0: 6, x1: -11, y1: 15, z1: 7, color: "gold", emit: 0.4, mirrorX: true },
    ],
    parts: [
      {
        name: "school-flag",
        kind: "swingY",
        speed: 2.4,
        amp: 0.28,
        pivot: [1, 23, 6.5],
        ops: [
          { op: "box", x0: 0, y0: -1, z0: 0, x1: 4, y1: 2, z1: 1, color: "gold", emit: 0.45 },
        ],
      },
    ],
  });

  // 9. BloxArcade Game Center (Interactive + Enterable!)
  const arcadeBlueprint = normalizeAndGroundBlueprint({
    name: "BloxArcade Game Center",
    description: "Neon voxel arcade hall packed with cabinets, bright marquee signage, and town games.",
    category: "building",
    scaleClass: "medium",
    palette: {
      navy: "#262b40",
      indigo: "#3c4366",
      neonPink: "#ff4db8",
      neonCyan: "#38f0ff",
      neonYellow: "#ffe44d",
      glass: "#8aeaff",
      door: "#1a1d2b",
    },
    ops: [
      { op: "hollowBox", x0: -8, y0: 0, z0: -6, x1: 8, y1: 11, z1: 6, wall: 1, color: "navy", trim: "indigo" },
      { op: "box", x0: -9, y0: 10, z0: -7, x1: 9, y1: 12, z1: 7, color: "neonPink", emit: 1.25 },
      { op: "box", x0: -9, y0: 12, z0: -7, x1: 9, y1: 13, z1: 7, color: "neonCyan", emit: 1.25 },
      { op: "box", x0: -2, y0: 0, z0: 5, x1: 2, y1: 6, z1: 6, color: "glass", emit: 1.0 },
      { op: "box", x0: 4, y0: 3, z0: 5, x1: 7, y1: 7, z1: 6, color: "neonYellow", emit: 1.1, mirrorX: true },
      // Giant rooftop voxel joystick + buttons
      { op: "box", x0: -5, y0: 13, z0: -2, x1: 5, y1: 15, z1: 4, color: "indigo" },
      { op: "box", x0: 2, y0: 15, z0: 0, x1: 4, y1: 16, z1: 2, color: "neonPink", emit: 1.2 },
      // Detail remodel: front corner dormers with pyramid caps + glowing windows
      { op: "box", x0: -9, y0: 13, z0: 3, x1: -6, y1: 16, z1: 7, color: "indigo" },
      { op: "box", x0: -8, y0: 14, z0: 7, x1: -7, y1: 15, z1: 7, color: "glass", emit: 0.9 },
      { op: "roofPyramid", x0: -10, yBase: 16, z0: 2, x1: -5, z1: 8, color: "neonPink", trim: "neonCyan" },
      { op: "box", x0: 6, y0: 13, z0: 3, x1: 9, y1: 16, z1: 7, color: "indigo" },
      { op: "box", x0: 7, y0: 14, z0: 7, x1: 8, y1: 15, z1: 7, color: "glass", emit: 0.9 },
      { op: "roofPyramid", x0: 5, yBase: 16, z0: 2, x1: 10, z1: 8, color: "neonPink", trim: "neonCyan" },
      // Back-right vent stack + cap
      { op: "box", x0: 6, y0: 13, z0: -5, x1: 8, y1: 17, z1: -3, color: "navy" },
      { op: "box", x0: 5, y0: 17, z0: -6, x1: 9, y1: 18, z1: -2, color: "neonCyan", emit: 0.8 },
      // Sign band + gold stripe above the glass doors
      { op: "box", x0: -4, y0: 7, z0: 6, x1: 4, y1: 8, z1: 7, color: "neonPink", emit: 1.0 },
      { op: "box", x0: -4, y0: 6, z0: 6, x1: 4, y1: 7, z1: 7, color: "neonYellow", emit: 0.9 },
      // Side windows with neon shutters (both flanks)
      { op: "box", x0: 8, y0: 4, z0: 0, x1: 9, y1: 7, z1: 3, color: "glass", emit: 0.9 },
      { op: "box", x0: -9, y0: 4, z0: 0, x1: -8, y1: 7, z1: 3, color: "glass", emit: 0.9 },
      { op: "box", x0: 8, y0: 4, z0: -1, x1: 9, y1: 7, z1: 0, color: "neonCyan", emit: 0.7 },
      { op: "box", x0: 8, y0: 4, z0: 3, x1: 9, y1: 7, z1: 4, color: "neonCyan", emit: 0.7 },
      { op: "box", x0: -9, y0: 4, z0: -1, x1: -8, y1: 7, z1: 0, color: "neonCyan", emit: 0.7 },
      { op: "box", x0: -9, y0: 4, z0: 3, x1: -8, y1: 7, z1: 4, color: "neonCyan", emit: 0.7 },
      // Fascia corner caps
      { op: "box", x0: -9, y0: 13, z0: 6, x1: -8, y1: 14, z1: 7, color: "neonYellow", emit: 0.8, mirrorX: true },
    ],
    parts: [
      {
        name: "arcade-joystick",
        kind: "swingZ",
        speed: 2.0,
        amp: 0.35,
        pivot: [-2, 15, 1],
        ops: [
          { op: "box", x0: 0, y0: 0, z0: 0, x1: 1, y1: 4, z1: 1, color: "neonCyan" },
          { op: "sphere", cx: 0.5, cy: 5, cz: 0.5, rx: 1.6, ry: 1.6, rz: 1.6, color: "neonPink", emit: 1.25 },
        ],
      },
    ],
  });

  // 10. Classic Happy Home in Robloxia (Iconic 2008 yellow walls + pitched red brick roof!)
  const happyHomeBlueprint = normalizeAndGroundBlueprint({
    name: "Classic Happy Home",
    description: "Nostalgic Robloxia starter house with bright yellow walls, pitched red roof, and chimney.",
    category: "building",
    scaleClass: "medium",
    palette: {
      yellow: "#f7d147",
      yellowShade: "#deb428",
      redRoof: "#d93829",
      redDark: "#a82419",
      white: "#fafcff",
      brown: "#7a4d2b",
      glass: "#9ce2ff",
      warmGlass: "#ffecad",
      brick: "#b84b39",
      grass: "#4ea64b",
    },
    ops: [
      // Classic blocky yellow house body
      { op: "hollowBox", x0: -7, y0: 0, z0: -6, x1: 7, y1: 10, z1: 6, wall: 1, color: "yellow", trim: "yellowShade" },
      // Iconic pitched bright red Roblox roof
      { op: "roofGable", x0: -8, yBase: 10, z0: -7, x1: 8, z1: 7, rise: 6, axis: "x", color: "redRoof", trim: "redDark" },
      // Brick chimney
      { op: "box", x0: 4, y0: 11, z0: -4, x1: 6, y1: 18, z1: -2, color: "brick" },
      // Classic brown front door + white-framed glowing windows
      { op: "box", x0: -2, y0: 0, z0: 5, x1: 2, y1: 6, z1: 6, color: "brown" },
      { op: "box", x0: 3, y0: 3, z0: 5, x1: 6, y1: 7, z1: 6, color: "white", mirrorX: true },
      { op: "box", x0: 4, y0: 4, z0: 5, x1: 5, y1: 6, z1: 6, color: "warmGlass", emit: 0.95, mirrorX: true },
      // Little white picket porch fence
      { op: "box", x0: -7, y0: 0, z0: 7, x1: -3, y1: 3, z1: 8, color: "white", mirrorX: true },
      // Detail remodel: front-slope dormers with pyramid caps + glowing windows
      { op: "box", x0: -6, y0: 10, z0: 3, x1: -3, y1: 14, z1: 7, color: "yellow" },
      { op: "box", x0: -5, y0: 11, z0: 7, x1: -4, y1: 13, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: -7, yBase: 14, z0: 2, x1: -2, z1: 8, color: "redRoof", trim: "white" },
      { op: "box", x0: 3, y0: 10, z0: 3, x1: 6, y1: 14, z1: 7, color: "yellow" },
      { op: "box", x0: 4, y0: 11, z0: 7, x1: 5, y1: 13, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: 2, yBase: 14, z0: 2, x1: 7, z1: 8, color: "redRoof", trim: "white" },
      // Chimney cap slab (smoke puff part sits above it)
      { op: "box", x0: 3, y0: 18, z0: -5, x1: 7, y1: 19, z1: -1, color: "redDark" },
      // Door canopy with fascia trim + warm lights + sign board
      { op: "box", x0: -3, y0: 6, z0: 6, x1: 3, y1: 7, z1: 9, color: "redRoof" },
      { op: "box", x0: -3, y0: 5, z0: 8, x1: 3, y1: 6, z1: 9, color: "white" },
      { op: "box", x0: -3, y0: 5, z0: 9, x1: -2, y1: 6, z1: 10, color: "warmGlass", emit: 1.0, mirrorX: true },
      { op: "box", x0: -1, y0: 6, z0: 9, x1: 1, y1: 7, z1: 10, color: "white", emit: 0.3 },
      // Window shutters flanking the front windows
      { op: "box", x0: 2, y0: 3, z0: 6, x1: 3, y1: 7, z1: 7, color: "redDark", mirrorX: true },
      { op: "box", x0: 6, y0: 3, z0: 6, x1: 7, y1: 7, z1: 7, color: "redDark", mirrorX: true },
      // Side windows with white frames (both flanks)
      { op: "box", x0: -8, y0: 3, z0: -2, x1: -7, y1: 8, z1: 3, color: "white", mirrorX: true },
      { op: "box", x0: -9, y0: 4, z0: -1, x1: -8, y1: 7, z1: 2, color: "warmGlass", emit: 0.9, mirrorX: true },
      // Eave corner caps
      { op: "box", x0: -8, y0: 10, z0: 6, x1: -7, y1: 11, z1: 7, color: "redDark", mirrorX: true },
    ],
    parts: [
      {
        name: "chimney-puff",
        kind: "bob",
        speed: 1.8,
        amp: 0.35,
        pivot: [5, 19.5, -3],
        ops: [{ op: "sphere", cx: 0, cy: 0, cz: 0, rx: 1.4, ry: 1.2, rz: 1.4, color: "white" }],
      },
    ],
  });

  // 11. Modern Brookhaven Villa (Sleek white stucco, charcoal accents, balcony & backyard pool!)
  const modernVillaBlueprint = normalizeAndGroundBlueprint({
    name: "Modern Brookhaven Villa",
    description: "Sleek modern suburban home with floor-to-ceiling cyan glass, upper balcony, and pool.",
    category: "building",
    scaleClass: "large",
    palette: {
      white: "#f8fafc",
      charcoal: "#2b313d",
      wood: "#b87e4b",
      glass: "#8ee3ff",
      warmGlow: "#ffea99",
      poolWater: "#2ac5f0",
      leaf: "#49ad47",
    },
    ops: [
      // Ground floor open-concept modern block
      { op: "hollowBox", x0: -10, y0: 0, z0: -6, x1: 8, y1: 8, z1: 6, wall: 1, color: "white", trim: "charcoal" },
      // Cantilevered second-floor master suite
      { op: "hollowBox", x0: -6, y0: 8, z0: -6, x1: 10, y1: 16, z1: 7, wall: 1, color: "charcoal", trim: "white" },
      { op: "box", x0: -7, y0: 16, z0: -7, x1: 11, y1: 17, z1: 8, color: "white" },
      // Warm wood accent soffit + front door
      { op: "box", x0: -4, y0: 0, z0: 5, x1: 0, y1: 6, z1: 6, color: "wood" },
      // Huge modern floor-to-ceiling glass walls
      { op: "box", x0: 1, y0: 1, z0: 5, x1: 7, y1: 7, z1: 6, color: "glass", emit: 0.9 },
      { op: "box", x0: -9, y0: 1, z0: 5, x1: -5, y1: 7, z1: 6, color: "warmGlow", emit: 0.95 },
      { op: "box", x0: -4, y0: 9, z0: 6, x1: 8, y1: 15, z1: 7, color: "glass", emit: 0.85 },
      // Rooftop terrace railing on left wing
      { op: "box", x0: -10, y0: 8, z0: -6, x1: -6, y1: 10, z1: 6, color: "glass" },
      // Flush sparkling blue side pool
      { op: "box", x0: 8, y0: 0, z0: -4, x1: 12, y1: 1, z1: 5, color: "white" },
      { op: "box", x0: 9, y0: 0, z0: -3, x1: 11, y1: 2, z1: 4, color: "poolWater", emit: 0.55 },
      // Tidy modern shrubs
      { op: "box", x0: -10, y0: 0, z0: 6, x1: -6, y1: 2, z1: 8, color: "leaf" },
      // Detail remodel: roof terrace planters on the slab back corners
      { op: "box", x0: -6, y0: 17, z0: -6, x1: -3, y1: 19, z1: -3, color: "leaf" },
      { op: "box", x0: 7, y0: 17, z0: -6, x1: 10, y1: 19, z1: -3, color: "leaf" },
      // Roof vent stack + cap (back-right)
      { op: "box", x0: 8, y0: 17, z0: 4, x1: 10, y1: 20, z1: 6, color: "charcoal" },
      { op: "box", x0: 7, y0: 20, z0: 3, x1: 11, y1: 21, z1: 7, color: "white" },
      // Door canopy with charcoal fascia + warm edge lights + sign band
      { op: "box", x0: -5, y0: 6, z0: 6, x1: 1, y1: 7, z1: 9, color: "wood" },
      { op: "box", x0: -5, y0: 5, z0: 8, x1: 1, y1: 6, z1: 9, color: "charcoal" },
      { op: "box", x0: -5, y0: 5, z0: 9, x1: -4, y1: 6, z1: 10, color: "warmGlow", emit: 1.0 },
      { op: "box", x0: 0, y0: 5, z0: 9, x1: 1, y1: 6, z1: 10, color: "warmGlow", emit: 1.0 },
      { op: "box", x0: -4, y0: 7, z0: 6, x1: 0, y1: 8, z1: 7, color: "charcoal" },
      // Glass-wall mullions (upper + ground floor)
      { op: "box", x0: -1, y0: 9, z0: 7, x1: 0, y1: 15, z1: 8, color: "charcoal" },
      { op: "box", x0: 3, y0: 9, z0: 7, x1: 4, y1: 15, z1: 8, color: "charcoal" },
      { op: "box", x0: 3, y0: 1, z0: 6, x1: 4, y1: 7, z1: 7, color: "charcoal" },
      { op: "box", x0: -7, y0: 1, z0: 6, x1: -6, y1: 7, z1: 7, color: "charcoal" },
      // Terrace railing on top of the left-wing glass block
      { op: "box", x0: -10, y0: 10, z0: 5, x1: -6, y1: 11, z1: 6, color: "charcoal" },
      { op: "box", x0: -10, y0: 11, z0: 5, x1: -6, y1: 12, z1: 6, color: "white" },
      // Pool coping strips (front/back edges)
      { op: "box", x0: 8, y0: 2, z0: -4, x1: 12, y1: 3, z1: -3, color: "charcoal" },
      { op: "box", x0: 8, y0: 2, z0: 4, x1: 12, y1: 3, z1: 5, color: "charcoal" },
      // Upper side window (right flank)
      { op: "box", x0: 10, y0: 10, z0: -1, x1: 11, y1: 14, z1: 3, color: "warmGlow", emit: 0.9 },
      // Roof slab fascia corner caps
      { op: "box", x0: -7, y0: 16, z0: 7, x1: -6, y1: 17, z1: 8, color: "wood", emit: 0.4 },
      { op: "box", x0: 10, y0: 16, z0: 7, x1: 11, y1: 17, z1: 8, color: "wood", emit: 0.4 },
      // Door planters (charcoal bases + leaf tops)
      { op: "box", x0: -5, y0: 0, z0: 6, x1: -4, y1: 2, z1: 8, color: "charcoal" },
      { op: "box", x0: -5, y0: 2, z0: 6, x1: -4, y1: 3, z1: 8, color: "leaf" },
      { op: "box", x0: 0, y0: 0, z0: 6, x1: 1, y1: 2, z1: 8, color: "charcoal" },
      { op: "box", x0: 0, y0: 2, z0: 6, x1: 1, y1: 3, z1: 8, color: "leaf" },
    ],
    parts: [],
  });

  // 12. Pastel Brick Townhouse (Bloxburg aesthetic row house!)
  const townhouseBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxburg Pastel Townhouse",
    description: "Matching coastal-blue and coral brick townhouses with front stoops and balconies.",
    category: "building",
    scaleClass: "medium",
    palette: {
      skyBlue: "#6da9e4",
      coral: "#eb887a",
      white: "#fafcff",
      slate: "#3c4556",
      wood: "#8f5e36",
      glass: "#b3ebff",
      warmGlass: "#ffecad",
      leaf: "#54b852",
    },
    ops: [
      // Left sky-blue townhouse
      { op: "hollowBox", x0: -8, y0: 0, z0: -6, x1: 0, y1: 14, z1: 5, wall: 1, color: "skyBlue", trim: "white" },
      // Right coral townhouse
      { op: "hollowBox", x0: 0, y0: 0, z0: -6, x1: 8, y1: 13, z1: 5, wall: 1, color: "coral", trim: "white" },
      // Roof cornices
      { op: "box", x0: -9, y0: 14, z0: -7, x1: 1, y1: 15, z1: 6, color: "slate" },
      { op: "box", x0: 0, y0: 13, z0: -7, x1: 9, y1: 14, z1: 6, color: "slate" },
      // Twin front stoops & doors
      { op: "stairs", x0: -6, y0: 0, z0: 5, steps: 2, width: 3, dir: "+z", color: "white" },
      { op: "stairs", x0: 3, y0: 0, z0: 5, steps: 2, width: 3, dir: "+z", color: "white" },
      { op: "box", x0: -6, y0: 1, z0: 4, x1: -3, y1: 6, z1: 5, color: "wood" },
      { op: "box", x0: 3, y0: 1, z0: 4, x1: 6, y1: 6, z1: 5, color: "wood" },
      // Upper windows & balconies
      { op: "box", x0: -6, y0: 8, z0: 4, x1: -2, y1: 12, z1: 5, color: "warmGlass", emit: 0.9 },
      { op: "box", x0: 2, y0: 8, z0: 4, x1: 6, y1: 12, z1: 5, color: "glass", emit: 0.8 },
      { op: "box", x0: -7, y0: 7, z0: 5, x1: -1, y1: 9, z1: 7, color: "white" },
      { op: "box", x0: 1, y0: 7, z0: 5, x1: 7, y1: 9, z1: 7, color: "white" },
      // Detail remodel: cornice dormers on both units with glowing windows
      { op: "box", x0: -6, y0: 15, z0: 3, x1: -3, y1: 18, z1: 7, color: "skyBlue" },
      { op: "box", x0: -5, y0: 16, z0: 7, x1: -4, y1: 17, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: -7, yBase: 18, z0: 2, x1: -2, z1: 8, color: "slate", trim: "white" },
      { op: "box", x0: 3, y0: 14, z0: 3, x1: 6, y1: 17, z1: 7, color: "coral" },
      { op: "box", x0: 4, y0: 15, z0: 7, x1: 5, y1: 16, z1: 7, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: 2, yBase: 17, z0: 2, x1: 7, z1: 8, color: "slate", trim: "white" },
      // Back chimneys + caps on both units
      { op: "box", x0: -7, y0: 15, z0: -5, x1: -5, y1: 19, z1: -3, color: "skyBlue" },
      { op: "box", x0: -8, y0: 19, z0: -6, x1: -4, y1: 20, z1: -2, color: "white" },
      { op: "box", x0: 6, y0: 14, z0: -5, x1: 8, y1: 18, z1: -3, color: "coral" },
      { op: "box", x0: 5, y0: 18, z0: -6, x1: 9, y1: 19, z1: -2, color: "white" },
      // Stoop canopies with warm under-lights over both doors
      { op: "box", x0: -7, y0: 6, z0: 5, x1: -2, y1: 7, z1: 8, color: "slate" },
      { op: "box", x0: 2, y0: 6, z0: 5, x1: 7, y1: 7, z1: 8, color: "slate" },
      { op: "box", x0: -5, y0: 5, z0: 7, x1: -4, y1: 6, z1: 8, color: "warmGlass", emit: 1.0 },
      { op: "box", x0: 3, y0: 5, z0: 7, x1: 4, y1: 6, z1: 8, color: "warmGlass", emit: 1.0 },
      // Upper window shutters on both units
      { op: "box", x0: -7, y0: 8, z0: 5, x1: -6, y1: 12, z1: 6, color: "white" },
      { op: "box", x0: -1, y0: 8, z0: 5, x1: 0, y1: 12, z1: 6, color: "white" },
      { op: "box", x0: 1, y0: 8, z0: 5, x1: 2, y1: 12, z1: 6, color: "white" },
      { op: "box", x0: 6, y0: 8, z0: 5, x1: 7, y1: 12, z1: 6, color: "white" },
      // Balcony front railings
      { op: "box", x0: -7, y0: 9, z0: 6, x1: -1, y1: 10, z1: 7, color: "slate" },
      { op: "box", x0: 1, y0: 9, z0: 6, x1: 7, y1: 10, z1: 7, color: "slate" },
      // Cornice corner caps
      { op: "box", x0: -9, y0: 15, z0: 5, x1: -8, y1: 16, z1: 6, color: "white", emit: 0.3 },
      { op: "box", x0: 8, y0: 14, z0: 5, x1: 9, y1: 15, z1: 6, color: "white", emit: 0.3 },
    ],
    parts: [],
  });

  // 13. Sunny Suburb Family House
  const suburbHouseBlueprint = normalizeAndGroundBlueprint({
    name: "Sunny Suburb House",
    description: "Bright mint-green suburban family home with attached garage and pitched roof.",
    category: "building",
    scaleClass: "medium",
    palette: {
      mint: "#78c99a",
      mintDark: "#53a375",
      white: "#fafcff",
      roof: "#4a5366",
      garage: "#dce3ed",
      wood: "#8f5e36",
      warmGlass: "#ffecad",
    },
    ops: [
      { op: "hollowBox", x0: -8, y0: 0, z0: -6, x1: 8, y1: 9, z1: 5, wall: 1, color: "mint", trim: "white" },
      { op: "roofGable", x0: -9, yBase: 9, z0: -7, x1: 9, z1: 6, rise: 5, axis: "x", color: "roof", trim: "white" },
      { op: "box", x0: -6, y0: 0, z0: 4, x1: -1, y1: 6, z1: 5, color: "garage" },
      { op: "box", x0: 2, y0: 0, z0: 4, x1: 5, y1: 6, z1: 5, color: "wood" },
      { op: "box", x0: 5, y0: 3, z0: 4, x1: 7, y1: 6, z1: 5, color: "warmGlass", emit: 0.9 },
      { op: "box", x0: -5, y0: 10, z0: 5, x1: -2, y1: 12, z1: 6, color: "warmGlass", emit: 0.8 },
      // Detail remodel: front-slope dormers flanking the centre slope window
      { op: "box", x0: -8, y0: 9, z0: 3, x1: -5, y1: 13, z1: 6, color: "mint" },
      { op: "box", x0: -7, y0: 10, z0: 6, x1: -6, y1: 12, z1: 6, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: -9, yBase: 13, z0: 2, x1: -4, z1: 7, color: "roof", trim: "white" },
      { op: "box", x0: 3, y0: 9, z0: 3, x1: 6, y1: 13, z1: 6, color: "mint" },
      { op: "box", x0: 4, y0: 10, z0: 6, x1: 5, y1: 12, z1: 6, color: "warmGlass", emit: 0.9 },
      { op: "roofPyramid", x0: 2, yBase: 13, z0: 2, x1: 7, z1: 7, color: "roof", trim: "white" },
      // Back-slope chimney + cap
      { op: "box", x0: 5, y0: 10, z0: -5, x1: 7, y1: 16, z1: -2, color: "mintDark" },
      { op: "box", x0: 4, y0: 16, z0: -6, x1: 8, y1: 17, z1: -1, color: "white" },
      // Garage door slats
      { op: "box", x0: -6, y0: 1, z0: 5, x1: -1, y1: 2, z1: 6, color: "white" },
      { op: "box", x0: -6, y0: 3, z0: 5, x1: -1, y1: 4, z1: 6, color: "white" },
      // Porch canopy with warm lights + sign band over the wood door
      { op: "box", x0: 1, y0: 6, z0: 5, x1: 6, y1: 7, z1: 8, color: "white" },
      { op: "box", x0: 2, y0: 5, z0: 7, x1: 3, y1: 6, z1: 8, color: "warmGlass", emit: 1.0 },
      { op: "box", x0: 4, y0: 5, z0: 7, x1: 5, y1: 6, z1: 8, color: "warmGlass", emit: 1.0 },
      { op: "box", x0: 2, y0: 7, z0: 5, x1: 5, y1: 8, z1: 6, color: "mintDark" },
      // Window shutters flanking the front window
      { op: "box", x0: 4, y0: 3, z0: 5, x1: 5, y1: 6, z1: 6, color: "mintDark" },
      { op: "box", x0: 7, y0: 3, z0: 5, x1: 8, y1: 6, z1: 6, color: "mintDark" },
      // Side windows with white frames (both flanks)
      { op: "box", x0: -9, y0: 2, z0: -2, x1: -8, y1: 7, z1: 3, color: "white" },
      { op: "box", x0: -10, y0: 3, z0: -1, x1: -9, y1: 6, z1: 2, color: "warmGlass", emit: 0.9 },
      { op: "box", x0: 8, y0: 2, z0: -2, x1: 9, y1: 7, z1: 3, color: "white" },
      { op: "box", x0: 9, y0: 3, z0: -1, x1: 10, y1: 6, z1: 2, color: "warmGlass", emit: 0.9 },
      // Eave corner caps
      { op: "box", x0: -9, y0: 9, z0: 5, x1: -8, y1: 10, z1: 6, color: "white" },
      { op: "box", x0: 8, y0: 9, z0: 5, x1: 9, y1: 10, z1: 6, color: "white" },
    ],
    parts: [],
  });

  // 14. Classic Roblox Spawn Plaza & Fountain (Center of Town at 0,0!)
  const spawnPlazaBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Spawn Plaza",
    description: "Iconic town spawn pad and tiered fountain in the heart of Bloxisland Square.",
    category: "prop",
    scaleClass: "medium",
    palette: {
      spawnGray: "#a8b2bd",
      spawnDark: "#6a7380",
      spawnRing: "#ffffff",
      marble: "#eef2f7",
      water: "#33b8f5",
      waterFoam: "#c4f3ff",
      gold: "#ffd23f",
    },
    ops: [
      // Classic square Roblox SpawnLocation pad on +Z edge of fountain
      { op: "box", x0: -4, y0: 0, z0: 5, x1: 4, y1: 1, z1: 12, color: "spawnGray" },
      { op: "ring", axis: "y", cx: 0, y0: 1, y1: 2, cz: 8.5, outerR: 3.1, innerR: 2.0, color: "spawnRing", emit: 0.35 },
      { op: "box", x0: -1, y0: 1, z0: 7, x1: 1, y1: 2, z1: 10, color: "spawnDark" },
      // Tiered Town Square Fountain
      { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 2, cz: -2, radius: 6.2, color: "marble" },
      { op: "cylinder", axis: "y", cx: 0, y0: 1, y1: 2, cz: -2, radius: 5.0, color: "water", emit: 0.45 },
      { op: "cylinder", axis: "y", cx: 0, y0: 2, y1: 7, cz: -2, radius: 1.5, color: "marble" },
      { op: "cylinder", axis: "y", cx: 0, y0: 6, y1: 7, cz: -2, radius: 3.2, color: "marble" },
      { op: "cylinder", axis: "y", cx: 0, y0: 7, y1: 8, cz: -2, radius: 2.5, color: "waterFoam", emit: 0.6 },
      { op: "cylinder", axis: "y", cx: 0, y0: 7, y1: 11, cz: -2, radius: 0.9, color: "marble" },
    ],
    parts: [
      {
        name: "fountain-splash",
        kind: "bob",
        speed: 3.4,
        amp: 0.35,
        pivot: [0, 11.5, -2],
        ops: [
          { op: "sphere", cx: 0, cy: 0, cz: 0, rx: 1.8, ry: 1.4, rz: 1.8, color: "waterFoam", emit: 0.75 },
        ],
      },
      {
        name: "spawn-star",
        kind: "spinY",
        speed: 1.5,
        pivot: [0, 13.5, -2],
        ops: [
          { op: "box", x0: -1, y0: -1, z0: -1, x1: 1, y1: 1, z1: 1, color: "gold", emit: 1.1 },
        ],
      },
    ],
  });

  // 15. Mini Rainbow Obby Tower (Unmistakably Roblox!)
  const rainbowObbyBlueprint = normalizeAndGroundBlueprint({
    name: "Rainbow Obby Tower",
    description: "Classic colorful Roblox obstacle-course tower spiraling up to a spinning golden trophy.",
    category: "prop",
    scaleClass: "medium",
    palette: {
      base: "#dce3ed",
      red: "#ff4242",
      orange: "#ff922b",
      yellow: "#ffd43b",
      green: "#40c057",
      blue: "#228be6",
      purple: "#ae3ec9",
      gold: "#ffe066",
      pole: "#495057",
    },
    ops: [
      // Central support pillar + start pad
      { op: "box", x0: -4, y0: 0, z0: -4, x1: 4, y1: 1, z1: 4, color: "base" },
      { op: "box", x0: -1, y0: 1, z0: -1, x1: 1, y1: 21, z1: 1, color: "pole" },
      // Spiraling rainbow obby jump platforms
      { op: "box", x0: 1, y0: 3, z0: -2, x1: 6, y1: 4, z1: 2, color: "red", emit: 0.35 },
      { op: "box", x0: -2, y0: 6, z0: 1, x1: 2, y1: 7, z1: 6, color: "orange", emit: 0.35 },
      { op: "box", x0: -6, y0: 9, z0: -2, x1: -1, y1: 10, z1: 2, color: "yellow", emit: 0.35 },
      { op: "box", x0: -2, y0: 12, z0: -6, x1: 2, y1: 13, z1: -1, color: "green", emit: 0.35 },
      { op: "box", x0: 1, y0: 15, z0: -2, x1: 6, y1: 16, z1: 2, color: "blue", emit: 0.35 },
      { op: "box", x0: -2, y0: 18, z0: 1, x1: 2, y1: 19, z1: 6, color: "purple", emit: 0.35 },
      // Summit winner platform
      { op: "box", x0: -3, y0: 21, z0: -3, x1: 3, y1: 22, z1: 3, color: "gold", emit: 0.55 },
    ],
    parts: [
      {
        name: "obby-trophy",
        kind: "spinY",
        speed: 2.2,
        pivot: [0, 24, 0],
        ops: [
          { op: "box", x0: -2, y0: 0, z0: -1, x1: 2, y1: 3, z1: 1, color: "gold", emit: 1.3 },
          { op: "box", x0: -1, y0: -2, z0: -1, x1: 1, y1: 0, z1: 1, color: "gold", emit: 1.0 },
        ],
      },
    ],
  });

  // 16. Town Park Interactive Basketball Hoop
  const hoopBlueprint = normalizeAndGroundBlueprint({
    name: "Town Square Basketball Hoop",
    description: "Interactive neighborhood basketball hoop — step up and shoot hoops in the park!",
    category: "prop",
    scaleClass: "small",
    interaction: { kind: "basketball_hoop" },
    palette: {
      courtBlue: "#2b6cb0",
      lineWhite: "#ffffff",
      pole: "#2d3748",
      board: "#f7fafc",
      rim: "#ff5722",
      net: "#edf2f7",
    },
    ops: [
      { op: "box", x0: -5, y0: 0, z0: -4, x1: 5, y1: 1, z1: 6, color: "courtBlue" },
      { op: "box", x0: -4, y0: 0, z0: 0, x1: 4, y1: 1, z1: 1, color: "lineWhite" },
      { op: "box", x0: -1, y0: 1, z0: -3, x1: 1, y1: 15, z1: -2, color: "pole" },
      { op: "box", x0: -4, y0: 12, z0: -2, x1: 4, y1: 17, z1: -1, color: "board" },
      { op: "box", x0: -2, y0: 13, z0: -1, x1: 2, y1: 15, z1: 0, color: "rim" },
      { op: "ring", axis: "y", cx: 0, y0: 12, y1: 13, cz: 1, outerR: 1.8, innerR: 1.1, color: "rim" },
      { op: "cylinder", axis: "y", cx: 0, y0: 10, y1: 12, cz: 1, radius: 1.2, color: "net" },
    ],
    parts: [],
  });

  // 17. Bloxisland Skate Halfpipe (North Park)
  const skateParkBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Skate Park",
    description: "Open-air town skate halfpipe with bright graffiti accents and chrome coping rails.",
    category: "building",
    scaleClass: "medium",
    palette: {
      wood: "#d9a96c",
      deck: "#b8844b",
      blue: "#00a2ff",
      orange: "#ff7b29",
      chrome: "#dce3ed",
      rail: "#3b4252",
    },
    ops: [
      { op: "box", x0: -11, y0: 0, z0: -9, x1: 11, y1: 9, z1: 9, color: "wood" },
      { op: "cylinder", axis: "x", x0: -12, x1: 12, cy: 9, cz: 0, radius: 6.8, carve: true },
      { op: "box", x0: -11, y0: 8, z0: 6, x1: 11, y1: 9, z1: 9, color: "deck" },
      { op: "box", x0: -11, y0: 8, z0: -9, x1: 11, y1: 9, z1: -6, color: "deck" },
      { op: "box", x0: -11, y0: 9, z0: 6, x1: 11, y1: 10, z1: 7, color: "chrome" },
      { op: "box", x0: -11, y0: 9, z0: -7, x1: 11, y1: 10, z1: -6, color: "chrome" },
      { op: "box", x0: -11, y0: 2, z0: -9, x1: -10, y1: 7, z1: 9, color: "blue", mirrorX: true },
      { op: "box", x0: -11, y0: 9, z0: 8, x1: 11, y1: 11, z1: 9, color: "rail" },
      { op: "box", x0: -11, y0: 9, z0: -9, x1: 11, y1: 11, z1: -8, color: "rail" },
    ],
    parts: [],
  });

  // ─── VEHICLES DRIVING THE TOWN GRID ─────────────────────────────────────────

  // V1. Bloxisland School Bus
  const busBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland School Bus",
    description: "Classic yellow Roblox town school bus circling Downtown Square.",
    category: "vehicle",
    scaleClass: "medium",
    palette: {
      busYellow: "#f7c225",
      busShade: "#d9a216",
      roofWhite: "#fafcff",
      trimBlack: "#22252b",
      bumper: "#d6e0ea",
      glass: "#9fe3ff",
      tire: "#1f2127",
      stopRed: "#e53935",
      headlight: "#fff3b8",
      taillight: "#ff3b30",
      amber: "#ffb838",
    },
    ops: [
      { op: "box", x0: -6, y0: 2, z0: -13, x1: 6, y1: 5, z1: 13, color: "busShade" },
      { op: "roundedBox", x0: -6, y0: 4, z0: -13, x1: 6, y1: 12, z1: 9, radius: 1.5, color: "busYellow" },
      { op: "roundedBox", x0: -5, y0: 11, z0: -12, x1: 5, y1: 13, z1: 8, radius: 1.2, color: "roofWhite" },
      { op: "roundedBox", x0: -5, y0: 3, z0: 8, x1: 5, y1: 8, z1: 14, radius: 1.4, color: "busYellow" },
      { op: "box", x0: -4, y0: 4, z0: 13, x1: 4, y1: 7, z1: 14, color: "trimBlack" },
      { op: "box", x0: -6, y0: 2, z0: 13, x1: 6, y1: 3, z1: 15, color: "bumper" },
      { op: "box", x0: -6, y0: 2, z0: -14, x1: 6, y1: 3, z1: -13, color: "bumper" },
      { op: "box", x0: 6, y0: 6, z0: -13, x1: 7, y1: 7, z1: 8, color: "trimBlack", mirrorX: true },
      { op: "box", x0: -5, y0: 7, z0: 8, x1: 5, y1: 11, z1: 9, color: "glass" },
      { op: "box", x0: -6, y0: 7, z0: -10, x1: 6, y1: 10, z1: -8, color: "glass" },
      { op: "box", x0: -6, y0: 7, z0: -6, x1: 6, y1: 10, z1: -4, color: "glass" },
      { op: "box", x0: -6, y0: 7, z0: -2, x1: 6, y1: 10, z1: 0, color: "glass" },
      { op: "box", x0: -6, y0: 7, z0: 2, x1: 6, y1: 10, z1: 4, color: "glass" },
      { op: "box", x0: -6, y0: 7, z0: 5, x1: 6, y1: 10, z1: 7, color: "glass" },
      { op: "clear", x0: 4, y0: 0, z0: 6, x1: 8, y1: 6, z1: 13, mirrorX: true },
      { op: "clear", x0: 4, y0: 0, z0: -12, x1: 8, y1: 6, z1: -5, mirrorX: true },
      { op: "box", x0: -7, y0: 6, z0: 4, x1: -6, y1: 8, z1: 6, color: "stopRed" },
      { op: "box", x0: 4, y0: 4, z0: 13, x1: 5, y1: 6, z1: 14, color: "headlight", emit: 1.5, mirrorX: true },
      { op: "box", x0: 4, y0: 4, z0: -13, x1: 5, y1: 6, z1: -12, color: "taillight", emit: 1.3, mirrorX: true },
      { op: "box", x0: 3, y0: 12, z0: 7, x1: 4, y1: 13, z1: 8, color: "amber", emit: 1.2, mirrorX: true },
    ],
    parts: [
      {
        name: "front-axle",
        kind: "wheel",
        speed: 1.0,
        pivot: [0, 3, 9.5],
        ops: [
          { op: "cylinder", axis: "x", x0: 5, x1: 7, cy: 0, cz: 0, radius: 2.6, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 6, x1: 7, cy: 0, cz: 0, radius: 1.3, color: "bumper", mirrorX: true },
        ],
      },
      {
        name: "rear-axle",
        kind: "wheel",
        speed: 1.0,
        pivot: [0, 3, -8.5],
        ops: [
          { op: "cylinder", axis: "x", x0: 5, x1: 7, cy: 0, cz: 0, radius: 2.6, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 6, x1: 7, cy: 0, cz: 0, radius: 1.3, color: "bumper", mirrorX: true },
        ],
      },
    ],
  });

  // V2. Bloxisland Police Cruiser
  const policeCarBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Police Cruiser",
    description: "Black-and-white patrol cruiser keeping Bloxisland Avenue safe with glowing sirens.",
    category: "vehicle",
    scaleClass: "small",
    palette: {
      black: "#20242c",
      white: "#f8fafc",
      policeBlue: "#1d5fd6",
      glass: "#8cd4fa",
      bumper: "#cfd8e3",
      tire: "#1b1d22",
      sirenRed: "#ff3344",
      sirenBlue: "#268bff",
      headlight: "#fff4bd",
      taillight: "#ff3b30",
    },
    ops: [
      { op: "box", x0: -6, y0: 2, z0: -12, x1: 6, y1: 6, z1: 12, color: "black" },
      // Classic white police doors & roof
      { op: "box", x0: -6, y0: 3, z0: -4, x1: 6, y1: 6, z1: 5, color: "white" },
      { op: "box", x0: -5, y0: 6, z0: -6, x1: 5, y1: 10, z1: 5, color: "white" },
      // Front & rear windshields + side windows
      { op: "box", x0: -4, y0: 6, z0: 4, x1: 4, y1: 9, z1: 6, color: "glass" },
      { op: "box", x0: -4, y0: 6, z0: -7, x1: 4, y1: 9, z1: -5, color: "glass" },
      { op: "box", x0: -5, y0: 6, z0: -4, x1: 5, y1: 9, z1: 3, color: "glass" },
      // Push bar & bumpers
      { op: "box", x0: -4, y0: 2, z0: 12, x1: 4, y1: 5, z1: 13, color: "black" },
      { op: "box", x0: -6, y0: 2, z0: -13, x1: 6, y1: 3, z1: -12, color: "bumper" },
      // Wheel arches
      { op: "clear", x0: 4, y0: 0, z0: 5, x1: 7, y1: 5, z1: 11, mirrorX: true },
      { op: "clear", x0: 4, y0: 0, z0: -11, x1: 7, y1: 5, z1: -5, mirrorX: true },
      // Headlights & taillights
      { op: "box", x0: 3, y0: 4, z0: 11, x1: 5, y1: 5, z1: 12, color: "headlight", emit: 1.6, mirrorX: true },
      { op: "box", x0: 3, y0: 4, z0: -12, x1: 5, y1: 5, z1: -11, color: "taillight", emit: 1.4, mirrorX: true },
    ],
    parts: [
      {
        name: "police-lightbar",
        kind: "spinY",
        speed: 5.5,
        pivot: [0, 10.5, 0],
        ops: [
          { op: "box", x0: -3, y0: 0, z0: -1, x1: 0, y1: 1, z1: 1, color: "sirenRed", emit: 2.0 },
          { op: "box", x0: 0, y0: 0, z0: -1, x1: 3, y1: 1, z1: 1, color: "sirenBlue", emit: 2.0 },
        ],
      },
      {
        name: "front-axle",
        kind: "wheel",
        speed: 1.1,
        pivot: [0, 2.5, 8],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.3, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "bumper", mirrorX: true },
        ],
      },
      {
        name: "rear-axle",
        kind: "wheel",
        speed: 1.1,
        pivot: [0, 2.5, -8],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.3, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "bumper", mirrorX: true },
        ],
      },
    ],
  });

  // V3. Bloxburg Pizza Delivery Van
  const pizzaVanBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxburg Pizza Van",
    description: "Hot-and-fresh pizza delivery van cruising the Bloxisland suburb loop.",
    category: "vehicle",
    scaleClass: "small",
    palette: {
      red: "#e53935",
      cream: "#fff6e3",
      cheese: "#ffca3a",
      crust: "#d99242",
      glass: "#9fe3ff",
      bumper: "#dce3ed",
      tire: "#1f2127",
      headlight: "#fff3b8",
      taillight: "#ff3b30",
    },
    ops: [
      { op: "box", x0: -6, y0: 2, z0: -11, x1: 6, y1: 6, z1: 11, color: "red" },
      { op: "box", x0: -6, y0: 6, z0: -11, x1: 6, y1: 11, z1: 6, color: "cream" },
      { op: "box", x0: -5, y0: 6, z0: 5, x1: 5, y1: 10, z1: 9, color: "red" },
      { op: "box", x0: -4, y0: 7, z0: 8, x1: 4, y1: 10, z1: 9, color: "glass" },
      { op: "box", x0: -6, y0: 2, z0: 11, x1: 6, y1: 3, z1: 12, color: "bumper" },
      { op: "box", x0: -6, y0: 2, z0: -12, x1: 6, y1: 3, z1: -11, color: "bumper" },
      { op: "clear", x0: 4, y0: 0, z0: 5, x1: 7, y1: 5, z1: 10, mirrorX: true },
      { op: "clear", x0: 4, y0: 0, z0: -10, x1: 7, y1: 5, z1: -5, mirrorX: true },
      { op: "box", x0: 3, y0: 4, z0: 10, x1: 5, y1: 5, z1: 11, color: "headlight", emit: 1.4, mirrorX: true },
      { op: "box", x0: 3, y0: 4, z0: -11, x1: 5, y1: 5, z1: -10, color: "taillight", emit: 1.2, mirrorX: true },
    ],
    parts: [
      {
        name: "van-pizza-topper",
        kind: "spinY",
        speed: 2.2,
        pivot: [0, 12, -2],
        ops: [
          { op: "cylinder", axis: "y", cx: 0, y0: 0, y1: 1, cz: 0, radius: 3.2, color: "crust" },
          { op: "cylinder", axis: "y", cx: 0, y0: 1, y1: 2, cz: 0, radius: 2.5, color: "cheese", emit: 0.7 },
        ],
      },
      {
        name: "front-axle",
        kind: "wheel",
        speed: 1.05,
        pivot: [0, 2.5, 7.5],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.3, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "bumper", mirrorX: true },
        ],
      },
      {
        name: "rear-axle",
        kind: "wheel",
        speed: 1.05,
        pivot: [0, 2.5, -7.5],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.3, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "bumper", mirrorX: true },
        ],
      },
    ],
  });

  // V4. Bloxisland Fire Engine
  const fireTruckBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxisland Fire Engine",
    description: "Bright red fire truck with chrome roof ladder and flashing emergency lights.",
    category: "vehicle",
    scaleClass: "medium",
    palette: {
      red: "#e02f2b",
      white: "#fafcff",
      chrome: "#dce4ee",
      glass: "#9fe3ff",
      tire: "#1f2127",
      siren: "#ff3344",
      headlight: "#fff3b8",
    },
    ops: [
      { op: "box", x0: -6, y0: 2, z0: -13, x1: 6, y1: 10, z1: 12, color: "red" },
      { op: "box", x0: -6, y0: 5, z0: -13, x1: 6, y1: 6, z1: 12, color: "white" },
      { op: "box", x0: -5, y0: 6, z0: 11, x1: 5, y1: 9, z1: 12, color: "glass" },
      { op: "box", x0: -5, y0: 10, z0: -12, x1: 5, y1: 11, z1: 5, color: "chrome" },
      { op: "box", x0: -6, y0: 2, z0: 12, x1: 6, y1: 4, z1: 14, color: "chrome" },
      { op: "clear", x0: 4, y0: 0, z0: 5, x1: 7, y1: 6, z1: 11, mirrorX: true },
      { op: "clear", x0: 4, y0: 0, z0: -11, x1: 7, y1: 6, z1: -5, mirrorX: true },
      { op: "box", x0: 3, y0: 4, z0: 12, x1: 5, y1: 5, z1: 13, color: "headlight", emit: 1.5, mirrorX: true },
      { op: "box", x0: -4, y0: 10, z0: 9, x1: 4, y1: 12, z1: 11, color: "siren", emit: 1.8 },
    ],
    parts: [
      {
        name: "front-axle",
        kind: "wheel",
        speed: 1.0,
        pivot: [0, 3, 8],
        ops: [
          { op: "cylinder", axis: "x", x0: 5, x1: 7, cy: 0, cz: 0, radius: 2.5, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 6, x1: 7, cy: 0, cz: 0, radius: 1.2, color: "chrome", mirrorX: true },
        ],
      },
      {
        name: "rear-axle",
        kind: "wheel",
        speed: 1.0,
        pivot: [0, 3, -8],
        ops: [
          { op: "cylinder", axis: "x", x0: 5, x1: 7, cy: 0, cz: 0, radius: 2.5, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 6, x1: 7, cy: 0, cz: 0, radius: 1.2, color: "chrome", mirrorX: true },
        ],
      },
    ],
  });

  // V5. Brookhaven Cyan Sports Car
  const sportsCarBlueprint = normalizeAndGroundBlueprint({
    name: "Brookhaven Cyan Cruiser",
    description: "Sleek bright-cyan Roblox sports car cruising the suburban ring road.",
    category: "vehicle",
    scaleClass: "small",
    palette: {
      cyan: "#00b4ff",
      cyanDark: "#0084c7",
      white: "#ffffff",
      glass: "#263242",
      tire: "#181a20",
      rim: "#e2e8f0",
      headlight: "#fff6cc",
      taillight: "#ff3344",
    },
    ops: [
      { op: "box", x0: -6, y0: 2, z0: -11, x1: 6, y1: 5, z1: 11, color: "cyan" },
      { op: "box", x0: -1, y0: 5, z0: -11, x1: 1, y1: 6, z1: 11, color: "white" },
      { op: "box", x0: -5, y0: 5, z0: -5, x1: 5, y1: 8, z1: 4, color: "glass" },
      { op: "box", x0: -6, y0: 5, z0: -11, x1: 6, y1: 7, z1: -9, color: "cyanDark" },
      { op: "clear", x0: 4, y0: 0, z0: 4, x1: 7, y1: 5, z1: 10, mirrorX: true },
      { op: "clear", x0: 4, y0: 0, z0: -10, x1: 7, y1: 5, z1: -4, mirrorX: true },
      { op: "box", x0: 3, y0: 3, z0: 10, x1: 5, y1: 4, z1: 12, color: "headlight", emit: 1.6, mirrorX: true },
      { op: "box", x0: 3, y0: 3, z0: -12, x1: 5, y1: 4, z1: -10, color: "taillight", emit: 1.5, mirrorX: true },
    ],
    parts: [
      {
        name: "front-axle",
        kind: "wheel",
        speed: 1.25,
        pivot: [0, 2.3, 7],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.2, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "rim", mirrorX: true },
        ],
      },
      {
        name: "rear-axle",
        kind: "wheel",
        speed: 1.25,
        pivot: [0, 2.3, -7],
        ops: [
          { op: "cylinder", axis: "x", x0: 4, x1: 6, cy: 0, cz: 0, radius: 2.2, color: "tire", mirrorX: true },
          { op: "cylinder", axis: "x", x0: 5, x1: 6, cy: 0, cz: 0, radius: 1.1, color: "rim", mirrorX: true },
        ],
      },
    ],
  });

  // Town Mascot Pets (Bloxy Dog & Pond Duck)
  const puppyBlueprint = normalizeAndGroundBlueprint({
    name: "Bloxy the Town Pup",
    description: "Friendly blocky golden retriever trotting around Bloxisland Spawn Square.",
    category: "creature",
    scaleClass: "small",
    palette: {
      coat: "#f2b84b",
      coatLight: "#fad67a",
      coatDark: "#c98b2c",
      collarRed: "#e53935",
      brass: "#ffd23f",
      nose: "#20242c",
      eye: "#16181f",
    },
    ops: [
      { op: "box", x0: -3, y0: 4, z0: -5, x1: 3, y1: 9, z1: 4, color: "coat" },
      { op: "box", x0: -3, y0: 5, z0: 3, x1: 3, y1: 9, z1: 5, color: "collarRed" },
      { op: "box", x0: -1, y0: 4, z0: 5, x1: 1, y1: 6, z1: 6, color: "brass", emit: 0.5 },
      { op: "box", x0: -3, y0: 7, z0: 2, x1: 3, y1: 13, z1: 8, color: "coat" },
      { op: "box", x0: -2, y0: 7, z0: 7, x1: 2, y1: 10, z1: 10, color: "coatLight" },
      { op: "box", x0: -1, y0: 9, z0: 9, x1: 1, y1: 10, z1: 11, color: "nose" },
      { op: "box", x0: 3, y0: 8, z0: 3, x1: 4, y1: 12, z1: 6, color: "coatDark", mirrorX: true },
      { op: "voxels", list: [[2, 10, 8, "eye"]], mirrorX: true },
    ],
    parts: [
      {
        name: "front-left-leg",
        kind: "swingX",
        speed: 2.6,
        amp: 0.45,
        phase: 0,
        pivot: [2.2, 4, 2.5],
        ops: [{ op: "box", x0: -1, y0: -4, z0: -1, x1: 1, y1: 0, z1: 1, color: "coat" }],
      },
      {
        name: "front-right-leg",
        kind: "swingX",
        speed: 2.6,
        amp: 0.45,
        phase: 3.14,
        pivot: [-2.2, 4, 2.5],
        ops: [{ op: "box", x0: -1, y0: -4, z0: -1, x1: 1, y1: 0, z1: 1, color: "coat" }],
      },
      {
        name: "back-left-leg",
        kind: "swingX",
        speed: 2.6,
        amp: 0.45,
        phase: 3.14,
        pivot: [2.2, 4, -3.5],
        ops: [{ op: "box", x0: -1, y0: -4, z0: -1, x1: 1, y1: 0, z1: 1, color: "coatDark" }],
      },
      {
        name: "back-right-leg",
        kind: "swingX",
        speed: 2.6,
        amp: 0.45,
        phase: 0,
        pivot: [-2.2, 4, -3.5],
        ops: [{ op: "box", x0: -1, y0: -4, z0: -1, x1: 1, y1: 0, z1: 1, color: "coatDark" }],
      },
      {
        name: "wagging-tail",
        kind: "swingY",
        speed: 3.8,
        amp: 0.55,
        pivot: [0, 7.5, -5.5],
        ops: [{ op: "box", x0: -1, y0: 0, z0: -3, x1: 1, y1: 3, z1: 0, color: "coatLight" }],
      },
    ],
  });

  const duckBlueprint = normalizeAndGroundBlueprint({
    name: "Blocky Park Duck",
    description: "Classic yellow blocky rubber duck floating in Bloxisland Park Pond.",
    category: "watercraft",
    scaleClass: "small",
    palette: {
      yellow: "#ffda33",
      yellowShade: "#e6b800",
      bill: "#ff7b29",
      eye: "#16181f",
    },
    ops: [
      { op: "box", x0: -3, y0: 1, z0: -4, x1: 3, y1: 5, z1: 4, color: "yellow" },
      { op: "box", x0: -2, y0: 5, z0: 1, x1: 2, y1: 9, z1: 5, color: "yellow" },
      { op: "box", x0: -2, y0: 6, z0: 5, x1: 2, y1: 7, z1: 7, color: "bill" },
      { op: "voxels", list: [[2, 7, 4, "eye"]], mirrorX: true },
    ],
    parts: [
      {
        name: "left-wing",
        kind: "swingZ",
        speed: 1.8,
        amp: 0.16,
        pivot: [3.2, 3.5, 0],
        ops: [{ op: "box", x0: 0, y0: -1, z0: -2, x1: 1, y1: 1, z1: 2, color: "yellowShade" }],
      },
      {
        name: "right-wing",
        kind: "swingZ",
        speed: 1.8,
        amp: 0.16,
        phase: 3.14,
        pivot: [-3.2, 3.5, 0],
        ops: [{ op: "box", x0: -1, y0: -1, z0: -2, x1: 0, y1: 1, z1: 2, color: "yellowShade" }],
      },
    ],
  });

  // ─── ORTHOGONAL ROBLOX TOWN ROAD GRID ───────────────────────────────────────

  const mainLoopPoints: [number, number][] = [
    [-19, -22],
    [0, -22],
    [19, -22],
    [24, -17],
    [24, 0],
    [24, 17],
    [19, 22],
    [0, 22],
    [-19, 22],
    [-24, 17],
    [-24, 0],
    [-24, -17],
  ];

  const outerRingPoints: [number, number][] = [
    [-46, -54],
    [0, -54],
    [46, -54],
    [54, -46],
    [54, 0],
    [54, 46],
    [46, 54],
    [0, 54],
    [-46, 54],
    [-54, 46],
    [-54, 0],
    [-54, -46],
  ];

  const creations: WorldCreation[] = [
    // Central Square landmarks
    {
      id: "blox-spawn-plaza",
      name: spawnPlazaBlueprint.name,
      description: spawnPlazaBlueprint.description,
      category: "prop",
      scaleClass: "medium",
      x: 0,
      z: 0,
      yaw: 0,
      blueprint: spawnPlazaBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "spawn plaza",
        statusLine: "Bloxisland Spawn Plaza & Town Fountain",
      },
      integratedLevel: 2,
      createdAt: now - 400_000,
      isSeed: true,
    },
    {
      id: "blox-rainbow-obby",
      name: rainbowObbyBlueprint.name,
      description: rainbowObbyBlueprint.description,
      category: "prop",
      scaleClass: "medium",
      x: -11,
      z: -9,
      yaw: 0.4,
      blueprint: rainbowObbyBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: 0.4,
        activity: "rainbow obby",
        statusLine: "Classic colorful Roblox obby tower in Town Square",
      },
      integratedLevel: 2,
      createdAt: now - 395_000,
      isSeed: true,
    },
    {
      id: "blox-park-hoop",
      name: hoopBlueprint.name,
      description: hoopBlueprint.description,
      category: "prop",
      scaleClass: "small",
      x: 12,
      z: 9,
      yaw: -Math.PI * 0.75,
      blueprint: hoopBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI * 0.75,
        activity: "basketball hoop",
        statusLine: "Interactive basketball court in Bloxisland Square",
      },
      integratedLevel: 2,
      createdAt: now - 390_000,
      isSeed: true,
    },
    // North Civic Strip
    {
      id: "blox-town-hall",
      name: townHallBlueprint.name,
      description: townHallBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: 0,
      z: -36,
      yaw: 0,
      blueprint: townHallBlueprint,
      liveFeed: { kind: "time", place: "Bloxisland", timezone: "America/Los_Angeles" },
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "town hall",
        statusLine: "Bloxisland Town Hall & Civic Clocktower",
      },
      integratedLevel: 2,
      createdAt: now - 380_000,
      isSeed: true,
    },
    {
      id: "blox-police-station",
      name: policeBlueprint.name,
      description: policeBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: -24,
      z: -37,
      yaw: 0,
      blueprint: policeBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "police station",
        statusLine: "Bloxisland Police HQ — Dispatch & Patrol Garage",
      },
      integratedLevel: 2,
      createdAt: now - 370_000,
      isSeed: true,
    },
    {
      id: "blox-hospital",
      name: hospitalBlueprint.name,
      description: hospitalBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: 24,
      z: -37,
      yaw: 0,
      blueprint: hospitalBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "hospital",
        statusLine: "Bloxisland Medical Center — Emergency & Helipad",
      },
      integratedLevel: 2,
      createdAt: now - 360_000,
      isSeed: true,
    },
    // West Commercial & Services Strip
    {
      id: "blox-pizza-diner",
      name: pizzaDinerBlueprint.name,
      description: pizzaDinerBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: -38,
      z: -12,
      yaw: Math.PI / 2,
      blueprint: pizzaDinerBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI / 2,
        activity: "pizza diner",
        statusLine: "Bloxburg Pizza & Bloxy Burgers — Open 24/7",
      },
      integratedLevel: 2,
      createdAt: now - 350_000,
      isSeed: true,
    },
    {
      id: "blox-fire-station",
      name: fireStationBlueprint.name,
      description: fireStationBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: -38,
      z: 12,
      yaw: Math.PI / 2,
      blueprint: fireStationBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI / 2,
        activity: "fire station",
        statusLine: "Bloxisland Fire Department — Engine Bays 1 & 2",
      },
      integratedLevel: 2,
      createdAt: now - 340_000,
      isSeed: true,
    },
    // East Commercial Strip
    {
      id: "blox-mart",
      name: bloxMartBlueprint.name,
      description: bloxMartBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: 38,
      z: -12,
      yaw: -Math.PI / 2,
      blueprint: bloxMartBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 2,
        activity: "grocery store",
        statusLine: "BloxMart 24/7 Grocery & Town Convenience Store",
      },
      integratedLevel: 2,
      createdAt: now - 330_000,
      isSeed: true,
    },
    {
      id: "blox-bank",
      name: bloxBankBlueprint.name,
      description: bloxBankBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: 38,
      z: 12,
      yaw: -Math.PI / 2,
      blueprint: bloxBankBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 2,
        activity: "town bank",
        statusLine: "BloxBank Downtown Branch & Vault",
      },
      integratedLevel: 2,
      createdAt: now - 320_000,
      isSeed: true,
    },
    // South Strip (High School & Arcade)
    {
      id: "blox-high-school",
      name: schoolBlueprint.name,
      description: schoolBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: -18,
      z: 37,
      yaw: Math.PI,
      blueprint: schoolBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI,
        activity: "high school",
        statusLine: "Bloxisland High School — Main Campus",
      },
      integratedLevel: 2,
      createdAt: now - 310_000,
      isSeed: true,
    },
    {
      id: "blox-arcade",
      name: arcadeBlueprint.name,
      description: arcadeBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: 18,
      z: 36,
      yaw: Math.PI,
      blueprint: arcadeBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI,
        activity: "arcade",
        statusLine: "BloxArcade — Retro Cabinets & Hangout",
      },
      integratedLevel: 2,
      createdAt: now - 300_000,
      isSeed: true,
    },
    // Suburban Neighborhood Plots (around outer ring road)
    {
      id: "blox-happy-home",
      name: happyHomeBlueprint.name,
      description: happyHomeBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: -68,
      z: -16,
      yaw: Math.PI / 2,
      blueprint: happyHomeBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI / 2,
        activity: "classic house",
        statusLine: "Classic Happy Home in Robloxia — West Suburbs",
      },
      integratedLevel: 2,
      createdAt: now - 290_000,
      isSeed: true,
    },
    {
      id: "blox-townhouse",
      name: townhouseBlueprint.name,
      description: townhouseBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: -68,
      z: 16,
      yaw: Math.PI / 2,
      blueprint: townhouseBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: Math.PI / 2,
        activity: "townhouse",
        statusLine: "Bloxburg Pastel Townhouse Row — West Suburbs",
      },
      integratedLevel: 2,
      createdAt: now - 280_000,
      isSeed: true,
    },
    {
      id: "blox-modern-villa",
      name: modernVillaBlueprint.name,
      description: modernVillaBlueprint.description,
      category: "building",
      scaleClass: "large",
      x: 69,
      z: -16,
      yaw: -Math.PI / 2,
      blueprint: modernVillaBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 2,
        activity: "modern villa",
        statusLine: "Modern Brookhaven Villa — East Estates",
      },
      integratedLevel: 2,
      createdAt: now - 270_000,
      isSeed: true,
    },
    {
      id: "blox-suburb-house",
      name: suburbHouseBlueprint.name,
      description: suburbHouseBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: 68,
      z: 16,
      yaw: -Math.PI / 2,
      blueprint: suburbHouseBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: -Math.PI / 2,
        activity: "suburb house",
        statusLine: "Sunny Suburb House — East Estates",
      },
      integratedLevel: 2,
      createdAt: now - 260_000,
      isSeed: true,
    },
    {
      id: "blox-skate-park",
      name: skateParkBlueprint.name,
      description: skateParkBlueprint.description,
      category: "building",
      scaleClass: "medium",
      x: 0,
      z: -68,
      yaw: 0,
      blueprint: skateParkBlueprint,
      behavior: {
        type: "landmark",
        facingYaw: 0,
        activity: "skate park",
        statusLine: "Bloxisland Skate Park & Halfpipe — North Green",
      },
      integratedLevel: 2,
      createdAt: now - 255_000,
      isSeed: true,
    },
    // Vehicles
    {
      id: "blox-school-bus",
      name: busBlueprint.name,
      description: busBlueprint.description,
      category: "vehicle",
      scaleClass: "medium",
      x: 0,
      z: -22,
      yaw: Math.PI / 2,
      blueprint: busBlueprint,
      behavior: {
        type: "vehicle_route",
        speed: 6.4,
        waypoints: mainLoopPoints,
        stops: [
          { id: "stop-townhall", name: "Town Hall Stop", x: 0, z: -22, dwellSec: 2.2, nearCreationId: "blox-town-hall" },
          { id: "stop-bloxmart", name: "BloxMart Stop", x: 24, z: -8, dwellSec: 2.0, nearCreationId: "blox-mart" },
          { id: "stop-school", name: "High School Stop", x: -14, z: 22, dwellSec: 2.2, nearCreationId: "blox-high-school" },
          { id: "stop-pizza", name: "Pizza Diner Stop", x: -24, z: -8, dwellSec: 2.0, nearCreationId: "blox-pizza-diner" },
        ],
        statusLine: "Bloxisland School Bus circling Downtown Avenue",
      },
      integratedLevel: 2,
      createdAt: now - 240_000,
      isSeed: true,
    },
    {
      id: "blox-police-cruiser",
      name: policeCarBlueprint.name,
      description: policeCarBlueprint.description,
      category: "vehicle",
      scaleClass: "small",
      x: 0,
      z: 22,
      yaw: -Math.PI / 2,
      blueprint: policeCarBlueprint,
      behavior: {
        type: "vehicle_route",
        speed: 7.4,
        waypoints: [
          [0, 22],
          [-19, 22],
          [-24, 17],
          [-24, 0],
          [-24, -17],
          [-19, -22],
          [0, -22],
          [19, -22],
          [24, -17],
          [24, 0],
          [24, 17],
          [19, 22],
        ],
        stops: [
          { id: "stop-police", name: "Police HQ Patrol", x: -18, z: -22, dwellSec: 1.6, nearCreationId: "blox-police-station" },
          { id: "stop-bank", name: "BloxBank Check", x: 24, z: 10, dwellSec: 1.6, nearCreationId: "blox-bank" },
        ],
        statusLine: "Police Cruiser patrolling Downtown Bloxisland",
      },
      integratedLevel: 2,
      createdAt: now - 235_000,
      isSeed: true,
    },
    {
      id: "blox-pizza-van",
      name: pizzaVanBlueprint.name,
      description: pizzaVanBlueprint.description,
      category: "vehicle",
      scaleClass: "small",
      x: -54,
      z: 0,
      yaw: 0,
      blueprint: pizzaVanBlueprint,
      behavior: {
        type: "vehicle_route",
        speed: 7.2,
        waypoints: [
          [-54, 0],
          [-54, -46],
          [-46, -54],
          [0, -54],
          [46, -54],
          [54, -46],
          [54, 0],
          [54, 46],
          [46, 54],
          [0, 54],
          [-46, 54],
          [-54, 46],
        ],
        stops: [
          { id: "stop-happy-home", name: "Happy Home Delivery", x: -54, z: -16, dwellSec: 2.0, nearCreationId: "blox-happy-home" },
          { id: "stop-villa", name: "Brookhaven Villa Delivery", x: 54, z: -16, dwellSec: 2.0, nearCreationId: "blox-modern-villa" },
        ],
        statusLine: "Bloxburg Pizza Van delivering hot pies to the suburbs",
      },
      integratedLevel: 2,
      createdAt: now - 230_000,
      isSeed: true,
    },
    {
      id: "blox-fire-engine",
      name: fireTruckBlueprint.name,
      description: fireTruckBlueprint.description,
      category: "vehicle",
      scaleClass: "medium",
      x: 54,
      z: 0,
      yaw: Math.PI,
      blueprint: fireTruckBlueprint,
      behavior: {
        type: "vehicle_route",
        speed: 6.8,
        waypoints: [
          [54, 0],
          [54, 46],
          [46, 54],
          [0, 54],
          [-46, 54],
          [-54, 46],
          [-54, 0],
          [-54, -46],
          [-46, -54],
          [0, -54],
          [46, -54],
          [54, -46],
        ],
        stops: [],
        statusLine: "Bloxisland Fire Engine patrolling the Outer Ring Boulevard",
      },
      integratedLevel: 2,
      createdAt: now - 225_000,
      isSeed: true,
    },
    {
      id: "blox-sports-car",
      name: sportsCarBlueprint.name,
      description: sportsCarBlueprint.description,
      category: "vehicle",
      scaleClass: "small",
      x: 0,
      z: -54,
      yaw: Math.PI / 2,
      blueprint: sportsCarBlueprint,
      behavior: {
        type: "vehicle_route",
        speed: 8.6,
        waypoints: outerRingPoints,
        stops: [],
        statusLine: "Brookhaven Cyan Cruiser speeding around Suburb Ring",
      },
      integratedLevel: 2,
      createdAt: now - 220_000,
      isSeed: true,
    },
    // Pets
    {
      id: "blox-town-pup",
      name: puppyBlueprint.name,
      description: puppyBlueprint.description,
      category: "creature",
      scaleClass: "small",
      x: 8,
      z: -3,
      yaw: 0.5,
      blueprint: puppyBlueprint,
      behavior: {
        type: "wander",
        style: "trot",
        speed: 2.8,
        homeX: 8,
        homeZ: -3,
        radius: 7,
        targets: [
          [11, 2],
          [6, 10],
          [12, -8],
          [5, -6],
        ],
        statusLine: "Bloxy the Town Pup greeting players at Spawn Square",
      },
      integratedLevel: 2,
      createdAt: now - 210_000,
      isSeed: true,
    },
    {
      id: "blox-park-duck",
      name: duckBlueprint.name,
      description: duckBlueprint.description,
      category: "watercraft",
      scaleClass: "small",
      x: -10,
      z: 9,
      yaw: 1.2,
      blueprint: duckBlueprint,
      behavior: {
        type: "water_float",
        speed: 1.4,
        pondX: -10,
        pondZ: 9,
        radius: 3.1,
        statusLine: "Blocky rubber duck paddling in Bloxisland Park Pond",
      },
      integratedLevel: 2,
      createdAt: now - 205_000,
      isSeed: true,
    },
    // Animated Roblox Brainrot & Popular Roblox Game Characters
    ...buildRobloxCharacterCreations(now),
  ];

  const paths: WorldPath[] = [
    { id: "path-main-loop", kind: "road", points: mainLoopPoints, closed: true },
    { id: "path-outer-ring", kind: "road", points: outerRingPoints, closed: true },
    // Clean orthogonal connector avenues between Inner Downtown Loop and Outer Suburb Ring
    {
      id: "path-west-ave",
      kind: "road",
      points: [
        [-24, 0],
        [-39, 0],
        [-54, 0],
      ],
    },
    {
      id: "path-east-ave",
      kind: "road",
      points: [
        [24, 0],
        [39, 0],
        [54, 0],
      ],
    },
    {
      id: "path-south-ave",
      kind: "road",
      points: [
        [0, 22],
        [0, 38],
        [0, 54],
      ],
    },
    // Clean concrete crosswalk paths inside Spawn Plaza
    {
      id: "path-plaza-ns",
      kind: "cobblestone",
      points: [
        [0, -19.2],
        [0, -7],
        [0, 12.5],
        [0, 19.2],
      ],
    },
    {
      id: "path-plaza-ew",
      kind: "cobblestone",
      points: [
        [-21.2, 0],
        [-7.5, 0],
        [7.5, 0],
        [21.2, 0],
      ],
    },
    // Short driveway / storefront walkways
    { id: "path-townhall-walk", kind: "cobblestone", points: [[0, -29.5], [0, -24.6]] },
    { id: "path-police-walk", kind: "cobblestone", points: [[-24, -30.2], [-24, -24.6]] },
    { id: "path-hospital-walk", kind: "cobblestone", points: [[24, -30.2], [24, -24.6]] },
    { id: "path-pizza-walk", kind: "cobblestone", points: [[-31.2, -12], [-26.6, -12]] },
    { id: "path-fire-walk", kind: "cobblestone", points: [[-31.2, 12], [-26.6, 12]] },
    { id: "path-mart-walk", kind: "cobblestone", points: [[31.2, -12], [26.6, -12]] },
    { id: "path-bank-walk", kind: "cobblestone", points: [[31.2, 12], [26.6, 12]] },
    { id: "path-school-walk", kind: "cobblestone", points: [[-18, 30.2], [-18, 24.6]] },
    { id: "path-arcade-walk", kind: "cobblestone", points: [[18, 30.2], [18, 24.6]] },
    { id: "path-happyhome-walk", kind: "cobblestone", points: [[-62, -16], [-56.6, -16]] },
    { id: "path-townhouse-walk", kind: "cobblestone", points: [[-62, 16], [-56.6, 16]] },
    { id: "path-villa-walk", kind: "cobblestone", points: [[62, -16], [56.6, -16]] },
    { id: "path-suburb-walk", kind: "cobblestone", points: [[62, 16], [56.6, 16]] },
  ];

  const props: WorldProp[] = [
    // Park Pond
    { id: "prop-park-pond", kind: "pond", x: -10, z: 9, yaw: 0, radius: 4.8, label: "Bloxisland Park Pond" },
    // Bus Shelters
    { id: "prop-stop-townhall", kind: "bus_stop", x: 5.5, z: -25.2, yaw: 0, label: "Town Hall Bus Stop" },
    { id: "prop-stop-mart", kind: "bus_stop", x: 27.2, z: -5.0, yaw: -Math.PI / 2, label: "BloxMart Bus Stop" },
    { id: "prop-stop-school", kind: "bus_stop", x: -12.5, z: 25.2, yaw: Math.PI, label: "High School Stop" },
    { id: "prop-stop-pizza", kind: "bus_stop", x: -27.2, z: -5.0, yaw: Math.PI / 2, label: "Pizza Diner Stop" },
    // Streetlights lining Downtown Boulevard
    { id: "prop-lamp-nw", kind: "lamp_post", x: -20.5, z: -18.5, yaw: 0.78 },
    { id: "prop-lamp-ne", kind: "lamp_post", x: 20.5, z: -18.5, yaw: -0.78 },
    { id: "prop-lamp-sw", kind: "lamp_post", x: -20.5, z: 18.5, yaw: 2.35 },
    { id: "prop-lamp-se", kind: "lamp_post", x: 20.5, z: 18.5, yaw: -2.35 },
    { id: "prop-lamp-n", kind: "lamp_post", x: -5.5, z: -25.2, yaw: 0 },
    { id: "prop-lamp-s", kind: "lamp_post", x: 6.5, z: 25.2, yaw: Math.PI },
    { id: "prop-lamp-w", kind: "lamp_post", x: -27.2, z: 4.5, yaw: Math.PI / 2 },
    { id: "prop-lamp-e", kind: "lamp_post", x: 27.2, z: 4.5, yaw: -Math.PI / 2 },
    { id: "prop-lamp-sub-w", kind: "lamp_post", x: -57.2, z: -4.5, yaw: Math.PI / 2 },
    { id: "prop-lamp-sub-e", kind: "lamp_post", x: 57.2, z: -4.5, yaw: -Math.PI / 2 },
    // Park Benches around Spawn Fountain
    { id: "prop-bench-1", kind: "bench", x: 7.5, z: 0, yaw: -Math.PI / 2 },
    { id: "prop-bench-2", kind: "bench", x: -7.5, z: 0, yaw: Math.PI / 2 },
    { id: "prop-bench-3", kind: "bench", x: 0, z: -13.5, yaw: 0 },
    { id: "prop-bench-4", kind: "bench", x: -4.2, z: 9.5, yaw: -Math.PI / 2 },
    // Street Signposts
    { id: "prop-sign-1", kind: "signpost", x: -20.2, z: -4.2, yaw: 0.4 },
    { id: "prop-sign-2", kind: "signpost", x: 20.2, z: -4.2, yaw: -0.4 },
    // Neat Town Flower Planters
    { id: "prop-flowers-1", kind: "flower_patch", x: 9.5, z: -11, yaw: 0 },
    { id: "prop-flowers-2", kind: "flower_patch", x: -16, z: 2.5, yaw: 0 },
    { id: "prop-flowers-3", kind: "flower_patch", x: 16, z: -3, yaw: 0 },
  ];

  // Iconic Roblox Legends, Popular Game Characters & Town Folks
  const villagers: WorldVillager[] = [
    {
      id: "villager-noob",
      name: "Classic Noob",
      role: "classic_noob",
      hatColor: "#f5cd30",
      shirtColor: "#0d69ac",
      homeX: 4,
      homeZ: 10,
      stops: [
        [5.5, -25.2],
        [27.2, -5.0],
        [-12.5, 25.2],
        [4, 10],
      ],
      usesTransit: true,
    },
    {
      id: "villager-bacon",
      name: "Bacon Hair",
      role: "bacon_hair",
      hatColor: "#6e472b",
      shirtColor: "#242933",
      homeX: -14,
      homeZ: 28,
      stops: [
        [-12.5, 25.2],
        [5.5, -25.2],
        [15, 28],
      ],
      usesTransit: true,
    },
    {
      id: "villager-guest",
      name: "Classic Guest",
      role: "classic_guest",
      hatColor: "#1a1d24",
      shirtColor: "#1d222c",
      homeX: 10,
      homeZ: 14,
      stops: [
        [10, 14],
        [27.2, -5.0],
        [-12.5, 25.2],
        [5.5, -25.2],
      ],
      usesTransit: true,
    },
    {
      id: "villager-builderman",
      name: "Builderman",
      role: "builderman",
      hatColor: "#ff8c24",
      shirtColor: "#2d3440",
      homeX: -4,
      homeZ: -12,
      stops: [
        [-4, -12],
        [8, -10],
        [8, 5],
        [-5, 6],
      ],
      usesTransit: false,
    },
    {
      id: "villager-pirate",
      name: "Blox Fruits Pirate",
      role: "blox_pirate",
      hatColor: "#f4c94e",
      shirtColor: "#e03131",
      homeX: 16,
      homeZ: -6,
      stops: [
        [16, -6],
        [27.2, -5.0],
        [5.5, -25.2],
        [12, 12],
      ],
      usesTransit: true,
    },
    {
      id: "villager-lana",
      name: "Lana (DTI)",
      role: "dti_lana",
      hatColor: "#2b201e",
      shirtColor: "#ffffff",
      homeX: 30,
      homeZ: -10,
      stops: [
        [27.2, -5.0],
        [-27.2, -5.0],
        [30, 10],
      ],
      usesTransit: true,
    },
    {
      id: "villager-patapim",
      name: "Brr Brr Patapim",
      role: "patapim",
      hatColor: "#40a84c",
      shirtColor: "#7a5330",
      homeX: -12,
      homeZ: -16,
      stops: [
        [-12, -16],
        [-20, -10],
        [-14, 14],
        [-4, -15],
      ],
      usesTransit: false,
    },
    {
      id: "villager-officer",
      name: "Officer Rex",
      role: "police",
      hatColor: "#153d8a",
      shirtColor: "#1d5fd6",
      homeX: -20,
      homeZ: -28,
      stops: [
        [-22, -26],
        [0, -25.5],
        [20, -26],
        [-16, -16],
      ],
      usesTransit: false,
    },
    {
      id: "villager-chef",
      name: "Chef Luigi",
      role: "baker",
      hatColor: "#ffffff",
      shirtColor: "#e63939",
      homeX: -30,
      homeZ: -12,
      stops: [
        [-27.2, -5.0],
        [5.5, -25.2],
        [-30, -12],
      ],
      usesTransit: true,
    },
    {
      id: "villager-doctor",
      name: "Dr. Maya",
      role: "doctor",
      hatColor: "#ffffff",
      shirtColor: "#27a8b0",
      homeX: 24,
      homeZ: -28,
      stops: [
        [24, -27],
        [27.2, -5.0],
        [5.5, -25.2],
      ],
      usesTransit: true,
    },
    {
      id: "villager-firefighter",
      name: "Capt. Blaze",
      role: "firefighter",
      hatColor: "#ffd23f",
      shirtColor: "#c63932",
      homeX: -30,
      homeZ: 12,
      stops: [
        [-29, 12],
        [-27.2, -5.0],
        [-12.5, 25.2],
      ],
      usesTransit: true,
    },
    {
      id: "villager-skater",
      name: "Skater Zoe",
      role: "explorer",
      hatColor: "#ff4db8",
      shirtColor: "#00a2ff",
      homeX: 14,
      homeZ: 28,
      stops: [
        [16, 28],
        [27.2, -5.0],
        [8, 6],
      ],
      usesTransit: true,
    },
    {
      id: "villager-shedletsky",
      name: "Shedletsky",
      role: "shedletsky",
      hatColor: "#633b22",
      shirtColor: "#3ca4f2",
      homeX: -6,
      homeZ: -8,
      stops: [
        [-6, -8],
        [5.5, -25.2],
        [27.2, -5.0],
        [6, 10],
      ],
      usesTransit: true,
    },
    {
      id: "villager-bloxxer",
      name: "Valkyrie Bloxxer",
      role: "valkyrie_bloxxer",
      hatColor: "#d92b2b",
      shirtColor: "#1c202a",
      homeX: 16,
      homeZ: -20,
      stops: [
        [16, -20],
        [0, -25.5],
        [-12, -20],
        [8, -8],
      ],
      usesTransit: false,
    },
  ];

  // Clean concrete town plazas & green baseplate zones
  const terrainZones: WorldTerrainZone[] = [
    { id: "zone-spawn-plaza", biome: "stone_plaza", x: 0, z: 0, radius: 10.5, intensity: 0.95 },
    { id: "zone-civic-plaza", biome: "stone_plaza", x: 0, z: -36, radius: 14.0, intensity: 0.92 },
    { id: "zone-police-pad", biome: "stone_plaza", x: -24, z: -37, radius: 11.0, intensity: 0.9 },
    { id: "zone-hospital-pad", biome: "stone_plaza", x: 24, z: -37, radius: 11.0, intensity: 0.9 },
    { id: "zone-west-commercial", biome: "stone_plaza", x: -38, z: 0, radius: 16.5, intensity: 0.88 },
    { id: "zone-east-commercial", biome: "stone_plaza", x: 38, z: 0, radius: 16.5, intensity: 0.88 },
    { id: "zone-south-campus", biome: "stone_plaza", x: 0, z: 36, radius: 16.0, intensity: 0.88 },
    { id: "zone-park-clover", biome: "meadow_clover", x: -10, z: 9, radius: 9.5, intensity: 0.9 },
  ];

  return {
    version: 1,
    creations,
    paths,
    props,
    terrainZones,
    villagers,
    contributorCount: 14,
    contributionCount: creations.length,
    lastWeaveNote: "Welcome to Bloxisland — explore Town Square, visit buildings, or build your own plot!",
  };
}
