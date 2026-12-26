(() => {
  'use strict';
  const isFile = location.protocol === 'file:';
  const fileRoot = new URL(document.documentElement.dataset.localRoot || './', location.href);
  const memory = new Map();
  try {
    const storage = window.localStorage;
    storage.setItem('__jule_probe', '1');
    storage.removeItem('__jule_probe');
    window.saStorage = storage;
  } catch {
    window.saStorage = {
      getItem: key => memory.get(String(key)) ?? null,
      setItem: (key, value) => memory.set(String(key), String(value)),
      removeItem: key => memory.delete(String(key)),
      clear: () => memory.clear()
    };
  }
  window.saCookieRead = () => {
    if (isFile) return window.saStorage.getItem('localConsentCookie') || '';
    try { return document.cookie; } catch { return ''; }
  };
  const localUrl = target => {
    if (!isFile || typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) return target;
    const url = new URL(target, 'https://local.invalid');
    const route = url.pathname.replace(/\/$/, '') || '/';
    let file;
    if (route === '/') file = 'index.html';
    else if (/^\/(products|faq|feedback|status|cart)$/.test(route)) file = 'pages' + route + '.html';
    else if (route.startsWith('/customer/')) {
      file = 'index.html';
      url.searchParams.set('login', '1');
      url.searchParams.set('back', route.split('/')[2] || 'dashboard');
    } else file = route.slice(1);
    return new URL(file + url.search + url.hash, fileRoot).href;
  };
  window.localNavigate = target => location.assign(localUrl(target));
  const demoMessage = 'Local preview: sign-in and payments are not connected. No data is sent or saved.';
  window.solveAltcha = async () => null;
  window.fetch = async () => new Response(JSON.stringify({success:false,demo:true,message:demoMessage}), {
    status: 400, headers: {'Content-Type':'application/json'}
  });
  document.addEventListener('alpine:init', () => {
    const register = Alpine.data.bind(Alpine);
    Alpine.data = (name, factory) => register(name, name === 'app' ? (...args) => {
      const app = factory(...args);
      app.appCustomer.modalRequestOtp = async function () {
        this.modalLoading = false;
        this.modalEmailError = demoMessage;
        return false;
      };
      app.appCustomer.modalLogin = async function () {
        this.modalLoading = false;
        this.modalPassword = '';
        this.modalNewPassword = '';
        this.modalOtpDigits = Array(6).fill('');
        this.modalOtpError = demoMessage;
      };
      app.appCartUi.hydrate = async function () {
        this.loading = false;
        this.fullCart = [];
        this.messages = [];
        this.quantityDeals = [];
        this.bundleOffers = [];
      };
      app.appCartUi.checkout = async function () {
        this.submitting = false;
        this.error = demoMessage;
      };
      const originalInit = app.init;
      app.init = function () {
        originalInit.call(this);
        window.addEventListener('keydown', event => {
          if (event.key === 'Escape') {
            this.appCustomer.modalClose();
            this.appCartUi.close();
          }
        });
      };
      return app;
    } : factory);
  });
  document.addEventListener('DOMContentLoaded', () => {
    if (isFile) {
      document.querySelectorAll('a[href^="/"], form[action^="/"]').forEach(element => {
        const attribute = element.tagName === 'FORM' ? 'action' : 'href';
        element.setAttribute(attribute, localUrl(element.getAttribute(attribute)));
      });
      document.addEventListener('submit', event => {
        if (!event.target.closest('#page-products')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const query = new URLSearchParams();
        for (const [name, value] of new FormData(event.target)) {
          if (String(value).trim()) query.append(name, value);
        }
        window.localNavigate('/products?' + query.toString());
      }, true);
    }
    const current = location.pathname.replace(/\/$/, '') || '/';
    document.querySelectorAll('.sa-navbar-link').forEach(link => {
      const active = new URL(link.href, location.href).pathname === current;
      link.classList.toggle('bg-t-primary/5', active);
      link.classList.toggle('text-t-primary', active);
      link.classList.toggle('text-t-muted', !active);
      link.classList.toggle('hover:text-t-primary', !active);
      link.classList.toggle('hover:bg-t-primary/5', !active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const loginHeading = document.querySelector('.sa-customer-login-modal h3');
    if (loginHeading) {
      loginHeading.id = 'login-modal-title';
      const notice = document.createElement('p');
      notice.className = 'text-xs text-t-muted mb-4';
      notice.textContent = 'Local demo · no data is sent or saved.';
      loginHeading.parentElement.after(notice);
      const close = loginHeading.parentElement.querySelector('button');
      close?.setAttribute('aria-label', 'Close login');
    }
    document.querySelectorAll('.sa-customer-login-modal input').forEach(input => input.autocomplete = 'off');
    const params = new URLSearchParams(location.search);
    document.querySelectorAll('#page-products form input[name]').forEach(input => {
      if (!params.has(input.name)) return;
      if (input.type === 'checkbox') input.checked = params.get(input.name) === input.value;
      else input.value = params.get(input.name);
    });
    document.querySelectorAll('.sa-page-feedback-link').forEach(link => {
      const url = new URL(link.href, location.href);
      const active = (url.searchParams.get('orderColumn') === (params.get('orderColumn') || 'created_at')) &&
        (url.searchParams.get('orderDirection') === (params.get('orderDirection') || 'desc'));
      for (const cls of ['bg-accent-500','border-accent-500','text-on-accent']) link.classList.toggle(cls, active);
      for (const cls of ['border-theme','text-t-muted','hover:text-t-primary','hover:bg-t-primary/5']) link.classList.toggle(cls, !active);
    });
  });
})();
