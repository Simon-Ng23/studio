(function (global) {
  'use strict';

  var THEME_STORAGE_KEY = 'studio:hub:theme';
  var VALID_MODES = ['auto', 'light', 'dark'];
  var currentScript = typeof document !== 'undefined' ? document.currentScript : null;
  var mediaQuery = null;
  var pillShadow = null;
  var themeBtnEl = null;

  function readStoredMode() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(THEME_STORAGE_KEY);
      if (!raw) return 'auto';
      // Support both plain string and StudioStorage-wrapped { value, updatedAt }
      if (raw.charAt(0) === '{') {
        var parsed = JSON.parse(raw);
        if (parsed && VALID_MODES.indexOf(parsed.value) !== -1) {
          return parsed.value;
        }
      }
      return VALID_MODES.indexOf(raw) !== -1 ? raw : 'auto';
    } catch (_err) {
      return 'auto';
    }
  }

  function writeStoredMode(mode) {
    try {
      if (!global.localStorage) return;
      var payload = JSON.stringify({
        value: mode,
        updatedAt: new Date().toISOString()
      });
      global.localStorage.setItem(THEME_STORAGE_KEY, payload);
    } catch (_err) {
      // Ignore storage quota / privacy mode errors
    }
  }

  function getSystemTheme() {
    try {
      if (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (_err) {
      // Ignore
    }
    return 'light';
  }

  function resolveTheme(mode) {
    return mode === 'auto' ? getSystemTheme() : mode;
  }

  function getThemeLabel(mode) {
    if (mode === 'light') return '浅色';
    if (mode === 'dark') return '深色';
    return '跟随系统';
  }

  function getThemeIcon(mode) {
    if (mode === 'light') return '☀';
    if (mode === 'dark') return '☾';
    return '◐';
  }

  function applyTheme(mode, shouldEmit) {
    var safeMode = VALID_MODES.indexOf(mode) !== -1 ? mode : 'auto';
    var resolved = resolveTheme(safeMode);

    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.themeMode = safeMode;

      var metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'dark' ? '#111214' : '#f7f6f2');
      }
    }

    if (themeBtnEl) {
      themeBtnEl.textContent = getThemeIcon(safeMode) + ' ' + getThemeLabel(safeMode);
      themeBtnEl.setAttribute('aria-label', '切换主题（当前：' + getThemeLabel(safeMode) + '）');
      themeBtnEl.setAttribute('title', '切换主题（当前：' + getThemeLabel(safeMode) + '）');
    }

    if (pillShadow) {
      var host = pillShadow.host;
      if (host) host.setAttribute('data-theme', resolved);
    }

    if (shouldEmit && typeof global.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      global.dispatchEvent(new CustomEvent('studio:theme-change', {
        detail: { mode: safeMode, resolved: resolved }
      }));
    }

    return { mode: safeMode, resolved: resolved };
  }

  function getThemeMode() {
    return readStoredMode();
  }

  function getResolvedTheme() {
    return resolveTheme(readStoredMode());
  }

  function setThemeMode(mode) {
    var safeMode = VALID_MODES.indexOf(mode) !== -1 ? mode : 'auto';
    writeStoredMode(safeMode);
    return applyTheme(safeMode, true);
  }

  function cycleTheme() {
    var current = readStoredMode();
    var nextIdx = (VALID_MODES.indexOf(current) + 1) % VALID_MODES.length;
    return setThemeMode(VALID_MODES[nextIdx]);
  }

  function isHubHomePage() {
    if (currentScript && currentScript.getAttribute('data-hub-page') === 'true') {
      return true;
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.dataset.hubPage === 'true') return true;
    }
    return false;
  }

  function mountSubpageNav() {
    if (typeof document === 'undefined' || !document.body) return;
    if (isHubHomePage()) return;
    if (document.getElementById('personal-studio-hub-nav')) return;

    var hubUrl = (currentScript && currentScript.getAttribute('data-hub-url')) || '../index.html';
    var studioName = (currentScript && currentScript.getAttribute('data-studio-name')) || document.title || 'Studio';
    var collapsedKey = 'studio:hub:nav_collapsed';
    var isCollapsed = false;
    try {
      isCollapsed = global.localStorage && global.localStorage.getItem(collapsedKey) === '1';
    } catch (_err) {
      isCollapsed = false;
    }

    var host = document.createElement('div');
    host.id = 'personal-studio-hub-nav';
    host.setAttribute('data-theme', getResolvedTheme());
    pillShadow = host.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent = [
      ':host {',
      '  position: fixed;',
      '  top: calc(10px + env(safe-area-inset-top, 0px));',
      '  right: calc(12px + env(safe-area-inset-right, 0px));',
      '  z-index: 2147483000;',
      '  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Segoe UI", sans-serif;',
      '}',
      '.pill {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  padding: 5px 8px;',
      '  border-radius: 999px;',
      '  background: rgba(255, 255, 255, 0.88);',
      '  color: #18181b;',
      '  border: 1px solid rgba(24, 24, 27, 0.12);',
      '  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.10);',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '  font-size: 12px;',
      '  line-height: 1;',
      '}',
      ':host([data-theme="dark"]) .pill {',
      '  background: rgba(24, 24, 27, 0.86);',
      '  color: #f4f4f5;',
      '  border-color: rgba(255, 255, 255, 0.14);',
      '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);',
      '}',
      '.back {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 4px;',
      '  padding: 5px 9px;',
      '  border-radius: 999px;',
      '  background: #18181b;',
      '  color: #ffffff;',
      '  text-decoration: none;',
      '  font-weight: 600;',
      '  white-space: nowrap;',
      '}',
      ':host([data-theme="dark"]) .back {',
      '  background: #f4f4f5;',
      '  color: #18181b;',
      '}',
      '.label {',
      '  max-width: 130px;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  white-space: nowrap;',
      '  opacity: 0.78;',
      '  padding: 0 4px;',
      '}',
      'button {',
      '  appearance: none;',
      '  border: 0;',
      '  background: transparent;',
      '  color: inherit;',
      '  font: inherit;',
      '  cursor: pointer;',
      '  padding: 5px 7px;',
      '  border-radius: 999px;',
      '  white-space: nowrap;',
      '}',
      'button:hover {',
      '  background: rgba(128, 128, 128, 0.15);',
      '}',
      '.pill.collapsed .label,',
      '.pill.collapsed .theme-btn {',
      '  display: none;',
      '}',
      '@media (max-width: 480px) {',
      '  .label { display: none; }',
      '}'
    ].join('\n');

    var pill = document.createElement('nav');
    pill.className = 'pill' + (isCollapsed ? ' collapsed' : '');
    pill.setAttribute('aria-label', 'Personal Studio Hub 导航');

    var backLink = document.createElement('a');
    backLink.className = 'back';
    backLink.href = hubUrl;
    backLink.textContent = '← Hub';

    var labelSpan = document.createElement('span');
    labelSpan.className = 'label';
    labelSpan.textContent = studioName;
    labelSpan.title = studioName;

    themeBtnEl = document.createElement('button');
    themeBtnEl.type = 'button';
    themeBtnEl.className = 'theme-btn';
    var mode = readStoredMode();
    themeBtnEl.textContent = getThemeIcon(mode) + ' ' + getThemeLabel(mode);
    themeBtnEl.addEventListener('click', function () {
      cycleTheme();
    });

    var toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'collapse-btn';
    toggleBtn.textContent = isCollapsed ? '＋' : '－';
    toggleBtn.title = isCollapsed ? '展开导航栏' : '收起导航栏';
    toggleBtn.addEventListener('click', function () {
      var collapsed = pill.classList.toggle('collapsed');
      toggleBtn.textContent = collapsed ? '＋' : '－';
      toggleBtn.title = collapsed ? '展开导航栏' : '收起导航栏';
      try {
        if (global.localStorage) {
          global.localStorage.setItem(collapsedKey, collapsed ? '1' : '0');
        }
      } catch (_err) {
        // Ignore
      }
    });

    pill.appendChild(backLink);
    pill.appendChild(labelSpan);
    pill.appendChild(themeBtnEl);
    pill.appendChild(toggleBtn);
    pillShadow.appendChild(style);
    pillShadow.appendChild(pill);

    document.body.appendChild(host);
  }

  // Initialize theme immediately to prevent FOUC
  applyTheme(readStoredMode(), false);

  if (typeof global.matchMedia === 'function') {
    mediaQuery = global.matchMedia('(prefers-color-scheme: dark)');
    var onSystemChange = function () {
      if (readStoredMode() === 'auto') {
        applyTheme('auto', true);
      }
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onSystemChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(onSystemChange);
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('storage', function (ev) {
      if (ev && ev.key === THEME_STORAGE_KEY) {
        applyTheme(readStoredMode(), true);
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountSubpageNav);
    } else {
      mountSubpageNav();
    }
  }

  global.HubNav = {
    THEME_STORAGE_KEY: THEME_STORAGE_KEY,
    getThemeMode: getThemeMode,
    getResolvedTheme: getResolvedTheme,
    setThemeMode: setThemeMode,
    cycleTheme: cycleTheme,
    getThemeLabel: getThemeLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
