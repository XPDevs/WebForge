/* WebForge media format check and browser conversion.
   A hidden video or audio element tests that a file really plays, because
   canPlayType reports formats the browser cannot decode. Files that do not play
   are never stored. Files that play in a container that other devices may
   refuse get an offer to convert to a widely supported format. Conversion uses
   the browser decoder with MediaRecorder, or a short Web Audio WAV fallback
   where MediaRecorder is missing. Data moves in small Blobs, so the studio
   stays light while it checks, converts and imports media. */
(function () {
  'use strict';

  var VIDEO_EXT = {
    mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', qt: 'video/quicktime',
    mkv: 'video/x-matroska', avi: 'video/x-msvideo', wmv: 'video/x-ms-wmv', flv: 'video/x-flv',
    '3gp': 'video/3gpp', '3g2': 'video/3gpp2', ts: 'video/mp2t', mts: 'video/mp2t', m2ts: 'video/mp2t',
    mpg: 'video/mpeg', mpeg: 'video/mpeg', ogv: 'video/ogg', vob: 'video/mpeg', mxf: 'video/mxf'
  };
  var AUDIO_EXT = {
    mp3: 'audio/mpeg', wav: 'audio/wav', wave: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg',
    m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', wma: 'audio/x-ms-wma', aiff: 'audio/aiff',
    aif: 'audio/aiff', aifc: 'audio/aiff', amr: 'audio/amr', weba: 'audio/webm', mka: 'audio/x-matroska',
    mid: 'audio/midi', midi: 'audio/midi', ac3: 'audio/ac3', ape: 'audio/ape', caf: 'audio/x-caf'
  };
  var ALIAS = {
    'video/x-m4v': 'video/mp4', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4',
    'audio/mp3': 'audio/mpeg', 'audio/x-mp3': 'audio/mpeg', 'audio/mpeg3': 'audio/mpeg', 'audio/x-mpeg': 'audio/mpeg',
    'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/vnd.wave': 'audio/wav', 'audio/x-pn-wav': 'audio/wav',
    'audio/x-flac': 'audio/flac', 'audio/x-ogg': 'audio/ogg',
    'video/avi': 'video/x-msvideo', 'video/vnd.avi': 'video/x-msvideo', 'video/msvideo': 'video/x-msvideo',
    'audio/wma': 'audio/x-ms-wma', 'audio/x-aiff': 'audio/aiff', 'audio/aif': 'audio/aiff'
  };
  /* Formats that play directly on phones, tablets and computers. Everything
     else that plays is offered for conversion first. */
  var SAFE_TYPES = {
    'video/mp4': 1, 'video/webm': 1,
    'audio/mpeg': 1, 'audio/wav': 1, 'audio/ogg': 1, 'audio/mp4': 1, 'audio/flac': 1, 'audio/webm': 1
  };
  var SAFE_EXT = { mp4: 1, m4v: 1, webm: 1, mp3: 1, wav: 1, ogg: 1, oga: 1, m4a: 1, flac: 1 };
  var SUPPORTED = { video: ['MP4', 'WebM', 'M4V'], audio: ['MP3', 'WAV', 'OGG', 'M4A', 'FLAC', 'WebM'] };

  /* WebM and Ogg play in every current major browser. MP4 stays last because
     some browsers name an MP4 recording while storing codecs other browsers do
     not read. */
  var VIDEO_OUT = [
    { mime: 'video/webm;codecs="vp9,opus"', base: 'video/webm', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm;codecs="vp8,opus"', base: 'video/webm', ext: 'webm', label: 'WebM' },
    { mime: 'video/webm', base: 'video/webm', ext: 'webm', label: 'WebM' },
    { mime: 'video/mp4', base: 'video/mp4', ext: 'mp4', label: 'MP4' }
  ];
  var AUDIO_OUT = [
    { mime: 'audio/webm;codecs="opus"', base: 'audio/webm', ext: 'webm', label: 'WebM' },
    { mime: 'audio/webm', base: 'audio/webm', ext: 'webm', label: 'WebM' },
    { mime: 'audio/ogg;codecs="opus"', base: 'audio/ogg', ext: 'ogg', label: 'OGG' },
    { mime: 'audio/ogg', base: 'audio/ogg', ext: 'ogg', label: 'OGG' },
    { mime: 'audio/mp4', base: 'audio/mp4', ext: 'm4a', label: 'M4A' }
  ];
  var WAV_OUT = { mime: 'audio/wav', base: 'audio/wav', ext: 'wav', label: 'WAV' };

  /* The WAV fallback decodes the whole clip in memory, so it takes short files
     only. Current browsers with MediaRecorder have no such limit. */
  var WAV_MAX_FILE = 8 * 1024 * 1024;
  var WAV_MAX_DECODED = 32 * 1024 * 1024;
  var WAV_MAX_SECONDS = 90;

  function extOf(name) {
    var m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
  }
  function kindFromMime(type) {
    var t = String(type || '').toLowerCase();
    if (/^video\//.test(t)) return 'video';
    if (/^audio\//.test(t)) return 'audio';
    return '';
  }
  /* WebM, Ogg and Matroska hold video or audio, so the browser MIME decides
     there. Other extensions are clear enough on their own. */
  var AMBIGUOUS_EXT = { webm: 1, weba: 1, ogg: 1, oga: 1, ogv: 1, mkv: 1, mka: 1 };
  function kindOf(file) {
    var ext = extOf(file && file.name);
    var rawKind = kindFromMime(file && file.type);
    if (rawKind && AMBIGUOUS_EXT[ext]) return rawKind;
    if (AUDIO_EXT[ext]) return 'audio';
    if (VIDEO_EXT[ext]) return 'video';
    return rawKind;
  }
  function canonical(type) {
    var t = String(type || '').toLowerCase().split(';')[0].trim();
    return ALIAS[t] || t;
  }
  /* The MIME type used for storage and playback. A real MIME from the browser
     wins unless it has the wrong kind for the file name. */
  function typeOf(file) {
    var ext = extOf(file && file.name);
    var raw = canonical(file && file.type);
    var kind = kindOf(file);
    if (!kind) return '';
    if (raw && raw !== 'application/octet-stream' && raw !== 'binary/octet-stream' && kindFromMime(raw) === kind) return raw;
    var guessed = kind === 'video' ? VIDEO_EXT[ext] : AUDIO_EXT[ext];
    return canonical(guessed) || raw || 'application/octet-stream';
  }
  function isRecommended(kind, type, ext) {
    if (!SAFE_TYPES[type]) return false;
    if (ext && (VIDEO_EXT[ext] || AUDIO_EXT[ext])) return !!SAFE_EXT[ext];
    return true;
  }
  function baseName(name) {
    return String(name || 'media').replace(/\.[a-z0-9]+$/i, '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'media';
  }

  /* ---------- Playback check ---------- */
  function probe(file, kind) {
    return new Promise(function (resolve) {
      var tag = kind === 'audio' ? 'audio' : 'video';
      var el = null, url = '', done = false, timer = null;
      function finish(result) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { if (el) { el.onloadedmetadata = el.onerror = null; el.removeAttribute('src'); el.load(); el.remove(); } } catch (e) {}
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} url = ''; }
        resolve(result);
      }
      try {
        el = document.createElement(tag);
        el.preload = 'metadata';
        el.muted = true;
        el.playsInline = true;
        el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
        el.addEventListener('loadedmetadata', function () {
          /* Some WebKit builds fire loadedmetadata for a file they cannot play,
             with no source selected and a zero duration. Give a real decode
             error a moment to arrive, then reject a dead source. */
          clearTimeout(timer);
          timer = setTimeout(function () {
            if (el.error || el.networkState === 3 || el.readyState < 1) { finish({ ok: false, error: 'decode' }); return; }
            finish({ ok: true, duration: isFinite(el.duration) && el.duration > 0 ? el.duration : 0, width: el.videoWidth || 0, height: el.videoHeight || 0 });
          }, 250);
        });
        el.addEventListener('error', function () { finish({ ok: false, error: 'decode' }); });
        timer = setTimeout(function () { finish({ ok: false, error: 'timeout' }); }, 8000);
        url = URL.createObjectURL(file);
        el.src = url;
        document.body.appendChild(el);
      } catch (e) {
        finish({ ok: false, error: 'read' });
      }
    });
  }

  /* Check a video or audio file. The result says whether it plays
     (ok), whether it is a recommended format (recommended), and its duration. */
  function check(file, kind) {
    kind = kind || kindOf(file);
    if (kind !== 'video' && kind !== 'audio') {
      return Promise.resolve({ ok: false, kind: '', type: '', ext: extOf(file && file.name), recommended: false, duration: 0, width: 0, height: 0, error: 'kind' });
    }
    var type = typeOf(file);
    var ext = extOf(file && file.name);
    return probe(file, kind).then(function (p) {
      var out = { kind: kind, type: type, ext: ext, ok: !!p.ok, recommended: false, duration: p.duration || 0, width: p.width || 0, height: p.height || 0, error: p.error || '' };
      if (p.ok) out.recommended = isRecommended(kind, type, ext);
      return out;
    });
  }

  /* ---------- Conversion ---------- */
  function hasRecorder() {
    return typeof window.MediaRecorder !== 'undefined' && typeof window.MediaRecorder.isTypeSupported === 'function';
  }
  function hasAudioContext() {
    return typeof (window.AudioContext || window.webkitAudioContext) !== 'undefined';
  }
  /* Safari and every iOS browser do not support captureStream on media
     elements, but they do support canvas capture and Web Audio. MediaRecorder
     in Safari writes MP4 (H.264/AAC) from 14.1, so MP4 comes first there. */
  function webkitLike() {
    var ua = '';
    try { ua = navigator.userAgent || ''; } catch (e) {}
    return /AppleWebKit/i.test(ua) && !/(Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|Android)/i.test(ua);
  }
  function mediaCaptureOk() {
    return typeof HTMLMediaElement !== 'undefined' && typeof HTMLMediaElement.prototype.captureStream === 'function';
  }
  function canvasCaptureOk() {
    return typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }
  function outputCandidates(kind) {
    var list = kind === 'video' ? VIDEO_OUT : AUDIO_OUT;
    if (!webkitLike()) return list;
    var first = [], rest = [];
    for (var i = 0; i < list.length; i++) {
      if (/mp4/i.test(list[i].base)) first.push(list[i]);
      else rest.push(list[i]);
    }
    return first.concat(rest);
  }
  function canCaptureMedia(kind) {
    if (mediaCaptureOk()) return true;
    if (kind === 'audio') return hasAudioContext();
    return canvasCaptureOk();
  }
  function pickOutput(kind) {
    if (hasRecorder() && canCaptureMedia(kind)) {
      var list = outputCandidates(kind);
      for (var i = 0; i < list.length; i++) {
        try { if (window.MediaRecorder.isTypeSupported(list[i].mime)) return list[i]; } catch (e) {}
      }
    }
    if (kind === 'audio' && hasAudioContext()) return WAV_OUT;
    return null;
  }
  function canConvert(kind) { return !!pickOutput(kind === 'audio' ? 'audio' : 'video'); }
  function outputLabel(kind) {
    var c = pickOutput(kind === 'audio' ? 'audio' : 'video');
    return c ? c.label : '';
  }

  function abortError() {
    var err = new Error('The conversion was cancelled.');
    err.name = 'AbortError';
    return err;
  }
  /* A recording runs for as long as the clip lasts. The timer is only a guard
     against a stuck player, so even a long file gets time to finish. */
  var MAX_RECORD_MS = 4 * 60 * 60 * 1000;
  function recordWithRecorder(file, kind, candidate, onProgress, signal) {
    return new Promise(function (resolve, reject) {
      var tag = kind === 'audio' ? 'audio' : 'video';
      var el = document.createElement(tag);
      var url = '', rec = null, stream = null, done = false, timer = null, metaTimer = null, tick = null, stopWait = null;
      var chunks = [], dur = 0, lastTime = 0, stalled = 0, ending = false;

      function stopStream() {
        try { if (stream) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
      }
      function dropElement() {
        try { if (el) { el.onloadedmetadata = el.onerror = el.onended = null; el.pause(); el.removeAttribute('src'); el.load(); el.remove(); } } catch (e) {}
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} url = ''; }
      }
      function clearTimers() {
        clearTimeout(timer); clearTimeout(metaTimer); clearTimeout(stopWait); clearInterval(tick);
      }
      function removeAbort() {
        if (signal) { try { signal.removeEventListener('abort', onAbort); } catch (e) {} }
      }
      function stopRecording() {
        try { if (rec) { rec.ondataavailable = rec.onerror = rec.onstop = null; if (rec.state !== 'inactive') rec.stop(); } } catch (e) {}
      }
      function onAbort() {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopRecording();
        stopStream();
        dropElement();
        reject(abortError());
      }
      function fail(message) {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopRecording();
        stopStream();
        dropElement();
        reject(new Error(message));
      }
      function finish() {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopStream();
        dropElement();
        var parts = chunks;
        chunks = [];
        if (!parts.length) { reject(new Error('The browser produced an empty file.')); return; }
        var blob = new Blob(parts, { type: candidate.base });
        if (onProgress) { try { onProgress(1); } catch (e) {} }
        resolve(new File([blob], baseName(file.name) + '.' + candidate.ext, { type: candidate.base }));
      }
      function onError() { fail('This file could not be read for conversion.'); }
      function finishAfterEnd(delay) {
        if (done || stopWait) return;
        stopWait = setTimeout(function () {
          if (done) return;
          try {
            if (rec && rec.state !== 'inactive') rec.stop();
            else finish();
          } catch (e) { fail('The conversion could not finish.'); }
        }, delay);
      }
      function onEnded() {
        if (done) return;
        ending = true;
        finishAfterEnd(200);
      }
      function tracksRemoved(ev) {
        try { return /Tracks in MediaStream were removed/i.test(String((ev && ev.error && ev.error.message) || '')); } catch (e) { return false; }
      }
      function onMeta() {
        if (done) return;
        clearTimeout(metaTimer);
        dur = isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
        try { stream = el.captureStream ? el.captureStream() : (el.mozCaptureStream ? el.mozCaptureStream() : null); } catch (e) { stream = null; }
        if (!stream) { fail('This browser cannot capture ' + kind + ' for conversion.'); return; }
        var hasAudio = stream.getAudioTracks ? stream.getAudioTracks().length > 0 : false;
        var hasVideo = stream.getVideoTracks ? stream.getVideoTracks().length > 0 : false;
        if (kind === 'audio' && !hasAudio) { fail('This file has no audio track that the browser can convert.'); return; }
        if (kind === 'video' && !hasVideo && !hasAudio) { fail('This file has no media track that the browser can convert.'); return; }
        try {
          var options = { mimeType: candidate.mime };
          if (kind === 'audio') options.audioBitsPerSecond = 128000;
          else { options.videoBitsPerSecond = 2500000; options.audioBitsPerSecond = 128000; }
          rec = new MediaRecorder(stream, options);
        } catch (e) {
          try { rec = new MediaRecorder(stream, { mimeType: candidate.mime }); } catch (e2) { fail('This browser cannot convert this file.'); return; }
        }
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onerror = function (ev) {
          /* Chromium reports that the capture tracks were removed as the clip
             ends. The recording is complete at that point, so finish it. */
          if (ending || tracksRemoved(ev)) { ending = true; finishAfterEnd(120); return; }
          fail('Conversion stopped because the browser could not record this file.');
        };
        rec.onstop = finish;
        el.onended = onEnded;
        var limit = dur ? Math.max(60000, Math.min(MAX_RECORD_MS, dur * 1000 + 120000)) : MAX_RECORD_MS;
        timer = setTimeout(function () { fail('Conversion took too long and was stopped.'); }, limit);
        tick = setInterval(function () {
          if (done || el.paused) return;
          var t = el.currentTime || 0;
          if (t > lastTime + 0.005) { lastTime = t; stalled = 0; } else { stalled++; }
          if (stalled > 20) { fail('Conversion stalled. The file may be damaged.'); return; }
          if (dur && onProgress) { try { onProgress(Math.min(0.99, t / dur)); } catch (e) {} }
        }, 1000);
        try { rec.start(500); } catch (e) { fail('This browser could not start the conversion.'); return; }
        var started = null;
        try { started = el.play(); } catch (e) { fail('The browser blocked playback for conversion.'); return; }
        if (started && started.catch) started.catch(function () { fail('The browser blocked playback for conversion.'); });
      }

      el.preload = 'auto';
      el.muted = true;
      el.playsInline = true;
      el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      el.addEventListener('loadedmetadata', onMeta);
      el.addEventListener('error', onError);
      if (signal) {
        if (signal.aborted) { onAbort(); return; }
        try { signal.addEventListener('abort', onAbort); } catch (e) {}
      }
      try {
        url = URL.createObjectURL(file);
        el.src = url;
        document.body.appendChild(el);
        metaTimer = setTimeout(function () { fail('The file took too long to open for conversion.'); }, 10000);
      } catch (e) { fail('This file could not be opened for conversion.'); }
    });
  }

  /* Recorder for browsers that cannot capture a media element directly, such
     as Safari and every iOS browser. Video frames are drawn onto a canvas and
     the canvas stream is recorded. Sound goes through Web Audio into a
     MediaStreamDestination, so it joins the canvas track in one stream.
     Nothing is played to the speakers: the element source is not connected to
     the audio output. */
  function recordWithCanvas(file, kind, candidate, onProgress, signal) {
    return new Promise(function (resolve, reject) {
      var isVideo = kind !== 'audio';
      var tag = isVideo ? 'video' : 'audio';
      var el = document.createElement(tag);
      var url = '', rec = null, stream = null, done = false, timer = null, metaTimer = null, tick = null, stopWait = null;
      var chunks = [], dur = 0, lastTime = 0, stalled = 0, ending = false;
      var canvas = null, ctx2d = null, canvasStream = null, raf = 0, drawTimer = null;
      var audioCtx = null, audioSrc = null, audioDest = null;
      var AC = window.AudioContext || window.webkitAudioContext;
      /* Start the audio context inside the click that began the conversion,
         so Safari lets it run. */
      if (AC) {
        try {
          audioCtx = new AC();
          if (audioCtx.resume) {
            var startedCtx = audioCtx.resume();
            if (startedCtx && startedCtx.catch) startedCtx.catch(function () {});
          }
        } catch (e) { audioCtx = null; }
      }

      function stopDraw() {
        try { if (raf && window.cancelAnimationFrame) window.cancelAnimationFrame(raf); } catch (e) {}
        raf = 0;
        if (drawTimer) { clearInterval(drawTimer); drawTimer = null; }
      }
      function dropCanvas() {
        try { if (canvas) { canvas.width = 0; canvas.height = 0; canvas.remove(); } } catch (e) {}
        canvas = null; ctx2d = null; canvasStream = null;
      }
      function closeAudio() {
        try { if (audioSrc && audioSrc.disconnect) audioSrc.disconnect(); } catch (e) {}
        try { if (audioDest && audioDest.disconnect) audioDest.disconnect(); } catch (e) {}
        try {
          if (audioCtx && audioCtx.state !== 'closed' && audioCtx.close) {
            var p = audioCtx.close();
            if (p && p.catch) p.catch(function () {});
          }
        } catch (e) {}
        audioSrc = null; audioDest = null; audioCtx = null;
      }
      function stopStream() {
        try {
          if (stream && stream.getTracks) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        } catch (e) {}
        try {
          if (canvasStream && canvasStream.getTracks) canvasStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        } catch (e) {}
      }
      function dropElement() {
        stopDraw();
        try { if (el) { el.onloadedmetadata = el.onerror = el.onended = null; el.pause(); el.removeAttribute('src'); el.load(); el.remove(); } } catch (e) {}
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} url = ''; }
        dropCanvas();
        closeAudio();
      }
      function clearTimers() {
        clearTimeout(timer); clearTimeout(metaTimer); clearTimeout(stopWait); clearInterval(tick);
      }
      function removeAbort() {
        if (signal) { try { signal.removeEventListener('abort', onAbort); } catch (e) {} }
      }
      function stopRecording() {
        try { if (rec) { rec.ondataavailable = rec.onerror = rec.onstop = null; if (rec.state !== 'inactive') rec.stop(); } } catch (e) {}
      }
      function onAbort() {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopRecording();
        stopStream();
        dropElement();
        reject(abortError());
      }
      function fail(message) {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopRecording();
        stopStream();
        dropElement();
        reject(new Error(message));
      }
      function finish() {
        if (done) return;
        done = true;
        removeAbort();
        clearTimers();
        stopStream();
        dropElement();
        var parts = chunks;
        chunks = [];
        if (!parts.length) { reject(new Error('The browser produced an empty file.')); return; }
        var blob = new Blob(parts, { type: candidate.base });
        if (onProgress) { try { onProgress(1); } catch (e) {} }
        resolve(new File([blob], baseName(file.name) + '.' + candidate.ext, { type: candidate.base }));
      }
      function onError() { fail('This file could not be read for conversion.'); }
      function finishAfterEnd(delay) {
        if (done || stopWait) return;
        stopWait = setTimeout(function () {
          if (done) return;
          try {
            if (rec && rec.state !== 'inactive') rec.stop();
            else finish();
          } catch (e) { fail('The conversion could not finish.'); }
        }, delay);
      }
      function onEnded() {
        if (done) return;
        ending = true;
        drawFrame();
        finishAfterEnd(200);
      }
      function tracksRemoved(ev) {
        try { return /Tracks in MediaStream were removed/i.test(String((ev && ev.error && ev.error.message) || '')); } catch (e) { return false; }
      }
      function drawFrame() {
        if (done || !isVideo || !ctx2d || !canvas) return;
        try {
          if (el.videoWidth && el.videoHeight && el.readyState >= 2) ctx2d.drawImage(el, 0, 0, canvas.width, canvas.height);
        } catch (e) {}
      }
      function startDraw() {
        if (!isVideo) return;
        if (window.requestAnimationFrame) {
          var loop = function () { if (done) return; drawFrame(); raf = window.requestAnimationFrame(loop); };
          raf = window.requestAnimationFrame(loop);
        } else {
          drawTimer = setInterval(drawFrame, 33);
        }
      }
      function resumeAudio() {
        try {
          if (audioCtx && audioCtx.state === 'suspended' && audioCtx.resume) {
            var p = audioCtx.resume();
            if (p && p.catch) p.catch(function () {});
          }
        } catch (e) {}
      }
      function onMeta() {
        if (done) return;
        clearTimeout(metaTimer);
        dur = isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
        var tracks = [];
        if (isVideo) {
          var vw = el.videoWidth || 0, vh = el.videoHeight || 0;
          if (!vw || !vh) { fail('This file could not be read for conversion.'); return; }
          var scale = Math.min(1, 1920 / Math.max(vw, vh));
          var cw = Math.max(2, Math.round(vw * scale / 2) * 2);
          var ch = Math.max(2, Math.round(vh * scale / 2) * 2);
          try {
            canvas = document.createElement('canvas');
            canvas.width = cw; canvas.height = ch;
            canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
            ctx2d = canvas.getContext('2d');
            if (!ctx2d) { fail('This browser cannot capture video for conversion.'); return; }
            document.body.appendChild(canvas);
            drawFrame();
            canvasStream = canvas.captureStream(30);
            if (!canvasStream || !canvasStream.getVideoTracks || !canvasStream.getVideoTracks().length) {
              fail('This browser cannot capture video for conversion.');
              return;
            }
            tracks = tracks.concat(canvasStream.getVideoTracks());
          } catch (e) { fail('This browser cannot capture video for conversion.'); return; }
        }
        if (audioCtx) {
          try {
            audioSrc = audioCtx.createMediaElementSource(el);
            audioDest = audioCtx.createMediaStreamDestination();
            audioSrc.connect(audioDest);
            resumeAudio();
            var audioTracks = audioDest.stream && audioDest.stream.getAudioTracks ? audioDest.stream.getAudioTracks() : [];
            tracks = tracks.concat(audioTracks);
          } catch (e) {
            /* Sound capture is blocked. Mute the element so the user does not
               hear it while the picture is recorded without sound. */
            try { el.muted = true; } catch (e2) {}
          }
        }
        if (!tracks.length) { fail('This browser cannot capture ' + kind + ' for conversion.'); return; }
        try {
          stream = new MediaStream(tracks);
        } catch (e) {
          stream = isVideo ? (canvasStream || null) : (audioDest && audioDest.stream ? audioDest.stream : null);
          if (stream && audioDest && audioDest.stream && stream.addTrack) {
            var more = audioDest.stream.getAudioTracks ? audioDest.stream.getAudioTracks() : [];
            for (var ti = 0; ti < more.length; ti++) {
              try {
                if (!stream.getAudioTracks || stream.getAudioTracks().indexOf(more[ti]) < 0) stream.addTrack(more[ti]);
              } catch (e2) {}
            }
          }
        }
        if (!stream) { fail('This browser cannot capture ' + kind + ' for conversion.'); return; }
        try {
          var options = { mimeType: candidate.mime };
          if (kind === 'audio') options.audioBitsPerSecond = 128000;
          else { options.videoBitsPerSecond = 2500000; options.audioBitsPerSecond = 128000; }
          rec = new MediaRecorder(stream, options);
        } catch (e) {
          try { rec = new MediaRecorder(stream, { mimeType: candidate.mime }); } catch (e2) { fail('This browser cannot convert this file.'); return; }
        }
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        rec.onerror = function (ev) {
          if (ending || tracksRemoved(ev)) { ending = true; finishAfterEnd(120); return; }
          fail('Conversion stopped because the browser could not record this file.');
        };
        rec.onstop = finish;
        el.onended = onEnded;
        var limit = dur ? Math.max(60000, Math.min(MAX_RECORD_MS, dur * 1000 + 120000)) : MAX_RECORD_MS;
        timer = setTimeout(function () { fail('Conversion took too long and was stopped.'); }, limit);
        tick = setInterval(function () {
          if (done) return;
          if (el.ended && !ending) { onEnded(); return; }
          if (el.paused) return;
          var t = el.currentTime || 0;
          if (t > lastTime + 0.005) { lastTime = t; stalled = 0; } else { stalled++; }
          if (stalled > 20) { fail('Conversion stalled. The file may be damaged.'); return; }
          if (dur && onProgress) { try { onProgress(Math.min(0.99, t / dur)); } catch (e) {} }
        }, 1000);
        try { rec.start(500); } catch (e) { fail('This browser could not start the conversion.'); return; }
        startDraw();
        function retryMuted() {
          if (done) return;
          /* Sound may need a fresh gesture on a phone. Retry muted so the
             picture still converts; audio is lost only in that case. */
          if (!isVideo) { fail('The browser blocked playback for conversion.'); return; }
          try {
            el.muted = true;
            var again = el.play();
            if (!again) { fail('The browser blocked playback for conversion.'); return; }
            if (again.catch) again.catch(function () { fail('The browser blocked playback for conversion.'); });
          } catch (e2) { fail('The browser blocked playback for conversion.'); }
        }
        var started = null;
        try { started = el.play(); } catch (e) { started = null; }
        if (!started) { retryMuted(); return; }
        if (started.catch) {
          started.catch(function () {
            if (done) return;
            retryMuted();
          });
        }
      }

      el.preload = 'auto';
      el.playsInline = true;
      el.setAttribute('playsinline', '');
      el.muted = false;
      el.volume = 1;
      el.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      el.addEventListener('loadedmetadata', onMeta);
      el.addEventListener('error', onError);
      if (signal) {
        if (signal.aborted) { onAbort(); return; }
        try { signal.addEventListener('abort', onAbort); } catch (e) {}
      }
      try {
        url = URL.createObjectURL(file);
        el.src = url;
        document.body.appendChild(el);
        metaTimer = setTimeout(function () { fail('The file took too long to open for conversion.'); }, 10000);
      } catch (e) { fail('This file could not be opened for conversion.'); }
    });
  }

  /* WAV fallback for browsers without MediaRecorder. It decodes short clips
     with Web Audio and writes 16 bit PCM in small chunks. */
  function recordWav(file, onProgress, signal) {
    return new Promise(function (resolve, reject) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { reject(new Error('This browser cannot convert audio files.')); return; }
      if (file.size > WAV_MAX_FILE) { reject(new Error('This browser can only convert short audio clips. Import MP3, WAV or another supported format instead.')); return; }
      if (signal && signal.aborted) { reject(abortError()); return; }
      var ctx = null, done = false;
      function closeCtx() {
        try { if (ctx && ctx.state !== 'closed') { var p = ctx.close(); if (p && p.catch) p.catch(function () {}); } } catch (e) {}
      }
      function readBuffer() {
        if (file.arrayBuffer) return file.arrayBuffer();
        return new Promise(function (res, rej) {
          var r = new FileReader();
          r.onload = function () { res(r.result); };
          r.onerror = function () { rej(r.error || new Error('read')); };
          r.readAsArrayBuffer(file);
        });
      }
      try { ctx = new AC(); } catch (e) { reject(new Error('This browser cannot convert audio files.')); return; }
      var decoded = null;
      Promise.resolve().then(readBuffer).then(function (buf) {
        return new Promise(function (res, rej) {
          var p = null;
          try { p = ctx.decodeAudioData(buf, res, rej); } catch (e) { rej(e); return; }
          if (p && p.catch) p.catch(rej);
        });
      }).then(function (audio) {
        if (signal && signal.aborted) { closeCtx(); throw abortError(); }
        decoded = audio;
        var totalCh = audio.numberOfChannels || 1;
        var ch = Math.min(2, totalCh);
        var n = audio.length || 0;
        var rate = audio.sampleRate || 44100;
        if (!n) throw new Error('The browser produced an empty file.');
        var dataBytes = n * ch * 2;
        if (dataBytes > WAV_MAX_DECODED || (audio.duration || 0) > WAV_MAX_SECONDS) throw new Error('This browser can only convert short audio clips. Import MP3, WAV or another supported format instead.');
        if (onProgress) { try { onProgress(0.6); } catch (e) {} }
        var head = new ArrayBuffer(44), v = new DataView(head);
        function w(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
        w(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
        v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true);
        v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, dataBytes, true);
        var parts = [head];
        var STEP = 16384;
        for (var s = 0; s < n; s += STEP) {
          if (signal && signal.aborted) { decoded = null; closeCtx(); done = true; reject(abortError()); return; }
          var cnt = Math.min(n, s + STEP) - s;
          var out = new Int16Array(cnt * ch);
          for (var c = 0; c < ch; c++) {
            var d = decoded.getChannelData(c);
            for (var i = 0; i < cnt; i++) {
              var x = Math.max(-1, Math.min(1, d[s + i] || 0));
              out[i * ch + c] = x < 0 ? x * 0x8000 : x * 0x7FFF;
            }
          }
          parts.push(out.buffer);
        }
        decoded = null;
        closeCtx();
        if (done) return;
        done = true;
        var blob = new Blob(parts, { type: 'audio/wav' });
        parts = [];
        if (onProgress) { try { onProgress(1); } catch (e) {} }
        resolve(new File([blob], baseName(file.name) + '.wav', { type: 'audio/wav' }));
      }).catch(function (err) {
        decoded = null;
        closeCtx();
        if (done) return;
        done = true;
        var msg = err && err.name === 'AbortError' ? 'The conversion was cancelled.'
          : err && /short audio clips/.test(err.message || '') ? err.message : 'This browser could not convert this audio file.';
        reject(new Error(msg));
      });
    });
  }

  function verify(file, kind) {
    return probe(file, kind).then(function (p) { return !!p.ok; }).catch(function () { return false; });
  }

  /* Convert a video or audio file in the browser. Resolves with a new File
     that is checked for playback before it is returned. */
  function convert(file, kind, opts) {
    opts = opts || {};
    kind = kind || kindOf(file);
    if (kind !== 'video' && kind !== 'audio') return Promise.reject(new Error('This file is not a video or audio file.'));
    var candidate = pickOutput(kind);
    if (!candidate) {
      return Promise.reject(new Error(kind === 'video'
        ? 'This browser cannot convert video files. Import MP4 or WebM instead.'
        : 'This browser cannot convert audio files. Import MP3, WAV or another supported format instead.'));
    }
    var job = candidate.mime === WAV_OUT.mime
      ? recordWav(file, opts.onProgress, opts.signal)
      : mediaCaptureOk()
        ? recordWithRecorder(file, kind, candidate, opts.onProgress, opts.signal)
        : recordWithCanvas(file, kind, candidate, opts.onProgress, opts.signal);
    return job.then(function (out) {
      return verify(out, kind).then(function (ok) {
        if (!ok) throw new Error('The converted file could not be read.');
        return out;
      });
    });
  }

  /* ---------- Format dialog ---------- */
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* Ask about one file. info comes from check(). convertFn is null when the
     browser cannot convert this kind of file. The result is an object with an
     action: converted (with file), import, choose or close. */
  function promptImport(file, info, convertFn) {
    info = info || {};
    var kind = info.kind === 'audio' ? 'audio' : 'video';
    var name = String(file && file.name || 'This file');
    var ext = String(info.ext || extOf(name) || '').toUpperCase();
    var label = convertFn ? outputLabel(kind) : '';
    var canConvert = !!convertFn && !!label;
    var phase = info.ok ? 'risky' : 'unsupported';
    var previous = document.activeElement;
    var settled = false;
    var controller = null;
    var setProgress = function () {};

    return new Promise(function (resolve) {
      var overlay = node('div', 'overlay open');
      overlay.id = 'wfMediaDialog';
      overlay.setAttribute('role', 'presentation');
      var modal = node('div', 'modal sm');
      modal.tabIndex = -1;
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'wfMediaTitle');
      modal.setAttribute('aria-describedby', 'wfMediaMsg');
      var head = node('div', 'modal-h');
      var headText = node('div');
      var title = node('h2', null, '');
      title.id = 'wfMediaTitle';
      var msg = node('p', null, '');
      msg.id = 'wfMediaMsg';
      headText.appendChild(title);
      headText.appendChild(msg);
      var xBtn = node('button', 'icon-btn close');
      xBtn.type = 'button';
      xBtn.setAttribute('aria-label', 'Close');
      xBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
      head.appendChild(headText);
      head.appendChild(xBtn);
      var body = node('div', 'modal-b');
      var foot = node('div', 'modal-f');
      modal.appendChild(head);
      modal.appendChild(body);
      modal.appendChild(foot);
      overlay.appendChild(modal);

      function finish(result) {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKey, true);
        document.removeEventListener('keyup', onKey, true);
        try { overlay.remove(); } catch (e) {}
        try { if (previous && previous.focus && document.contains(previous)) previous.focus(); } catch (e) {}
        resolve(result);
      }
      /* The dialog owns the keyboard while it is open. Other keys must not
         reach studio shortcuts such as Delete or the command palette. */
      function onKey(ev) {
        if (ev.type === 'keydown') {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation();
            if (phase === 'converting') cancelConvert();
            else finish({ action: 'close' });
            return;
          }
          if (ev.key === 'Tab') {
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation();
            moveFocus(ev.shiftKey, modal);
            return;
          }
        }
        ev.stopPropagation();
        ev.stopImmediatePropagation();
      }
      function moveFocus(back, root) {
        var list = Array.prototype.filter.call(root.querySelectorAll('button:not([disabled])'), function (n) { return n.offsetParent !== null; });
        if (!list.length) { try { root.focus(); } catch (e) {} return; }
        var active = document.activeElement;
        var ix = list.indexOf(active);
        var next = back ? (ix <= 0 ? list.length - 1 : ix - 1) : (ix < 0 || ix === list.length - 1 ? 0 : ix + 1);
        try { list[next].focus(); } catch (e) {}
      }
      function cancelConvert() {
        if (phase !== 'converting') return;
        if (controller) { try { controller.abort(); } catch (e) {} }
        setProgress = function () {};
        finish({ action: 'close' });
      }
      function button(text, cls, fn) {
        var b = node('button', 'btn' + (cls ? ' ' + cls : ''), text);
        b.type = 'button';
        b.addEventListener('click', fn);
        return b;
      }
      function addFormats(box) {
        box.appendChild(node('p', 'mfmt-note', 'Supported ' + kind + ' formats:'));
        var chips = node('div', 'mfmt');
        SUPPORTED[kind].forEach(function (f) { chips.appendChild(node('span', null, f)); });
        box.appendChild(chips);
      }
      function renderUnsupported() {
        phase = 'unsupported';
        title.textContent = kind === 'video' ? 'This video format is not supported' : 'This audio format is not supported';
        msg.textContent = name + ' cannot play in this browser, so it was not added to the library. Import a supported format instead.';
        body.textContent = '';
        addFormats(body);
        body.appendChild(node('p', 'mfmt-note', 'This browser cannot read the file, so it cannot be converted.'));
        foot.textContent = '';
        var pick = button('Choose another file', 'primary', function () { finish({ action: 'choose' }); });
        foot.appendChild(pick);
        foot.appendChild(button('Close', '', function () { finish({ action: 'close' }); }));
        try { pick.focus(); } catch (e) {}
      }
      function renderRisky() {
        phase = 'risky';
        title.textContent = canConvert ? (kind === 'video' ? 'Convert this video?' : 'Convert this audio?')
          : (kind === 'video' ? 'This video format may not play everywhere' : 'This audio format may not play everywhere');
        var what = ext ? ext + ' files' : 'this format';
        var verb = ext ? 'do not' : 'does not';
        msg.textContent = name + ' can play in this browser, but ' + what + ' ' + verb + ' play on every device.'
          + (canConvert ? ' Convert it to ' + label + ' to use it on your website.' : ' This browser cannot convert ' + kind + ' files, so import a supported format instead.');
        body.textContent = '';
        addFormats(body);
        body.appendChild(node('p', 'mfmt-note', canConvert
          ? 'Conversion plays the file in real time, so it takes about as long as the clip. Keep this tab open while it runs.'
          : 'Choose another file to import a supported format, or import this file anyway.'));
        foot.textContent = '';
        var first;
        if (canConvert) {
          first = button('Convert to ' + label, 'primary', runConvert);
          foot.appendChild(first);
          foot.appendChild(button('Import anyway', '', function () { finish({ action: 'import' }); }));
          foot.appendChild(button('Choose another file', '', function () { finish({ action: 'choose' }); }));
        } else {
          first = button('Choose another file', 'primary', function () { finish({ action: 'choose' }); });
          foot.appendChild(first);
          foot.appendChild(button('Import anyway', '', function () { finish({ action: 'import' }); }));
          foot.appendChild(button('Close', '', function () { finish({ action: 'close' }); }));
        }
        try { first.focus(); } catch (e) {}
      }
      function renderConverting() {
        phase = 'converting';
        modal.setAttribute('aria-busy', 'true');
        title.textContent = 'Converting ' + name;
        msg.textContent = 'Converting to ' + label + '. This plays the file in real time, so keep this tab open.';
        body.textContent = '';
        var barWrap = node('div', 'mprog');
        var bar = node('i');
        barWrap.appendChild(bar);
        var txt = node('p', 'mprog-txt', '0%');
        body.appendChild(barWrap);
        body.appendChild(txt);
        foot.textContent = '';
        var wait = button('Converting…', '', function () {});
        wait.disabled = true;
        foot.appendChild(wait);
        var cancel = button('Cancel', '', cancelConvert);
        foot.appendChild(cancel);
        setProgress = function (p) {
          var pct = Math.max(0, Math.min(100, Math.round((Number(p) || 0) * 100)));
          bar.style.width = pct + '%';
          txt.textContent = pct + '%';
        };
        try { cancel.focus(); } catch (e) {}
      }
      function renderError(text) {
        phase = 'error';
        controller = null;
        modal.removeAttribute('aria-busy');
        title.textContent = 'The file could not be converted';
        msg.textContent = text || 'The browser stopped while it was converting this file.';
        body.textContent = '';
        addFormats(body);
        body.appendChild(node('p', 'mfmt-note', 'Import a supported format instead, or choose another file.'));
        foot.textContent = '';
        var pick = button('Choose another file', 'primary', function () { finish({ action: 'choose' }); });
        foot.appendChild(pick);
        if (info.ok) foot.appendChild(button('Import anyway', '', function () { finish({ action: 'import' }); }));
        foot.appendChild(button('Close', '', function () { finish({ action: 'close' }); }));
        try { pick.focus(); } catch (e) {}
      }
      function runConvert() {
        if (!canConvert || phase === 'converting') return;
        renderConverting();
        controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var job;
        try {
          job = convertFn(function (p) { if (!settled && phase === 'converting') setProgress(p); }, controller ? { signal: controller.signal } : null);
        } catch (err) { job = Promise.reject(err); }
        Promise.resolve(job).then(function (out) {
          if (settled) return;
          if (!out) throw new Error('The converted file could not be read.');
          finish({ action: 'converted', file: out });
        }).catch(function (err) {
          if (settled) return;
          renderError(err && err.message ? err.message : '');
        });
      }

      xBtn.addEventListener('click', function () {
        if (phase === 'converting') { cancelConvert(); return; }
        finish({ action: 'close' });
      });
      overlay.addEventListener('mousedown', function (ev) {
        if (ev.target === overlay && phase !== 'converting') finish({ action: 'close' });
      });
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('keyup', onKey, true);
      document.body.appendChild(overlay);
      if (phase === 'unsupported') renderUnsupported();
      else renderRisky();
    });
  }

  window.WFMedia = {
    extOf: extOf,
    kindOf: kindOf,
    typeOf: typeOf,
    check: check,
    convert: convert,
    canConvert: canConvert,
    outputLabel: outputLabel,
    promptImport: promptImport,
    supported: SUPPORTED
  };
})();
