const htmlEntities = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

const prefKey = 'listmonk_pref';
const reParam = /\{([a-z0-9-.]+)\}/ig;

export const urls = {
  api: '/api',
  admin: '/admin',
};

export const loading = {};
export const config = {};
export let lang = {};

function singular(value) {
  if (!value || !value.includes('|')) {
    return value;
  }
  return value.split('|')[0].trim();
}

function plural(value) {
  if (!value || !value.includes('|')) {
    return value;
  }
  const chunks = value.split('|');
  return (chunks[1] || chunks[0]).trim();
}

function subAllParams(value) {
  if (!value || !value.includes('{')) {
    return value;
  }
  return value.replace(reParam, (match, key) => T(key));
}

export async function loadI18n() {
  if (Object.keys(lang).length > 0) {
    return lang;
  }

  const path = window._LM_I18NFILE || '/api/lang/en';
  const resp = await fetch(path, { headers: { Accept: 'application/json' } });
  const out = await resp.json();
  lang = out && out.data ? out.data : out;
  return lang;
}

export async function loadConfig() {
  if (Object.keys(config).length > 0) {
    return config;
  }

  const data = await api('config', '/config');
  Object.assign(config, data || {});
  return config;
}

export async function init() {
  await Promise.all([loadConfig(), loadI18n()]);
  return { config, lang };
}

export function T(key) {
  if (!Object.prototype.hasOwnProperty.call(lang, key)) {
    return key;
  }
  return singular(lang[key]);
}

export function Ts(key, params = {}) {
  if (!Object.prototype.hasOwnProperty.call(lang, key)) {
    return key;
  }

  let out = singular(lang[key]);
  Object.keys(params).forEach((name) => {
    out = out.replaceAll(`{${name}}`, subAllParams(String(params[name])));
  });
  return out;
}

export function Tc(key, n, params = {}) {
  if (!Object.prototype.hasOwnProperty.call(lang, key)) {
    return key;
  }

  const out = n > 1 ? plural(lang[key]) : singular(lang[key]);
  return TsValue(out, { num: n, ...params });
}

function TsValue(value, params = {}) {
  let out = value;
  Object.keys(params).forEach((name) => {
    out = out.replaceAll(`{${name}}`, subAllParams(String(params[name])));
  });
  return out;
}

function toastVariant(typ) {
  if (!typ) {
    return 'success';
  }

  return {
    'is-success': 'success',
    success: 'success',
    'is-danger': 'danger',
    danger: 'danger',
    error: 'danger',
    'is-warning': 'warning',
    warning: 'warning',
  }[typ] || 'info';
}

export function toast(message, variant, duration) {
  if (window.ot && window.ot.toast) {
    window.ot.toast(message, '', {
      duration: duration || 3000,
      placement: 'top-right',
      variant: toastVariant(variant),
    });
    return;
  }
  window.alert(message);
}

export function confirm(message) {
  const tpl = document.getElementById('confirm-dialog-template');
  if (!tpl) {
    return Promise.resolve(window.confirm(message || T('globals.messages.confirm')));
  }

  return new Promise((resolve) => {
    const dialog = tpl.content.firstElementChild.cloneNode(true);
    const msg = dialog.querySelector('[data-confirm-message]');
    const btnCancel = dialog.querySelector('[data-confirm-cancel]');
    const btnOk = dialog.querySelector('[data-confirm-ok]');

    msg.textContent = message || T('globals.messages.confirm');
    btnCancel.textContent = T('globals.buttons.cancel');
    btnOk.textContent = T('globals.buttons.ok');

    let resolved = false;
    const done = (ok) => {
      if (resolved) {
        return;
      }
      resolved = true;
      resolve(ok);
      dialog.close();
      dialog.remove();
    };

    btnCancel.addEventListener('click', () => done(false));
    btnOk.addEventListener('click', () => done(true));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(false);
    });
    dialog.addEventListener('close', () => done(false));

    document.body.appendChild(dialog);
    dialog.showModal();
    btnOk.focus();
  });
}

export function api(name, uri, method, data) {
  loading[name] = true;

  return fetch(`${urls.api}${uri}`, {
    method: method || 'GET',
    body: data ? JSON.stringify(data) : null,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json; charset=utf-8',
    },
  }).then(async (resp) => {
    delete loading[name];

    const out = await resp.json().catch(() => ({}));
    if (resp.ok) {
      return out.data;
    }

    const message = out.message || resp.statusText;
    toast(message, 'danger');
    throw new Error(message);
  }).catch((err) => {
    delete loading[name];
    throw err;
  });
}

export function checkedValues(selector) {
  return Array.from(document.querySelectorAll(`${selector}:checked`)).map((el) => Number(el.value));
}

export const utils = {
  validateEmail: (email) => /(.+?)@(.+?)/ig.test(email),

  niceNumber: (n) => {
    if (n === null || n === undefined) {
      return 0;
    }

    let pfx = '';
    let div = 1;

    if (n >= 1.0e+9) {
      pfx = 'b';
      div = 1.0e+9;
    } else if (n >= 1.0e+6) {
      pfx = 'm';
      div = 1.0e+6;
    } else if (n >= 1.0e+4) {
      pfx = 'k';
      div = 1.0e+3;
    } else {
      return n;
    }

    const out = n / div;
    return Number.isInteger(out) ? out + pfx : out.toFixed(2) + pfx;
  },

  formatNumber: (value) => new Intl.NumberFormat().format(value),

  parseQueryIDs: (ids) => {
    if (!ids) {
      return [];
    }
    if (typeof ids === 'string' || typeof ids === 'number') {
      return [parseInt(ids, 10)];
    }
    return ids.map((id) => parseInt(id, 10));
  },

  escapeHTML: (html) => html.replace(/[&<>"'`=/]/g, (s) => htmlEntities[s]),

  titleCase: (str) => str[0].toUpperCase() + str.substr(1).toLowerCase(),

  confirm,
  toast,

  tdID: (row) => ({ 'data-id': row.id.toString() }),

  camelString: (str) => {
    const s = str.replace(/[-_\s]+(.)?/g, (match, chr) => (chr ? chr.toUpperCase() : ''));
    return s.substr(0, 1).toLowerCase() + s.substr(1);
  },

  camelKeys(obj, testFunc, keys) {
    if (obj === null) {
      return obj;
    }
    if (Array.isArray(obj)) {
      return obj.map((o) => this.camelKeys(o, testFunc, `${keys || ''}.*`));
    }
    if (obj.constructor === Object) {
      return Object.keys(obj).reduce((result, key) => {
        const keyPath = `${keys || ''}.${key}`;
        const k = testFunc === undefined || testFunc(keyPath) ? this.camelString(key) : key;
        return {
          ...result,
          [k]: this.camelKeys(obj[key], testFunc, keyPath),
        };
      }, {});
    }
    return obj;
  },

  getPref: (key) => {
    if (localStorage.getItem(prefKey) === null) {
      return null;
    }
    const prefs = JSON.parse(localStorage.getItem(prefKey));
    return key in prefs ? prefs[key] : null;
  },

  setPref: (key, value) => {
    let prefs = {};
    if (localStorage.getItem(prefKey) !== null) {
      prefs = JSON.parse(localStorage.getItem(prefKey));
    }
    prefs[key] = value;
    localStorage.setItem(prefKey, JSON.stringify(prefs));
  },
};
