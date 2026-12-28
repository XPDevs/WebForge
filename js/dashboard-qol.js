/* Dashboard quality-of-life helpers.
   Builds one ZIP backup with every website, the shared library and My Templates.
   The archive uses the store method, so the browser needs no compression
   library and the bytes can be passed straight to any unzip tool. */
(function () {
  'use strict';

  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function dateStamp(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function slug(value) {
    return String(value == null ? '' : value).toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'website';
  }

  function bytesOf(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error || new Error('read failed')); };
      r.readAsArrayBuffer(blob);
    });
  }

  async function crc32Blob(blob) {
    var c = 0xFFFFFFFF;
    var step = 4 * 1024 * 1024;
    for (var pos = 0; pos < blob.size; pos += step) {
      var chunk = blob.slice(pos, Math.min(blob.size, pos + step));
      var buf = new Uint8Array(await bytesOf(chunk));
      for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* files: [{name, text}] or [{name, bytes}] or [{name, blob}].
     Resolves with a ZIP Blob. */
  async function zipStore(files) {
    var enc = new TextEncoder(), locals = [], central = [], offset = 0;
    var now = new Date();
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | (Math.floor(now.getSeconds() / 2) & 31);
    var dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    for (var i = 0; i < files.length; i++) {
      var f = files[i] || {};
      if (!f.name) continue;
      var name = enc.encode(String(f.name));
      var data = null, blob = null, size = 0, crc = 0;
      if (f.blob) {
        blob = f.blob;
        size = blob.size;
        crc = await crc32Blob(blob);
        await new Promise(function (r) { setTimeout(r, 0); });
      } else {
        data = f.bytes || enc.encode(f.text == null ? '' : String(f.text));
        size = data.length;
        crc = crc32(data);
      }
      if (offset + size > 0xFFFFFFFF) throw new Error('The ZIP is larger than 4 GB');
      var head = new Uint8Array(30 + name.length), dv = new DataView(head.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, size, true);
      dv.setUint32(22, size, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      head.set(name, 30);
      locals.push(head, blob || data);
      central.push({ name: name, crc: crc, size: size, offset: offset });
      offset += head.length + size;
    }
    var cd = [];
    central.forEach(function (c) {
      var b = new Uint8Array(46 + c.name.length), dv = new DataView(b.buffer);
      dv.setUint32(0, 0x02014b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 20, true);
      dv.setUint16(8, 0x0800, true);
      dv.setUint16(10, 0, true);
      dv.setUint16(12, dosTime, true);
      dv.setUint16(14, dosDate, true);
      dv.setUint32(16, c.crc, true);
      dv.setUint32(20, c.size, true);
      dv.setUint32(24, c.size, true);
      dv.setUint16(28, c.name.length, true);
      dv.setUint16(30, 0, true);
      dv.setUint16(32, 0, true);
      dv.setUint16(34, 0, true);
      dv.setUint16(36, 0, true);
      dv.setUint32(38, 0, true);
      dv.setUint32(42, c.offset, true);
      b.set(c.name, 46);
      cd.push(b);
    });
    var cdSize = cd.reduce(function (s, b) { return s + b.length; }, 0);
    var end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, central.length, true);
    ev.setUint16(10, central.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    return new Blob(locals.concat(cd, [end]), { type: 'application/zip' });
  }

  /* Build the files for a full library backup. Returns the payload too, so a
     caller can report counts without parsing the archive again. */
  function buildBackup(opts) {
    opts = opts || {};
    var projects = Array.isArray(opts.projects) ? opts.projects : [];
    var created = opts.created instanceof Date ? opts.created : new Date();
    var version = opts.version || '';
    var payload = {
      app: 'WebForge Studio',
      version: version,
      created: created.toISOString(),
      projects: projects,
      components: Array.isArray(opts.components) ? opts.components : [],
      assets: Array.isArray(opts.assets) ? opts.assets : [],
      myTemplates: Array.isArray(opts.myTemplates) ? opts.myTemplates : []
    };
    var files = [{ name: 'webforge-backup.json', text: JSON.stringify(payload, null, 2) }];
    var used = {};
    projects.forEach(function (p, i) {
      if (!p || typeof p !== 'object') return;
      var num = Number(p.num) > 0 ? Number(p.num) : i + 1;
      var base = pad2(num) + '-' + slug(p.name);
      var name = base, n = 2;
      while (used[name]) name = base + '-' + (n++);
      used[name] = true;
      var file = {
        name: p.name || 'Untitled website',
        pages: Array.isArray(p.pages) ? p.pages : [],
        pageId: p.pageId || '',
        theme: p.theme || {},
        meta: p.meta || {},
        collections: Array.isArray(p.collections) ? p.collections : [],
        code: p.code
      };
      files.push({ name: 'websites/' + name + '.forge.json', text: JSON.stringify(file, null, 2) });
    });
    files.push({
      name: 'README.txt',
      text: 'WebForge Studio backup\n' +
        'Created ' + created.toLocaleString('en-GB') + '\n' +
        'Websites: ' + projects.length + '\n\n' +
        'To restore the library, open the studio, choose Studio settings, open Data, then press Restore file and pick this ZIP.\n' +
        'Each website is also saved in the websites folder as a .forge.json project file. Use Import project in the studio to load one of them.\n'
    });
    return { name: 'webforge-backup-' + dateStamp(created) + '.zip', files: files, payload: payload };
  }

  function download(blob, name) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
  }

  window.WFDashQoL = {
    zipStore: zipStore,
    buildBackup: buildBackup,
    download: download,
    dateStamp: dateStamp,
    slug: slug
  };
})();
