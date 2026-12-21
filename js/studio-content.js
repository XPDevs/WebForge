/* WebForge Studio, extra content.
   New blocks, templates and colour themes that extend the registry in studio-data.js.
   Loaded after studio-data.js, before the studio starts. Everything stays local. */
(function () {
  'use strict';
  var SD = window.StudioData;
  if (!SD) return;
  var REG = SD.REG, TPL = SD.TPL, THEMES = SD.TPL_THEMES;
  var esc = SD.esc, split = SD.split, S = SD.S, D = SD.D;

  /* ---------- Data ---------- */
  REG.radarChart = { cat: 'Data', tag: 'div', ic: 'RDR', lb: 'Radar chart', d: { w: 460, h: 'auto', text: 'Speed|Clarity|Control|Depth|Reach' }, html: e => {
    const p = split(e, 'Speed|Clarity|Control|Depth|Reach');
    const n = Math.max(3, p.length), vals = [84, 66, 92, 72, 58];
    const cx = 170, cy = 148, R = 104;
    const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return (cx + Math.cos(a) * R * r / 100).toFixed(1) + ',' + (cy + Math.sin(a) * R * r / 100).toFixed(1); };
    const rings = [25, 50, 75, 100].map(r => '<polygon points="' + Array.from({ length: n }, (_, i) => pt(i, r)).join(' ') + '" fill="none" stroke="#eef1f5"/>').join('');
    const spokes = Array.from({ length: n }, (_, i) => { const c = pt(i, 100).split(','); return '<line x1="' + cx + '" y1="' + cy + '" x2="' + c[0] + '" y2="' + c[1] + '" stroke="#eef1f5"/>'; }).join('');
    const area = Array.from({ length: n }, (_, i) => pt(i, vals[i % vals.length])).join(' ');
    const labels = p.map((t, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, x = cx + Math.cos(a) * (R + 24), y = cy + Math.sin(a) * (R + 24);
      const anchor = Math.abs(Math.cos(a)) < .25 ? 'middle' : (Math.cos(a) > 0 ? 'start' : 'end');
      return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="10" fill="#6d7480" text-anchor="' + anchor + '">' + esc(t.trim()) + '</text>';
    }).join('');
    return D(e, 'card', '<div class="row between mb8"><h4 style="font-size:14px">' + esc(e.text ? 'Profile' : 'Profile') + '</h4><span class="badge">' + n + ' axes</span></div><svg viewBox="0 0 340 296" style="width:100%;height:auto;display:block">' + rings + spokes + '<polygon points="' + area + '" fill="var(--wf-ac)" fill-opacity=".16" stroke="var(--wf-ac)" stroke-width="2"/>' + labels + '</svg>');
  } };

  REG.waterfallChart = { cat: 'Data', tag: 'div', ic: 'WTR', lb: 'Waterfall chart', d: { w: 520, h: 'auto', text: 'Start|New work|Churn|Expansion|End' }, html: e => {
    const rows = split(e, 'Start|New work|Churn|Expansion|End'), vals = [42, 18, -9, 12, 63];
    const max = Math.max.apply(null, vals.map(v => Math.abs(v)).concat([10]));
    const bars = rows.map((t, i) => {
      const v = vals[i] || 0, h = Math.max(10, Math.abs(v) / max * 118);
      return '<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%"><span class="mono" style="font-size:9px;color:' + (v < 0 ? '#c02b2b' : '#0b7a4b') + '">' + (v > 0 ? '+' : '') + v + '</span><i style="display:block;width:100%;height:' + h + 'px;border-radius:3px 3px 0 0;background:' + (v < 0 ? '#f3c9c9' : 'var(--wf-ac)') + ';opacity:' + (v < 0 ? 1 : .82) + '"></i></div>';
    }).join('');
    return D(e, 'card', '<h4 style="font-size:14px;margin-bottom:14px">Revenue movement</h4><div class="row" style="align-items:flex-end;gap:8px;height:150px">' + bars + '</div><div class="row" style="gap:8px;margin-top:8px">' + rows.map(t => '<span style="flex:1;text-align:center;font-size:9px;color:#6d7480">' + esc(t.trim()) + '</span>').join('') + '</div>');
  } };

  REG.cohortGrid = { cat: 'Data', tag: 'div', ic: 'CHT', lb: 'Cohort grid', d: { w: 640, h: 'auto', text: 'Retention by signup month' }, html: e => {
    const rows = [['January', 100, 68, 54, 47, 42], ['February', 100, 72, 58, 49, 44], ['March', 100, 74, 61, 53, ''], ['April', 100, 70, 57, '', ''], ['May', 100, 76, '', '', '']];
    const cell = v => v === '' ? '<td style="background:#fbfcfd"></td>' : '<td style="background:rgba(47,91,234,' + (0.05 + v / 100 * 0.5).toFixed(2) + ');color:' + (v > 55 ? '#fff' : '#101318') + ';font-family:var(--wf-mono);font-size:11px">' + v + '%</td>';
    return D(e, 'table-wrap', '<table><thead><tr><th>' + esc(e.text || 'Retention by signup month') + '</th><th>Month 1</th><th>Month 2</th><th>Month 3</th><th>Month 4</th></tr></thead><tbody>' + rows.map(r => '<tr><td class="w600">' + r[0] + '</td>' + r.slice(1).map(cell).join('') + '</tr>').join('') + '</tbody></table>');
  } };

  REG.trendList = { cat: 'Data', tag: 'div', ic: 'TRD', lb: 'Trend list', d: { w: 440, h: 'auto', text: 'Visitors, +12.4|Signups, +8.1|Churn, -0.4|Revenue, +19.2' }, html: e => D(e, 'card', '<div class="up muted mb12">This month</div><div class="col gap8">' + split(e, 'Visitors, +12.4|Signups, +8.1|Churn, -0.4|Revenue, +19.2').map(r => {
    const p = r.split(','), down = /^-/.test((p[1] || '').trim());
    return '<div class="row between" style="border-bottom:1px solid var(--wf-line);padding-bottom:7px"><span class="fs13">' + esc((p[0] || '').trim()) + '</span><span class="badge ' + (down ? 'warn' : 'ok') + '">' + esc((p[1] || '').trim()) + '</span></div>';
  }).join('') + '</div>') };

  /* ---------- Text ---------- */
  REG.textColumns = { cat: 'Text', tag: 'div', ic: 'TXC', lb: 'Text in columns', d: { w: 720, h: 'auto', text: 'Good pages are read in order. Start with the thing that matters, then let each paragraph earn the next one.\nA second column keeps a long introduction from turning into a wall of text on a wide screen, and folds back into one column on a phone.\nKeep the sentences short. Leave the rhythm to the layout.' }, html: e => D(e, '', '<div style="column-count:2;column-gap:32px;font-size:14px;line-height:1.8;color:var(--wf-ink2)">' + (e.text || '').split('\n').filter(Boolean).map(t => '<p style="margin:0 0 12px">' + esc(t) + '</p>').join('') + '</div>') };

  REG.signatureBlock = { cat: 'Text', tag: 'div', ic: 'SIG', lb: 'Signature', d: { w: 420, h: 'auto', text: 'Mara Ellis|Founder, Aster Studio' }, html: e => {
    const p = split(e, 'Mara Ellis|Founder, Aster Studio');
    return D(e, '', '<div style="border-top:1px solid var(--wf-line);padding-top:12px;max-width:320px"><div style="font-family:var(--wf-head);font-size:24px;font-weight:800;letter-spacing:-.02em">' + esc(p[0] || '') + '</div><div class="tiny" style="margin-top:3px">' + esc(p[1] || '') + '</div></div>');
  } };

  /* ---------- Lists ---------- */
  REG.prosCons = { cat: 'Lists', tag: 'div', ic: 'PRS', lb: 'Pros and cons', d: { w: 760, h: 'auto', text: 'Is it right for us?|+ Fast to set up|+ Plain files you own|+ No account needed|- No hosted database|- Manual publishing|- Small template library' }, html: e => {
    const lines = (e.text || '').split(/[\n|]/).filter(Boolean), title = lines.shift() || '';
    const pros = lines.filter(l => l.trim().charAt(0) === '+'), cons = lines.filter(l => l.trim().charAt(0) === '-');
    const col = (rows, head, ok) => '<div class="tile" style="flex:1"><div class="row gap8 mb8"><span class="badge ' + (ok ? 'ok' : 'warn') + '">' + head + '</span></div><div class="col gap8">' + rows.map(r => '<div class="row gap8" style="align-items:flex-start"><span style="color:' + (ok ? '#0b7a4b' : '#96590a') + ';font-weight:800;line-height:1.4">' + (ok ? '&#10003;' : '&#215;') + '</span><span class="fs13">' + esc(r.trim().slice(1).trim()) + '</span></div>').join('') + '</div></div>';
    return D(e, '', (title ? '<h3 style="font-size:22px;margin-bottom:12px">' + esc(title) + '</h3>' : '') + '<div class="row wrap gap16" style="align-items:stretch">' + col(pros, 'Works well', true) + col(cons, 'Think twice', false) + '</div>');
  } };

  REG.trackList = { cat: 'Lists', tag: 'div', ic: 'TRK', lb: 'Track list', d: { w: 520, h: 'auto', text: 'Opening theme, 1.24|Second movement, 3.08|Low light, 2.41|The long way home, 4.02' }, html: e => {
    const rows = split(e, 'Opening theme, 1.24|Second movement, 3.08|Low light, 2.41|The long way home, 4.02');
    return D(e, 'card flat', '<div class="row between mb12"><span class="up muted">Track list</span><span class="tiny">' + rows.length + ' tracks</span></div><div class="col gap4">' + rows.map((r, i) => {
      const p = r.split(',');
      return '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--wf-line)"><span class="row gap12"><span class="mono tiny" style="width:16px">' + String(i + 1).padStart(2, '0') + '</span><span class="fs13">' + esc(p.slice(0, -1).join(',').trim() || (p[0] || '').trim()) + '</span></span><span class="mono tiny">' + esc((p[p.length - 1] || '').trim()) + '</span></div>';
    }).join('') + '</div>');
  } };

  /* ---------- Media ---------- */
  REG.imagePair = { cat: 'Media', tag: 'div', ic: 'IPR', lb: 'Image pair', d: { w: 820, h: 'auto', text: 'The studio, morning|The workshop, late', src: 'https://picsum.photos/seed/pairOne/900/700' }, html: e => {
    const caps = split(e, 'The studio, morning|The workshop, late');
    return D(e, 'g2', '<div><div class="media" style="aspect-ratio:4/3"><img src="' + esc(e.src || 'https://picsum.photos/seed/pairOne/900/700') + '" alt=""></div><p class="tiny" style="padding-top:7px">' + esc(caps[0] || '') + '</p></div><div><div class="media" style="aspect-ratio:4/3"><img src="https://picsum.photos/seed/pairTwo/900/700" alt=""></div><p class="tiny" style="padding-top:7px">' + esc(caps[1] || '') + '</p></div>');
  } };

  REG.photoMosaic = { cat: 'Media', tag: 'div', ic: 'MOS', lb: 'Photo mosaic', d: { w: 900, h: 'auto', src: 'https://picsum.photos/seed/mosaicA/1000/800' }, html: e => D(e, '', '<div style="display:grid;grid-template-columns:1.4fr 1fr;grid-template-rows:1fr 1fr;gap:8px;height:360px"><div class="media" style="grid-row:span 2;height:100%"><img src="' + esc(e.src || 'https://picsum.photos/seed/mosaicA/1000/800') + '" alt=""></div><div class="media" style="height:100%"><img src="https://picsum.photos/seed/mosaicB/700/500" alt=""></div><div class="media" style="height:100%"><img src="https://picsum.photos/seed/mosaicC/700/500" alt=""></div></div>') };

  /* ---------- Interactive ---------- */
  REG.segmentedControl = { cat: 'Interactive', tag: 'div', ic: 'SGC', lb: 'Segmented control', d: { w: 420, h: 'auto', text: 'Overview|Activity|Reports' }, html: e => {
    const p = split(e, 'Overview|Activity|Reports');
    return D(e, 'card row between wrap gap12', '<div class="row" style="background:var(--wf-tint);border:1px solid var(--wf-line);border-radius:8px;padding:3px">' + p.map((t, i) => '<span style="padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;' + (i === 0 ? 'background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.08);' : 'color:var(--wf-mu)') + '">' + esc(t.trim()) + '</span>').join('') + '</div><span class="tiny">Static preview, wire it up with scripts if you need it live.</span>');
  } };

  REG.stepperNav = { cat: 'Interactive', tag: 'div', ic: 'SPN', lb: 'Step nav', d: { w: 700, h: 'auto', text: 'Choose a template|Edit the blocks|Export the site' }, html: e => {
    const p = split(e, 'Choose a template|Edit the blocks|Export the site');
    return D(e, '', '<div class="row" style="gap:0">' + p.map((t, i) => '<div style="flex:1;display:flex;align-items:center;gap:10px"><span style="width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;flex-shrink:0;' + (i === 0 ? 'background:var(--wf-ac);color:#fff' : 'border:1px solid var(--wf-line);background:#fff;color:var(--wf-mu)') + '">' + (i + 1) + '</span><span style="font-size:12px;font-weight:' + (i === 0 ? '700' : '500') + ';color:' + (i === 0 ? 'var(--wf-ink)' : 'var(--wf-mu)') + '">' + esc(t.trim()) + '</span>' + (i < p.length - 1 ? '<i style="flex:1;height:1px;background:var(--wf-line);margin:0 10px"></i>' : '') + '</div>').join('') + '</div>');
  } };

  REG.copyField = { cat: 'Interactive', tag: 'div', ic: 'CPF', lb: 'Copy field', d: { w: 460, h: 'auto', text: 'https://yoursite.example' }, html: e => D(e, 'row gap8', '<div class="row" style="flex:1;border:1px solid var(--wf-line);border-radius:8px;background:var(--wf-tint);padding:0 12px;height:40px"><span class="mono" style="font-size:11.5px;color:var(--wf-ink2);overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + esc(e.text || 'https://yoursite.example') + '</span></div><span class="btn sm" style="height:40px">Copy</span>') };

  /* ---------- Sections ---------- */
  REG.heroVideo = { cat: 'Sections', tag: 'section', ic: 'HRV', lb: 'Video hero', d: { w: 1180, h: 'auto', text: 'A slow look at the workshop\nThree minutes inside the place where everything is made.', src: 'https://picsum.photos/seed/videoHero/1600/900' }, html: e => {
    const l = (e.text || '').split('\n');
    return D(e, '', '<div style="position:relative;min-height:430px;border-radius:var(--wf-r);overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center"><img src="' + esc(e.src || 'https://picsum.photos/seed/videoHero/1600/900') + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><div style="position:absolute;inset:0;background:rgba(16,19,24,.5)"></div><div style="position:relative;padding:36px;color:#fff;max-width:620px"><div style="width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.85);display:grid;place-items:center;margin:0 auto 18px"><span style="width:0;height:0;border-left:17px solid #fff;border-top:11px solid transparent;border-bottom:11px solid transparent;margin-left:5px;display:block"></span></div><h2 style="font-size:38px;color:#fff;line-height:1.1;margin-bottom:8px">' + esc(l[0] || '') + '</h2><p style="font-size:14px;opacity:.86">' + esc(l[1] || '') + '</p><p class="tiny" style="margin-top:14px;color:rgba(255,255,255,.7)">Poster image, replace the source with your video still.</p></div></div>');
  } };

  REG.heroStats = { cat: 'Sections', tag: 'section', ic: 'HRS', lb: 'Hero with stats', d: { w: 1100, h: 'auto', text: 'A studio for the long view\nBrand, product and the systems that hold them together.|14|Years working|120|Projects shipped|9|People in the studio' }, html: e => {
    const l = (e.text || '').split(/[\n|]/);
    const stats = [];
    for (let i = 2; i < l.length; i += 2) if (l[i]) stats.push([l[i], l[i + 1] || '']);
    return S(e, '', '<div style="padding:64px 42px 0"><div class="eyebrow mb8">Independent studio</div><h1 style="font-size:52px;line-height:1.04;letter-spacing:-.04em;max-width:720px;margin-bottom:14px">' + esc(l[0] || '') + '</h1><p class="lead" style="max-width:540px">' + esc(l[1] || '') + '</p><div class="row wrap" style="gap:0;margin-top:38px;border-top:1px solid var(--wf-line);padding:22px 0">' + stats.map(s => '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>').join('') + '</div></div>');
  } };

  REG.featureTabs = { cat: 'Sections', tag: 'section', ic: 'FTB', lb: 'Feature tabs', d: { w: 960, h: 'auto', text: 'Design|Build|Launch|A page is a set of decisions. This panel shows one at a time so the reader is never asked to hold four ideas at once.' }, html: e => {
    const l = (e.text || '').split('|'), tabs = l.slice(0, 3), body = l[3] || '';
    return D(e, 'card flat', '<div class="row wrap gap8" style="border-bottom:1px solid var(--wf-line);padding-bottom:12px;margin-bottom:16px">' + tabs.map((t, i) => '<span style="font-size:12.5px;font-weight:600;padding:7px 12px;border-radius:6px;' + (i === 0 ? 'background:var(--wf-acs);color:var(--wf-ac)' : 'color:var(--wf-mu)') + '">' + esc(t.trim()) + '</span>').join('') + '</div><div class="split" style="align-items:center;background:transparent;border:0"><div style="padding:6px 18px 6px 0"><h3 style="font-size:26px;margin-bottom:8px">' + esc((tabs[0] || '').trim()) + '</h3><p class="muted fs14" style="line-height:1.75">' + esc(body) + '</p><span class="btn sm mt12">Read more</span></div><div class="media" style="aspect-ratio:4/3"><img src="https://picsum.photos/seed/featureTabs/900/700" alt=""></div></div>');
  } };

  /* ---------- Commerce ---------- */
  REG.bundleCard = { cat: 'Commerce', tag: 'div', ic: 'BND', lb: 'Bundle card', d: { w: 460, h: 'auto', text: 'The starter bundle|Tote, cap and notebook|$120|$148|Add bundle' }, html: e => {
    const l = (e.text || '').split('|');
    return D(e, 'card', '<div class="row between mb12"><span class="badge">Bundle</span><span class="tiny">Save $28</span></div><h3 style="font-size:22px;margin-bottom:4px">' + esc(l[0] || '') + '</h3><p class="muted fs13">' + esc(l[1] || '') + '</p><div class="row between mt16" style="border-top:1px solid var(--wf-line);padding-top:14px"><div class="row gap8" style="align-items:baseline"><span class="price" style="font-size:30px">' + esc(l[2] || '$120') + '</span><span class="tiny" style="text-decoration:line-through">' + esc(l[3] || '') + '</span></div><span class="btn sm">' + esc(l[4] || 'Add bundle') + '</span></div>');
  } };

  REG.giftCardPanel = { cat: 'Commerce', tag: 'div', ic: 'GFT', lb: 'Gift card', d: { w: 440, h: 'auto', text: 'Gift card|30|50|100|150' }, html: e => {
    const l = (e.text || '').split('|'), amounts = l.slice(1).filter(Boolean);
    return D(e, 'card', '<div class="eyebrow mb8">Gift</div><h3 style="font-size:22px;margin-bottom:6px">' + esc(l[0] || 'Gift card') + '</h3><p class="muted fs12" style="margin-bottom:14px">Delivered by email, never expires.</p><div class="row wrap gap8 mb16">' + amounts.map((a, i) => '<span class="tag" style="padding:8px 14px;' + (i === 1 ? 'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)' : '') + '">$' + esc(a.trim()) + '</span>').join('') + '</div><div class="g2 mb8"><input class="input" placeholder="Recipient name"><input class="input" type="email" placeholder="Recipient email"></div><textarea class="textarea" placeholder="A short message"></textarea><span class="btn wide mt12">Add to cart</span>');
  } };

  REG.stockMeter = { cat: 'Commerce', tag: 'div', ic: 'STK', lb: 'Stock meter', d: { w: 420, h: 'auto', text: 'Field backpack|Only four left|Ships in two working days' }, html: e => {
    const l = (e.text || '').split('|');
    return D(e, 'card', '<div class="row between mb8"><b class="fs13">' + esc(l[0] || '') + '</b><span class="badge warn">Low stock</span></div><div class="progress" style="height:9px"><i style="width:22%;background:#c98a12"></i></div><div class="row between mt8"><span class="tiny">' + esc(l[1] || '') + '</span><span class="tiny">' + esc(l[2] || '') + '</span></div>');
  } };

  /* ---------- Forms ---------- */
  REG.multiStepForm = { cat: 'Forms', tag: 'form', ic: 'MSF', lb: 'Multi step form', d: { w: 560, h: 'auto', text: 'Your details|Where it goes|Payment' }, html: e => {
    const steps = split(e, 'Your details|Where it goes|Payment');
    return D(e, 'card', '<div class="row gap8 mb16">' + steps.map((s, i) => '<div style="flex:1"><div style="height:4px;border-radius:99px;background:' + (i === 0 ? 'var(--wf-ac)' : 'var(--wf-line)') + '"></div><div class="tiny" style="margin-top:6px;color:' + (i === 0 ? 'var(--wf-ink)' : 'var(--wf-mu)') + '">' + (i + 1) + '. ' + esc(s.trim()) + '</div></div>').join('') + '</div><div class="g2"><div><label class="label">Full name</label><input class="input" placeholder="Your name"></div><div><label class="label">Email</label><input class="input" type="email" placeholder="you@example.com"></div></div><div class="mt12"><label class="label">Delivery address</label><input class="input" placeholder="Street, city, postcode"></div><div class="row between mt12"><span class="tiny">Step 1 of ' + steps.length + '</span><button class="btn sm" type="button">Continue</button></div>');
  } };

  REG.quoteRequest = { cat: 'Forms', tag: 'form', ic: 'QTE', lb: 'Quote request', d: { w: 560, h: 'auto', text: 'Get a quote|Tell us what you need and we will reply within one working day.' }, html: e => {
    const l = (e.text || '').split(/[\n|]/);
    return D(e, 'card', '<h3 style="font-size:21px;margin-bottom:4px">' + esc(l[0] || '') + '</h3><p class="muted fs12" style="margin-bottom:16px">' + esc(l[1] || '') + '</p><div class="g2 mb12"><div><label class="label">Name</label><input class="input" placeholder="Your name"></div><div><label class="label">Company</label><input class="input" placeholder="Company"></div></div><div class="g2 mb12"><div><label class="label">Service</label><select class="select"><option>Website</option><option>Brand</option><option>Both</option></select></div><div><label class="label">Budget</label><select class="select"><option>Under 5,000</option><option>5,000 to 15,000</option><option>Over 15,000</option></select></div></div><label class="label">About the project</label><textarea class="textarea" placeholder="A few sentences is plenty"></textarea><button class="btn wide mt12" type="button">Request a quote</button>');
  } };

  /* ---------- Trust ---------- */
  REG.caseStudyGrid = { cat: 'Trust', tag: 'div', ic: 'CSG', lb: 'Case study grid', d: { w: 980, h: 'auto', text: 'Northwind, 32 percent faster checkout|Lumen, 2.4 times more signups|Orbit, 18 hours saved each week' }, html: e => {
    const rows = split(e, 'Northwind, 32 percent faster checkout|Lumen, 2.4 times more signups|Orbit, 18 hours saved each week');
    return D(e, 'g3', rows.map(r => {
      const p = r.split(',');
      return '<div class="tile" style="display:flex;flex-direction:column;gap:8px"><div class="row between"><span class="badge">' + esc((p[0] || '').trim()) + '</span><span class="tiny">Case study</span></div><p class="kpi" style="font-size:22px;line-height:1.25">' + esc((p.slice(1).join(',') || '').trim()) + '</p><p class="muted fs12" style="line-height:1.6">A short line about how the work changed the numbers.</p><span class="tiny" style="color:var(--wf-ac);font-weight:700">Read the story &rarr;</span></div>';
    }).join(''));
  } };

  /* ---------- Editorial ---------- */
  REG.recipeCard = { cat: 'Editorial', tag: 'div', ic: 'RCP', lb: 'Recipe card', d: { w: 720, h: 'auto', text: 'Lemon and thyme chicken|1 whole chicken|2 lemons|A bunch of thyme|Olive oil, salt, pepper|Heat the oven to 200 degrees. Zest one lemon over the chicken and season it well.|Tuck the thyme and the halved lemons into the tray. Roast for fifty minutes.|Rest for ten minutes before carving. Spoon the pan juices over the top.' }, html: e => {
    const l = (e.text || '').split(/[\n|]/).filter(Boolean), title = l.shift() || '';
    const ingredients = [];
    while (l.length && !/[.]$/.test(l[0])) ingredients.push(l.shift());
    return D(e, 'card', '<div class="eyebrow mb8">Recipe</div><h3 style="font-size:26px;margin-bottom:14px">' + esc(title) + '</h3><div class="g2"><div><div class="up muted mb8">Ingredients</div><div class="col gap8">' + ingredients.map(i => '<div class="row gap8" style="align-items:flex-start"><span style="color:var(--wf-ac);font-weight:800">&#8226;</span><span class="fs13">' + esc(i) + '</span></div>').join('') + '</div></div><div><div class="up muted mb8">Method</div><ol class="num">' + l.map(s => '<li style="font-size:13px;line-height:1.7">' + esc(s) + '</li>').join('') + '</ol></div></div>');
  } };

  REG.itineraryBlock = { cat: 'Editorial', tag: 'div', ic: 'ITN', lb: 'Itinerary', d: { w: 640, h: 'auto', text: 'Day 1, Arrive, walk the harbour and eat early|Day 2, Coast path to the bay, lunch on the wall|Day 3, Market in the morning, train home at four' }, html: e => {
    const rows = split(e, 'Day 1, Arrive, walk the harbour and eat early|Day 2, Coast path to the bay, lunch on the wall|Day 3, Market in the morning, train home at four');
    return D(e, 'card flat', '<div class="up muted mb12">Plan</div><div class="col gap4">' + rows.map(r => {
      const p = r.split(',');
      return '<div class="row" style="align-items:flex-start;gap:14px;border-bottom:1px solid var(--wf-line);padding:12px 0"><span class="mono tiny" style="width:52px;flex-shrink:0;padding-top:2px">' + esc((p[0] || '').trim()) + '</span><div><p class="fs13" style="font-weight:600">' + esc(p.slice(1).join(', ').trim()) + '</p><p class="muted fs12" style="margin-top:2px">Time to spare, no fixed plan.</p></div></div>';
    }).join('') + '</div>');
  } };

  /* ---------- Academic ---------- */
  REG.datasetTable = { cat: 'Academic', tag: 'div', ic: 'DST', lb: 'Dataset table', d: { w: 700, h: 'auto', text: 'Variables in the released dataset' }, html: e => {
    const rows = [['team_id', 'Identifier', '1 to 12', '0'], ['trust_score', 'Ordinal', '1 to 7', '4'], ['meeting_hours', 'Continuous', '0 to 18', '0'], ['written_updates', 'Count', '0 to 9', '2'], ['remote_share', 'Percentage', '40 to 100', '0']];
    const head = '<tr><th>' + esc(e.text || 'Variables in the released dataset') + '</th><th>Type</th><th>Range</th><th>Missing</th></tr>';
    const body = rows.map(r => '<tr><td class="w600">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>').join('');
    return D(e, 'table-wrap', '<table><thead>' + head + '</thead><tbody>' + body + '</tbody></table><p class="tiny" style="padding:9px 10px">Anonymised before release. A data dictionary and the coding sheet are available on request.</p>');
  } };

  /* ---------- Templates ---------- */
  TPL.push(
    { cat: 'Food', name: 'Restaurant menu', desc: 'A warm menu page with hours and a booking route.', tags: ['restaurant', 'menu'], els: [
      ['navbarMinimal', { text: 'Cove|Menu|Visit' }],
      ['heroImage', { text: 'Cooked plainly, served slowly\nA short menu that changes with the boats and the weather.', src: 'https://picsum.photos/seed/coveHero/1600/900' }],
      ['menuList', {}],
      ['sectionIntro', { text: 'The room\nTwenty two seats, one sitting, and a kitchen you can see into.' }],
      ['openingHours', {}],
      ['quoteSection', { text: 'We cook what came in that morning. That is the whole idea.|The kitchen' }],
      ['contactCard', {}],
      ['footerMinimal', { text: 'Cove 2026|Menu|Visit' }]
    ] },
    { cat: 'Food', name: 'Bakery', desc: 'A neighbourhood bakery with bread, hours and a gallery.', tags: ['bakery', 'menu'], els: [
      ['navbarMinimal', { text: 'Sourdough|Bread|Visit' }],
      ['heroSplit', { text: 'Flour, water, salt and time\nA small bakery that starts at four and sells out by eleven.', src: 'https://picsum.photos/seed/bakeryHero/1200/900' }],
      ['menuList', { text: 'The seeded loaf, 6.50|Country sourdough, 5.80|Cardamom bun, 3.60|Ham and cheese twist, 4.20' }],
      ['gallery3', {}],
      ['openingHours', {}],
      ['newsletterSignup', { text: 'Know what is baking\nOne short email each Friday.' }],
      ['footerMinimal', { text: 'Sourdough 2026|Bread|Visit' }]
    ] },
    { cat: 'Food', name: 'Coffee shop', desc: 'A calm coffee page with a map and a short menu.', tags: ['coffee', 'cafe'], els: [
      ['navbarMinimal', { text: 'Filter|Coffee|Find us' }],
      ['heroMinimal', { text: 'A small room, a good grinder and no music after eleven.\nFilter coffee, pastries from the bakery next door, and a bench outside for the sun.' }],
      ['menuList', { text: 'Filter, 3.20|Flat white, 3.60|Cold brew, 4.00|Almond croissant, 3.80' }],
      ['imageText', {}],
      ['openingHours', {}],
      ['map', {}],
      ['footerMinimal', { text: 'Filter 2026|Coffee|Find us' }]
    ] },
    { cat: 'Food', name: 'Food truck', desc: 'A one page stop list with a short menu.', tags: ['street food', 'menu'], els: [
      ['heroImage', { text: 'Lunch, somewhere in the city\nA short menu, cooked to order, with a different spot every day.', src: 'https://picsum.photos/seed/foodTruck/1600/900' }],
      ['tableSchedule', {}],
      ['menuList', {}],
      ['trustStrip', { text: 'Cash and card|Vegetarian options|No booking needed' }],
      ['ctaBanner', { text: 'Follow the truck\nThe week is posted every Sunday evening.' }],
      ['footerMinimal', { text: 'The truck 2026|Menu|Stops' }]
    ] },

    { cat: 'Fitness', name: 'Gym', desc: 'A membership page with classes, timetable and coaches.', tags: ['gym', 'membership'], els: [
      ['navbarMinimal', { text: 'North Line|Join' }],
      ['heroImage', { text: 'Strength is a habit\nSmall classes, proper coaching and a rack that is never busy.', src: 'https://picsum.photos/seed/gymClub/1600/900' }],
      ['trustStrip', { text: 'First class free|No joining fee|Cancel any time' }],
      ['pricing3', { text: 'Flexible,18|Unlimited,42|Coached,68' }],
      ['tableSchedule', {}],
      ['teamSection', { text: 'The coaches\nFour coaches and a physio.' }],
      ['faqTwoCol', {}],
      ['footerMinimal', { text: 'North Line 2026|Join|Contact' }]
    ] },
    { cat: 'Fitness', name: 'Yoga studio', desc: 'A quiet studio page with a timetable and booking.', tags: ['yoga', 'studio'], els: [
      ['navbarMinimal', { text: 'Still Room|Classes|Book' }],
      ['heroMinimal', { text: 'An hour that belongs to you.\nSmall classes, morning and evening, in a room with a very good floor.' }],
      ['tableSchedule', {}],
      ['pricingCard', { text: 'Ten class pass|120|About eleven pounds a class.' }],
      ['quoteSection', { text: 'The class is not the point. The point is the hour.|A student' }],
      ['formBooking', {}],
      ['footerMinimal', { text: 'Still Room 2026|Classes|Book' }]
    ] },
    { cat: 'Fitness', name: 'Personal trainer', desc: 'A trainer page with plans and a contact form.', tags: ['training', 'coaching'], els: [
      ['navbarMinimal', { text: 'Reed Training|Plans|Contact' }],
      ['heroSplit', { text: 'Train for the week you actually have\nTwo sessions, a plan you can follow and no app subscription.', src: 'https://picsum.photos/seed/trainerHero/1200/900' }],
      ['stepsList', { text: 'A free first session|A plan built around your week|A review every six weeks' }],
      ['pricingCard', { text: 'Six sessions|240|One hour, at your gym or mine.' }],
      ['testimonialGrid', {}],
      ['contactSplit', {}],
      ['footerMinimal', { text: 'Reed Training 2026|Plans|Contact' }]
    ] },
    { cat: 'Fitness', name: 'Running club', desc: 'A club page with routes, runs and a newsletter.', tags: ['running', 'club'], els: [
      ['navbarMinimal', { text: 'Tuesday Club|Runs|Join' }],
      ['heroVideo', { text: 'Every Tuesday, whatever the weather\nTwo routes, three speeds and a very good cafe at the end.', src: 'https://picsum.photos/seed/runningClub/1600/900' }],
      ['statsRow', { text: '84:Members|2:Weekly routes|11:Years running' }],
      ['tableSchedule', {}],
      ['map', {}],
      ['newsletterSignup', { text: 'The weekly route\nSent on Monday evening.' }],
      ['footerMinimal', { text: 'Tuesday Club 2026|Runs|Join' }]
    ] },

    { cat: 'Finance', name: 'Fintech product', desc: 'A product page for a money tool with proof and plans.', tags: ['fintech', 'product'], els: [
      ['navbarLight', { text: 'Ledger|Product|Security|Pricing' }],
      ['heroSplit', { text: 'Money that is easy to account for\nOne balance, one ledger and a reconciliation you can read.', src: 'https://picsum.photos/seed/fintechHero/1200/900' }],
      ['kpiRow', {}],
      ['featureGrid3', { text: 'Reconciliation by default|Multi currency from day one|Exports your accountant accepts' }],
      ['securityBadges', {}],
      ['pricing3', { text: 'Starter,0|Team,29|Scale,89' }],
      ['footerBig', {}]
    ] },
    { cat: 'Finance', name: 'Accounting firm', desc: 'A calm firm site with services and a contact route.', tags: ['accounting', 'services'], els: [
      ['navbarMinimal', { text: 'Field and Co|Services|Contact' }],
      ['heroMinimal', { text: 'Numbers, explained without the jargon.\nAccounts, payroll and advice for small companies that would rather be doing something else.' }],
      ['cols3', { text: 'Year end accounts|Payroll and pensions|Planning and advice' }],
      ['teamGrid', {}],
      ['tablePricing', {}],
      ['contactSplit', {}],
      ['footerMinimal', { text: 'Field and Co 2026|Services|Contact' }]
    ] },
    { cat: 'Finance', name: 'Investment note', desc: 'A serious long form note with charts and a disclosure.', tags: ['investment', 'report'], els: [
      ['pagenav', { text: 'Meridian Notes' }],
      ['articleHeader', { text: 'The quiet case for boring balance sheets\nWhat twelve years of small companies taught us about the numbers that matter.' }],
      ['trendList', {}],
      ['lineChart', {}],
      ['tableCompact', {}],
      ['disclosure', { text: 'This note is research, not advice. Nothing here is a recommendation to buy or sell.' }],
      ['footerMinimal', { text: 'Meridian Notes 2026|Research|Contact' }]
    ] },
    { cat: 'Finance', name: 'Budget guide', desc: 'A practical guide page with columns and a checklist.', tags: ['guide', 'budget'], els: [
      ['pagenav', { text: 'The Budget Guide' }],
      ['h1', { text: 'A budget you can actually keep', w: 900, fs: 46 }],
      ['textColumns', {}],
      ['checklist', { text: 'List every fixed cost|Pick two numbers to watch|Review on the first of the month|Move the rest out of reach' }],
      ['alert', { text: 'A budget that needs a spreadsheet to explain itself is not a budget. Simplify until it fits on one page.' }],
      ['faqBlock', {}],
      ['footerMinimal', { text: 'The Budget Guide 2026|Start|Notes' }]
    ] },

    { cat: 'Music', name: 'Band site', desc: 'A band page with tracks, dates and photographs.', tags: ['band', 'music'], els: [
      ['coverImage', { text: 'Low Season\nFour people, one room and a record made in the winter.', src: 'https://picsum.photos/seed/bandHero/1600/900' }],
      ['trackList', {}],
      ['gallery3', {}],
      ['eventCard', {}],
      ['videoCard', {}],
      ['socialRow', {}],
      ['footerMinimal', { text: 'Low Season 2026|Music|Dates' }]
    ] },
    { cat: 'Music', name: 'Album release', desc: 'A release page with the track list and a newsletter.', tags: ['album', 'release'], els: [
      ['navbarMinimal', { text: 'Low Season|Record|Listen' }],
      ['heroImage', { text: 'The Long Way Home\nTen songs recorded over two winters in a borrowed room.', src: 'https://picsum.photos/seed/albumHero/1600/900' }],
      ['trackList', {}],
      ['heroVideo', { text: 'Watch the first video\nFilmed in one take on the coast road.', src: 'https://picsum.photos/seed/albumVideo/1600/900' }],
      ['newsletterBox', {}],
      ['footerMinimal', { text: 'Low Season 2026|Record|Listen' }]
    ] },
    { cat: 'Music', name: 'Producer', desc: 'A producer page with credits, audio and rates.', tags: ['producer', 'studio'], els: [
      ['navbarMinimal', { text: 'Room Four|Work|Rates|Contact' }],
      ['heroSplit', { text: 'A room, a desk and no clock on the wall\nProduction, mixing and arrangement for people who care how it sounds.', src: 'https://picsum.photos/seed/producerHero/1200/900' }],
      ['audio', {}],
      ['gallery4', {}],
      ['pricingCard', { text: 'A day in the room|280|Ten hours, tea included.' }],
      ['contactCard', {}],
      ['footerMinimal', { text: 'Room Four 2026|Work|Contact' }]
    ] },
    { cat: 'Music', name: 'Festival', desc: 'A three day festival with a lineup and tickets.', tags: ['festival', 'events'], els: [
      ['navbar', { text: 'Field Festival|Lineup|Tickets|Info' }],
      ['heroDark', { text: 'Three days in a field\nTwelve acts, two stages and a very long walk to the car park.' }],
      ['tableSchedule', {}],
      ['pricing3', { text: 'Day,45|Weekend,110|Camping,160' }],
      ['map', {}],
      ['faqBlock', {}],
      ['footerBig', {}]
    ] },

    { cat: 'Gaming', name: 'Game studio', desc: 'A studio page for an independent game team.', tags: ['games', 'studio'], els: [
      ['navbar', { text: 'Paper Fox|Games|Studio|Jobs' }],
      ['heroVideo', { text: 'A small game about a very large house\nMade by six people, shipping this winter.', src: 'https://picsum.photos/seed/gameHero/1600/900' }],
      ['featureGrid3', { text: 'Built in the open|No storefront tricks|Playable offline' }],
      ['gallery3', {}],
      ['teamSection', { text: 'The studio\nSix people, two of them part time.' }],
      ['jobCard', {}],
      ['footerBig', {}]
    ] },
    { cat: 'Gaming', name: 'Esports team', desc: 'A team page with a roster and a results table.', tags: ['esports', 'team'], els: [
      ['navbar', { text: 'North Squad|Roster|Results|Watch' }],
      ['heroDark', { text: 'Five players, one habit\nPractice at six, review at nine, every week.' }],
      ['teamGrid', {}],
      ['tableLeaderboard', {}],
      ['eventCard', {}],
      ['socialRow', {}],
      ['footerMinimal', { text: 'North Squad 2026|Roster|Results' }]
    ] },
    { cat: 'Gaming', name: 'Game guide', desc: 'A long guide with contents, tables and answers.', tags: ['guide', 'docs'], els: [
      ['pagenav', { text: 'The House Guide' }],
      ['articleHeader', { text: 'Everything the house does not tell you\nA spoiler light guide to the first three hours, the hidden rooms and the ending nobody expects.' }],
      ['toc', {}],
      ['articleBody', { text: 'The first room\nTurn the lamp off before you open the drawer. The light wakes the cat.|The stairs\nDo not run. The sound carries further than you think.' }],
      ['accordionGroup', { text: 'How long is the game|About six hours, longer if you read everything.|Can I finish it in one sitting|You can, but the last act is better after a break.|Is there a hard mode|Yes, and it changes two rooms completely.' }],
      ['tableSpecs', {}],
      ['footerMinimal', { text: 'The House Guide 2026|Start|Secrets' }]
    ] },
    { cat: 'Gaming', name: 'Indie launch', desc: 'A launch page with a trailer and a mailing list.', tags: ['launch', 'indie'], els: [
      ['announcement', { text: 'Wishlist open now. The demo arrives in March.' }],
      ['heroImage', { text: 'The house remembers\nA short, strange game about the rooms we leave behind.', src: 'https://picsum.photos/seed/indieHero/1600/900' }],
      ['heroVideo', { text: 'Watch the announcement\nNinety seconds, no spoilers.', src: 'https://picsum.photos/seed/indieVideo/1600/900' }],
      ['statsRow', { text: '2:Years in development|6:People|1:Very old house' }],
      ['testimonialGrid', {}],
      ['newsletterSignup', { text: 'Get the demo first\nOne email when it is ready.' }],
      ['footerMinimal', { text: 'Paper Fox 2026|Press|Wishlist' }]
    ] },

    { cat: 'Photography', name: 'Wedding photographer', desc: 'A photographer page with galleries and prices.', tags: ['wedding', 'photography'], els: [
      ['navbarMinimal', { text: 'Ellis Photo|Work|Prices|Contact' }],
      ['coverImage', { text: 'A day, photographed honestly\nNo poses you will regret in ten years.', src: 'https://picsum.photos/seed/weddingPhoto/1600/900' }],
      ['galleryMasonry', {}],
      ['imagePair', {}],
      ['pricing3', { text: 'Half day,850|Full day,1400|Weekend,1900' }],
      ['faqBlock', {}],
      ['contactCard', {}],
      ['footerMinimal', { text: 'Ellis Photo 2026|Work|Contact' }]
    ] },
    { cat: 'Photography', name: 'Photo journal', desc: 'A photo essay with a mosaic and paired images.', tags: ['journal', 'photo'], els: [
      ['navbarMinimal', { text: 'Field Notes|Journal' }],
      ['photoMosaic', {}],
      ['articleBody', { text: 'North, slowly\nThe light in February is low and long. Everything looks like it is about to be remembered.|The walk\nSix miles, one flask and a camera that refused to focus in the cold.' }],
      ['imagePair', {}],
      ['newsletterInline', { text: 'A new set of photographs every month.' }],
      ['footerMinimal', { text: 'Field Notes 2026|Journal' }]
    ] },

    { cat: 'Travel', name: 'Itinerary planner', desc: 'A three day plan with a map and practical notes.', tags: ['travel', 'itinerary'], els: [
      ['pagenav', { text: 'Three days in Whitby' }],
      ['heroImage', { text: 'Three days, one coast\nA slow plan with room for weather and long lunches.', src: 'https://picsum.photos/seed/itineraryHero/1600/900' }],
      ['itineraryBlock', {}],
      ['map', {}],
      ['checklist', { text: 'A coat that handles wind|Cash for the car park|A paper map, just in case|Book the table before the train' }],
      ['tableSchedule', {}],
      ['footerMinimal', { text: 'Three days in Whitby 2026|Plan|Notes' }]
    ] },
    { cat: 'Travel', name: 'City guide', desc: 'A city guide with places to eat, see and stay.', tags: ['city', 'guide'], els: [
      ['pagenav', { text: 'A weekend in Porto' }],
      ['heroMinimal', { text: 'A weekend in Porto, without a list of ten things.\nFour places to eat, two to walk and one to sit still in.' }],
      ['detailsGrid', { text: 'Getting there|Fly to Francisco Sa Carneiro|Getting around|Walk, then tram|Stay|Above the river|Bring|Comfortable shoes' }],
      ['gallery3', {}],
      ['menuList', { text: 'The tinned fish place, Rua da Alfandega|The bakery near the station|The bar with no sign|The market, Saturday morning' }],
      ['map', {}],
      ['faqTwoCol', {}],
      ['footerMinimal', { text: 'Porto 2026|Guide|Notes' }]
    ] }
  );

  /* ---------- Themes for the new categories ---------- */
  Object.assign(THEMES, {
    Food: { accent: '#9a3412', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 2, bg: '#fffdf9', tint: '#f8f1e6' },
    Fitness: { accent: '#15803d', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 10, bg: '#ffffff', tint: '#f2f9f3' },
    Finance: { accent: '#0f4c81', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 6, bg: '#ffffff', tint: '#f1f5fa' },
    Music: { accent: '#7c3aed', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 14, bg: '#ffffff', tint: '#f6f3ff' },
    Gaming: { accent: '#db2777', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 8, bg: '#ffffff', tint: '#fdf2f8' },
    Photography: { accent: '#1f2937', head: 'Georgia,serif', body: 'Inter,system-ui,sans-serif', radius: 0, bg: '#fbfaf7', tint: '#f3f1ec' }
  });

  if (SD.finalizeBlocks) SD.finalizeBlocks();

  window.__wfContentReady = true;
  window.WFContent = { blocks: 25, templates: 24 };
})();
