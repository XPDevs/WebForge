/* WebForge user-configured backend, experimental.
   The user sets the endpoint. It is off by default and saves in this browser.
   Nothing is sent anywhere unless the user turns it on and a feature calls it.
   WebForge has no server of its own. */
(function () {
  'use strict';

  var KEY = 'wf.backend.v1';
  var MAX_URL = 2048;

  /* Returns a clean base address, '' for an empty value, or null when the
     value is not allowed. Only https works, plus http on this device for
     local testing. Sign in details, queries and fragments are not allowed. */
  function cleanUrl(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    if (raw.length > MAX_URL) return null;
    if (/[\s\u0000-\u001f]/.test(raw)) return null;
    var u;
    try { u = new URL(raw); } catch (e) { return null; }
    if (u.username || u.password || u.search || u.hash) return null;
    if (u.protocol === 'https:') {
      /* allowed */
    } else if (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) {
      /* local testing only */
    } else {
      return null;
    }
    if (!u.hostname) return null;
    return u.href.replace(/\/+$/, '');
  }

  function read() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!data || typeof data !== 'object') return { on: false, url: '' };
    var url = cleanUrl(data.url);
    if (!url) return { on: false, url: '' };
    return { on: data.on === true, url: url };
  }

  function emit(state) {
    try { window.dispatchEvent(new CustomEvent('wf-backend', { detail: state })); } catch (e) {}
  }

  /* Saves the setting. next: { on, url }. A missing url keeps the saved one.
     Returns the saved state, or null when the value is not allowed. */
  function write(next) {
    next = next || {};
    var current = read();
    var rawUrl = next.url !== undefined ? next.url : current.url;
    var url = cleanUrl(rawUrl);
    if (url === null) return null;
    var state = { on: next.on === undefined ? current.on : next.on === true, url: url };
    if (!state.url) state.on = false;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { return null; }
    emit(state);
    return state;
  }

  function join(baseUrl, path) {
    var p = String(path == null ? '' : path).trim();
    if (!p) return baseUrl;
    return baseUrl + '/' + p.replace(/^\/+/, '');
  }

  /* Sends a request to the user's backend. Rejects without a network call
     when the backend is off. The path stays on the user's own address. */
  function request(path, options) {
    var state = read();
    if (!state.on || !state.url) return Promise.reject(new Error('Backend is off'));
    options = options || {};
    var url = join(state.url, path);
    var method = String(options.method || (options.body !== undefined ? 'POST' : 'GET')).toUpperCase();
    var headers = { Accept: 'application/json' };
    if (options.headers && typeof options.headers === 'object') {
      Object.keys(options.headers).forEach(function (k) { headers[k] = options.headers[k]; });
    }
    var init = { method: method, headers: headers };
    if (options.body !== undefined) {
      if (typeof options.body === 'string') {
        init.body = options.body;
      } else {
        init.body = JSON.stringify(options.body);
        var hasType = Object.keys(headers).some(function (k) { return k.toLowerCase() === 'content-type'; });
        if (!hasType) headers['Content-Type'] = 'application/json';
      }
    }
    var timeout = Number(options.timeout) > 0 ? Number(options.timeout) : 20000;
    var ctrl = null;
    var timer = 0;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      init.signal = ctrl.signal;
    }
    return new Promise(function (resolve, reject) {
      function done(fn, value) {
        if (timer) { clearTimeout(timer); timer = 0; }
        fn(value);
      }
      if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeout);
      var task;
      try { task = fetch(url, init); } catch (err) { done(reject, err); return; }
      task.then(function (res) { done(resolve, res); }, function (err) { done(reject, err); });
    });
  }

  window.WFBackend = {
    key: KEY,
    cleanUrl: cleanUrl,
    read: read,
    write: write,
    isOn: function () { return read().on; },
    url: function () { return read().url; },
    base: function () { var s = read(); return s.on ? s.url : ''; },
    request: request
  };
})();
