/* WebForge Studio, small ZIP reader.
   Reads ordinary ZIP archives in the browser: entries stored as they are
   (method 0) or compressed with deflate (method 8, through DecompressionStream).
   WebForge's own export ZIPs and backup ZIPs are stored, so restoring them
   never needs a decompressor. Encrypted and ZIP64 archives are refused with a
   clear error. Data stays on the device. */
(function () {
  'use strict';

  var SIG_EOCD = 0x06054b50;
  var SIG_CD = 0x02014b50;
  var SIG_LOCAL = 0x04034b50;

  function abortError() {
    var err = new Error('The operation was cancelled.');
    err.name = 'AbortError';
    return err;
  }
  function checkAbort(signal) {
    if (signal && signal.aborted) throw abortError();
  }

  function toBytes(input) {
    if (input instanceof Uint8Array) return Promise.resolve(input);
    if (typeof ArrayBuffer !== 'undefined' && input instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(input));
    if (input && typeof input.arrayBuffer === 'function') {
      return input.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
    }
    if (input && typeof input.slice === 'function' && typeof FileReader !== 'undefined') {
      return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () { resolve(new Uint8Array(r.result)); };
        r.onerror = function () { reject(r.error || new Error('The file could not be read.')); };
        r.readAsArrayBuffer(input);
      });
    }
    return Promise.reject(new Error('That file could not be read.'));
  }

  function decodeName(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder('utf-8').decode(bytes); } catch (e) {}
    }
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function findEocd(u8, dv) {
    var min = Math.max(0, u8.length - 22 - 65535);
    for (var i = u8.length - 22; i >= min; i--) {
      if (dv.getUint32(i, true) === SIG_EOCD) {
        var commentLen = dv.getUint16(i + 20, true);
        if (i + 22 + commentLen === u8.length) return i;
      }
    }
    return -1;
  }

  function inflateRaw(data) {
    if (typeof DecompressionStream === 'undefined') {
      return Promise.reject(new Error('This browser cannot open compressed ZIP files. Use a stored ZIP or update the browser.'));
    }
    try {
      var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
    } catch (e) {
      return Promise.reject(new Error('This browser cannot open compressed ZIP files. Use a stored ZIP or update the browser.'));
    }
  }

  /* Read a ZIP archive. Resolves with [{ name, data: Uint8Array, method, size }].
     opts: { onProgress(fraction), signal } */
  function read(input, opts) {
    opts = opts || {};
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
    var signal = opts.signal || null;
    return toBytes(input).then(function (u8) {
      checkAbort(signal);
      if (!u8 || u8.length < 22) throw new Error('That file is not a ZIP archive.');
      var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      var eocd = findEocd(u8, dv);
      if (eocd < 0) throw new Error('That file is not a ZIP archive.');

      var disk = dv.getUint16(eocd + 4, true);
      var cdDisk = dv.getUint16(eocd + 6, true);
      var onDisk = dv.getUint16(eocd + 8, true);
      var total = dv.getUint16(eocd + 10, true);
      var cdSize = dv.getUint32(eocd + 12, true);
      var cdOffset = dv.getUint32(eocd + 16, true);
      if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
        throw new Error('This ZIP file uses ZIP64, which the studio cannot open.');
      }
      if (disk !== 0 || cdDisk !== 0 || onDisk !== total) {
        throw new Error('This ZIP file is split across several files, which the studio cannot open.');
      }
      if (cdOffset + cdSize > u8.length) throw new Error('This ZIP file is damaged.');

      var rows = [];
      var pos = cdOffset;
      for (var i = 0; i < total; i++) {
        checkAbort(signal);
        if (pos + 46 > u8.length || dv.getUint32(pos, true) !== SIG_CD) throw new Error('This ZIP file is damaged.');
        var flags = dv.getUint16(pos + 8, true);
        var method = dv.getUint16(pos + 10, true);
        var compSize = dv.getUint32(pos + 20, true);
        var uncompSize = dv.getUint32(pos + 24, true);
        var nameLen = dv.getUint16(pos + 28, true);
        var extraLen = dv.getUint16(pos + 30, true);
        var commentLen = dv.getUint16(pos + 32, true);
        var localOffset = dv.getUint32(pos + 42, true);
        if (pos + 46 + nameLen > u8.length) throw new Error('This ZIP file is damaged.');
        var name = decodeName(u8.subarray(pos + 46, pos + 46 + nameLen));
        pos += 46 + nameLen + extraLen + commentLen;
        if (compSize === 0xffffffff || uncompSize === 0xffffffff || localOffset === 0xffffffff) {
          throw new Error('This ZIP file uses ZIP64, which the studio cannot open.');
        }
        if (flags & 1) throw new Error('This ZIP file is encrypted and cannot be opened.');
        if (name.slice(-1) === '/') {
          if (onProgress) { try { onProgress((i + 1) / Math.max(1, total)); } catch (e) {} }
          continue;
        }
        if (method !== 0 && method !== 8) throw new Error('This ZIP file uses a compression method that the studio cannot open.');
        if (localOffset + 30 > u8.length || dv.getUint32(localOffset, true) !== SIG_LOCAL) throw new Error('This ZIP file is damaged.');
        var lNameLen = dv.getUint16(localOffset + 26, true);
        var lExtraLen = dv.getUint16(localOffset + 28, true);
        var start = localOffset + 30 + lNameLen + lExtraLen;
        if (start + compSize > u8.length) throw new Error('This ZIP file is damaged.');
        var raw = u8.subarray(start, start + compSize);
        rows.push({ name: name, method: method, size: uncompSize, raw: raw });
        if (onProgress) { try { onProgress((i + 1) / Math.max(1, total)); } catch (e) {} }
      }

      var out = [];
      var chain = Promise.resolve();
      rows.forEach(function (row) {
        chain = chain.then(function () {
          checkAbort(signal);
          if (row.method === 0) {
            out.push({ name: row.name, data: row.raw, method: 0, size: row.size || row.raw.length });
            return;
          }
          return inflateRaw(row.raw).then(function (data) {
            checkAbort(signal);
            out.push({ name: row.name, data: data, method: 8, size: data.length });
          });
        });
      });
      return chain.then(function () { return out; });
    });
  }

  /* Find the first entry whose full path or file name matches, in the order
     the names are given. */
  function find(entries, names) {
    var list = Array.isArray(names) ? names : [names];
    var rows = entries || [];
    for (var n = 0; n < list.length; n++) {
      var want = String(list[n] || '').toLowerCase();
      if (!want) continue;
      for (var i = 0; i < rows.length; i++) {
        var full = String(rows[i] && rows[i].name || '').toLowerCase();
        var base = full.split('/').pop();
        if (full === want || base === want) return rows[i];
      }
    }
    return null;
  }

  function text(entry) {
    if (!entry) return '';
    var data = entry.data || new Uint8Array(0);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(data);
    var s = '';
    for (var i = 0; i < data.length; i++) s += String.fromCharCode(data[i]);
    return s;
  }

  function isZipName(name) {
    return /\.zip$/i.test(String(name || ''));
  }

  window.WFZipRead = {
    read: read,
    find: find,
    text: text,
    isZipName: isZipName
  };
})();
