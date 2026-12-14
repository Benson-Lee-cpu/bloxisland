import { createMeadowWorldEngine } from "./voxel/meadow_engine.js";
import { createCharacterBuilderController } from "./character_builder.js";
import { createMultiplayerClient } from "./multiplayer_client.js";

const urlParams = new URLSearchParams(location.search);
const isOgCapture = urlParams.get("og") === "1";
const isStaticHost =
  urlParams.get("static") === "1" ||
  (typeof location !== "undefined" && /\.github\.io$/i.test(location.hostname));
if (isStaticHost) {
  window.__bloxStaticMode = true;
}
if (isOgCapture) {
  document.body.dataset.ogCapture = "1";
}

const worldCanvas = document.getElementById("world-canvas");

const addBtn = document.getElementById("add-btn");
const pickSpotPill = document.getElementById("pick-spot-pill");
const cancelPickBtn = document.getElementById("cancel-pick-btn");

const bottomBuilder = document.getElementById("bottom-builder");
const moveSpotBtn = document.getElementById("move-spot-btn");
const closeBuilderBtn = document.getElementById("close-builder-btn");

const dropZone = document.getElementById("drop-zone");
const imageInput = document.getElementById("image-input");
const dropEmpty = document.getElementById("drop-empty");
const dropPreviewWrap = document.getElementById("drop-preview-wrap");
const dropPreviewImg = document.getElementById("drop-preview-img");
const clearImageBtn = document.getElementById("clear-image-btn");
const promptInput = document.getElementById("prompt-input");
const sculptBtn = document.getElementById("sculpt-btn");
const formError = document.getElementById("form-error");

const buildingPill = document.getElementById("building-pill");
const buildingPillLabel = document.getElementById("building-pill-label");
const buildingPillSub = document.getElementById("building-pill-sub");
const readyGotoBtn = document.getElementById("ready-goto-btn");
const readyGotoLabel = document.getElementById("ready-goto-label");
const locateMineBtn = document.getElementById("locate-mine-btn");
const locateMineLabel = document.getElementById("locate-mine-label");

const hoverCard = document.getElementById("hover-card");
const hoverName = document.getElementById("hover-name");
const hoverFeed = document.getElementById("hover-feed");
const hoverStatus = document.getElementById("hover-status");
const weaveToast = document.getElementById("weave-toast");

const camPanBtn = document.getElementById("cam-pan-btn");
const camOrbitBtn = document.getElementById("cam-orbit-btn");
const camWalkBtn = document.getElementById("cam-walk-btn");
const recenterBtn = document.getElementById("recenter-btn");
const recenterCompass = document.getElementById("recenter-compass");
const avatarBtn = document.getElementById("avatar-btn");
const avatarSwatchDot = document.getElementById("avatar-swatch-dot");
const onlinePill = document.getElementById("online-pill");
const onlineCountEl = document.getElementById("online-count");
const interactPromptBtn = document.getElementById("interact-prompt");
const interactKeyEl = document.getElementById("interact-key");
const interactLabelEl = document.getElementById("interact-label");
const weaponHud = document.getElementById("weapon-hud");
const weaponHudName = document.getElementById("weapon-hud-name");
const weaponHudAmmo = document.getElementById("weapon-hud-ammo");
const weaponHudReload = document.getElementById("weapon-hud-reload");
const weaponCrosshair = document.getElementById("weapon-crosshair");
const vehicleHud = document.getElementById("vehicle-hud");
const vehicleHudBadge = document.getElementById("vehicle-hud-badge");
const vehicleHudTitle = document.getElementById("vehicle-hud-title");
const vehicleHudStats = document.getElementById("vehicle-hud-stats");
const vehicleHudKeys = document.getElementById("vehicle-hud-keys");
const vehicleResetBtn = document.getElementById("vehicle-reset-btn");
const vehicleExitBtn = document.getElementById("vehicle-exit-btn");
const audioBtn = document.getElementById("audio-btn");
const audioBtnLabel = document.getElementById("audio-btn-label");
const audioMenu = document.getElementById("audio-menu");
const audioMuteBtn = document.getElementById("audio-mute-btn");
const audioVolSlider = document.getElementById("audio-vol-slider");
const audioVolVal = document.getElementById("audio-vol-val");
const bgmTrackListEl = document.getElementById("bgm-track-list");
const bgmUploadBtn = document.getElementById("bgm-upload-btn");
const bgmFileInput = document.getElementById("bgm-file-input");
const controlsBtn = document.getElementById("controls-btn");
const controlsMenu = document.getElementById("controls-menu");
const wantedHudEl = document.getElementById("wanted-hud");
const gtaCashPillEl = document.getElementById("gta-cash-pill");
const wantedStarsEl = document.getElementById("wanted-stars");
const wantedEvadeTagEl = document.getElementById("wanted-evade-tag");
const phoneBtn = document.getElementById("phone-btn");
const bloxPhoneEl = document.getElementById("blox-phone");
const phoneCloseBtn = document.getElementById("phone-close-btn");
const phoneCashEl = document.getElementById("phone-cash");
const phoneFeedListEl = document.getElementById("phone-feed-list");
const phoneSelfieBtn = document.getElementById("phone-selfie-btn");
const phoneRecordStatsEl = document.getElementById("phone-record-stats");
const phoneBribeBtn = document.getElementById("phone-bribe-btn");
const zonePillName = document.getElementById("zone-pill-name");
const zonePillCoords = document.getElementById("zone-pill-coords");
const goHomeBtn = document.getElementById("go-home-btn");
const setHomeBtn = document.getElementById("set-home-btn");
const minimapWrap = document.getElementById("minimap-wrap");
const minimapCanvas = document.getElementById("minimap-canvas");
const minimapToggleBtn = document.getElementById("minimap-toggle-btn");
const builderPresetsEl = document.getElementById("builder-presets");
const inspireBtn = document.getElementById("inspire-btn");
const walkEscHintBtn = document.getElementById("walk-esc-hint");
const avatarDialog = document.getElementById("avatar-dialog");

const townBarEl = document.getElementById("town-bar");
const camControlsEl = document.getElementById("cam-controls");
const townBrandBtn = document.getElementById("town-brand-btn");
const teleportBtn = document.getElementById("teleport-btn");
const teleportMenu = document.getElementById("teleport-menu");
const teleportLandmarksEl = document.getElementById("teleport-landmarks");
const teleportCharactersEl = document.getElementById("teleport-characters");
const gamesBtn = document.getElementById("games-btn");
const gamesMenu = document.getElementById("games-menu");
const gamesListEl = document.getElementById("games-list");
const obbyHud = document.getElementById("obby-hud");
const obbyStageBadge = document.getElementById("obby-stage-badge");
const obbyStageName = document.getElementById("obby-stage-name");
const obbyRespawnBtn = document.getElementById("obby-respawn-btn");
const obbyResetBtn = document.getElementById("obby-reset-btn");
const obbyStageDotsEl = document.getElementById("obby-stage-dots");
const gameHud = document.getElementById("game-hud");
const gameHudBadge = document.getElementById("game-hud-badge");
const gameHudSub = document.getElementById("game-hud-sub");
const gameHudActionBtn = document.getElementById("game-hud-action-btn");
const hussBtn = document.getElementById("huss-btn");
const hussCaption = document.getElementById("huss-caption");
const hussCaptionTop = document.getElementById("huss-caption-top");
const hussCaptionMain = document.getElementById("huss-caption-main");
const hussCaptionAccent = document.getElementById("huss-caption-accent");
const timeBtn = document.getElementById("time-btn");
const timeLabelEl = document.getElementById("time-label");
const timeIconEl = document.getElementById("time-icon");
const seasonBtn = document.getElementById("season-btn");
const seasonLabelEl = document.getElementById("season-label");
const seasonIconEl = document.getElementById("season-icon");

const walkJoystick = document.getElementById("walk-joystick");
const walkJoystickKnob = document.getElementById("walk-joystick-knob");
const walkJoyUp = document.getElementById("walk-joy-up");
const walkJoyDown = document.getElementById("walk-joy-down");
const walkJoyLeft = document.getElementById("walk-joy-left");
const walkJoyRight = document.getElementById("walk-joy-right");
const walkJumpBtn = document.getElementById("walk-jump-btn");

// UI states: "idle" | "picking" | "composing" | "building" | "ready" | "placed"
let uiState = "idle";
let myCreationId = null;
let readyCreation = null;
let worldData = null;
let selectedImageDataUrl = null;
let chosenSpot = null;
let toastTimer = null;

// Live multi-user build queue state
let activeJob = null;
let jobPollInterval = null;
let jobPollInFlight = false;

const VISITOR_STORAGE_KEY = "geminisland_visitor_token_v1";
let cachedVisitorToken = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(VISITOR_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

const CLIENT_TIMEZONE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
})();

function storeVisitorToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return;
  cachedVisitorToken = token;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(VISITOR_STORAGE_KEY, token);
    }
  } catch {
    // Sandboxed iframes without storage access fall back to in-memory cachedVisitorToken
  }
}

function buildVisitorHeaders(extra = {}) {
  const headers = { ...extra };
  if (cachedVisitorToken) {
    headers["x-meadow-visitor"] = cachedVisitorToken;
  }
  if (CLIENT_TIMEZONE) {
    headers["x-meadow-tz"] = CLIENT_TIMEZONE;
  }
  return headers;
}
window.__geminIslandVisitorHeaders = buildVisitorHeaders;

function showToast(text, durationMs = 4200) {
  if (!text || isOgCapture) return;
  weaveToast.textContent = text;
  weaveToast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    weaveToast.hidden = true;
  }, durationMs);
}

function renderActiveJobLabel() {
  if (buildingPillSub) {
    buildingPillSub.textContent = "Being built by the AI model";
  }
  if (!activeJob) {
    buildingPillLabel.textContent = "Approving query…";
    return;
  }
  if (activeJob.status === "queued" && activeJob.position >= 1) {
    buildingPillLabel.textContent =
      activeJob.position === 1 ? "Next in queue…" : `Waiting in queue (#${activeJob.position})…`;
  } else if (activeJob.phase === "approving") {
    buildingPillLabel.textContent = "Approving query…";
  } else if (activeJob.phase === "reviewing") {
    buildingPillLabel.textContent = "Reviewing 3D model…";
  } else if (activeJob.phase === "refining") {
    buildingPillLabel.textContent = "Polishing details…";
  } else if (activeJob.phase === "placing") {
    buildingPillLabel.textContent = "Placing on island…";
  } else {
    buildingPillLabel.textContent = "Sculpting voxels…";
  }
}

function stopJobTracking() {
  activeJob = null;
  if (jobPollInterval) {
    clearInterval(jobPollInterval);
    jobPollInterval = null;
  }
}

let engine = null;
let characterBuilder = null;
let mpClient = null;
let mpOffline = false;
let activeInteractionPrompt = null;
let lastAvatarDialogCloseMs = -1000;
let currentCamMode = "pan";
let sawTouchInput = false;
let joyPointerId = null;

function syncTopMenuZIndex() {
  townBarEl?.classList.toggle(
    "is-menu-open",
    Boolean((teleportMenu && !teleportMenu.hidden) || (gamesMenu && !gamesMenu.hidden)),
  );
  camControlsEl?.classList.toggle(
    "is-menu-open",
    Boolean((audioMenu && !audioMenu.hidden) || (controlsMenu && !controlsMenu.hidden)),
  );
}

function setMultiplayerOfflineUi(isOffline, statusCode) {
  mpOffline = Boolean(isOffline);
  if (!onlinePill || isOgCapture) return;
  if (mpOffline) {
    onlinePill.hidden = false;
    onlinePill.classList.add("is-offline");
    onlinePill.title = statusCode ? `多人模式離線 (${statusCode})` : "多人模式離線";
    if (onlineCountEl) {
      onlineCountEl.textContent = "多人模式離線";
    }
    return;
  }
  onlinePill.classList.remove("is-offline");
  onlinePill.title = "Players online";
}

function syncAvatarSwatchDot(app) {
  if (!avatarSwatchDot || !app || typeof app !== "object") return;
  const swatchColor =
    (typeof app.topColor === "string" && app.topColor) ||
    (typeof app.hatColor === "string" && app.hatColor) ||
    "#4c82d4";
  avatarSwatchDot.style.backgroundColor = swatchColor;
}

function updateOnlinePill(count) {
  if (!onlinePill) return;
  if (mpOffline && (!count || count < 1)) return;
  if (isOgCapture || typeof count !== "number" || !Number.isFinite(count) || count < 1) {
    onlinePill.hidden = true;
    return;
  }
  setMultiplayerOfflineUi(false);
  const clean = Math.max(1, Math.trunc(count));
  if (onlineCountEl) {
    onlineCountEl.textContent = String(clean);
  }
  onlinePill.hidden = false;
}

function isMobileWalkViewport() {
  if (sawTouchInput) return true;
  if (window.matchMedia?.("(pointer: coarse)")?.matches) return true;
  return window.innerWidth <= 768;
}

function resetWalkJoystick() {
  joyPointerId = null;
  walkJoystick?.classList.remove("is-active");
  walkJoystickKnob?.setAttribute("transform", "translate(0 0)");
  walkJoyUp?.classList.remove("is-lit");
  walkJoyDown?.classList.remove("is-lit");
  walkJoyLeft?.classList.remove("is-lit");
  walkJoyRight?.classList.remove("is-lit");
  engine?.setJoystickInput(0, 0);
}

function syncWalkJoystickVisibility() {
  const show = !isOgCapture && currentCamMode === "walk" && isMobileWalkViewport();
  if (walkJoystick) {
    walkJoystick.hidden = !show;
  }
  if (walkJumpBtn) {
    walkJumpBtn.hidden = !show;
  }
  if (show) {
    document.body.dataset.walkMobile = "1";
  } else {
    delete document.body.dataset.walkMobile;
    resetWalkJoystick();
  }
}

let currentWeaponKind = null;
let lastMouseAimPos = null;

function syncWeaponCrosshairPos() {
  if (!weaponCrosshair) return;
  const locked = Boolean(document.pointerLockElement === worldCanvas);
  const followMouse =
    currentWeaponKind === "gun" &&
    currentCamMode === "walk" &&
    !locked &&
    !sawTouchInput &&
    lastMouseAimPos !== null;
  if (followMouse) {
    weaponCrosshair.style.left = `${lastMouseAimPos.x}px`;
    weaponCrosshair.style.top = `${lastMouseAimPos.y}px`;
  } else {
    weaponCrosshair.style.left = "";
    weaponCrosshair.style.top = "";
  }
}

window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    lastMouseAimPos = { x: e.clientX, y: e.clientY };
    if (currentWeaponKind === "gun" && currentCamMode === "walk") {
      syncWeaponCrosshairPos();
    }
  },
  { passive: true },
);

document.addEventListener("pointerlockchange", () => {
  syncWeaponCrosshairPos();
});

function syncCameraModeUI(mode) {
  currentCamMode = mode;
  document.body.dataset.camMode = mode;
  syncWeaponCrosshairPos();
  const isPan = mode === "pan";
  const isOrbit = mode === "orbit";
  const isWalk = mode === "walk";
  if (camPanBtn) {
    camPanBtn.classList.toggle("is-active", isPan);
    camPanBtn.setAttribute("aria-pressed", isPan ? "true" : "false");
  }
  if (camOrbitBtn) {
    camOrbitBtn.classList.toggle("is-active", isOrbit);
    camOrbitBtn.setAttribute("aria-pressed", isOrbit ? "true" : "false");
  }
  if (camWalkBtn) {
    camWalkBtn.classList.toggle("is-active", isWalk);
    camWalkBtn.setAttribute("aria-pressed", isWalk ? "true" : "false");
  }
  syncWalkJoystickVisibility();
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || !isWalk || isMobileWalkViewport();
  }
  if (obbyHud && !isWalk) {
    obbyHud.hidden = true;
  }
  if (gameHud && !isWalk) {
    gameHud.hidden = true;
  }
}

const demoClickTimers = new WeakMap();

function triggerCameraButtonClickFX(mode) {
  syncCameraModeUI(mode);
  const btn = mode === "walk" ? camWalkBtn : mode === "orbit" ? camOrbitBtn : camPanBtn;
  if (!btn || isOgCapture) return;
  const prevTimer = demoClickTimers.get(btn);
  if (prevTimer) clearTimeout(prevTimer);
  btn.classList.remove("is-demo-click");
  void btn.offsetWidth;
  btn.classList.add("is-demo-click");
  demoClickTimers.set(
    btn,
    setTimeout(() => {
      btn.classList.remove("is-demo-click");
    }, 740),
  );
}

const lastIncidentSentByVehicle = new Map();

async function reportTrafficIncidentToObserver(incident) {
  if (isOgCapture || window.__bloxStaticMode || !incident || typeof incident.vehicleId !== "string") return;
  const nowMs = Date.now();
  const prevMs = lastIncidentSentByVehicle.get(incident.vehicleId) || 0;
  if (nowMs - prevMs < 25_000) return;
  lastIncidentSentByVehicle.set(incident.vehicleId, nowMs);
  try {
    await fetch("/api/traffic-incident", {
      method: "POST",
      headers: buildVisitorHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      }),
      body: JSON.stringify({
        vehicleId: incident.vehicleId,
        peerVehicleId: incident.peerVehicleId || null,
        x: incident.x,
        z: incident.z,
        reason: incident.reason || "self_restored",
      }),
    });
  } catch {
    // Ignore transient network errors during background telemetry
  }
}

engine = createMeadowWorldEngine(
  worldCanvas,
  {
    onHoverCreation(creation, clientX, clientY, reading) {
      if (
        !creation ||
        uiState === "picking" ||
        isOgCapture ||
        (activeInteractionPrompt && engine?.isFirstPerson?.())
      ) {
        hoverCard.hidden = true;
        return;
      }
      hoverName.textContent = creation.name;
      if (reading?.summary) {
        hoverFeed.textContent = reading.summary;
        hoverFeed.hidden = false;
      } else {
        hoverFeed.hidden = true;
      }
      hoverStatus.textContent = creation.description || creation.behavior?.statusLine || "";
      hoverCard.style.left = `${clientX}px`;
      hoverCard.style.top = `${clientY}px`;
      hoverCard.hidden = false;
    },
    onSelectCreation(creation, reading) {
      if (!creation || isOgCapture) return;
      const baseDesc = creation.description || creation.behavior?.statusLine || "";
      const detail = reading?.summary
        ? baseDesc
          ? `${reading.summary} · ${baseDesc}`
          : reading.summary
        : baseDesc;
      showToast(detail ? `${creation.name} — ${detail}` : creation.name);
    },
    onInteractiveEvent(_creation, message) {
      if (!message || isOgCapture) return;
      showToast(message);
    },
    onObbyStateChange(state) {
      if (!obbyHud || isOgCapture) return;
      const show = Boolean(state?.nearObby && engine?.isFirstPerson?.());
      obbyHud.hidden = !show;
      if (obbyStageBadge && state) {
        obbyStageBadge.textContent = state.won ? "WINNER!" : `STAGE ${state.stage} / ${state.totalStages}`;
        obbyStageBadge.classList.toggle("is-winner", Boolean(state.won));
      }
      if (obbyStageName && state?.stageName) {
        obbyStageName.textContent = state.stageName;
      }
      if (obbyHud && state) {
        obbyHud.dataset.nextTileSolid = state.nextTileSolid ? "1" : "0";
        obbyHud.dataset.nextTileWarning = state.nextTileWarning ? "1" : "0";
        obbyHud.dataset.currentTileSolid = state.currentTileSolid ? "1" : "0";
        if (typeof state.playerY === "number") {
          obbyHud.dataset.playerY = state.playerY.toFixed(1);
        }
        if (typeof state.nextKillDist === "number") {
          obbyHud.dataset.nextKillDist = state.nextKillDist.toFixed(1);
        }
        if (typeof state.gliderDx === "number") {
          obbyHud.dataset.gliderDx = state.gliderDx.toFixed(1);
          obbyHud.dataset.gliderVx = (state.gliderVx || 0).toFixed(1);
          obbyHud.dataset.gliderZDist = (state.gliderZDist ?? -1).toFixed(1);
        }
        if (typeof state.sweeperAngle === "number") {
          obbyHud.dataset.sweeperAngle = state.sweeperAngle.toFixed(1);
        }
      }
      if (obbyStageDotsEl && state) {
        obbyStageDotsEl.querySelectorAll(".obby-stage-dot").forEach((dot) => {
          dot.classList.toggle("is-active", Number(dot.dataset.stage) === state.stage);
        });
      }
    },
    onObbyEvent(ev) {
      if (!ev || isOgCapture) return;
      if (ev.type === "win") {
        showToast("OBBY WINNER! You conquered Bloxisland Mega Obby!", 5000);
      } else if (ev.type === "checkpoint") {
        showToast(`Checkpoint Unlocked: Stage ${ev.stage} — ${ev.stageName}!`, 3200);
      } else if (ev.type === "oof") {
        showToast(`OOF! Respawned at Stage ${ev.stage}`, 1800);
      }
    },
    onGameZoneChange(zoneInfo) {
      if (!gameHud || isOgCapture) return;
      const show = Boolean(zoneInfo && engine?.isFirstPerson?.());
      gameHud.hidden = !show;
      if (show && zoneInfo) {
        if (gameHudBadge) {
          gameHudBadge.textContent = zoneInfo.title || "";
          gameHudBadge.dataset.zone = zoneInfo.zoneId || "";
        }
        if (gameHudSub) {
          gameHudSub.textContent = zoneInfo.sub || "";
        }
        if (gameHudActionBtn) {
          if (zoneInfo.actionLabel) {
            gameHudActionBtn.textContent = zoneInfo.actionLabel;
            gameHudActionBtn.hidden = false;
          } else {
            gameHudActionBtn.hidden = true;
          }
        }
      }
    },
    onGameEvent(message) {
      if (!message || isOgCapture) return;
      showToast(message, 3400);
    },
    onGta6StateChange(st) {
      renderGta6Ui(st);
    },
    onWeaponStateChange(wState) {
      if (!weaponHud || isOgCapture) return;
      if (!wState) {
        currentWeaponKind = null;
        weaponHud.hidden = true;
        if (weaponCrosshair) weaponCrosshair.hidden = true;
        delete document.body.dataset.hasWeapon;
        syncWeaponCrosshairPos();
        return;
      }
      currentWeaponKind = wState.kind || null;
      weaponHud.hidden = false;
      document.body.dataset.hasWeapon = "1";
      if (weaponCrosshair) {
        weaponCrosshair.hidden = false;
        weaponCrosshair.classList.toggle("is-melee", wState.kind !== "gun");
      }
      syncWeaponCrosshairPos();
      if (weaponHudName) weaponHudName.textContent = wState.name || "Weapon";
      if (weaponHudAmmo) weaponHudAmmo.textContent = wState.ammoDisplay || "∞";
      if (weaponHudReload) weaponHudReload.hidden = !wState.reloading;
    },
    onVehicleStateChange(drvState) {
      if (!vehicleHud || isOgCapture) return;
      if (!drvState) {
        vehicleHud.hidden = true;
        return;
      }
      vehicleHud.hidden = false;
      const kind = drvState.kind || "car";
      if (vehicleHudBadge) {
        vehicleHudBadge.dataset.kind = kind;
        vehicleHudBadge.textContent =
          kind === "aircraft"
            ? "PLANE"
            : kind === "airboat"
              ? "AIRBOAT"
              : kind === "parachute"
                ? "CHUTE"
                : "CAR";
      }
      if (vehicleHudTitle) {
        vehicleHudTitle.textContent = drvState.name || "Vehicle";
      }
      if (vehicleHudStats) {
        const kmh = Math.round((drvState.speed || 0) * 3.6);
        vehicleHudStats.textContent =
          kind === "aircraft"
            ? `${kmh} km/h · ALT ${Math.round(drvState.altitude || 0)}m · THR ${Math.round((drvState.throttle || 0) * 100)}%`
            : kind === "parachute"
              ? `ALT ${Math.round(drvState.altitude || 0)}m`
              : `${kmh} km/h`;
      }
      if (vehicleHudKeys) {
        vehicleHudKeys.textContent =
          kind === "aircraft"
            ? "W/S Throttle · ↑/↓ Pitch · A/D Turn · Shift Boost · E Exit"
            : kind === "parachute"
              ? "WASD Steer"
              : "WASD Drive · Space Drift · H Horn · E Exit";
      }
    },
    onHussCaption(caption) {
      if (!hussCaption || isOgCapture) return;
      if (!caption) {
        hussCaption.hidden = true;
        return;
      }
      if (hussCaptionTop) hussCaptionTop.textContent = caption.top || "";
      if (hussCaptionMain) {
        hussCaptionMain.textContent = caption.main || "";
        hussCaptionMain.style.color = caption.color || "#ffffff";
      }
      if (hussCaptionAccent) hussCaptionAccent.textContent = caption.accent || "";
      hussCaption.hidden = false;
    },
    onPickGroundSpot(x, z) {
      chosenSpot = { x, z };
      uiState = "composing";
      syncDockUI();
      if (window.innerWidth > 640) {
        promptInput.focus({ preventScroll: true });
      }
    },
    onAutoNudgeSpot(x, z) {
      if (chosenSpot) {
        chosenSpot = { x, z };
      }
    },
    onDragModeChange(mode) {
      syncCameraModeUI(mode);
    },
    onIntroDemoStep(mode) {
      triggerCameraButtonClickFX(mode);
    },
    onCameraChange(camState) {
      if (recenterCompass && typeof camState?.azDeltaFromHome === "number") {
        const deg = ((camState.azDeltaFromHome * 180) / Math.PI).toFixed(1);
        recenterCompass.setAttribute("transform", `rotate(${deg} 12 12)`);
      }
      if (zonePillName && zonePillCoords && typeof camState?.tx === "number" && typeof camState?.tz === "number") {
        const rx = Math.round(camState.tx);
        const rz = Math.round(camState.tz);
        zonePillCoords.textContent = `(${rx}, ${rz})`;
        zonePillName.textContent = resolveIslandZoneName(camState.tx, camState.tz);
      }
    },
    onInteractionPromptChange(promptInfo) {
      activeInteractionPrompt = promptInfo || null;
      if (!interactPromptBtn) return;
      if (!promptInfo || isOgCapture) {
        interactPromptBtn.hidden = true;
        return;
      }
      if (interactKeyEl) {
        interactKeyEl.textContent = promptInfo.keyHint || "E";
      }
      if (interactLabelEl) {
        interactLabelEl.textContent = promptInfo.label || "Interact";
      }
      interactPromptBtn.hidden = false;
      if (engine?.isFirstPerson?.()) {
        hoverCard.hidden = true;
      }
    },
    onLocalEmote(kind) {
      mpClient?.sendEmote(kind);
    },
    onInteriorChange(roomInfo) {
      if (roomInfo) {
        document.body.dataset.inInterior = "1";
        if (uiState === "picking" || uiState === "composing") {
          hideError();
          chosenSpot = null;
          uiState = "idle";
          syncDockUI();
        }
      } else {
        delete document.body.dataset.inInterior;
      }
      hoverCard.hidden = true;
      mpClient?.forcePoseSync();
    },
    onTrafficIncident(incident) {
      void reportTrafficIncidentToObserver(incident);
    },
  },
  { ogMode: isOgCapture },
);

window.__geminIslandCam = () => engine.getCameraState();
window.__geminIslandEngine = engine;

interactPromptBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  engine?.triggerActiveInteraction?.();
  interactPromptBtn.blur();
});

vehicleResetBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (engine?.resetActiveGtaVehicle?.()) {
    showToast("Vehicle reset to safe road / airstrip!", 2200);
  }
  vehicleResetBtn.blur();
});

vehicleExitBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  engine?.exitGtaVehicle?.();
  vehicleExitBtn.blur();
});

function closeAudioMenu() {
  if (audioMenu) audioMenu.hidden = true;
  if (audioBtn) audioBtn.setAttribute("aria-expanded", "false");
  syncTopMenuZIndex();
}

function closeControlsMenu() {
  if (controlsMenu) controlsMenu.hidden = true;
  if (controlsBtn) controlsBtn.setAttribute("aria-expanded", "false");
  syncTopMenuZIndex();
}

function renderAudioPanel() {
  const muted = Boolean(engine?.isAudioMuted?.());
  const active = engine?.getBgmTrack?.();
  const tracks = engine?.getBgmTracks?.() || [];
  if (audioMuteBtn) {
    audioMuteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
    audioMuteBtn.textContent = muted ? "Muted" : "Sound On";
  }
  if (audioBtnLabel) {
    audioBtnLabel.textContent = muted ? "Muted" : active?.label || "Audio";
  }
  if (audioVolSlider && audioVolVal && typeof engine?.getAudioVolume === "function") {
    const pct = Math.round(engine.getAudioVolume() * 100);
    audioVolSlider.value = String(pct);
    audioVolVal.textContent = `${pct}%`;
  }
  if (bgmTrackListEl) {
    bgmTrackListEl.innerHTML = "";
    for (const tr of tracks) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `bgm-track-item${active?.id === tr.id ? " is-active" : ""}`;
      btn.setAttribute("role", "menuitemradio");
      btn.setAttribute("aria-checked", active?.id === tr.id ? "true" : "false");
      const meta = tr.bpm ? `${tr.bpm} BPM` : "Local";
      btn.innerHTML = `<span>${tr.label}</span><span class="bgm-track-bpm">${meta}</span>`;
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const chosen = engine?.setBgmTrack?.(tr.id);
        renderAudioPanel();
        if (chosen?.label) showToast(`Now Playing: ${chosen.label}`, 2000);
      });
      bgmTrackListEl.appendChild(btn);
    }
  }
}
renderAudioPanel();

if (!localStorage.getItem("bloxisland_seen_weapon_hint_v1")) {
  setTimeout(() => {
    showToast("Weapon pedestals ring Spawn Plaza — open Map → Weapon shortcuts!", 4500);
    try {
      localStorage.setItem("bloxisland_seen_weapon_hint_v1", "1");
    } catch {}
  }, 9000);
}

audioBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeTeleportMenu();
  closeGamesMenu();
  closeControlsMenu();
  if (!audioMenu) return;
  const nextOpen = audioMenu.hidden;
  audioMenu.hidden = !nextOpen;
  audioBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  syncTopMenuZIndex();
  if (nextOpen) renderAudioPanel();
});

controlsBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeTeleportMenu();
  closeGamesMenu();
  closeAudioMenu();
  if (!controlsMenu) return;
  const nextOpen = controlsMenu.hidden;
  controlsMenu.hidden = !nextOpen;
  controlsBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  syncTopMenuZIndex();
});

audioMuteBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  engine?.toggleAudioMute?.();
  renderAudioPanel();
  audioMuteBtn.blur();
});

audioVolSlider?.addEventListener("input", (e) => {
  e.stopPropagation();
  const pct = Number(audioVolSlider.value) || 0;
  engine?.setAudioVolume?.(pct / 100);
  if (audioVolVal) audioVolVal.textContent = `${pct}%`;
  const muted = Boolean(engine?.isAudioMuted?.());
  if (audioMuteBtn) {
    audioMuteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
    audioMuteBtn.textContent = muted ? "Muted" : "Sound On";
  }
  const active = engine?.getBgmTrack?.();
  if (audioBtnLabel) {
    audioBtnLabel.textContent = muted ? "Muted" : active?.label || "Audio";
  }
});

bgmUploadBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  bgmFileInput?.click();
  bgmUploadBtn.blur();
});

bgmFileInput?.addEventListener("change", () => {
  const file = bgmFileInput.files?.[0];
  if (!file) return;
  const track = engine?.loadCustomAudioFile?.(file);
  renderAudioPanel();
  if (track?.label) {
    showToast(`Playing Audio: ${track.label}`, 2600);
  }
  bgmFileInput.value = "";
});

function resolveIslandZoneName(x, z) {
  const r = Math.hypot(x, z);
  if (r > 108) return "Ocean & Coastline";
  if (x >= -34 && x <= 36 && z >= 56 && z <= 120) return "Mega Obby Park";
  if (Math.hypot(x - 88, z) < 22) return "Pet Simulator 99";
  if (Math.hypot(x + 88, z) < 24) return "DOORS Hotel";
  if (Math.hypot(x + 46, z + 82) < 22) return "Disaster Survival";
  if (Math.hypot(x - 46, z + 82) < 22) return "Blox Fruits Dojo";
  if (Math.hypot(x - 52, z - 36) < 12) return "Skyhawk Airstrip";
  if (Math.hypot(x - 68, z - 36) < 13) return "Vice Blox Beach";
  if (Math.hypot(x - 68, z - 52) < 10) return "Leonida Swamp Dock";
  if (Math.hypot(x, z) < 16) return "Spawn Plaza";
  if (z < -22 && Math.abs(x) < 34) return "Civic Square";
  if (x < -44) return "West Suburbs";
  if (x > 44) return "East Estates";
  return "Bloxisland Town";
}

const SURPRISE_BUILD_PROMPTS = [
  "Luxury beachfront modern villa with glass balcony, pool deck, and warm interior lights",
  "Cozy hobbit garden cottage with round wooden door, flower roof, and glowing chimney",
  "Floating sky pagoda temple with red pillars, golden roof, and spinning wind chimes",
  "Futuristic space observatory dome with rotating telescope and glowing cyan rings",
  "Retro neon burger diner with rooftop burger sign, checkered floor, and terrace seating",
  "Steampunk clockwork windmill tower with spinning wooden sails and brass gears",
];
let surpriseIdx = 0;

builderPresetsEl?.addEventListener("click", (e) => {
  if (e.target === inspireBtn || e.target?.closest?.("#inspire-btn")) {
    const nextPrompt = SURPRISE_BUILD_PROMPTS[surpriseIdx % SURPRISE_BUILD_PROMPTS.length];
    surpriseIdx++;
    if (promptInput) {
      promptInput.value = nextPrompt;
      promptInput.focus();
    }
    return;
  }
  const chip = e.target?.closest?.(".builder-preset-chip");
  if (!chip) return;
  const preset = chip.getAttribute("data-prompt");
  if (preset && promptInput) {
    promptInput.value = preset;
    promptInput.focus();
  }
});

// ---------------- My Home System ----------------
const HOME_STORAGE_KEY = "bloxisland_saved_home_v1";
const DEFAULT_HOME = { x: -58, z: -16, yaw: Math.PI / 2, label: "Happy Home" };

function loadSavedHome() {
  try {
    const raw = window.localStorage?.getItem(HOME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === "number" && typeof parsed?.z === "number") {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_HOME };
}

goHomeBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const home = loadSavedHome();
  engine?.teleportToLocation?.(home.x, home.z, home.yaw ?? 0, { enterWalk: true });
  showToast(`Welcome home (${home.label || "My Home"})!`, 2400);
  goHomeBtn.blur();
});

setHomeBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const cam = engine?.getCameraState?.();
  if (!cam) return;
  const x = cam.fpActive ? cam.fpX : cam.tx;
  const z = cam.fpActive ? cam.fpZ : cam.tz;
  const yaw = cam.fpActive ? cam.fpYaw : cam.az;
  const label = resolveIslandZoneName(x, z);
  const nextHome = { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), yaw: Number(yaw.toFixed(3)), label };
  try {
    window.localStorage?.setItem(HOME_STORAGE_KEY, JSON.stringify(nextHome));
  } catch {
    // ignore
  }
  showToast(`Set "${label}" (${Math.round(x)}, ${Math.round(z)}) as My Home!`, 2600);
  setHomeBtn.blur();
});

// ---------------- Interactive Live Island Minimap Radar ----------------
const MINIMAP_WORLD_HALF = 136;

minimapToggleBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!minimapWrap) return;
  const collapsed = minimapWrap.classList.toggle("is-collapsed");
  minimapToggleBtn.textContent = collapsed ? "+" : "−";
  minimapToggleBtn.blur();
});

minimapCanvas?.addEventListener("click", (e) => {
  e.stopPropagation();
  const rect = minimapCanvas.getBoundingClientRect();
  const u = (e.clientX - rect.left) / Math.max(1, rect.width);
  const v = (e.clientY - rect.top) / Math.max(1, rect.height);
  const wx = (u * 2 - 1) * MINIMAP_WORLD_HALF;
  const wz = (v * 2 - 1) * MINIMAP_WORLD_HALF;
  engine?.teleportToLocation?.(wx, wz, 0, { enterWalk: true });
  showToast(`Teleported to (${Math.round(wx)}, ${Math.round(wz)})`, 2000);
});

function renderMinimap() {
  if (!minimapCanvas || !minimapWrap || minimapWrap.classList.contains("is-collapsed") || isOgCapture) {
    return;
  }
  const ctx = minimapCanvas.getContext("2d");
  if (!ctx) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const toMap = (wx, wz) => [
    ((wx / MINIMAP_WORLD_HALF + 1) * 0.5) * w,
    ((wz / MINIMAP_WORLD_HALF + 1) * 0.5) * h,
  ];

  // Ocean background
  ctx.fillStyle = "#12324d";
  ctx.fillRect(0, 0, w, h);

  // Island landmass
  const [cx, cz] = toMap(0, 0);
  const islandR = (108 / MINIMAP_WORLD_HALF) * (w * 0.5);
  ctx.fillStyle = "#2b5e3c";
  ctx.beginPath();
  ctx.arc(cx, cz, islandR, 0, Math.PI * 2);
  ctx.fill();

  // Main town roads
  ctx.strokeStyle = "rgba(220, 226, 236, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - islandR * 0.72, cz);
  ctx.lineTo(cx + islandR * 0.72, cz);
  ctx.moveTo(cx, cz - islandR * 0.72);
  ctx.lineTo(cx, cz + islandR * 0.72);
  ctx.stroke();

  // Game Zones & Landmarks
  const zones = [
    { x: 0, z: 88, color: "#ae3ec9" }, // Mega Obby
    { x: 88, z: 0, color: "#ffd43b" }, // Pet Sim
    { x: -88, z: 0, color: "#ff6b6b" }, // DOORS
    { x: -46, z: -82, color: "#74c0fc" }, // NDS
    { x: 46, z: -82, color: "#ff922b" }, // Blox Fruits
    { x: 52, z: 36, color: "#ff6b35" }, // Airstrip
    { x: 68, z: 36, color: "#ff4db8" }, // Vice Blox Beach
  ];
  for (const z of zones) {
    const [mx, my] = toMap(z.x, z.z);
    ctx.fillStyle = z.color;
    ctx.beginPath();
    ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // User-built creations
  if (worldData?.creations) {
    ctx.fillStyle = "#ffe066";
    for (const c of worldData.creations) {
      if (c.isSeed || c.isCompanion) continue;
      const [bx, bz] = toMap(c.x || 0, c.z || 0);
      ctx.fillRect(bx - 1.5, bz - 1.5, 3, 3);
    }
  }

  // Saved Home Marker
  const home = loadSavedHome();
  const [hx, hy] = toMap(home.x, home.z);
  ctx.fillStyle = "#38d9a9";
  ctx.beginPath();
  ctx.arc(hx, hy, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Live GTA Vehicles & Player
  const snap = engine?.getMinimapState?.();
  if (snap) {
    // Weapon pedestals: gold diamonds (hollow when already picked up)
    if (Array.isArray(snap.weaponPeds)) {
      for (const ped of snap.weaponPeds) {
        const [mx2, my2] = toMap(ped.x, ped.z);
        ctx.save();
        ctx.translate(mx2, my2);
        ctx.rotate(Math.PI / 4);
        if (ped.available) {
          ctx.fillStyle = "#f4c44e";
          ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
        } else {
          ctx.strokeStyle = "rgba(244,196,78,0.55)";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-2.2, -2.2, 4.4, 4.4);
        }
        ctx.restore();
      }
    }
    if (Array.isArray(snap.vehicles)) {
      for (const v of snap.vehicles) {
        const [vx, vz] = toMap(v.x, v.z);
        if (v.chasing) {
          ctx.fillStyle = Math.floor(Date.now() / 220) % 2 === 0 ? "#ff3b3b" : "#339af0";
        } else {
          ctx.fillStyle =
            v.kind === "aircraft"
              ? "#ff922b"
              : v.kind === "airboat"
                ? "#35d0ba"
                : v.subKind === "police"
                  ? "#339af0"
                  : "#ff4d4f";
        }
        ctx.beginPath();
        ctx.arc(vx, vz, v.driven || v.chasing ? 4.3 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const [px, pz] = toMap(snap.px || 0, snap.pz || 0);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-(snap.pyaw || 0));
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

window.setInterval(renderMinimap, 80);

characterBuilder = createCharacterBuilderController({
  dialogEl: avatarDialog,
  onChange(app) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
  },
  onSave(app) {
    engine?.setLocalAppearance?.(app);
    syncAvatarSwatchDot(app);
    mpClient?.sendProfile(app);
  },
});

avatarDialog?.addEventListener("close", () => {
  lastAvatarDialogCloseMs = performance.now();
  avatarBtn?.blur();
  queueMicrotask(() => avatarBtn?.blur());
});

avatarDialog?.querySelector('[data-cb-action="wave"]')?.addEventListener("click", () => {
  engine?.triggerLocalWave?.();
  mpClient?.sendEmote("wave");
});

syncAvatarSwatchDot(engine?.getLocalAppearance?.() || characterBuilder?.getAppearance?.());

avatarBtn?.addEventListener("click", () => {
  if (isOgCapture) return;
  avatarBtn?.blur();
  hoverCard.hidden = true;
  resetWalkJoystick();
  engine?.releaseWalkPointerLock?.();
  characterBuilder?.open(engine?.getLocalAppearance?.());
});

walkEscHintBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  engine?.setDragMode("pan");
  walkEscHintBtn.blur();
});

window.__geminIslandCharacterBuilder = characterBuilder;

camPanBtn?.addEventListener("click", () => {
  engine.setDragMode("pan");
});

camOrbitBtn?.addEventListener("click", () => {
  engine.setDragMode("orbit");
});

camWalkBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  if (engine.isFirstPerson()) {
    engine.setDragMode("pan");
    return;
  }
  if (uiState === "picking" || uiState === "composing") {
    hideError();
    chosenSpot = null;
    uiState = "idle";
    syncDockUI();
  }
  engine.setDragMode("walk");
  camWalkBtn.blur();
});

recenterBtn?.addEventListener("click", () => {
  engine.recenterCamera();
  engine.setDragMode("pan");
});

window.addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType === "touch" && !sawTouchInput) {
      sawTouchInput = true;
      syncWalkJoystickVisibility();
    }
  },
  { passive: true },
);

window.addEventListener("resize", () => {
  syncWalkJoystickVisibility();
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || currentCamMode !== "walk" || isMobileWalkViewport();
  }
});

window.addEventListener("blur", () => {
  if (joyPointerId !== null) resetWalkJoystick();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" && joyPointerId !== null) {
    resetWalkJoystick();
  }
});

function updateWalkJoystickFromPoint(clientX, clientY) {
  if (!walkJoystick) return;
  const rect = walkJoystick.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxPx = Math.max(24, rect.width * 0.31);
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clampedPx = Math.min(maxPx, dist);
  const ux = dist > 1e-4 ? dx / dist : 0;
  const uy = dist > 1e-4 ? dy / dist : 0;

  const maxSvg = 34;
  const svgX = ux * (clampedPx / maxPx) * maxSvg;
  const svgY = uy * (clampedPx / maxPx) * maxSvg;
  walkJoystickKnob?.setAttribute("transform", `translate(${svgX.toFixed(1)} ${svgY.toFixed(1)})`);

  const rawMag = clampedPx / maxPx;
  const deadzone = 0.08;
  const eff = rawMag <= deadzone ? 0 : (rawMag - deadzone) / (1 - deadzone);
  const moveRight = ux * eff;
  const moveFwd = -uy * eff;

  walkJoyUp?.classList.toggle("is-lit", moveFwd > 0.28);
  walkJoyDown?.classList.toggle("is-lit", moveFwd < -0.28);
  walkJoyLeft?.classList.toggle("is-lit", moveRight < -0.28);
  walkJoyRight?.classList.toggle("is-lit", moveRight > 0.28);

  engine?.setJoystickInput(moveRight, moveFwd);
}

if (walkJoystick) {
  walkJoystick.addEventListener("contextmenu", (e) => e.preventDefault());

  walkJoystick.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    walkJoystick.classList.add("is-active");
    hoverCard.hidden = true;
    try {
      walkJoystick.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may omit active capture handles
    }
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  walkJoystick.addEventListener("pointermove", (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  const endJoystickGesture = (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    resetWalkJoystick();
  };

  walkJoystick.addEventListener("pointerup", endJoystickGesture);
  walkJoystick.addEventListener("pointercancel", endJoystickGesture);
  walkJoystick.addEventListener("lostpointercapture", endJoystickGesture);
}

function syncDockUI() {
  if (isOgCapture) return;

  addBtn.hidden = true;
  pickSpotPill.hidden = true;
  bottomBuilder.hidden = true;
  buildingPill.hidden = true;
  readyGotoBtn.hidden = true;
  locateMineBtn.hidden = true;

  if (myCreationId && uiState !== "ready") {
    uiState = "placed";
  }

  switch (uiState) {
    case "picking":
      pickSpotPill.hidden = false;
      engine.setSpotPickerState({
        mode: "picking",
        ...(chosenSpot ? { x: chosenSpot.x, z: chosenSpot.z } : {}),
      });
      break;
    case "composing":
      bottomBuilder.hidden = false;
      engine.setPreviewPrompt(promptInput.value);
      engine.setSpotPickerState({
        mode: "staked",
        x: chosenSpot?.x ?? 16,
        z: chosenSpot?.z ?? 10,
      });
      break;
    case "building":
      buildingPill.hidden = false;
      renderActiveJobLabel();
      engine.setSpotPickerState({
        mode: "building",
        x: chosenSpot?.x ?? 16,
        z: chosenSpot?.z ?? 10,
      });
      break;
    case "ready": {
      readyGotoBtn.hidden = false;
      const name = readyCreation?.name || "your creation";
      readyGotoLabel.textContent = `Ready · Go to ${name}`;
      engine.setSpotPickerState({ mode: "hidden" });
      break;
    }
    case "placed": {
      locateMineBtn.hidden = false;
      const mine = worldData?.creations?.find((c) => c.id === myCreationId);
      locateMineLabel.textContent = mine ? `Locate · ${mine.name}` : "Locate yours";
      engine.setSpotPickerState({ mode: "hidden" });
      break;
    }
    default:
      addBtn.hidden = false;
      engine.setSpotPickerState({ mode: "hidden" });
      break;
  }
}

async function pollActiveJob() {
  if (!activeJob || jobPollInFlight) return;
  jobPollInFlight = true;
  try {
    const res = await fetch(`/api/job?id=${encodeURIComponent(activeJob.jobId)}`, {
      headers: buildVisitorHeaders(),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data?.visitorToken) storeVisitorToken(data.visitorToken);
    if (!data.ok || !data.job) return;

    const job = data.job;
    if (job.status === "done") {
      stopJobTracking();
      sculptBtn.disabled = false;
      if (data.world) {
        worldData = data.world;
        engine.applyWorldSnapshot(worldData);
      }
      if (data.feeds) {
        engine.applyLiveFeeds(data.feeds);
      }
      myCreationId = job.creationId || data.world?.myCreationId || myCreationId;
      readyCreation =
        job.creation || worldData?.creations?.find((c) => c.id === myCreationId) || null;
      uiState = "ready";
      engine?.playBuildReadyChime?.();
      syncDockUI();
      return;
    }

    if (job.status === "failed") {
      stopJobTracking();
      sculptBtn.disabled = false;
      if (job.creationId) {
        myCreationId = job.creationId;
        uiState = "placed";
        syncDockUI();
        return;
      }
      uiState = "composing";
      syncDockUI();
      showFormError(job.error || "Could not build that right now — try again.");
      return;
    }

    activeJob = { ...job };
    renderActiveJobLabel();
  } catch {
    // ignore transient poll hiccups; next tick or WS broadcast will recover
  } finally {
    jobPollInFlight = false;
  }
}

function startTrackingJob(jobInfo) {
  stopJobTracking();
  activeJob = { ...jobInfo };
  uiState = "building";
  syncDockUI();

  jobPollInterval = setInterval(() => {
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    }
  }, 2500);
}

// Dynamically resize the 3D staked plot on the island as the visitor describes tiny vs colossal subjects!
promptInput.addEventListener("input", () => {
  engine.setPreviewPrompt(promptInput.value);
});

// 1. Click "+ Add" -> pick where on the island it will go
addBtn.addEventListener("click", () => {
  if (engine.isFirstPerson()) {
    engine.setDragMode("pan");
  }
  if (myCreationId) {
    const mine = worldData?.creations?.find((c) => c.id === myCreationId);
    uiState = "placed";
    syncDockUI();
    showToast(
      mine
        ? `Today's build (${mine.name}) is already placed — click Locate to visit it!`
        : "Today's build is already placed — click Locate to visit it!",
      3200,
    );
    return;
  }
  hoverCard.hidden = true;
  engine.setPreviewPrompt(promptInput.value);
  uiState = "picking";
  syncDockUI();
});

cancelPickBtn.addEventListener("click", () => {
  chosenSpot = null;
  uiState = "idle";
  syncDockUI();
});

moveSpotBtn.addEventListener("click", () => {
  uiState = "picking";
  syncDockUI();
});

closeBuilderBtn.addEventListener("click", () => {
  hideError();
  chosenSpot = null;
  uiState = "idle";
  syncDockUI();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "`" || e.code === "Backquote") {
    const t = e.target;
    const typing =
      t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      (t instanceof HTMLElement && t.isContentEditable);
    if (!typing && !avatarDialog?.open) {
      e.preventDefault();
      document.body.classList.toggle("photo-mode");
    }
    return;
  }
  if (e.key === "Escape" && document.body.classList.contains("photo-mode")) {
    document.body.classList.remove("photo-mode");
    return;
  }
  if (e.key === "Escape") {
    if (
      characterBuilder?.isOpen?.() ||
      (avatarDialog &&
        (avatarDialog.open || (e.target instanceof Node && avatarDialog.contains(e.target)))) ||
      performance.now() - lastAvatarDialogCloseMs < 80
    ) {
      return;
    }
    if (uiState === "picking" || uiState === "composing") {
      e.preventDefault();
      hideError();
      chosenSpot = null;
      uiState = "idle";
      syncDockUI();
    } else if (engine.isFirstPerson()) {
      e.preventDefault();
      hoverCard.hidden = true;
      engine.setDragMode("pan");
    }
  }
});

worldCanvas.addEventListener("pointerleave", () => {
  hoverCard.hidden = true;
});

readyGotoBtn.addEventListener("click", () => {
  if (!myCreationId) return;
  hoverCard.hidden = true;
  uiState = "placed";
  syncDockUI();
  engine.focusCreationById(myCreationId);
  const mine = worldData?.creations?.find((c) => c.id === myCreationId) || readyCreation;
  if (mine) {
    const desc = mine.description || mine.behavior?.statusLine || "";
    showToast(desc ? `${mine.name} — ${desc}` : mine.name, 4600);
  }
});

locateMineBtn.addEventListener("click", () => {
  if (!myCreationId) return;
  hoverCard.hidden = true;
  engine.focusCreationById(myCreationId);
  const mine = worldData?.creations?.find((c) => c.id === myCreationId);
  if (mine) {
    const desc = mine.description || mine.behavior?.statusLine || "";
    showToast(desc ? `${mine.name} — ${desc}` : mine.name);
  }
});

async function resizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format"));
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const c = document.createElement("canvas");
        c.width = Math.max(1, width);
        c.height = Math.max(1, height);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function showFormError(msg) {
  formError.textContent = msg;
  formError.hidden = false;
}

function hideError() {
  formError.hidden = true;
}

async function handleSelectedFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    showFormError("Choose a PNG, JPG, or WebP image.");
    return;
  }
  hideError();
  try {
    selectedImageDataUrl = await resizeImageFile(file);
    dropPreviewImg.src = selectedImageDataUrl;
    dropEmpty.hidden = true;
    dropPreviewWrap.hidden = false;
  } catch (err) {
    showFormError(err.message || "Could not process that image.");
  }
}

imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (file) handleSelectedFile(file);
});

clearImageBtn.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  selectedImageDataUrl = null;
  imageInput.value = "";
  dropPreviewImg.removeAttribute("src");
  dropPreviewWrap.hidden = true;
  dropEmpty.hidden = false;
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer?.files?.[0];
  if (file) handleSelectedFile(file);
});

window.addEventListener("paste", (e) => {
  if (uiState !== "composing") return;
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const f = item.getAsFile();
      if (f) handleSelectedFile(f);
      break;
    }
  }
});

// Enqueue build into the multi-user workshop queue -> close builder immediately so visitor can explore while watching live build stages!
sculptBtn.addEventListener("click", async () => {
  if (uiState === "building") return;
  hideError();
  const prompt = promptInput.value.trim();
  if (!prompt && !selectedImageDataUrl) {
    showFormError("Add a photo or short description first.");
    return;
  }

  if (window.__bloxStaticMode) {
    showFormError("GitHub Pages 靜態版支援全鎮探索、開車、換裝與 5 大遊戲；AI 蓋建築需連接本機或 Render 後端伺服器。");
    return;
  }

  engine.setPreviewPrompt(prompt);
  const spotX = chosenSpot?.x ?? null;
  const spotZ = chosenSpot?.z ?? null;

  uiState = "building";
  sculptBtn.disabled = true;
  buildingPillLabel.textContent = "Approving query…";
  if (buildingPillSub) {
    buildingPillSub.textContent = "Being built by the AI model";
  }
  syncDockUI();

  try {
    const res = await fetch("/api/build", {
      method: "POST",
      headers: buildVisitorHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      }),
      body: JSON.stringify({
        prompt,
        imageDataUrl: selectedImageDataUrl || undefined,
        x: spotX,
        z: spotZ,
      }),
    });
    const data = await res.json();
    if (data?.visitorToken) storeVisitorToken(data.visitorToken);

    if (!res.ok || !data.ok) {
      sculptBtn.disabled = false;
      if (data.alreadyPlaced && data.myCreationId) {
        myCreationId = data.myCreationId;
        uiState = "placed";
        const existingName =
          worldData?.creations?.find((c) => c.id === data.myCreationId)?.name || "your creation";
        showToast(
          `You already built “${existingName}” today — one creation per visitor per day. New builds unlock tomorrow!`,
          3200,
        );
        syncDockUI();
        return;
      }
      uiState = "composing";
      syncDockUI();
      showFormError(data.error || "Could not build that right now — try again.");
      return;
    }

    if (data.job) {
      startTrackingJob(data.job);
      return;
    }

    // Direct synchronous fallback if ever returned
    sculptBtn.disabled = false;
    worldData = data.world;
    myCreationId = data.creation.id;
    readyCreation = data.creation;
    if (data.feeds) engine.applyLiveFeeds(data.feeds);
    engine.applyWorldSnapshot(worldData);
    uiState = "ready";
    engine?.playBuildReadyChime?.();
    syncDockUI();
  } catch {
    sculptBtn.disabled = false;
    uiState = "composing";
    syncDockUI();
    showFormError("Network hiccup while building — try again.");
  }
});

promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sculptBtn.click();
  }
});

async function refreshLiveFeeds() {
  if (window.__bloxStaticMode) return;
  try {
    const res = await fetch("/api/feeds");
    if (!res.ok) return;
    const data = await res.json();
    if (data.ok && data.feeds) {
      engine.applyLiveFeeds(data.feeds);
    }
  } catch {
    // ignore transient feed errors
  }
}

async function refreshDailyEligibility() {
  if (isOgCapture || window.__bloxStaticMode || uiState === "building" || uiState === "ready") return;
  try {
    const res = await fetch("/api/world", {
      headers: buildVisitorHeaders(),
    });
    if (!res.ok) return;
    const latest = await res.json();
    if (latest?.visitorToken) storeVisitorToken(latest.visitorToken);
    worldData = latest;
    myCreationId = latest.myCreationId || null;
    engine.applyWorldSnapshot(worldData);
    if (latest.myActiveJob && !myCreationId) {
      startTrackingJob(latest.myActiveJob);
    } else if (!myCreationId && uiState === "placed") {
      uiState = "idle";
      syncDockUI();
    }
  } catch {
    // ignore transient network errors
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    } else {
      refreshDailyEligibility();
    }
  }
});

function handleWorldMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "queue_tick" && activeJob && uiState === "building") {
    const qIdx = Array.isArray(msg.queuedIds) ? msg.queuedIds.indexOf(activeJob.jobId) : -1;
    const activeEntry = Array.isArray(msg.sculpting)
      ? msg.sculpting.find((s) => s.jobId === activeJob.jobId)
      : null;
    if (qIdx >= 0) {
      activeJob.status = "queued";
      activeJob.phase = "queued";
      activeJob.position = qIdx + 1;
      renderActiveJobLabel();
    } else if (activeEntry) {
      activeJob.status = "sculpting";
      if (activeEntry.phase) {
        activeJob.phase = activeEntry.phase;
      } else if (activeJob.phase === "queued") {
        activeJob.phase = "sculpting";
      }
      activeJob.position = 0;
      renderActiveJobLabel();
    }
    pollActiveJob();
    return;
  }

  if ((msg.type === "creation_placed" || msg.type === "world_updated") && msg.world) {
    worldData = {
      ...msg.world,
      myCreationId,
    };
    engine.applyWorldSnapshot(worldData);
    if (uiState === "building" && activeJob) {
      pollActiveJob();
    } else if (uiState === "placed" || uiState === "ready") {
      syncDockUI();
    }
    refreshLiveFeeds();

    if (
      msg.type === "creation_placed" &&
      msg.creation &&
      msg.creation.id !== myCreationId &&
      uiState !== "building"
    ) {
      showToast(`Someone built "${msg.creation.name}" in Bloxisland!`, 4200);
    }
  }
}

// ---------------- Bloxisland Quick-Teleport Map & Day/Sunset/Night Controls ----------------
const BLOXISLAND_GAMES = [
  {
    id: "obby",
    title: "Mega Obby",
    sub: "7 stages · Moving platforms, lasers & truss tower",
    tag: "7 Stages",
    toast: "Mega Obby! WASD to move · Space to jump · Drag mouse to orbit camera.",
  },
  {
    id: "petsim",
    title: "Pet Simulator 99",
    sub: "Smash coins & hatch 3D pets that follow you!",
    tag: "3D Pets",
    toast: "Pet Simulator 99! Collect glowing coins and hatch 3D Roblox pets!",
  },
  {
    id: "doors",
    title: "DOORS Hotel",
    sub: "Escape Door 005 · Hide in Wardrobes from Rush!",
    tag: "Horror",
    toast: "DOORS Hotel! Reach Door 005 — hide in a green Wardrobe when lights flicker!",
  },
  {
    id: "nds",
    title: "Natural Disaster Survival",
    sub: "Climb the tower to survive Flood, Tornado & Meteors!",
    tag: "Survival",
    toast: "Natural Disaster Survival! Climb the yellow truss ladder to survive!",
  },
  {
    id: "bloxfruits",
    title: "Blox Fruits Dojo",
    sub: "Eat glowing Devil Fruits for speed & jump powers!",
    tag: "Powers",
    toast: "Blox Fruits Dojo! Eat a Devil Fruit for super powers & smash training dummies!",
  },
];

const BLOXISLAND_LANDMARKS = [
  { label: "Vice Blox Beach & Club", tag: "GTA6", x: 68, z: 42, yaw: 0 },
  { label: "Leonida Swamp Airboat", tag: "Boat", x: 64, z: 52, yaw: -Math.PI * 0.5 },
  { label: "Skyhawk Airstrip (Plane)", tag: "Fly", x: 46, z: 36, yaw: -Math.PI * 0.5 },
  { label: "Brookhaven Sports Car", tag: "Drive", vehicleId: "sports" },
  { label: "Brookhaven Police Cruiser", tag: "Drive", vehicleId: "police" },
  { label: "Oof Spawn & Stud Towers", tag: "Physics", x: 0.2, z: 5.5, yaw: 0 },
  { label: "Stud Hammer & Blox SMG", tag: "Weapon", x: 5.4, z: 3.5, yaw: -Math.PI / 2 },
  { label: "Bloxy Bat & Brick Shotgun", tag: "Weapon", x: -4.4, z: 3.5, yaw: Math.PI / 2 },
  { label: "Stud Pistol", tag: "Weapon", x: -4.6, z: 8.5, yaw: -Math.PI / 2 },
  { label: "Neon Katana", tag: "Weapon", x: -4.2, z: -6.4, yaw: 0 },
  { label: "Bloxy Cola & Epic Face", tag: "Meme", x: 11.5, z: -6.2, yaw: -Math.PI * 0.5 },
  { label: "Work at a Pizza Place", tag: "Physics", x: 20.4, z: 5.2, yaw: -Math.PI * 0.5 },
  { label: "NDS Weather Tower", tag: "Micro", x: 54.5, z: 50.0, yaw: -Math.PI * 0.5 },
  { label: "HUSS! Streetball Court", tag: "Grind", x: 10.6, z: 11.4, yaw: 0 },
  { label: "Goldfish B-Day Party", tag: "VIP", x: -9.6, z: 11.4, yaw: 0 },
  { label: "Mega Obby (7 Stages)", tag: "Game", gameId: "obby" },
  { label: "Pet Simulator 99", tag: "Game", gameId: "petsim" },
  { label: "DOORS Hotel", tag: "Game", gameId: "doors" },
  { label: "Disaster Survival", tag: "Game", gameId: "nds" },
  { label: "Blox Fruits Dojo", tag: "Game", gameId: "bloxfruits" },
  { label: "Spawn Plaza", tag: "Center", x: 0, z: 4, yaw: 0 },
  { label: "Town Hall", tag: "North", x: 0, z: -27, yaw: 0 },
  { label: "Police Station", tag: "NW", x: -24, z: -28, yaw: 0 },
  { label: "Hospital", tag: "NE", x: 24, z: -28, yaw: 0 },
  { label: "Pizza Diner", tag: "West", x: -29, z: -12, yaw: Math.PI / 2 },
  { label: "Fire Station", tag: "West", x: -29, z: 12, yaw: Math.PI / 2 },
  { label: "BloxMart 24/7", tag: "East", x: 29, z: -12, yaw: -Math.PI / 2 },
  { label: "BloxBank", tag: "East", x: 29, z: 12, yaw: -Math.PI / 2 },
  { label: "High School", tag: "South", x: -18, z: 28, yaw: Math.PI },
  { label: "BloxArcade", tag: "South", x: 18, z: 27, yaw: Math.PI },
  { label: "Happy Home", tag: "Suburb", x: -58, z: -16, yaw: Math.PI / 2 },
  { label: "Brookhaven Villa", tag: "Estates", x: 58, z: -16, yaw: -Math.PI / 2 },
  { label: "Skate Park", tag: "North", x: 0, z: -59, yaw: 0 },
];

const BLOXISLAND_CHARACTERS = [
  { label: "Tralalero Tralala", tag: "Brainrot", id: "blox-char-tralalero", x: -7, z: 3 },
  { label: "Tung Tung Sahur", tag: "Brainrot", id: "blox-char-tungtung", x: 13, z: -14 },
  { label: "Bombardiro Croc", tag: "Brainrot", id: "blox-char-bombardiro", x: 28, z: -24 },
  { label: "Cappuccino Ninja", tag: "Brainrot", id: "blox-char-cappuccino", x: -29, z: -4 },
  { label: "Ballerina Mug", tag: "Brainrot", id: "blox-char-ballerina", x: 6, z: -8 },
  { label: "Lirili Larila", tag: "Brainrot", id: "blox-char-lirili", x: -24, z: 16 },
  { label: "Boneca Ambalabu", tag: "Brainrot", id: "blox-char-ambalabu", x: 24, z: -12 },
  { label: "Gubby (Bunny)", tag: "Meme", id: "blox-char-gubby", x: 10, z: 8 },
  { label: "The Figure (DOORS)", tag: "DOORS", id: "blox-char-figure", x: -54, z: 14 },
  { label: "1x1x1x1 (Forsaken)", tag: "Myth", id: "blox-char-1x1x1x1", x: -16, z: -20 },
  { label: "c00lkidd (Forsaken)", tag: "Myth", id: "blox-char-coolkidd", x: 6, z: 24 },
  { label: "Chimpanzini", tag: "Brainrot", id: "blox-char-bananini", x: -16, z: 14 },
  { label: "Seek (DOORS)", tag: "Roblox", id: "blox-char-seek", x: 16, z: 27 },
  { label: "Blue (Rainbow)", tag: "Roblox", id: "blox-char-rf-blue", x: -12, z: 27 },
  { label: "Piggy", tag: "Roblox", id: "blox-char-piggy", x: -58, z: -8 },
  { label: "Cameraman", tag: "Roblox", id: "blox-char-cameraman", x: -10, z: -27 },
];

function closeTeleportMenu() {
  if (!teleportMenu) return;
  teleportMenu.hidden = true;
  teleportBtn?.setAttribute("aria-expanded", "false");
  syncTopMenuZIndex();
}

function closeGamesMenu() {
  if (!gamesMenu) return;
  gamesMenu.hidden = true;
  gamesBtn?.setAttribute("aria-expanded", "false");
  syncTopMenuZIndex();
}

function launchRobloxGame(gameId) {
  closeTeleportMenu();
  closeGamesMenu();
  const meta = BLOXISLAND_GAMES.find((g) => g.id === gameId);
  engine?.teleportToGame?.(gameId, true);
  if (meta?.toast) {
    showToast(meta.toast, 4000);
  }
}

function populateGamesMenu() {
  if (!gamesListEl) return;
  gamesListEl.innerHTML = "";
  for (const g of BLOXISLAND_GAMES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "games-item";
    btn.setAttribute("role", "menuitem");
    btn.innerHTML = `<span class="games-item-main"><span class="games-item-title">${g.title}</span><span class="games-item-sub">${g.sub}</span></span><span class="games-item-tag">${g.tag}</span>`;
    btn.addEventListener("click", () => launchRobloxGame(g.id));
    gamesListEl.appendChild(btn);
  }
}

function populateTeleportMenu() {
  if (teleportLandmarksEl) {
    teleportLandmarksEl.innerHTML = "";
    for (const loc of BLOXISLAND_LANDMARKS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "teleport-item";
      btn.setAttribute("role", "menuitem");
      btn.innerHTML = `<span>${loc.label}</span><span class="teleport-item-tag">${loc.tag}</span>`;
      btn.addEventListener("click", () => {
        if (loc.gameId) {
          launchRobloxGame(loc.gameId);
        } else if (loc.vehicleId) {
          const vLoc = engine?.getGtaVehicleLocation?.(loc.vehicleId);
          if (vLoc) {
            engine?.teleportToLocation?.(vLoc.x + 2.6, vLoc.z, vLoc.yaw, { enterWalk: true });
            closeTeleportMenu();
            showToast(`Teleported to ${vLoc.name}`, 2400);
          }
        } else {
          engine?.teleportToLocation?.(loc.x, loc.z, loc.yaw);
          closeTeleportMenu();
          showToast(`Teleported to ${loc.label}`, 2400);
        }
      });
      teleportLandmarksEl.appendChild(btn);
    }
  }
  if (teleportCharactersEl) {
    teleportCharactersEl.innerHTML = "";
    for (const ch of BLOXISLAND_CHARACTERS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "teleport-item";
      btn.setAttribute("role", "menuitem");
      btn.innerHTML = `<span>${ch.label}</span><span class="teleport-item-tag">${ch.tag}</span>`;
      btn.addEventListener("click", () => {
        const ent = engine?.getCreationEntity?.(ch.id);
        if (ent && typeof ent.x === "number" && typeof ent.z === "number") {
          engine?.teleportToLocation?.(ent.x, ent.z, 0);
        } else {
          engine?.focusCreationById?.(ch.id) || engine?.teleportToLocation?.(ch.x, ch.z, 0);
        }
        closeTeleportMenu();
        showToast(`Spotted ${ch.label}!`, 2600);
      });
      teleportCharactersEl.appendChild(btn);
    }
  }
}

populateGamesMenu();
populateTeleportMenu();

townBrandBtn?.addEventListener("click", () => {
  closeTeleportMenu();
  closeGamesMenu();
  engine?.teleportToLocation?.(0, 4, 0);
  showToast("Welcome to Bloxisland Spawn Plaza!", 2200);
});

gamesBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeTeleportMenu();
  if (!gamesMenu) return;
  const nextOpen = gamesMenu.hidden;
  gamesMenu.hidden = !nextOpen;
  gamesBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  syncTopMenuZIndex();
});

gameHudActionBtn?.addEventListener("click", () => {
  engine?.triggerGameQuickAction?.();
  gameHudActionBtn.blur();
});

obbyRespawnBtn?.addEventListener("click", () => {
  const sp = engine?.respawnAtObbyCheckpoint?.();
  if (sp) showToast(`Respawned at Stage ${sp.stage}`, 1800);
});

if (obbyStageDotsEl) {
  for (let n = 1; n <= 7; n++) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "obby-stage-dot";
    dot.dataset.stage = String(n);
    dot.textContent = String(n);
    dot.title = `Jump to Stage ${n}`;
    dot.setAttribute("aria-label", `Jump to Obby Stage ${n}`);
    dot.addEventListener("click", () => {
      const sp = engine?.teleportToObby?.(n);
      if (sp) showToast(`Jumped to Stage ${n}`, 1600);
    });
    obbyStageDotsEl.appendChild(dot);
  }
}

obbyResetBtn?.addEventListener("click", () => {
  engine?.resetObbyCourse?.();
  showToast("Mega Obby reset to Stage 1!", 2200);
});

walkJumpBtn?.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine?.triggerJump?.();
});

teleportBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeGamesMenu();
  if (!teleportMenu) return;
  const nextOpen = teleportMenu.hidden;
  teleportMenu.hidden = !nextOpen;
  teleportBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  syncTopMenuZIndex();
});

// ---------------- GTA 6: Blox Leonida Phone & Wanted HUD ----------------
function escapeHtmlStr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderGta6Ui(st) {
  const s = st || engine?.getGta6State?.();
  if (!s) return;
  if (gtaCashPillEl) gtaCashPillEl.textContent = `B$${s.cash}`;
  if (phoneCashEl) phoneCashEl.textContent = `B$${s.cash}`;

  if (wantedHudEl && wantedStarsEl) {
    const stars = wantedStarsEl.querySelectorAll(".w-star");
    stars.forEach((el, idx) => {
      el.classList.toggle("is-lit", idx < s.wantedStars);
    });
    wantedHudEl.classList.toggle("is-chased", s.wantedStars > 0 && !s.evading);
    wantedHudEl.classList.toggle("is-evading", s.wantedStars > 0 && s.evading);
  }
  if (wantedEvadeTagEl) {
    wantedEvadeTagEl.hidden = !(s.wantedStars > 0 && s.evading);
  }

  if (phoneFeedListEl && Array.isArray(s.feedPosts)) {
    phoneFeedListEl.innerHTML = s.feedPosts
      .map(
        (p) =>
          `<div class="phone-post"><div class="phone-post-head"><span class="phone-post-handle">${escapeHtmlStr(p.handle)}</span><span class="phone-post-likes">&#9829; ${p.likes}</span></div><div>${escapeHtmlStr(p.text)}</div></div>`,
      )
      .join("");
  }

  document.querySelectorAll(".duo-card[data-protagonist]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-protagonist") === s.protagonist);
  });

  if (phoneRecordStatsEl) {
    phoneRecordStatsEl.innerHTML = `
      <div class="record-stat-box"><small>Wanted Level</small><strong>${s.wantedStars} / 5 &#9733;</strong></div>
      <div class="record-stat-box"><small>Bank Balance</small><strong>B$${s.cash}</strong></div>
      <div class="record-stat-box"><small>Shattered</small><strong>${s.shatteredCount}</strong></div>
      <div class="record-stat-box"><small>Top Speed</small><strong>${s.topSpeedKmh} km/h</strong></div>
    `;
  }
  if (phoneBribeBtn) {
    phoneBribeBtn.disabled = s.wantedStars <= 0;
    phoneBribeBtn.textContent =
      s.wantedStars > 0 ? `Pay Bribe (B$${s.bribeCost})` : "No Active Heat";
  }
}
renderGta6Ui();

function closeBloxPhone() {
  if (bloxPhoneEl) bloxPhoneEl.hidden = true;
  if (phoneBtn) phoneBtn.setAttribute("aria-expanded", "false");
}

function toggleBloxPhone() {
  if (!bloxPhoneEl) return;
  closeTeleportMenu();
  closeGamesMenu();
  closeAudioMenu();
  closeControlsMenu();
  const nextOpen = bloxPhoneEl.hidden;
  bloxPhoneEl.hidden = !nextOpen;
  if (phoneBtn) phoneBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  if (nextOpen) renderGta6Ui();
}

phoneBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleBloxPhone();
});

phoneCloseBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeBloxPhone();
});

document.querySelectorAll(".phone-tab[data-phone-tab]").forEach((tab) => {
  tab.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = tab.getAttribute("data-phone-tab");
    document.querySelectorAll(".phone-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
    document.querySelectorAll(".phone-pane").forEach((pane) => {
      pane.hidden = pane.getAttribute("data-phone-pane") !== target;
    });
  });
});

let lastBloxTokPostAt = 0;
phoneSelfieBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const now = Date.now();
  if (now - lastBloxTokPostAt < 30_000) {
    const waitSec = Math.ceil((30_000 - (now - lastBloxTokPostAt)) / 1000);
    showToast(`BloxTok cooldown — post again in ${waitSec}s`, 1800);
    return;
  }
  lastBloxTokPostAt = now;
  const st = engine?.getGta6State?.();
  const who = st?.protagonist === "lucia" ? "@Lucia_ViceBlox" : "@Jason_Leonida";
  engine?.postBloxTokClip?.("Cruising Blox Leonida live on BloxTok! 🌴🔥 #BloxGTA6");
  const cur = engine?.getGta6State?.();
  if (cur) renderGta6Ui(cur);
  showToast(`Posted on BloxTok as ${who}!`, 2000);
});

document.querySelectorAll(".duo-card[data-protagonist]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const who = btn.getAttribute("data-protagonist");
    if (who) {
      engine?.switchProtagonist?.(who);
      renderGta6Ui();
    }
  });
});

document.querySelectorAll(".valet-btn[data-valet]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const kind = btn.getAttribute("data-valet");
    const res = engine?.summonGtaVehicle?.(kind);
    if (res) {
      showToast(`Valet delivered ${res.name} nearby!`, 2400);
      closeBloxPhone();
    }
  });
});

phoneBribeBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  const res = engine?.payGta6Bribe?.();
  if (res?.ok) {
    showToast(`Paid B$${res.cost} bribe — Wanted level cleared!`, 2400);
  } else if (res?.error) {
    showToast(res.error, 2200);
  }
  renderGta6Ui();
});

document.addEventListener("click", (e) => {
  if (teleportMenu && !teleportMenu.hidden && !teleportMenu.contains(e.target) && e.target !== teleportBtn) {
    closeTeleportMenu();
  }
  if (gamesMenu && !gamesMenu.hidden && !gamesMenu.contains(e.target) && e.target !== gamesBtn) {
    closeGamesMenu();
  }
  if (audioMenu && !audioMenu.hidden && !audioMenu.contains(e.target) && !audioBtn?.contains(e.target)) {
    closeAudioMenu();
  }
  if (controlsMenu && !controlsMenu.hidden && !controlsMenu.contains(e.target) && !controlsBtn?.contains(e.target)) {
    closeControlsMenu();
  }
  if (bloxPhoneEl && !bloxPhoneEl.hidden && !bloxPhoneEl.contains(e.target) && !phoneBtn?.contains(e.target)) {
    closeBloxPhone();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (teleportMenu && !teleportMenu.hidden) closeTeleportMenu();
    if (gamesMenu && !gamesMenu.hidden) closeGamesMenu();
    if (audioMenu && !audioMenu.hidden) closeAudioMenu();
    if (controlsMenu && !controlsMenu.hidden) closeControlsMenu();
    if (bloxPhoneEl && !bloxPhoneEl.hidden) closeBloxPhone();
    return;
  }
  const tag = e.target?.tagName?.toUpperCase?.() || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.querySelector?.("dialog[open]")) {
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === "KeyP") {
    e.preventDefault();
    toggleBloxPhone();
  } else if (e.code === "KeyC") {
    e.preventDefault();
    const cur = engine?.getGta6State?.()?.protagonist;
    engine?.switchProtagonist?.(cur === "jason" ? "lucia" : "jason");
    renderGta6Ui();
  }
});

hussBtn?.addEventListener("click", () => {
  closeTeleportMenu();
  closeGamesMenu();
  engine?.triggerHussEmote?.({ enterWalk: true });
  hussBtn.blur();
});

const TIME_ORDER = ["huss", "day", "sunset", "night"];
const TIME_META = {
  huss: {
    label: "Huss Dusk",
    svg: `<path d="M12 10V3M4.93 10.93l1.41 1.41M2 18h20M19.07 10.93l-1.41 1.41M16 18a4 4 0 0 0-8 0" />`,
  },
  day: {
    label: "Day",
    svg: `<circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2 12h2.2M19.8 12H22M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55" />`,
  },
  sunset: {
    label: "Sunset",
    svg: `<path d="M12 10V3M4.93 10.93l1.41 1.41M2 18h20M19.07 10.93l-1.41 1.41M16 18a4 4 0 0 0-8 0" />`,
  },
  night: {
    label: "Night",
    svg: `<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />`,
  },
};

timeBtn?.addEventListener("click", () => {
  const cur = engine?.getTimeOfDay?.() || "huss";
  const next = TIME_ORDER[(TIME_ORDER.indexOf(cur) + 1) % TIME_ORDER.length];
  engine?.setTimeOfDay?.(next);
  const meta = TIME_META[next] || TIME_META.huss;
  if (timeLabelEl) timeLabelEl.textContent = meta.label;
  if (timeIconEl) timeIconEl.innerHTML = meta.svg;
  timeBtn.setAttribute("aria-label", `${meta.label} — Switch time of day`);
});

const SEASON_ORDER = ["spring", "summer", "autumn", "winter"];
const SEASON_META = {
  spring: {
    label: "Spring",
    toast: "Spring — Sakura petals & warm breeze",
    svg: `<path d="M12 7.5a4.5 4.5 0 1 1 4.5 4.5M12 7.5A4.5 4.5 0 1 0 7.5 12M12 7.5V9m-4.5 3a4.5 4.5 0 1 0 4.5 4.5M7.5 12H9m7.5 0a4.5 4.5 0 1 1-4.5 4.5m4.5-4.5H15m-3 4.5V15" /><circle cx="12" cy="12" r="1.4" fill="currentColor" />`,
  },
  summer: {
    label: "Summer",
    toast: "Summer — Sunlit dust motes & night fireflies",
    svg: `<circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55" />`,
  },
  autumn: {
    label: "Autumn",
    toast: "Autumn — Wind-swept falling maple leaves",
    svg: `<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />`,
  },
  winter: {
    label: "Winter",
    toast: "Winter — Drifting snowflakes & frosty rooftops",
    svg: `<path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93" /><path d="M10 4l2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2" />`,
  },
};

seasonBtn?.addEventListener("click", () => {
  const cur = engine?.getSeason?.() || "spring";
  const next = SEASON_ORDER[(SEASON_ORDER.indexOf(cur) + 1) % SEASON_ORDER.length];
  engine?.setSeason?.(next);
  const meta = SEASON_META[next] || SEASON_META.spring;
  seasonBtn.dataset.season = next;
  if (seasonLabelEl) seasonLabelEl.textContent = meta.label;
  if (seasonIconEl) seasonIconEl.innerHTML = meta.svg;
  seasonBtn.setAttribute("aria-label", `${meta.label} — Switch season atmosphere`);
  showToast(meta.toast, 2800);
});

if (!isOgCapture && !isStaticHost) {
  mpClient = createMultiplayerClient({
    multiplayerEnabled: !isOgCapture,
    getLocalPose: () => engine?.getLocalMultiplayerPose?.(),
    getLocalProfile: () => engine?.getLocalAppearance?.(),
    getExtraHeaders: () => buildVisitorHeaders(),
    onWorldMessage: handleWorldMessage,
    onStatusChange(status) {
      if (status?.state === "offline") {
        setMultiplayerOfflineUi(true, status.status);
        showToast("多人模式離線（驗證被拒，已停止背景輪詢）", 3200);
      } else if (status?.state === "ws" || status?.state === "http") {
        setMultiplayerOfflineUi(false);
      }
    },
    onWelcome(msg) {
      engine?.syncMultiplayerWelcome?.(msg?.players || []);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerJoin(player, msg) {
      engine?.upsertRemotePlayer?.(player);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerPose(poseMsg) {
      engine?.updateRemotePlayerPose?.(poseMsg);
    },
    onPeerProfile(profileMsg) {
      engine?.updateRemotePlayerProfile?.(profileMsg);
    },
    onPeerEmote(emoteMsg) {
      engine?.triggerRemotePlayerEmote?.(emoteMsg);
    },
    onPeerLeave(id, msg) {
      engine?.removeRemotePlayer?.(id);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onOnlineCountChange(count) {
      updateOnlinePill(count);
    },
  });
}

window.__geminIslandMp = mpClient;

async function loadStaticWorldSnapshot() {
  const staticRes = await fetch("./static-world.json");
  if (!staticRes.ok) {
    throw new Error(`static-world.json HTTP ${staticRes.status}`);
  }
  window.__bloxStaticMode = true;
  if (mpClient?.dispose) {
    try {
      mpClient.dispose();
    } catch {
      // ignore
    }
    mpClient = null;
    window.__geminIslandMp = null;
  }
  updateOnlinePill(1);
  return await staticRes.json();
}

async function initWorld() {
  try {
    let loaded = null;
    if (isStaticHost || window.__bloxStaticMode) {
      loaded = await loadStaticWorldSnapshot();
    } else {
      try {
        const res = await fetch("/api/world", {
          headers: buildVisitorHeaders(),
        });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          loaded = await res.json();
        } else {
          loaded = await loadStaticWorldSnapshot();
        }
      } catch {
        loaded = await loadStaticWorldSnapshot();
      }
    }

    if (loaded) {
      worldData = loaded;
      if (worldData?.visitorToken) storeVisitorToken(worldData.visitorToken);
      myCreationId = worldData.myCreationId || myCreationId || null;
      engine.applyWorldSnapshot(worldData);
      if (!isOgCapture) {
        if (myCreationId) {
          uiState = "placed";
          syncDockUI();
        } else if (worldData.myActiveJob) {
          startTrackingJob(worldData.myActiveJob);
        } else {
          uiState = "idle";
          syncDockUI();
        }
      }
    }
  } catch (err) {
    console.error("Failed to fetch initial world:", err);
  }

  if (!window.__bloxStaticMode) {
    refreshLiveFeeds();
    if (!isOgCapture) {
      setInterval(refreshLiveFeeds, 90_000);
      setInterval(refreshDailyEligibility, 10 * 60_000);
    }
  }
}

initWorld();
