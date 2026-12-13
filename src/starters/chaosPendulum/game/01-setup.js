/**
 * Boot config, PocketPlay bridge helpers and gravity presets.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
var BOOT = __BOOT__;
var PP = window.PocketPlay || null;
var memStore = Object.create(null);

function reportErr(err) {
  try {
    if (PP && typeof PP.reportError === 'function') PP.reportError(err);
  } catch (_) {}
}

function haptic(style) {
  try {
    if (PP && PP.haptics && typeof PP.haptics.impact === 'function') {
      PP.haptics.impact(style || 'light');
    }
  } catch (_) {}
}

function applyRuntimeOverrides() {
  try {
    if (PP && PP.theme && typeof PP.theme.get === 'function') {
      var t = PP.theme.get();
      if (t && t.primary) {
        BOOT.palette = t;
        var r = document.documentElement;
        r.style.setProperty('--primary', t.primary);
        r.style.setProperty('--secondary', t.secondary);
        r.style.setProperty('--bg', t.bg);
        r.style.setProperty('--surface', t.surface);
        r.style.setProperty('--text', t.text);
        r.setAttribute('data-theme-mode', t.mode || 'dark');
      }
    }
    if (PP && PP.layout && typeof PP.layout.get === 'function') {
      var lay = PP.layout.get();
      if (lay && lay.buttonLayout) {
        BOOT.buttonLayout = lay.buttonLayout;
        document.documentElement.setAttribute('data-button-layout', lay.buttonLayout);
        var bar = document.getElementById('controlsBar');
        if (bar) bar.setAttribute('data-button-layout', lay.buttonLayout);
      }
      if (lay && lay.creatorName) {
        var badge = document.getElementById('creatorBadge');
        if (badge) {
          badge.textContent = 'by ' + lay.creatorName;
          badge.style.display = 'inline-flex';
        }
      }
    }
  } catch (e) {
    reportErr(e);
  }
}

async function loadPrefs() {
  try {
    if (PP && PP.storage && typeof PP.storage.get === 'function') {
      var s = await PP.storage.get('chaosPendulumPrefs');
      if (s && typeof s === 'object') return s;
    }
  } catch (e) {
    reportErr(e);
  }
  return memStore.chaosPendulumPrefs || null;
}

async function savePrefs(prefs) {
  memStore.chaosPendulumPrefs = prefs;
  try {
    if (PP && PP.storage && typeof PP.storage.set === 'function') {
      await PP.storage.set('chaosPendulumPrefs', prefs);
    }
  } catch (e) {
    reportErr(e);
  }
}

applyRuntimeOverrides();

// Gravity Presets (m/s^2)
var GRAVITIES = {
  moon: { label: 'Moon', g: 1.62 },
  earth: { label: 'Earth', g: 9.81 },
  mars: { label: 'Mars', g: 3.72 },
  jupiter: { label: 'Jupiter', g: 24.79 }
};
