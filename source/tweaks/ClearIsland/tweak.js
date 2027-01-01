// ClearIsland v1.1.0 for jinsb (iOS 27.0 – 27.2.1, iPhone 16 Pro Max)
// Targets the exact iOS 27.2.1 SBSystemApertureViewController backing ivars:
//   - _containerBackgroundParent (solid black pill fill)
//   - _containerSubBackgroundParent (pill outline / shadow)
//   - _SBGainMapView & _SBSystemApertureMagiciansCurtainView
// Keeps SBSystemApertureContainerView & all Live Activities 100% alive & interactive!

let enabled = true;
let loggedOnce = false;
const touchedViews = new Set();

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

function getAllApertureWindows() {
  const result = [];
  const UIWindow = cls("UIWindow");
  if (!UIWindow) return result;
  try {
    const allWins = UIWindow.allWindowsIncludingInternalWindows_onlyVisibleWindows_(true, false);
    if (!allWins) return result;
    for (const w of allWins) {
      if (safeClassName(w) === "SBSystemApertureWindow") {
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

function applyAlphaHidden(v, hide, targetAlpha) {
  if (!v) return false;
  try {
    whenGone(v, "setHidden:", 0);
    whenGone(v, "setAlpha:", 1);
    touchedViews.add(v);
    if (hide) {
      if (targetAlpha <= 0.01) {
        if (v.alpha() !== 0) v.setAlpha_(0);
        if (!v.isHidden()) v.setHidden_(true);
      } else {
        if (v.isHidden()) v.setHidden_(false);
        if (Math.abs(v.alpha() - targetAlpha) > 0.01) v.setAlpha_(targetAlpha);
      }
    } else {
      if (v.isHidden()) v.setHidden_(false);
      if (v.alpha() !== 1) v.setAlpha_(1);
    }
    return true;
  } catch (_) {
    return false;
  }
}

function apply() {
  const activeHide = shouldHideNow();
  const hideBg = activeHide && boolPref("hideBackground", true);
  const hideGain = activeHide && boolPref("hideGainMap", true);
  const hideOutline = activeHide && boolPref("hideOutline", true);
  const targetAlpha = numPref("bgAlpha", 0);

  let vcBgCount = 0;
  let gainCount = 0;
  let curtainCount = 0;
  let containerCount = 0;

  // 1. Hide SBSystemApertureViewController's _containerBackgroundParent & _containerSubBackgroundParent
  //    These are the EXACT 2 backing layers on iOS 27.2.1 that draw the black connecting pill & outline!
  //    Live Activities live in SBSystemApertureContainerView (sibling), so they stay 100% untouched!
  const wins = getAllApertureWindows();
  for (const win of wins) {
    let vc = null;
    try {
      vc = win.rootViewController();
    } catch (_) {}

    if (vc) {
      for (const key of ["_containerBackgroundParent", "containerBackgroundParent"]) {
        try {
          const bgParent = vc.valueForKey_(key);
          if (bgParent) {
            if (applyAlphaHidden(bgParent, hideBg, targetAlpha)) vcBgCount++;
            break;
          }
        } catch (_) {}
      }
      for (const key of ["_containerSubBackgroundParent", "containerSubBackgroundParent"]) {
        try {
          const subBgParent = vc.valueForKey_(key);
          if (subBgParent) {
            if (applyAlphaHidden(subBgParent, hideOutline, targetAlpha)) vcBgCount++;
            break;
          }
        } catch (_) {}
      }
    }

    // Also check if this SBSystemApertureWindow is the inert curtain-only window (no SBSystemApertureContainerView inside)
    try {
      let hasContainer = false;
      const rootSubs = win.subviews();
      if (rootSubs) {
        const stack = [...rootSubs];
        while (stack.length > 0) {
          const cur = stack.pop();
          const cn = safeClassName(cur);
          if (cn === "SBSystemApertureContainerView") {
            hasContainer = true;
            break;
          }
          try {
            const s = cur.subviews();
            if (s) for (const ch of s) stack.push(ch);
          } catch (_) {}
        }
      }
      if (!hasContainer) {
        // Inert curtain/gain-map overlay window: hide its inner pill view without affecting Live Activities
        applyAlphaHidden(win, hideBg && hideGain, targetAlpha);
      }
    } catch (_) {}
  }

  // 2. Hide all _SBGainMapView instances (HDR black mask layer)
  for (const gname of ["_SBGainMapView", "_SBSystemApertureGainMapView"]) {
    if (!cls(gname)) continue;
    for (const v of views(gname)) {
      if (applyAlphaHidden(v, hideGain, targetAlpha)) gainCount++;
    }
  }

  // 3. Hide all _SBSystemApertureMagiciansCurtainView instances (black bridge between Face ID & Camera)
  for (const cname of ["_SBSystemApertureMagiciansCurtainView", "SBSystemApertureMagiciansCurtainView"]) {
    if (!cls(cname)) continue;
    for (const v of views(cname)) {
      if (applyAlphaHidden(v, hideBg, targetAlpha)) curtainCount++;
    }
  }

  // 4. Keep SBSystemApertureContainerView non-opaque & clear background (NEVER hide the container itself!)
  const UIColor = cls("UIColor");
  if (cls("SBSystemApertureContainerView") && UIColor) {
    for (const c of views("SBSystemApertureContainerView")) {
      containerCount++;
      try {
        if (hideBg) {
          c.setOpaque_(false);
          c.setBackgroundColor_(targetAlpha <= 0.01 ? UIColor.clearColor() : UIColor.colorWithWhite_alpha_(0.0, targetAlpha));
        } else {
          c.setBackgroundColor_(UIColor.blackColor());
        }
      } catch (_) {}
    }
  }

  if (!loggedOnce) {
    loggedOnce = true;
    log(`ClearIsland v1.1.0 ON: ${wins.length} window(s), ${vcBgCount} VC backing(s), ${gainCount} gainMap(s), ${curtainCount} curtain(s), ${containerCount} container(s)`);
  }
}

// Hooks to prevent SpringBoard from restoring black fill during animations / Live Activity transitions
if (cls("_SBGainMapView")) {
  try {
    hook("_SBGainMapView", "didMoveToWindow", (self, orig) => {
      orig();
      if (shouldHideNow() && boolPref("hideGainMap", true)) {
        applyAlphaHidden(self, true, numPref("bgAlpha", 0));
      }
    });
  } catch (_) {}
}

if (cls("_SBSystemApertureMagiciansCurtainView")) {
  try {
    hook("_SBSystemApertureMagiciansCurtainView", "didMoveToWindow", (self, orig) => {
      orig();
      if (shouldHideNow() && boolPref("hideBackground", true)) {
        applyAlphaHidden(self, true, numPref("bgAlpha", 0));
      }
    });
  } catch (_) {}
}

if (cls("SBSystemApertureContainerView")) {
  try {
    hook("SBSystemApertureContainerView", "setBackgroundColor:", (self, orig, color) => {
      if (shouldHideNow() && boolPref("hideBackground", true)) {
        const UIColor = cls("UIColor");
        const a = numPref("bgAlpha", 0);
        if (UIColor) {
          return orig(a <= 0.01 ? UIColor.clearColor() : UIColor.colorWithWhite_alpha_(0.0, a));
        }
      }
      return orig(color);
    });
    hook("SBSystemApertureContainerView", "setOpaque:", (self, orig, opaque) => {
      if (shouldHideNow() && boolPref("hideBackground", true)) {
        return orig(false);
      }
      return orig(opaque);
    });
  } catch (_) {}
}

apply();
onPrefs(() => {
  loggedOnce = false;
  apply();
});
onSwitch(state => {
  enabled = state;
  loggedOnce = false;
  apply();
  if (!state) {
    log("ClearIsland v1.1.0 OFF: đã khôi phục nền đen Dynamic Island.");
  }
});
every(0.6, () => apply());
