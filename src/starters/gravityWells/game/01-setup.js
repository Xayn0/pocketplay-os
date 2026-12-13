/**
 * Boot config and PocketPlay bridge helpers.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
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
      var saved = await PP.storage.get('gravityWellsPrefs');
      if (saved && typeof saved === 'object') return saved;
    }
  } catch (e) {
    reportErr(e);
  }
  return memStore.gravityWellsPrefs || null;
}

async function savePrefs(prefs) {
  memStore.gravityWellsPrefs = prefs;
  try {
    if (PP && PP.storage && typeof PP.storage.set === 'function') {
      await PP.storage.set('gravityWellsPrefs', prefs);
    }
  } catch (e) {
    reportErr(e);
  }
}

applyRuntimeOverrides();
