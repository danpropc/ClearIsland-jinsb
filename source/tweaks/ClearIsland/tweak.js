// ClearIsland for jinsb (iOS 27.0 – 27.2.1, iPhone 16 Pro Max)
// Removes the black connecting background of Dynamic Island while keeping
// all Live Activities, Now Playing, Timers, Calls, and interactive content alive.

let enabled = true;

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
    name.includes("Glyph")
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
    name.includes("Border")
  );
}

function isApertureActive() {
  // Detect whether any SBSystemApertureContainerView is currently expanded beyond idle pill (~126x37pt)
  try {
    for (const c of views("SBSystemApertureContainerView")) {
      const f = c.frame();
      if (Array.isArray(f) && f.length === 4) {
        if (f[2] > 140 || f[3] > 46) return true;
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

function walkApertureSubtree(view, hideCurtain, hideGainMap, targetAlpha, depth) {
  if (!view || depth > 8) return;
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

    // Recurse into generic wrapper views inside SBSystemApertureWindow only
    walkApertureSubtree(sub, hideCurtain, hideGainMap, targetAlpha, depth + 1);
  }
}

// Fast zero-overhead keyLineStyle hook (hides glowing outline around pill)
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

  // 1. Direct curtain views (the black bridge connecting Face ID & camera)
  const curtainClasses = [
    "_SBSystemApertureMagiciansCurtainView",
    "SBSystemApertureMagiciansCurtainView",
    "_SBSystemApertureCurtainView"
  ];
  for (const cname of curtainClasses) {
    if (!cls(cname)) continue;
    for (const v of views(cname)) {
      setViewVisibility(v, hideCurtain, targetAlpha);
    }
  }

  // 2. Direct GainMap views (HDR black mask layer behind Dynamic Island)
  const gainMapClasses = [
    "_SBGainMapView",
    "_SBSystemApertureGainMapView",
    "SBSystemApertureGainMapView"
  ];
  for (const gname of gainMapClasses) {
    if (!cls(gname)) continue;
    for (const v of views(gname)) {
      setViewVisibility(v, hideGainMap, targetAlpha);
    }
  }

  // 3. Container background ivars on SBSystemApertureContainerView & SBSystemApertureViewController
  const bgKeys = [
    "_backgroundView",
    "_containerBackgroundParent",
    "_backgroundGroupingView",
    "_shadowView",
    "_blobEnablementViewport"
  ];
  if (cls("SBSystemApertureContainerView")) {
    for (const c of views("SBSystemApertureContainerView")) {
      for (const key of bgKeys) {
        try {
          const bg = c.valueForKey_(key);
          if (bg && !isProtectedContentView(safeClassName(bg))) {
            setViewVisibility(bg, hideCurtain || hideGainMap, targetAlpha);
          }
        } catch (_) {}
      }
      // Also clear solid black backgroundColor on the container itself if present
      try {
        const UIColor = cls("UIColor");
        if (UIColor) {
          if (hideCurtain && targetAlpha <= 0.01) {
            c.setBackgroundColor_(UIColor.clearColor());
          }
        }
      } catch (_) {}
    }
  }

  // 4. Safe scoped subtree walk ONLY inside SBSystemApertureWindow (never touches other UI!)
  if (cls("SBSystemApertureWindow")) {
    for (const win of views("SBSystemApertureWindow")) {
      walkApertureSubtree(win, hideCurtain, hideGainMap, targetAlpha, 0);
    }
  }
}

// Keep SpringBoard from re-showing the curtain or gain map during transitions
for (const cname of ["_SBSystemApertureMagiciansCurtainView", "_SBGainMapView", "_SBSystemApertureGainMapView"]) {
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

log("ClearIsland loaded on " + (device && device.model ? device.model : "iPhone") + " iOS " + (device && device.system ? device.system : "27"));
