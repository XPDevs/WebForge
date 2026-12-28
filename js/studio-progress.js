/* WebForge Studio progress dialog.
   One shared progress bar with Cancel for long tasks such as ZIP export,
   ZIP import and backup restore. The dialog owns the keyboard while open,
   so studio shortcuts never fire behind it. */
(function () {
  'use strict';

  var active = null;
  var cssDone = false;

  function T(text, vars) {
    return window.WFi18n ? window.WFi18n.t(text, vars) : String(text == null ? '' : text);
  }
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function installCss() {
    if (cssDone) return;
    cssDone = true;
    var css = node('style');
    css.id = 'wfProgressCss';
    css.textContent = [
      '#wfProgress .modal{max-width:430px}',
      '#wfProgress .wfprog-track{height:8px;margin:4px 0 12px;background:var(--surface-sunken,var(--sf2));border:1px solid var(--line);border-radius:999px;overflow:hidden}',
      '#wfProgress .wfprog-fill{display:block;height:100%;width:0;background:var(--primary,var(--ac));border-radius:999px;transition:width .15s linear}',
      '#wfProgress .wfprog-text{margin:0;font-size:14px;line-height:1.6;color:var(--text-muted,var(--mu));word-break:break-word}',
      '#wfProgress .btn:disabled{opacity:.4;cursor:not-allowed;pointer-events:none}'
    ].join('');
    (document.head || document.documentElement).appendChild(css);
  }

  /* opts: { title, label, onCancel }. Returns a controller with
     update(fraction, text), close(), cancel() and an `aborted` getter. */
  function open(opts) {
    opts = opts || {};
    if (active) { try { active.close(); } catch (e) {} }
    installCss();

    var previous = document.activeElement;
    var closed = false;
    var aborted = false;
    var cancelTimer = 0;

    var overlay = node('div', 'overlay wfprog open');
    overlay.id = 'wfProgress';
    overlay.setAttribute('role', 'presentation');
    var modal = node('div', 'modal sm');
    modal.tabIndex = -1;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'wfProgressTitle');
    modal.setAttribute('aria-describedby', 'wfProgressText');
    modal.setAttribute('aria-busy', 'true');

    var head = node('div', 'modal-h');
    var headText = node('div');
    var title = node('h2', null, opts.title || T('Working...'));
    title.id = 'wfProgressTitle';
    headText.appendChild(title);
    head.appendChild(headText);

    var body = node('div', 'modal-b');
    var track = node('div', 'wfprog-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', '0');
    track.setAttribute('aria-label', opts.title || T('Progress'));
    var bar = node('i', 'wfprog-fill');
    bar.id = 'wfProgressBar';
    track.appendChild(bar);
    var label = node('p', 'wfprog-text', opts.label || '');
    label.id = 'wfProgressText';
    label.setAttribute('aria-live', 'polite');
    body.appendChild(track);
    body.appendChild(label);

    var foot = node('div', 'modal-f');
    var cancelBtn = null;
    if (typeof opts.onCancel === 'function') {
      cancelBtn = node('button', 'btn', T('Cancel'));
      cancelBtn.type = 'button';
      cancelBtn.id = 'wfProgressCancel';
      cancelBtn.addEventListener('click', requestCancel);
      foot.appendChild(cancelBtn);
    }

    modal.appendChild(head);
    modal.appendChild(body);
    modal.appendChild(foot);
    overlay.appendChild(modal);

    function onKey(ev) {
      if (ev.type === 'keydown') {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          requestCancel();
          return;
        }
        if (ev.key === 'Tab') {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          if (cancelBtn && !cancelBtn.disabled) cancelBtn.focus();
          else modal.focus();
          return;
        }
      }
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    }

    function requestCancel() {
      if (closed || aborted) return;
      aborted = true;
      if (cancelBtn) { cancelBtn.disabled = true; cancelBtn.textContent = T('Cancelling...'); }
      label.textContent = T('Cancelling...');
      try { if (typeof opts.onCancel === 'function') opts.onCancel(); } catch (e) {}
      /* A stuck task must not trap the user behind a dialog that never leaves. */
      cancelTimer = setTimeout(function () { if (!closed) close(); }, 2500);
    }

    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(cancelTimer);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('keyup', onKey, true);
      try { overlay.remove(); } catch (e) {}
      if (active === controller) active = null;
      try { if (previous && previous.focus && document.contains(previous)) previous.focus(); } catch (e) {}
    }

    var controller = {
      update: function (fraction, text) {
        if (closed) return;
        var f = Number(fraction);
        if (!isFinite(f)) f = 0;
        f = Math.max(0, Math.min(1, f));
        var pct = Math.round(f * 100);
        bar.style.width = pct + '%';
        track.setAttribute('aria-valuenow', String(pct));
        if (text !== undefined && text !== null && !aborted) label.textContent = String(text);
      },
      close: close,
      cancel: requestCancel,
      get aborted() { return aborted; },
      get closed() { return closed; }
    };
    active = controller;
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keyup', onKey, true);
    document.body.appendChild(overlay);
    try { (cancelBtn || modal).focus(); } catch (e) {}
    return controller;
  }

  window.WFProgress = {
    open: open,
    isOpen: function () { return !!active; }
  };
})();
