// ClearIsland v1.0.1 for jinsb (iOS 27.0 – 27.2.1, iPhone 16 Pro Max)
// Scans ALL SystemAperture / Curtain / GainMap windows & layers to remove the
// black connecting pill while keeping Live Activities, Music, Timers, Calls alive.

let enabled = true;
let didLogTree = false;
const savedBgColors = new WeakMap();

function numPref(key, fallback) {
  const v = pref(key);
  return typeof v === "number" && !Number.isNaN(v) ? v : fallback;
}

function boolPref(key, fallback) {
  const v = pref(key);
  return typeof v === "boolean" ? v : fallback;
}

function safeClassName(obj) {
  try {
    return String(obj.class());
  } catch (_) {
    return "";
  }
}

function isProtectedContentView(name) {
  return (
    name.includes("Content") ||
    name.includes("Element") ||
    name.includes("Portal") ||
    name.includes("Host") ||
    name.includes("Scene") ||
    name.includes("Activity") ||
    name.includes("Label") ||
    name.includes("Image") ||
    name.includes("Symbol") ||
    name.includes("Button") ||
    name.includes("Text") ||
    name.includes("Glyph") ||
    name.includes("Package") ||
    name.includes("Mica") ||
    name.includes("Canvas") ||
    name.includes("Video") ||
    name.includes("Player")
  );
}

function isBackgroundCandidate(name) {
  return (
    name.includes("Curtain") ||
    name.includes("GainMap") ||
    name.includes("Background") ||
    name.includes("Backdrop") ||
    name.includes("Shadow") ||
    name.includes("KeyLine") ||
    name.includes("Keyline") ||
    name.includes("Platter") ||
    name.includes("Border") ||
    name.includes("Mask") ||
    name.includes("Blur") ||
    name.includes("Pill")
  );
}

function isBlackColor(colorObj) {
  if (!colorObj) return false;
  try {
    const desc = String(colorObj);
    // Matches "UIExtendedGrayColorSpace 0 1", "UIDeviceWhiteColorSpace 0 1", "UIExtendedSRGBColorSpace 0 0 0 1", etc.
    if (desc.includes("ColorSpace 0 1") || desc.includes("ColorSpace 0 0 0 1")) return true;
    if (desc.includes("gray 0 ") || desc.includes(" 0 0 0 1")) return true;
  } catch (_) {}
  return false;
}

function getAllApertureWindows() {
  const result = [];
  const UIWindow = cls("UIWindow");
  if (!UIWindow) return result;
  try {
    const allWins = UIWindow.allWindowsIncludingInternalWindows_onlyVisibleWindows_(true, false);
    if (!allWins) return result;
    for (const w of allWins) {
      const name = safeClassName(w);
      if (
        name.includes("Aperture") ||
        name.includes("Curtain") ||
        name.includes("GainMap") ||
        name.includes("Island") ||
        name.includes("Jindo")
      ) {
        result.push(w);
      }
    }
  } catch (_) {}
  return result;
}

function isApertureActive() {
  try {
    for (const c of views("SBSystemApertureContainerView")) {
      const f = c.frame();
      if (Array.isArray(f) && f.length === 4) {
        if (f[2] > 142 || f[3] > 48) return true;
      }
    }
  } catch (_) {}
  return false;
}

function shouldHideNow() {
  if (!enabled) return false;
  if (boolPref("onlyWhenIdle", false) && isApertureActive()) return false;
  return true;
}

function setViewVisibility(v, hide, targetAlpha) {
  if (!v) return;
  try {
    whenGone(v, "setHidden:", 0);
    whenGone(v, "setAlpha:", 1);
    if (hide) {
      if (targetAlpha <= 0.01) {
        if (!v.isHidden()) v.setHidden_(true);
        if (v.alpha() !== 0) v.setAlpha_(0);
      } else {
        if (v.isHidden()) v.setHidden_(false);
        if (Math.abs(v.alpha() - targetAlpha) > 0.01) v.setAlpha_(targetAlpha);
      }
    } else {
      if (v.isHidden()) v.setHidden_(false);
      if (v.alpha() !== 1) v.setAlpha_(1);
    }
  } catch (_) {}
}

function clearBlackBackground(v, hide, targetAlpha) {
  if (!v) return;
  const UIColor = cls("UIColor");
  if (!UIColor) return;
  try {
    const cur = v.backgroundColor();
    if (hide) {
      if (isBlackColor(cur)) {
        if (!savedBgColors.has(v)) savedBgColors.set(v, cur);
        if (targetAlpha <= 0.01) {
          v.setBackgroundColor_(UIColor.clearColor());
        } else {
          v.setBackgroundColor_(UIColor.colorWithWhite_alpha_(0.0, targetAlpha));
        }
      }
    } else if (savedBgColors.has(v)) {
      v.setBackgroundColor_(savedBgColors.get(v));
      savedBgColors.delete(v);
    }
  } catch (_) {}
}

function walkApertureSubtree(view, hideCurtain, hideGainMap, targetAlpha, depth, dumpLines) {
  if (!view || depth > 10) return;

  const vName = safeClassName(view);
  if (dumpLines && dumpLines.length < 36) {
    let fStr = "";
    try {
      const f = view.frame();
      if (Array.isArray(f) && f.length === 4) {
        fStr = `[${Math.round(f[0])},${Math.round(f[1])},${Math.round(f[2])}x${Math.round(f[3])}]`;
      }
    } catch (_) {}
    let bgStr = "";
    try {
      const bg = view.backgroundColor();
      if (bg) bgStr = isBlackColor(bg) ? " bg=BLACK" : " bg=color";
    } catch (_) {}
    dumpLines.push(`${" ".repeat(depth)}${vName} ${fStr}${bgStr}`);
  }

  if (isProtectedContentView(vName)) return;

  // Check black backgroundColor on generic container/wrapper views inside Aperture windows
  if (depth > 0) {
    clearBlackBackground(view, hideCurtain || hideGainMap, targetAlpha);
  }

  let subs = null;
  try {
    subs = view.subviews();
  } catch (_) {
    return;
  }
  if (!subs) return;

  for (const sub of subs) {
    const name = safeClassName(sub);
    if (!name || isProtectedContentView(name)) {
      continue;
    }
    if (name.includes("Curtain")) {
      setViewVisibility(sub, hideCurtain, targetAlpha);
      continue;
    }
    if (name.includes("GainMap")) {
      setViewVisibility(sub, hideGainMap, targetAlpha);
      continue;
    }
    if (isBackgroundCandidate(name)) {
      setViewVisibility(sub, hideCurtain || hideGainMap, targetAlpha);
      continue;
    }
    walkApertureSubtree(sub, hideCurtain, hideGainMap, targetAlpha, depth + 1, dumpLines);
  }
}

// Hide keyLine outline cleanly on SBSystemApertureContainerView
let turnKeyLine = null;
if (cls("SBSystemApertureContainerView")) {
  try {
    turnKeyLine = always("SBSystemApertureContainerView", "keyLineStyle", 0);
  } catch (_) {}
}

function apply() {
  const activeHide = shouldHideNow();
  const hideCurtain = activeHide && boolPref("hideCurtain", true);
  const hideGainMap = activeHide && boolPref("hideGainMap", true);
  const hideOutline = activeHide && boolPref("hideOutline", true);
  const targetAlpha = numPref("bgAlpha", 0);

  if (turnKeyLine) {
    try {
      turnKeyLine(hideOutline);
    } catch (_) {}
  }

  // 1. Direct curtain classes
  const curtainClasses = [
    "_SBSystemApertureMagiciansCurtainView",
    "SBSystemApertureMagiciansCurtainView",
    "_SBSystemApertureCurtainView",
    "SBSystemApertureCurtainView"
  ];
  for (const cname of curtainClasses) {
    if (!cls(cname)) continue;
    for (const v of views(cname)) {
      setViewVisibility(v, hideCurtain, targetAlpha);
    }
  }

  // 2. Direct GainMap classes
  const gainMapClasses = [
    "_SBGainMapView",
    "_SBSystemApertureGainMapView",
    "SBSystemApertureGainMapView",
    "_SBSAGainMapView"
  ];
  for (const gname of gainMapClasses) {
    if (!cls(gname)) continue;
    for (const v of views(gname)) {
      setViewVisibility(v, hideGainMap, targetAlpha);
    }
  }

  // 3. Container background ivars
  const bgKeys = [
    "_backgroundView",
    "_containerBackgroundParent",
    "_backgroundGroupingView",
    "_shadowView",
    "_blobEnablementViewport",
    "_curtainView",
    "_gainMapView"
  ];
  if (cls("SBSystemApertureContainerView")) {
    for (const c of views("SBSystemApertureContainerView")) {
      clearBlackBackground(c, hideCurtain || hideGainMap, targetAlpha);
      for (const key of bgKeys) {
        try {
          const bg = c.valueForKey_(key);
          if (bg && !isProtectedContentView(safeClassName(bg))) {
            setViewVisibility(bg, hideCurtain || hideGainMap, targetAlpha);
          }
        } catch (_) {}
      }
    }
  }

  // 4. Scan ALL Aperture / Curtain / GainMap windows (including SBSystemApertureCurtainWindow!)
  const apertureWins = getAllApertureWindows();
  const dumpLines = !didLogTree ? [] : null;

  for (const win of apertureWins) {
    const wName = safeClassName(win);
    if (wName.includes("Curtain")) {
      // Dedicated curtain window (only draws black connecting bridge, never Live Activities!)
      setViewVisibility(win, hideCurtain, targetAlpha);
    }
    walkApertureSubtree(win, hideCurtain, hideGainMap, targetAlpha, 0, dumpLines);
  }

  if (!didLogTree) {
    didLogTree = true;
    log("ClearIsland v1.0.1: found " + apertureWins.length + " aperture window(s): " + apertureWins.map(safeClassName).join(", "));
    if (dumpLines && dumpLines.length > 0) {
      log("ClearIsland tree:\n" + dumpLines.join("\n"));
    }
  }
}

// Keep SpringBoard from re-showing curtain or gain map during transitions
for (const cname of [
  "_SBSystemApertureMagiciansCurtainView",
  "SBSystemApertureMagiciansCurtainView",
  "_SBGainMapView",
  "_SBSystemApertureGainMapView"
]) {
  if (!cls(cname)) continue;
  try {
    hook(cname, "setHidden:", (self, orig, hidden) => {
      const isGain = cname.includes("GainMap");
      const wantHide = shouldHideNow() && (isGain ? boolPref("hideGainMap", true) : boolPref("hideCurtain", true));
      const targetAlpha = numPref("bgAlpha", 0);
      if (wantHide && targetAlpha <= 0.01) {
        return orig(true);
      }
      return orig(hidden);
    });
  } catch (_) {}
}

apply();
onPrefs(() => apply());
onSwitch(state => {
  enabled = state;
  apply();
});
every(1.0, () => apply());

log("ClearIsland v1.0.1 ready on " + (device && device.model ? device.model : "iPhone") + " iOS " + (device && device.system ? device.system : "27"));
