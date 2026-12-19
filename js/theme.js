/* ==========================================================================
   INNOVEXA TECHNOLOGIES — UNIFIED THEME CONTROLLER (Dark Default + Light)
   Syncs root document, Shadow DOM shell, embedded iframes, and Admin Studio.
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'innovexa-theme';

  function readStoredTheme() {
    try {
      var val = window.localStorage.getItem(STORAGE_KEY);
      if (val === 'light' || val === 'dark') return val;
    } catch (e) {}
    return 'dark';
  }

  function writeStoredTheme(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {}
  }

  function updateLogoImages(root, theme) {
    if (!root || !root.querySelectorAll) return;
    var imgs = root.querySelectorAll('img');
    imgs.forEach(function (img) {
      if (img.id === 'splashLogo' || (img.classList && img.classList.contains('splash-source-logo'))) {
        return;
      }
      var src = img.getAttribute('src') || '';
      if (!src || !/logo\.jpg|logo2\.png/i.test(src)) return;
      var nextSrc = src;
      if (theme === 'light') {
        nextSrc = src.replace(/logo\.jpg(\?.*)?$/i, function (_, q) { return 'logo2.png' + (q || ''); });
      } else {
        nextSrc = src.replace(/logo2\.png(\?.*)?$/i, function (_, q) { return 'logo.jpg' + (q || ''); });
      }
      if (nextSrc !== src) {
        img.setAttribute('src', nextSrc);
      }
    });
  }

  function updateToggleButtons(root, theme) {
    if (!root || !root.querySelectorAll) return;
    var isLight = theme === 'light';
    var nextLabel = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    var buttons = root.querySelectorAll('#themeToggle, #adminThemeToggle, #authThemeToggle, [data-theme-toggle]');
    buttons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      btn.setAttribute('aria-label', nextLabel);
      btn.setAttribute('title', nextLabel);
      if (btn.classList && typeof btn.classList.toggle === 'function') {
        btn.classList.toggle('is-light', isLight);
      }
    });
  }

  function syncShadowHosts(theme) {
    var hosts = ['shared-shell-host', 'shared-shell-footer-host'];
    hosts.forEach(function (id) {
      var host = document.getElementById(id);
      if (!host) return;
      host.setAttribute('data-theme', theme);
      if (host.shadowRoot) {
        updateToggleButtons(host.shadowRoot, theme);
        updateLogoImages(host.shadowRoot, theme);
      }
    });
  }

  function syncChildIframes(theme) {
    var frames = document.querySelectorAll('iframe');
    frames.forEach(function (frame) {
      try {
        if (frame.contentDocument && frame.contentDocument.documentElement) {
          var childWin = frame.contentWindow;
          if (childWin && childWin.InnovexaTheme && typeof childWin.InnovexaTheme.sync === 'function') {
            childWin.InnovexaTheme.sync(theme);
          } else {
            frame.contentDocument.documentElement.setAttribute('data-theme', theme);
            frame.contentDocument.documentElement.style.colorScheme = theme;
          }
        }
      } catch (e) {}
      try {
        if (frame.contentWindow) {
          frame.contentWindow.postMessage({ type: 'innovexa-theme-change', theme: theme }, '*');
        }
      } catch (e) {}
    });
  }

  function applyTheme(theme, persist) {
    var next = theme === 'light' ? 'light' : 'dark';
    var root = document.documentElement;
    if (root) {
      root.setAttribute('data-theme', next);
      root.style.colorScheme = next;
    }
    if (persist) {
      writeStoredTheme(next);
    }
    updateToggleButtons(document, next);
    updateLogoImages(document, next);
    syncShadowHosts(next);
    syncChildIframes(next);
    return next;
  }

  function sync(explicitTheme) {
    var target = (explicitTheme === 'light' || explicitTheme === 'dark')
      ? explicitTheme
      : readStoredTheme();
    return applyTheme(target, false);
  }

  function set(theme) {
    var next = applyTheme(theme, true);
    try {
      window.dispatchEvent(new CustomEvent('innovexa-theme-change', { detail: { theme: next } }));
    } catch (e) {}
    return next;
  }

  function toggle() {
    var current = document.documentElement.getAttribute('data-theme') || readStoredTheme();
    return set(current === 'light' ? 'dark' : 'light');
  }

  // Apply before first paint so stored theme renders without flash
  applyTheme(readStoredTheme(), false);

  document.addEventListener('DOMContentLoaded', function () {
    sync();
    document.querySelectorAll('iframe').forEach(function (frame) {
      frame.addEventListener('load', function () {
        syncChildIframes(readStoredTheme());
      });
    });
  });

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest
      ? e.target.closest('#themeToggle, #adminThemeToggle, #authThemeToggle, [data-theme-toggle]')
      : null;
    if (!btn) return;
    e.preventDefault();
    toggle();
  });

  window.addEventListener('shared-shell-ready', function () {
    sync();
  });

  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) {
      applyTheme(e.newValue === 'light' ? 'light' : 'dark', false);
    }
  });

  window.addEventListener('message', function (e) {
    if (e.data && (e.data.type === 'innovexa-theme-change' || e.data.type === 'innovexa-theme')) {
      applyTheme(e.data.theme === 'light' ? 'light' : 'dark', false);
    }
  });

  window.InnovexaTheme = {
    get: function () {
      return document.documentElement.getAttribute('data-theme') || readStoredTheme();
    },
    set: set,
    toggle: toggle,
    sync: sync
  };
})();
