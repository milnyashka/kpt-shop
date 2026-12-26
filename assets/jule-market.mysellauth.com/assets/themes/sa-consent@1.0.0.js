/*! sa-consent 1.0.0 - SellAuth storefront cookie consent runtime */
(function () {
  'use strict';

  if (window.saConsent) return;

  var cfg = window.saConsentConfig || {};
  var COOKIE = 'sa_cookie_consent';
  var CATS = ['functional', 'analytics', 'marketing'];
  var ANALYTICS_COOKIES = /^(_ga|_gid|_gat|__utm)/;
  var MARKETING_COOKIES = /^(_fbp|_fbc|_gcl_au|_gcl_aw|fr)$/;

  var state = readCookie();
  var effMode = null;
  var listeners = [];
  var ui = null;
  var queuedShow = null;
  var ran = { functional: false, analytics: false, marketing: false };
  var defaultPushed = false;

  var CSS = [
    '.sa-cc{position:fixed;z-index:2147483000;font:inherit;line-height:1.5;color:var(--sa-cc-fg);box-sizing:border-box}',
    '.sa-cc *,.sa-cc *::before,.sa-cc *::after{box-sizing:inherit}',
    '.sa-cc[x-cloak]{display:none!important}',
    '.sa-cc,.sa-cc[data-scheme="light"]{--sa-cc-bg:#ffffff;--sa-cc-fg:#1c1b18;--sa-cc-muted:#5f5c56;--sa-cc-line:#dad7ce;--sa-cc-accent:#1c1b18;--sa-cc-accent-fg:#ffffff;--sa-cc-shadow:0 12px 40px rgba(28,27,24,.16)}',
    '.sa-cc[data-scheme="dark"]{--sa-cc-bg:#22252b;--sa-cc-fg:#f0efe9;--sa-cc-muted:#a5a39a;--sa-cc-line:#3a3e47;--sa-cc-accent:#f0efe9;--sa-cc-accent-fg:#1a1c21;--sa-cc-shadow:0 12px 40px rgba(0,0,0,.5)}',
    '.sa-cc-box{background:var(--sa-cc-bg);color:var(--sa-cc-fg);border:1px solid var(--sa-cc-line);box-shadow:var(--sa-cc-shadow);border-radius:12px;overflow:hidden}',
    '.sa-cc[data-pos="bar_bottom"]{left:0;right:0;bottom:0}',
    '.sa-cc[data-pos="bar_bottom"] .sa-cc-box{border-radius:0;border-left:0;border-right:0;border-bottom:0}',
    '.sa-cc[data-pos="card_left"]{left:16px;bottom:16px;width:min(420px,calc(100% - 32px))}',
    '.sa-cc[data-pos="card_right"]{right:16px;bottom:16px;width:min(420px,calc(100% - 32px))}',
    '.sa-cc[data-pos="modal"]{inset:0;display:flex;align-items:center;justify-content:center;padding:16px}',
    '.sa-cc-backdrop{position:absolute;inset:0;background:rgba(10,10,12,.45)}',
    '.sa-cc[data-pos="modal"] .sa-cc-box{position:relative;width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto}',
    '.sa-cc-inner{padding:18px 20px;display:flex;flex-direction:column;gap:12px}',
    '.sa-cc[data-pos="bar_bottom"][data-layer="banner"] .sa-cc-inner{max-width:1100px;margin:0 auto;flex-direction:row;align-items:center;gap:24px;padding:16px 28px}',
    '.sa-cc[data-pos="bar_bottom"] .sa-cc-text{flex:1;min-width:0}',
    '.sa-cc[data-pos="bar_bottom"][data-layer="prefs"] .sa-cc-inner{max-width:720px;margin:0 auto}',
    '.sa-cc-title{font-size:15px;font-weight:600;margin:0 0 2px;display:flex;justify-content:space-between;align-items:center;gap:8px}',
    '.sa-cc-msg{margin:0;font-size:13.5px;color:var(--sa-cc-muted);max-width:70ch}',
    '.sa-cc-msg a{color:var(--sa-cc-fg);text-decoration:underline;text-underline-offset:2px}',
    '.sa-cc-actions{display:flex;gap:8px;flex-wrap:wrap;flex-shrink:0}',
    '.sa-cc-btn{flex:1 1 auto;min-width:0;padding:9px 14px;border-radius:8px;border:1px solid var(--sa-cc-fg);background:transparent;color:var(--sa-cc-fg);font:inherit;font-size:13.5px;font-weight:600;line-height:1.2;white-space:nowrap;cursor:pointer;text-transform:none;letter-spacing:normal}',
    '.sa-cc-btn.sa-cc-solid{background:var(--sa-cc-accent);border-color:var(--sa-cc-accent);color:var(--sa-cc-accent-fg)}',
    '.sa-cc-btn.sa-cc-ghost{border-color:var(--sa-cc-line);color:var(--sa-cc-muted)}',
    '.sa-cc-btn:hover{filter:brightness(.96)}',
    '.sa-cc-btn:focus-visible,.sa-cc-x:focus-visible,.sa-cc-switch:focus-visible{outline:2px solid var(--sa-cc-accent);outline-offset:2px}',
    '.sa-cc-x{border:0;background:transparent;color:var(--sa-cc-muted);width:28px;height:28px;border-radius:6px;font-size:20px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}',
    '.sa-cc-cat{display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:12px 0;border-top:1px solid var(--sa-cc-line)}',
    '.sa-cc-cat:first-of-type{border-top:0;padding-top:4px}',
    '.sa-cc-cat b{font-size:13.5px;font-weight:600}',
    '.sa-cc-cat p{grid-column:1;margin:0;font-size:12.5px;color:var(--sa-cc-muted)}',
    '.sa-cc-always{grid-row:1;grid-column:2;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--sa-cc-muted);align-self:center;font-weight:600}',
    '.sa-cc-switch{grid-row:1;grid-column:2;appearance:none;-webkit-appearance:none;width:38px;height:22px;border-radius:999px;background:var(--sa-cc-line);position:relative;border:0;margin:0;cursor:pointer;align-self:center;transition:background .15s}',
    '.sa-cc-switch::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--sa-cc-bg);box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}',
    '.sa-cc-switch:checked{background:var(--sa-cc-accent)}',
    '.sa-cc-switch:checked::after{transform:translateX(16px)}',
    '.sa-cc-prefs .sa-cc-actions{margin-top:12px;padding-top:12px;border-top:1px solid var(--sa-cc-line)}',
    '.sa-cc-t{transition:opacity .2s ease,transform .2s ease}',
    '.sa-cc-from{opacity:0;transform:translateY(12px)}',
    '.sa-cc-to{opacity:1;transform:none}',
    '.sa-cc-fade{transition:opacity .2s ease}',
    '.sa-cc-fade-from{opacity:0}',
    '.sa-cc-fade-to{opacity:1}',
    '@media (prefers-reduced-motion:reduce){.sa-cc *{transition:none!important}}',
    '@media (max-width:760px){.sa-cc[data-pos="bar_bottom"][data-layer="banner"] .sa-cc-inner{flex-direction:column;align-items:stretch;gap:12px;padding:16px 20px}}'
  ].join('');

  function injectCss() {
    var el = document.createElement('style');
    el.textContent = CSS;
    (document.head || document.documentElement).appendChild(el);
  }

  function readCookie() {
    var match = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)'));
    if (!match) return null;
    try {
      var rec = JSON.parse(decodeURIComponent(match[1]));
      if (!rec || rec.v !== 1 || rec.p !== cfg.policyVersion || !rec.c) return null;
      var c = {};
      CATS.forEach(function (k) { c[k] = rec.c[k] === true; });
      rec.c = c;
      return rec;
    } catch (e) {
      return null;
    }
  }

  function writeCookie(rec) {
    var days = Math.min(365, Math.max(30, parseInt(cfg.lifetimeDays, 10) || 180));
    document.cookie = COOKIE + '=' + encodeURIComponent(JSON.stringify(rec))
      + '; path=/; max-age=' + (days * 86400) + '; SameSite=Lax'
      + (location.protocol === 'https:' ? '; Secure' : '');
  }

  function gpcOn() {
    return navigator.globalPrivacyControl === true;
  }

  function granted() {
    if (state) return state.c;
    if (effMode === 'opt_out') return { functional: true, analytics: !gpcOn(), marketing: !gpcOn() };
    return { functional: false, analytics: false, marketing: false };
  }

  function has(cat) {
    if (cat === 'necessary') return true;
    return granted()[cat] === true;
  }

  function status() {
    if (!state) return 'pending';
    return state.i ? 'implicit' : 'decided';
  }

  function snapshot() {
    var g = granted();
    return { functional: g.functional, analytics: g.analytics, marketing: g.marketing, status: status(), mode: effMode };
  }

  function emit() {
    var snap = snapshot();
    listeners.slice().forEach(function (cb) {
      try { cb(snap); } catch (e) { /* listener errors must not break consent */ }
    });
    try { document.dispatchEvent(new CustomEvent('sa:consent', { detail: snap })); } catch (e) {}
  }

  function gtagPush() {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(arguments);
  }

  function consentModeDefault() {
    if (!cfg.hasGoogle || defaultPushed) return;
    defaultPushed = true;
    gtagPush('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'granted',
      security_storage: 'granted',
      wait_for_update: 500
    });
  }

  function consentModeUpdate(c) {
    if (!cfg.hasGoogle) return;
    var ads = c.marketing ? 'granted' : 'denied';
    gtagPush('consent', 'update', {
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
      analytics_storage: c.analytics ? 'granted' : 'denied'
    });
  }

  function activate() {
    var g = granted();

    var scripts = document.querySelectorAll('script[type="text/plain"][data-consent]');
    Array.prototype.forEach.call(scripts, function (s) {
      var cat = s.getAttribute('data-consent');
      if (s.hasAttribute('data-consent-activated') || !g[cat]) return;
      s.setAttribute('data-consent-activated', '');
      ran[cat] = true;

      var n = document.createElement('script');
      Array.prototype.forEach.call(s.attributes, function (a) {
        if (a.name === 'type' || a.name === 'data-consent' || a.name === 'data-consent-activated') return;
        n.setAttribute(a.name, a.value);
      });
      n.text = s.text;
      s.parentNode.insertBefore(n, s.nextSibling);
    });

    var frames = document.querySelectorAll('[data-consent-src]');
    Array.prototype.forEach.call(frames, function (el) {
      var cat = el.getAttribute('data-consent');
      if (!g[cat] || el.getAttribute('src')) return;
      ran[cat] = true;
      el.setAttribute('src', el.getAttribute('data-consent-src'));
    });
  }

  function expireCookie(name) {
    var hosts = [''];
    var parts = location.hostname.split('.');
    for (var i = parts.length - 2; i >= 0 && i >= parts.length - 3; i--) {
      hosts.push('; domain=.' + parts.slice(i).join('.'));
    }
    hosts.forEach(function (d) {
      document.cookie = name + '=; path=/; max-age=0' + d;
    });
  }

  function purge(c) {
    document.cookie.split('; ').forEach(function (pair) {
      var name = pair.split('=')[0];
      if (!name) return;
      if ((!c.analytics && ANALYTICS_COOKIES.test(name)) || (!c.marketing && MARKETING_COOKIES.test(name))) {
        expireCookie(name);
      }
    });
    try {
      if (!c.analytics) localStorage.removeItem('attribution');
      if (!c.marketing) localStorage.removeItem('affiliate');
    } catch (e) {}
  }

  function decide(c, implicit) {
    var before = granted();
    var next = {};
    CATS.forEach(function (k) { next[k] = c[k] === true; });

    var withdrawn = CATS.some(function (k) { return before[k] && ran[k] && !next[k]; });

    state = { v: 1, p: cfg.policyVersion, m: effMode, c: next, ts: Math.floor(Date.now() / 1000), gpc: gpcOn(), i: implicit === true };
    writeCookie(state);
    consentModeUpdate(next);

    if (withdrawn) {
      purge(next);
      location.reload();
      return;
    }

    activate();
    emit();
    if (ui) ui.hide();
  }

  // IANA time zones of the EU, EEA, UK (incl. territories), Switzerland and EU outermost regions.
  var OPT_IN_ZONES = [
    'Europe/Amsterdam', 'Europe/Andorra', 'Europe/Athens', 'Europe/Belfast', 'Europe/Berlin', 'Europe/Bratislava',
    'Europe/Brussels', 'Europe/Bucharest', 'Europe/Budapest', 'Europe/Busingen', 'Europe/Copenhagen', 'Europe/Dublin',
    'Europe/Gibraltar', 'Europe/Guernsey', 'Europe/Helsinki', 'Europe/Isle_of_Man', 'Europe/Jersey', 'Europe/Lisbon',
    'Europe/Ljubljana', 'Europe/London', 'Europe/Luxembourg', 'Europe/Madrid', 'Europe/Malta', 'Europe/Mariehamn',
    'Europe/Monaco', 'Europe/Nicosia', 'Europe/Oslo', 'Europe/Paris', 'Europe/Prague', 'Europe/Riga', 'Europe/Rome',
    'Europe/San_Marino', 'Europe/Sofia', 'Europe/Stockholm', 'Europe/Tallinn', 'Europe/Vaduz', 'Europe/Vatican',
    'Europe/Vienna', 'Europe/Vilnius', 'Europe/Warsaw', 'Europe/Zagreb', 'Europe/Zurich',
    'Asia/Nicosia', 'Asia/Famagusta', 'Arctic/Longyearbyen',
    'Atlantic/Azores', 'Atlantic/Canary', 'Atlantic/Faroe', 'Atlantic/Madeira', 'Atlantic/Reykjavik', 'Africa/Ceuta',
    'America/Cayenne', 'America/Guadeloupe', 'America/Martinique', 'America/Marigot', 'America/St_Barthelemy',
    'Indian/Reunion', 'Indian/Mayotte'
  ];

  function regimeFromTimeZone() {
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (!zone) return 'opt_in';
    return OPT_IN_ZONES.indexOf(zone) !== -1 ? 'opt_in' : 'opt_out';
  }

  function resolveMode() {
    if (cfg.mode === 'opt_in' || cfg.mode === 'opt_out') return cfg.mode;
    if (state && (state.m === 'opt_in' || state.m === 'opt_out')) return state.m;
    return regimeFromTimeZone();
  }

  function show(layer) {
    if (ui) ui.show(layer);
    else queuedShow = layer;
  }

  function isDarkPage() {
    var scheme = document.documentElement.getAttribute('data-scheme');
    if (scheme === 'dark' || scheme === 'light') return scheme === 'dark';
    var bg = '';
    try { bg = getComputedStyle(document.body).backgroundColor || ''; } catch (e) {}
    var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m || (m[4] !== undefined && parseFloat(m[4]) === 0)) {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    var lum = (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255;
    return lum < 0.5;
  }

  // Theme palette custom properties, first match wins; values may be hex, rgb() or bare "r, g, b".
  var THEME_VARS = {
    bg: ['--cl-surface-raised', '--cl-surface', '--cl-card', '--cl-background-secondary', '--cl-bg-c', '--cl-background', '--cl-background-primary'],
    fg: ['--cl-t-primary', '--cl-fg-c'],
    accent: ['--cl-accent-solid', '--cl-accent'],
    accentFg: ['--cl-on-accent', '--cl-accent-text', '--cl-t-accent'],
    border: ['--cl-border']
  };

  function themeColor(names) {
    var styles;
    try { styles = getComputedStyle(document.documentElement); } catch (e) { return ''; }
    for (var i = 0; i < names.length; i++) {
      var value = (styles.getPropertyValue(names[i]) || '').trim();
      if (!value) continue;
      if (/^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(value)) return 'rgb(' + value + ')';
      if (/^\d{1,3}\s+\d{1,3}\s+\d{1,3}$/.test(value)) return 'rgb(' + value.split(/\s+/).join(', ') + ')';
      return value;
    }
    return '';
  }

  function toRgb(color) {
    var m = /^#([0-9a-f]{6})$/i.exec(color);
    if (m) { var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(color);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }

  function luminance(color) {
    var rgb = toRgb(color);
    if (!rgb) return null;
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }

  function applyColors(root) {
    var bg = themeColor(THEME_VARS.bg);
    var fg = themeColor(THEME_VARS.fg);
    var accent = themeColor(THEME_VARS.accent);
    var accentFg = themeColor(THEME_VARS.accentFg);
    var border = themeColor(THEME_VARS.border);

    if (!bg || !fg) {
      try {
        var body = getComputedStyle(document.body);
        if (!bg && toRgb(body.backgroundColor) && !/rgba\(.*,\s*0\)$/.test(body.backgroundColor)) bg = body.backgroundColor;
        if (!fg && toRgb(body.color)) fg = body.color;
      } catch (e) {}
    }

    var bgLum = bg ? luminance(bg) : null;
    root.setAttribute('data-scheme', (bgLum === null ? isDarkPage() : bgLum < 0.5) ? 'dark' : 'light');

    ['--sa-cc-bg', '--sa-cc-fg', '--sa-cc-muted', '--sa-cc-line', '--sa-cc-accent', '--sa-cc-accent-fg'].forEach(function (v) {
      root.style.removeProperty(v);
    });
    if (!bg || !fg) return;

    root.style.setProperty('--sa-cc-bg', bg);
    root.style.setProperty('--sa-cc-fg', fg);
    root.style.setProperty('--sa-cc-muted', 'color-mix(in srgb, ' + fg + ' 65%, ' + bg + ')');
    root.style.setProperty('--sa-cc-line', border || 'color-mix(in srgb, ' + fg + ' 18%, ' + bg + ')');
    if (accent) {
      root.style.setProperty('--sa-cc-accent', accent);
      var accentLum = luminance(accent);
      root.style.setProperty('--sa-cc-accent-fg', accentFg || (accentLum !== null && accentLum > 0.5 ? '#111111' : '#ffffff'));
    }
  }

  function focusables(root) {
    return Array.prototype.filter.call(
      root.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])'),
      function (el) { return !el.disabled && el.offsetParent !== null; }
    );
  }

  function trapTab(root, e) {
    if (e.key !== 'Tab') return;
    var items = focusables(root);
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // Shared controller behaviour used by both the Alpine component and the no-Alpine fallback.
  function controller(ref) {
    var root = function () { return ref.el; };
    return {
      open: false,
      layer: 'banner',
      prefs: { functional: false, analytics: false, marketing: false },
      pos: cfg.position || 'bar_bottom',
      mode: function () { return effMode || 'opt_in'; },
      show: function (layer) {
        var g = granted();
        this.prefs = { functional: g.functional, analytics: g.analytics, marketing: g.marketing };
        this.layer = layer || 'banner';
        this.open = true;
        applyColors(root());
        root().setAttribute('data-layer', this.layer);
        root().setAttribute('data-mode', this.mode());
        this.afterShow();
      },
      hide: function () { this.open = false; },
      close: function () { this.hide(); },
      showPrefs: function () { this.layer = 'prefs'; root().setAttribute('data-layer', 'prefs'); this.afterShow(); },
      back: function () { this.layer = 'banner'; root().setAttribute('data-layer', 'banner'); this.afterShow(); },
      acceptAll: function () { decide({ functional: true, analytics: true, marketing: true }); },
      rejectAll: function () { decide({ functional: false, analytics: false, marketing: false }); },
      save: function () { decide(this.prefs); },
      dismiss: function () { decide(granted(), true); },
      onKeydown: function (e) {
        if (e.key === 'Escape') {
          if (this.layer === 'prefs') this.back();
          else if (this.pos === 'modal' || this.mode() === 'opt_out') this.close();
          return;
        }
        if (this.pos === 'modal') trapTab(root(), e);
      },
      afterShow: function () {
        var self = this;
        setTimeout(function () {
          var first = root().querySelector(self.layer === 'prefs' ? '.sa-cc-prefs .sa-cc-switch, .sa-cc-prefs .sa-cc-btn' : '.sa-cc-banner .sa-cc-btn');
          if (first && self.open) first.focus({ preventScroll: true });
        }, 30);
      }
    };
  }

  function registerAlpine() {
    window.Alpine.data('saConsent', function () {
      var ref = { el: null };
      var c = controller(ref);
      c.init = function () {
        ref.el = this.$el;
        ui = this;
        if (queuedShow) { var l = queuedShow; queuedShow = null; this.show(l); }
      };
      return c;
    });
  }

  // Custom themes without Alpine: same markup, driven by data-sa-act / data-sa-cat hooks.
  function fallback(root) {
    var c = controller({ el: root });
    var render = function () {
      root.removeAttribute('x-cloak');
      root.style.display = c.open ? '' : 'none';
      Array.prototype.forEach.call(root.querySelectorAll('[data-sa-layer]'), function (el) {
        el.style.display = el.getAttribute('data-sa-layer') === c.layer ? '' : 'none';
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-sa-mode]'), function (el) {
        el.style.display = el.getAttribute('data-sa-mode') === c.mode() ? '' : 'none';
      });
      Array.prototype.forEach.call(root.querySelectorAll('.sa-cc-switch[data-sa-cat]'), function (el) {
        el.checked = c.prefs[el.getAttribute('data-sa-cat')] === true;
      });
    };
    ['show', 'hide', 'showPrefs', 'back'].forEach(function (fn) {
      var orig = c[fn];
      c[fn] = function () { orig.apply(c, arguments); render(); };
    });
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-sa-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-sa-act');
      if (typeof c[act] === 'function') c[act]();
    });
    root.addEventListener('change', function (e) {
      var cat = e.target.getAttribute && e.target.getAttribute('data-sa-cat');
      if (cat) c.prefs[cat] = e.target.checked;
    });
    root.addEventListener('keydown', function (e) { c.onKeydown(e); });
    render();
    ui = c;
    if (queuedShow) { var l = queuedShow; queuedShow = null; c.show(l); }
  }

  function bindReopen() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-cookie-settings], a[href$="#cookie-settings"]');
      if (!el) return;
      e.preventDefault();
      show('prefs');
    });
    if (location.hash === '#cookie-settings') show('prefs');
  }

  var api = {
    get: function () { return state ? JSON.parse(JSON.stringify(state)) : null; },
    has: has,
    status: status,
    mode: function () { return effMode; },
    granted: function () { var g = granted(); return { functional: g.functional, analytics: g.analytics, marketing: g.marketing }; },
    acceptAll: function () { decide({ functional: true, analytics: true, marketing: true }); },
    rejectAll: function () { decide({ functional: false, analytics: false, marketing: false }); },
    accept: function (c) { decide(c || {}); },
    open: function () { show('prefs'); },
    onChange: function (cb) {
      listeners.push(cb);
      return function () { listeners = listeners.filter(function (x) { return x !== cb; }); };
    }
  };

  window.saConsent = api;

  // Consent that predates a GPC signal is downgraded; a choice made while GPC was on stands.
  if (state && gpcOn() && !state.gpc && (state.c.analytics || state.c.marketing)) {
    state.c.analytics = false;
    state.c.marketing = false;
    state.gpc = true;
    writeCookie(state);
  }

  injectCss();
  consentModeDefault();

  if (window.Alpine) registerAlpine();
  else document.addEventListener('alpine:init', registerAlpine);

  effMode = resolveMode();

  if (state) {
    activate();
    emit();
  } else {
    if (effMode === 'opt_out') activate();
    emit();
    show('banner');
  }

  var onReady = function () {
    activate();
    bindReopen();
    setTimeout(function () {
      if (ui || window.Alpine) return;
      var root = document.querySelector('.sa-cc[x-data]');
      if (root) fallback(root);
    }, 2000);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();
})();
