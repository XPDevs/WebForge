/* Runtime font loader.
   Font files live in assets/fonts/ and are fetched here when the studio
   starts. The bytes stay in memory so single file exports can embed them and
   ZIP exports can write the shared fonts/ folder. No base64 copy is stored in
   this script. Uploaded fonts are registered from the asset library. */
(function () {
  'use strict';

  var MIME = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };
  var FORMAT = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' };

  function bytesToBase64(bytes) {
    var out = '', step = 0x8000;
    for (var i = 0; i < bytes.length; i += step) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(out);
  }

  function toDataUrl(buffer, mime) {
    return 'data:' + mime + ';base64,' + bytesToBase64(new Uint8Array(buffer));
  }

  function loadBuiltins() {
    var data = window.WFFontData || (window.WFFontData = {});
    var families = (window.StudioData && window.StudioData.FONT_FAMILIES) || {};
    return Promise.all(Object.keys(families).map(function (key) {
      var def = families[key];
      if (!def || !def.file || data[key]) return Promise.resolve();
      return fetch('assets/fonts/' + def.file, { cache: 'force-cache' }).then(function (res) {
        if (!res.ok) throw new Error('The font file could not be loaded');
        return res.arrayBuffer();
      }).then(function (buf) {
        data[key] = toDataUrl(buf, MIME[def.format || 'woff2']);
      }).catch(function () {});
    }));
  }

  function fontExtOfAsset(a) {
    var ext = String((a && a.fontExt) || '').toLowerCase();
    if (MIME[ext]) return ext;
    var m = String((a && a.name) || '').toLowerCase().match(/\.(woff2|woff|ttf|otf)$/);
    return m ? m[1] : '';
  }

  function syncCustomFonts(assets) {
    var data = window.WFFontData || (window.WFFontData = {});
    var prev = Array.isArray(window.WFCustomFonts) ? window.WFCustomFonts : [];
    prev.forEach(function (f) { if (f && f.custom && f.key) delete data[f.key]; });
    var list = [];
    (assets || []).forEach(function (a) {
      if (!a || !a.data || !a.fontFamily) return;
      var ext = fontExtOfAsset(a);
      if (!ext) return;
      var key = 'custom-' + String(a.id || '').replace(/[^A-Za-z0-9_-]/g, '');
      if (key === 'custom-') return;
      var file = a.fontFile || (key + '.' + ext);
      data[key] = a.data;
      list.push({
        key: key,
        custom: true,
        id: a.id,
        family: a.fontFamily,
        file: file,
        weights: 'normal',
        format: FORMAT[ext] || 'woff2',
        data: a.data
      });
    });
    window.WFCustomFonts = list;
    return list;
  }

  window.WFFonts = {
    mimeFor: function (ext) { return MIME[String(ext || '').toLowerCase()] || ''; },
    formatFor: function (ext) { return FORMAT[String(ext || '').toLowerCase()] || 'woff2'; },
    loadBuiltins: loadBuiltins,
    syncCustomFonts: syncCustomFonts,
    toDataUrl: toDataUrl
  };
})();
