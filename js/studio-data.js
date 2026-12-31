/* WebForge Studio shared library.
   Blocks, templates, theme tokens and the site renderer.
   Loaded by index.html (the editor) and store.html (the template store). */
(function () {
  'use strict';

  /* Live bindings. The editor injects its own state, page router and page getter
     through StudioData.bind so block markup always reads current data. */
  var state = { pages: [], els: [] };
  var ACTIVE_SLUG = '';
  var PAGEFN = function (s) { return '#' + (s || ''); };
  var CURPAGE = function () { return null; };
  var LINKMODE = '', HOMESLUG = '';
  var COLLECTIONS = null;
  function pageHref(slug) {
    if (LINKMODE === 'file') return (HOMESLUG && slug === HOMESLUG) ? 'index.html' : (slug || 'page') + '.html';
    return PAGEFN(slug);
  }
  function curPage() { return CURPAGE(); }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function elHeight(e) { const n = parseFloat(e.h); return isFinite(n) ? n : (e._h || 120); }

/* ---------- Shared helpers ---------- */
/* Escaping is idempotent for the four entities it writes, so values that
   were escaped once (before a renderer) are never doubled. */
const esc=s=>String(s==null?'':s).replace(/&(?!(?:amp|lt|gt|quot);)|[<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* Text fields accept both | between fields and real line breaks. */
const lines=(e,d)=>String((e&&e.text)||d||'').split(/[\n|]/);
const split=(e,d)=>lines(e,d);
const pairsOf=a=>{const out=[];for(let i=0;i<a.length;i+=2)out.push([a[i]==null?'':a[i],a[i+1]==null?'':a[i+1]]);return out;};
const safeUrl=v=>{const s=String(v==null?'':v);const n=s.replace(/[\u0000-\u0020]+/g,'').toLowerCase();if(/^(javascript|vbscript):/.test(n))return '#';if(/^data:/.test(n)&&!/^data:(?:image|video|audio)\//.test(n))return '';return s;};
const PRE_ESC=['text','src','alt','href','ph','placeholder','caption','tabText','title','images','tags','checkout','currency','deadline'];
/* Plain renderers interpolate text straight into markup. Escape every user
   field once here so canvas, previews and exports are safe by default.
   Imported HTML is intentionally raw. */
function escapeEl(el){
  if(!el||el.type==='rawHtml')return el;
  const out=Object.assign({},el);
  ['href','src','checkout'].forEach(k=>{if(out[k]!=null&&out[k]!=='')out[k]=safeUrl(out[k]);});
  if(out.images!=null&&out.images!=='')out.images=String(out.images).split('|').map(safeUrl).join('|');
  PRE_ESC.forEach(k=>{if(out[k]!=null&&out[k]!=='')out[k]=esc(String(out[k]));});
  return out;
}
/* Style fields accept plain numbers as well as full CSS values. A bare number is
   read as pixels, so typing 24 into Padding behaves the way people expect. */
const len=v=>{const t=String(v==null?'':v).trim();if(!t)return '';return t.split(/\s+/).map(x=>/^-?\d+(?:\.\d+)?$/.test(x)?x+'px':x).join(' ')};
const bdval=v=>{const t=String(v==null?'':v).trim();if(!t)return '';return t.replace(/^(\d+(?:\.\d+)?)(?![\w%.])\s*/,'$1px ').replace(/\s+/g,' ').trim()};
const fillBox=e=>{const h=e&&e.h;return (typeof h==='number'||/^\d+(?:\.\d+)?$/.test(String(h==null?'':h)))?'height:100%;':''};

/* A button block paints the button, not a box behind it. The colour and
   surface fields move to the button itself, so a custom colour is never
   overruled by the site accent. */
const BTN_TYPES={button:1,buttonGhost:1,buttonGroup:1};
const BTN_SKIN_DECL=/^(color|background|border|border-(top|right|bottom|left)|border-radius|box-shadow|padding):/;

function cs(e){
  const s=[];
  if(e.ff&&e.ff!=='inherit')s.push('font-family:'+e.ff);
  if(e.fs)s.push('font-size:'+e.fs+'px');
  if(e.fw)s.push('font-weight:'+e.fw);
  if(e.col)s.push('color:'+e.col);
  if(e.nobg)s.push('background:transparent');else if(e.gr)s.push('background:'+e.gr);else if(e.bg)s.push('background:'+e.bg);
  if(e.pad)s.push('padding:'+len(e.pad));
  if(e.br)s.push('border-radius:'+e.br+'px');
  if(e.bd)s.push('border:'+bdval(e.bd));
  if(e.bs)s.push('box-shadow:'+e.bs);
  if(e.mxw)s.push('max-width:'+len(e.mxw));
  if(e.lh)s.push('line-height:'+e.lh);
  if(e.ls)s.push('letter-spacing:'+len(e.ls));
  if(e.ta)s.push('text-align:'+e.ta);
  if(e.op!==undefined&&e.op!==100)s.push('opacity:'+e.op/100);
  if(e.tf)s.push('transform:'+e.tf);
  if(e.fi)s.push('filter:'+e.fi);
  if(e.tr)s.push('transition:'+e.tr);
  if(e.bm)s.push('mix-blend-mode:'+e.bm);
  if(e.an)s.push('animation:'+e.an);
  if(e.ov&&e.ov!=='visible')s.push('overflow:'+e.ov);
  if(e.fsi)s.push('font-style:italic');
  if(e.tdu)s.push('text-decoration:underline');
  if(e.tds)s.push('text-decoration:line-through');
  if(e.m)s.push('margin:'+len(e.m));
  if(e.pt||e.pr||e.pb||e.pl)s.push(`padding:${len(e.pt)||'0'} ${len(e.pr)||'0'} ${len(e.pb)||'0'} ${len(e.pl)||'0'}`);
  if(e.minh)s.push('min-height:'+len(e.minh));
  if(e.maxh)s.push('max-height:'+len(e.maxh));
  if(e.miw)s.push('min-width:'+len(e.miw));
  if(e.dis)s.push('display:'+e.dis);
  if(e.gap)s.push('gap:'+len(e.gap));
  if(e.ai)s.push('align-items:'+e.ai);
  if(e.jc)s.push('justify-content:'+e.jc);
  if(e.fdir)s.push('flex-direction:'+e.fdir);
  if(e.gcols)s.push('grid-template-columns:'+e.gcols);
  if(e.pos)s.push('position:'+e.pos);
  if(e.top)s.push('top:'+len(e.top));
  if(e.right)s.push('right:'+len(e.right));
  if(e.bottom)s.push('bottom:'+len(e.bottom));
  if(e.left)s.push('left:'+len(e.left));
  if(e.bt)s.push('border-top:'+bdval(e.bt));
  if(e.bright)s.push('border-right:'+bdval(e.bright));
  if(e.bb)s.push('border-bottom:'+bdval(e.bb));
  if(e.bleft)s.push('border-left:'+bdval(e.bleft));
  if(e.brc)s.push('border-radius:'+len(e.brc));
  if(e.obf)s.push('object-fit:'+e.obf);
  if(e.obp)s.push('object-position:'+e.obp);
  if(e.asp)s.push('aspect-ratio:'+e.asp);
  if(e.cur)s.push('cursor:'+e.cur);
  if(e.tsh)s.push('text-shadow:'+e.tsh);
  if(e.bf)s.push('-webkit-backdrop-filter:'+e.bf);
  if(e.cp)s.push('clip-path:'+e.cp);
  if(e.tt)s.push('text-transform:'+e.tt);
  if(e.ws)s.push('white-space:'+e.ws);
  if(e.wb)s.push('word-break:'+e.wb);
  if(e.cols)s.push('columns:'+e.cols);
  if(e.lst)s.push('list-style:'+e.lst);
  if(e.ppe)s.push('pointer-events:'+e.ppe);
  if(e.usel)s.push('user-select:'+e.usel);
  if(e.css)s.push(e.css.replace(/\n/g,';'));
  return s.filter(d=>!(BTN_TYPES[e.type]&&BTN_SKIN_DECL.test(d))).join(';').replace(/"/g,'&quot;');
}
function btnCS(e){
  if(!e||!BTN_TYPES[e.type])return '';
  const s=[];
  if(e.col)s.push('color:'+e.col);
  if(e.nobg)s.push('background:transparent');
  else if(e.gr)s.push('background:'+e.gr);
  else if(e.bg){s.push('background:'+e.bg);s.push('border-color:'+e.bg)}
  if(e.pad)s.push('padding:'+len(e.pad));
  if(e.pt||e.pr||e.pb||e.pl)s.push(`padding:${len(e.pt)||'0'} ${len(e.pr)||'0'} ${len(e.pb)||'0'} ${len(e.pl)||'0'}`);
  if(e.brc)s.push('border-radius:'+len(e.brc));else if(e.br)s.push('border-radius:'+e.br+'px');
  if(e.bs)s.push('box-shadow:'+e.bs);
  if(e.bd)s.push('border:'+bdval(e.bd));
  if(e.bt)s.push('border-top:'+bdval(e.bt));
  if(e.bright)s.push('border-right:'+bdval(e.bright));
  if(e.bb)s.push('border-bottom:'+bdval(e.bb));
  if(e.bleft)s.push('border-left:'+bdval(e.bleft));
  return s.join(';').replace(/"/g,'&quot;');
}
const boxStyle=e=>{const s=fillBox(e)+cs(e);return ` data-wf-box${s?` style="${s}"`:''}`};
const S=(e,cls,inner)=>`<div class="wfc"><section class="${cls||''}"${boxStyle(e)}>${inner}</section></div>`;
const D=(e,cls,inner)=>`<div class="wfc"><div class="${cls||''}"${boxStyle(e)}>${inner}</div></div>`;
const T=(e,tag,inner)=>`<div class="wfc"><${tag}${boxStyle(e)}>${inner}</${tag}></div>`;
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');

/* Inline rich text is allowed only through this small allowlist. */
function richHtml(value){
  let s=String(value==null?'':value);
  s=s.replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'');
  s=s.replace(/<\s*(script|style|iframe|object|embed)[^>]*\/?\s*>/gi,'');
  s=s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'');
  s=s.replace(/<(\/?)(b|strong|i|em|u|a|mark|code|br)(\s[^>]*)?>/gi,(m,close,tag,attrs)=>{
    const t=String(tag||'').toLowerCase();
    if(close) return '</'+t+'>';
    if(t==='br') return '<br>';
    let keep='';
    if(t==='a'&&attrs){
      const h=attrs.match(/\shref\s*=\s*("([^"]*)"|'([^']*)')/i);
      const href=h?(h[2]||h[3]||''):'';
      const scheme=href.replace(/[\u0000-\u0020]+/g,'').toLowerCase();
      const safe=href&&!/^(javascript|vbscript|data):/.test(scheme)&&(!/^[a-z][a-z0-9+.-]*:/.test(scheme)||/^(https?|mailto|tel):/.test(scheme));
      if(safe) keep+=' href="'+esc(href)+'"';
      const tt=attrs.match(/\stitle\s*=\s*("([^"]*)"|'([^']*)')/i);
      const title=tt?(tt[2]||tt[3]||''):'';
      if(title) keep+=' title="'+esc(title)+'"';
    }
    return '<'+t+keep+'>';
  });
  s=s.replace(/<(?!\/?(?:b|strong|i|em|u|a|mark|code|br)\b)[^>]*>/gi,'');
  return s;
}
function richText(e,fallback){
  return (e&&e.rich)?richHtml(e.rich):esc((e&&e.text)!=null?e.text:(fallback||''));
}
function richHeading(e,tag,fallback,cls){
  return `<div class="wfc"><${tag}${cls?' class="'+cls+'"':''} data-wf-box style="${cs(e)}">${richText(e,fallback)}</${tag}></div>`;
}

/* ---------- Blocks ---------- */
const REG={};

/* Layout */
REG.section={cat:'Layout',tag:'section',ic:'SEC',lb:'Section',d:{w:1180,h:'auto',text:'A section for your next idea\nAdd supporting copy here, then compose the rest of the page.'},html:e=>S(e,'section',`<div class="narrow"><div class="eyebrow mb8">Section label</div><h2 style="font-size:34px;margin-bottom:12px">${lines(e, 'A section for your next idea')[0]}</h2><p class="lead" style="margin-bottom:20px">${lines(e, '')[1]||'Add supporting copy here, then compose the rest of the page.'}</p><a class="btn" href="${e.href||'#'}">Learn more</a></div>`)};
REG.container={cat:'Layout',tag:'div',ic:'BOX',lb:'Container',d:{w:720,h:'auto',text:'A flexible container for any content.'},html:e=>D(e,'card',`<p>${e.text||'A flexible container for any content.'}</p>`)};
REG.panel={cat:'Layout',tag:'div',ic:'PNL',lb:'Panel',d:{w:420,h:'auto',text:'Panel title\nPanel body copy goes here.'},html:e=>D(e,'card',(()=>{const l=lines(e, 'Panel title\nPanel body copy goes here.');return `<h3 style="font-size:17px;margin-bottom:6px">${l[0]}</h3><p class="muted fs13">${l[1]||''}</p>`})())};
REG.cols2={cat:'Layout',tag:'div',ic:'2C',lb:'Two columns',d:{w:760,h:'auto',text:'First column|Second column'},html:e=>D(e,'g2',split(e,'First column|Second column').map((c,i)=>`<div class="tile"><div class="mono up muted mb8">0${i+1}</div><h4 style="font-size:15px">${c.trim()}</h4><p class="muted fs13">Replace this copy with the details that matter.</p></div>`).join(''))};
REG.cols3={cat:'Layout',tag:'div',ic:'3C',lb:'Three columns',d:{w:900,h:'auto',text:'Design|Build|Ship'},html:e=>D(e,'g3',split(e,'Design|Build|Ship').map((c,i)=>`<div class="feature"><div class="fi">0${i+1}</div><h4>${c.trim()}</h4><p>A short description of what this pillar delivers.</p></div>`).join(''))};
REG.cols4={cat:'Layout',tag:'div',ic:'4C',lb:'Four columns',d:{w:1000,h:'auto',text:'Plan|Design|Build|Launch'},html:e=>D(e,'g4',split(e,'Plan|Design|Build|Launch').map(c=>`<div class="tile"><div class="kpi" style="font-size:20px;color:var(--wf-ac)">${'&bull;'}</div><h4 style="font-size:13px;margin-top:6px">${c.trim()}</h4><p class="muted" style="font-size:11.5px">Supporting line of text.</p></div>`).join(''))};
REG.grid6={cat:'Layout',tag:'div',ic:'GRD',lb:'Grid of six',d:{w:900,h:'auto',text:'One|Two|Three|Four|Five|Six'},html:e=>D(e,'',`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">${split(e,'One|Two|Three|Four|Five|Six').map(c=>`<div class="tile center"><span class="mono fs12">${c.trim()}</span></div>`).join('')}</div>`)};
REG.stack={cat:'Layout',tag:'div',ic:'STK',lb:'Stack',d:{w:520,h:'auto',text:'A stacked block\nAnother stacked block\nA third stacked block'},html:e=>D(e,'col',lines(e, '').map(l=>`<div class="tile"><p class="fs14">${l||'Stacked row'}</p></div>`).join(''))};
REG.split={cat:'Layout',tag:'div',ic:'SPL',lb:'Split panel',d:{w:900,h:'auto',text:'Left panel\nRight panel'},html:e=>{const l=lines(e, 'Left panel\nRight panel');return D(e,'split',`<div class="pad" style="background:var(--wf-tint)"><h3 style="font-size:24px;margin-bottom:8px">${l[0]}</h3><p class="muted fs14">A quieter panel for supporting information, navigation or an image.</p></div><div class="pad"><p class="fs14">${l[1]||'Main content'}</p><p class="muted fs13 mt12">Drop a form, a gallery or a feature list into this area.</p></div>`)}};
REG.sidebarLayout={cat:'Layout',tag:'div',ic:'SBR',lb:'Sidebar layout',d:{w:980,h:'auto',text:'Sidebar|Main content area'},html:e=>{const l=lines(e, 'Sidebar|Main content area');return D(e,'',`<div style="display:grid;grid-template-columns:220px 1fr;gap:0;border:1px solid var(--wf-line);border-radius:10px;overflow:hidden;background:#fff"><div style="padding:18px;border-right:1px solid var(--wf-line);background:var(--wf-tint)"><div class="up muted mb16">${l[0]}</div><div class="col gap8" style="font-size:13px"><span>Overview</span><span class="muted">Activity</span><span class="muted">Reports</span><span class="muted">Settings</span></div></div><div style="padding:22px"><h3 style="font-size:18px;margin-bottom:8px">${l[1]}</h3><p class="muted fs13">Compose this area with any block from the insert panel.</p></div></div>`)}};
REG.spacer={cat:'Layout',tag:'div',ic:'SPC',lb:'Spacer',d:{w:900,h:48},html:e=>D(e,'',`<div style="height:${parseFloat(e.h)||48}px"></div>`)};
REG.divider={cat:'Layout',tag:'hr',ic:'HR',lb:'Divider',d:{w:900,h:20},html:e=>D(e,'',`<hr class="hr" style="${e.bd?'border-top:'+e.bd:''}">`)};
REG.dividerText={cat:'Layout',tag:'div',ic:'HRT',lb:'Divider with label',d:{w:600,h:'auto',text:'or continue with'},html:e=>D(e,'divider-text',e.text||'or continue with')};

/* Imported markup and local collections */
REG.rawHtml={cat:'Layout',tag:'div',ic:'RAW',lb:'Imported HTML',d:{w:1100,h:'auto',text:'<p style="font-size:15px;line-height:1.7">Imported markup appears here. Edit it with the code editor or replace it with blocks.</p>',html:''},html:e=>`<div class="wfc" data-wf-box style="${cs(e)}"><div class="wf-raw">${e.html||e.text||''}</div></div>`};
REG.collectionList={cat:'Data',tag:'div',ic:'CMS',lb:'Collection list',d:{w:900,h:'auto',cms:'',layout:'cards',limit:6},html:e=>{
  const all=(COLLECTIONS||state.collections||[]);
  const c=e.cms?all.filter(x=>x&&x.slug===e.cms)[0]:all[0];
  if(!c)return D(e,'card',`<p class="muted fs13">${e.cms?'This collection is not in this website any more. Choose another collection in the Content panel.':'No collection yet. Open Studio tools, then Content collections, to create one.'}</p>`);
  const fields=c.fields||[],items=(c.items||[]).slice(0,Math.max(1,parseInt(e.limit,10)||6));
  const cell=(it,f)=>f?esc(it[f.key]||''):'';
  if(e.layout==='list')return D(e,'card',`<div class="up muted mb8">${esc(c.name)}</div>`+items.map(it=>`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--wf-line)"><b class="fs13">${cell(it,fields[0])||'Item'}</b><span class="muted tiny">${cell(it,fields[1])}</span></div>`).join(''));
  if(e.layout==='plain')return D(e,'',`<div class="col gap16">`+items.map(it=>`<div><h3 style="font-size:19px;margin-bottom:4px">${cell(it,fields[0])||'Item'}</h3><p class="muted fs13">${cell(it,fields[1])}</p><div class="tiny" style="margin-top:6px">${cell(it,fields[2])}</div></div>`).join('')+'</div>');
  return D(e,'g3',items.map(it=>`<div class="tile"><div class="mono up muted mb8">${esc(c.name)}</div><h4 style="font-size:15px;margin-bottom:4px">${cell(it,fields[0])||'Item'}</h4>${cell(it,fields[1])?`<p class="muted fs13">${cell(it,fields[1])}</p>`:''}${cell(it,fields[2])?`<p class="tiny" style="margin-top:8px">${cell(it,fields[2])}</p>`:''}</div>`).join(''));
}};
REG.band={cat:'Layout',tag:'div',ic:'BND',lb:'Full band',d:{w:1180,h:'auto',text:'A full width band\nUse bands to separate chapters of the page.'},html:e=>S(e,'',`<div style="padding:56px 40px;background:var(--wf-tint)"><div class="narrow center"><h2 style="font-size:30px;margin-bottom:10px">${lines(e, 'A full width band')[0]}</h2><p class="lead">${lines(e, '')[1]||'Use bands to separate chapters of the page.'}</p></div></div>`)};

/* Text */
REG.h1={cat:'Text',tag:'h1',ic:'H1',lb:'Heading 1',d:{w:680,h:'auto',text:'A clear and confident headline'},html:e=>T(e,'h1',e.text||'A clear and confident headline')};
REG.h2={cat:'Text',tag:'h2',ic:'H2',lb:'Heading 2',d:{w:600,h:'auto',text:'Section title',fs:30},html:e=>T(e,'h2',e.text||'Section title')};
REG.h3={cat:'Text',tag:'h3',ic:'H3',lb:'Heading 3',d:{w:520,h:'auto',text:'Subsection title',fs:22},html:e=>T(e,'h3',e.text||'Subsection title')};
REG.h4={cat:'Text',tag:'h4',ic:'H4',lb:'Heading 4',d:{w:440,h:'auto',text:'Group heading',fs:18},html:e=>T(e,'h4',e.text||'Group heading')};
REG.h5={cat:'Text',tag:'h5',ic:'H5',lb:'Heading 5',d:{w:360,h:'auto',text:'Small heading',fs:15},html:e=>T(e,'h5',e.text||'Small heading')};
REG.h6={cat:'Text',tag:'h6',ic:'H6',lb:'Heading 6',d:{w:320,h:'auto',text:'Tiny heading',fs:13},html:e=>T(e,'h6',e.text||'Tiny heading')};
REG.display={cat:'Text',tag:'div',ic:'DSP',lb:'Display title',d:{w:900,h:'auto',text:'Design with clarity',fs:64},html:e=>T(e,'div','h',`<span style="font-size:${parseFloat(e.fs)||64}px;line-height:1.02;letter-spacing:-.04em;display:block">${e.text||'Design with clarity'}</span>`)};
REG.p={cat:'Text',tag:'p',ic:'P',lb:'Paragraph',d:{w:620,h:'auto',text:'Write a short paragraph here. Keep sentences direct and let the layout carry the rhythm of the page.'},html:e=>T(e,'p',e.text||'Write a short paragraph here.')};
REG.lead={cat:'Text',tag:'p',ic:'LED',lb:'Lead paragraph',d:{w:680,h:'auto',text:'A slightly larger paragraph for introductions and summaries.'},html:e=>T(e,'p',`<span class="lead" style="${cs(e)}">${e.text||''}</span>`)};
REG.eyebrow={cat:'Text',tag:'div',ic:'EYE',lb:'Eyebrow label',d:{w:300,h:'auto',text:'Product overview'},html:e=>D(e,'eyebrow',e.text||'Product overview')};
REG.quote={cat:'Text',tag:'blockquote',ic:'QTE',lb:'Quote',d:{w:620,h:'auto',text:'The details are not the details. They make the design.'},html:e=>D(e,'quote',e.text||'')};
REG.pullquote={cat:'Text',tag:'blockquote',ic:'PLQ',lb:'Pull quote',d:{w:700,h:'auto',text:'Good design is obvious. Great design is transparent.'},html:e=>D(e,'',`<p style="font-family:var(--wf-head);font-size:30px;line-height:1.35;letter-spacing:-.02em;margin-bottom:10px">${e.text||''}</p><div class="up muted">Editorial note</div>`)};
REG.codeBlock={cat:'Text',tag:'pre',ic:'CDE',lb:'Code block',d:{w:640,h:'auto',text:'const total = items.reduce((sum, item) => sum + item.price, 0);'},html:e=>D(e,'',`<pre class="code">${e.text||''}</pre>`)};
REG.inlineCode={cat:'Text',tag:'p',ic:'FNC',lb:'Inline code',d:{w:440,h:'auto',text:'Run npm install to begin.'},html:e=>{const t=e.text||'Run npm install to begin.';const i=t.indexOf('npm install');return T(e,'p',i<0?`<code class="kbd">${t}</code>`:`${t.slice(0,i)}<code class="kbd">npm install</code>${t.slice(i+11)}`)}};
REG.markText={cat:'Text',tag:'p',ic:'MRK',lb:'Highlighted text',d:{w:420,h:'auto',text:'This sentence carries the important point.'},html:e=>T(e,'p',`<mark style="background:#fff3b8;padding:1px 4px;border-radius:2px">${e.text||''}</mark>`)};
REG.kbdText={cat:'Text',tag:'p',ic:'KEY',lb:'Keyboard key',d:{w:360,h:'auto',text:'Press Ctrl and K to open the command palette.'},html:e=>{const t=e.text||'Press Ctrl and K to open the palette.';const marker='Ctrl and K';const i=t.indexOf(marker);if(i<0)return T(e,'p',`<span class="fs14">${t}</span>`);return T(e,'p',`<span class="fs14">${t.slice(0,i)}</span><span class="kbd">Ctrl</span> <span class="kbd">K</span><span class="fs14">${t.slice(i+marker.length)}</span>`)}};
REG.smallText={cat:'Text',tag:'p',ic:'SML',lb:'Small text',d:{w:420,h:'auto',text:'Fine print, captions and legal notes.'},html:e=>T(e,'p',`<span class="tiny" style="${cs(e)}">${e.text||''}</span>`)};
REG.address={cat:'Text',tag:'address',ic:'ADR',lb:'Address',d:{w:300,h:'auto',text:'128 Market Street, Suite 400\nSan Francisco, CA 94103'},html:e=>T(e,'address',`<span class="fs13 muted" style="font-style:normal">${lines(e, '').join('<br>')}</span>`)};
REG.timeText={cat:'Text',tag:'p',ic:'TME',lb:'Date and time',d:{w:280,h:'auto',text:'Updated 12 March 2026'},html:e=>T(e,'p',`<time class="tiny">${e.text||''}</time>`)};
REG.abbr={cat:'Text',tag:'p',ic:'ABB',lb:'Abbreviation',d:{w:360,h:'auto',text:'HTML powers every page.'},html:e=>T(e,'p',`<abbr title="HyperText Markup Language" style="text-decoration:underline dotted;cursor:help">${e.text||'HTML'}</abbr>`)};
REG.ruby={cat:'Text',tag:'div',ic:'RBY',lb:'Ruby text',d:{w:220,h:'auto',text:'漢字'},html:e=>D(e,'',`<ruby style="font-size:22px">${e.text||'漢字'}<rt style="font-size:.5em;color:var(--wf-mu)">かんじ</rt></ruby>`)};
REG.gradientTitle={cat:'Text',tag:'div',ic:'GRT',lb:'Gradient title',d:{w:720,h:'auto',text:'Momentum you can measure'},html:e=>D(e,'',`<div class="h" style="font-size:44px;background:linear-gradient(96deg,#2f5bea,#8b5cf6 60%,#e0447a);-webkit-background-clip:text;background-clip:text;color:transparent">${e.text||''}</div>`)};
REG.dropcap={cat:'Text',tag:'p',ic:'DRP',lb:'Drop cap',d:{w:620,h:'auto',text:'Every page begins with a decision about hierarchy.'},html:e=>T(e,'p',`<span style="float:left;font-family:var(--wf-head);font-size:54px;line-height:.9;padding:4px 10px 0 0;font-weight:800">${(e.text||'E').charAt(0)}</span><span class="fs14">${(e.text||'').slice(1)}</span>`)};
REG.overline={cat:'Text',tag:'div',ic:'OVL',lb:'Overline',d:{w:400,h:'auto',text:'Chapter one'},html:e=>D(e,'up muted',e.text||'Chapter one')};
REG.caption={cat:'Text',tag:'p',ic:'CAP',lb:'Caption',d:{w:520,h:'auto',text:'Figure 1, conversion by channel.'},html:e=>T(e,'p',`<span class="tiny" style="${cs(e)}">${e.text||''}</span>`)};
REG.labelText={cat:'Text',tag:'div',ic:'LBL',lb:'Form label',d:{w:300,h:'auto',text:'Email address'},html:e=>D(e,'label',e.text||'Email address')};
REG.footnote={cat:'Text',tag:'div',ic:'FNT',lb:'Footnote',d:{w:520,h:'auto',text:'All figures are monthly averages for the last quarter.'},html:e=>D(e,'note',`<span class="ni">1</span><span>${e.text||''}</span>`)};

/* Lists */
REG.ul={cat:'Lists',tag:'ul',ic:'UL',lb:'Bullet list',d:{w:460,h:'auto',text:'Clear pricing|Fast setup|Human support|Weekly updates'},html:e=>D(e,'',`<ul class="list">${split(e,'Clear pricing|Fast setup|Human support|Weekly updates').map(i=>`<li><span class="dot">&bull;</span><span>${i.trim()}</span></li>`).join('')}</ul>`)};
REG.ol={cat:'Lists',tag:'ol',ic:'OL',lb:'Numbered list',d:{w:460,h:'auto',text:'Create the project|Invite the team|Export the page'},html:e=>D(e,'',`<ol class="num">${split(e,'Create the project|Invite the team|Export the page').map(i=>`<li>${i.trim()}</li>`).join('')}</ol>`)};
REG.checklist={cat:'Lists',tag:'ul',ic:'CHK',lb:'Checklist',d:{w:420,h:'auto',text:'Priority support|Unlimited projects|Custom domains|Weekly reports'},html:e=>D(e,'',`<div style="display:flex;flex-direction:column;gap:2px">${split(e,'Priority support|Unlimited projects|Custom domains|Weekly reports').map(i=>`<div class="check"><span class="box">&#10003;</span><span>${i.trim()}</span></div>`).join('')}</div>`)};
REG.featureList={cat:'Lists',tag:'ul',ic:'FLS',lb:'Feature list',d:{w:460,h:'auto',text:'Realtime dashboards|Role based access|Audit history'},html:e=>D(e,'col',split(e,'Realtime dashboards|Role based access|Audit history').map(i=>`<div class="row gap8"><span class="badge">Included</span><span class="fs14">${i.trim()}</span></div>`).join(''))};
REG.iconList={cat:'Lists',tag:'ul',ic:'ILS',lb:'Icon list',d:{w:440,h:'auto',text:'Speed|Clarity|Control'},html:e=>D(e,'col',split(e,'Speed|Clarity|Control').map((i,n)=>`<div class="row"><span class="fi" style="width:28px;height:28px;border-radius:7px;background:var(--wf-acs);color:var(--wf-ac);display:grid;place-items:center;font-family:var(--wf-mono);font-size:10px">0${n+1}</span><span class="fs13">${i.trim()}</span></div>`).join(''))};
REG.stepsList={cat:'Lists',tag:'ol',ic:'STP',lb:'Numbered steps',d:{w:520,h:'auto',text:'Describe the plan|Build the page|Measure the result'},html:e=>D(e,'col',split(e,'Describe the plan|Build the page|Measure the result').map((i,n)=>`<div class="step"><span class="sn">${n+1}</span><div><h4>${i.trim()}</h4><p>Add the detail that helps someone move forward.</p></div></div>`).join(''))};
REG.timeline={cat:'Lists',tag:'div',ic:'TLN',lb:'Timeline',d:{w:540,h:'auto',text:'2022, Foundation|2024, Series A|2026, Platform'},html:e=>D(e,'col',split(e,'2022, Foundation|2024, Series A|2026, Platform').map(i=>{const p=i.split(',');return `<div class="row" style="align-items:flex-start"><span class="mono tiny" style="width:56px;flex-shrink:0">${(p[0]||'').trim()}</span><div class="flex1" style="border-left:2px solid var(--wf-line);padding-left:14px;padding-bottom:4px"><b class="fs13">${p.slice(1).join(',').trim()}</b><p class="muted fs12">A milestone worth noting on the way here.</p></div></div>`}).join(''))};
REG.tagList={cat:'Lists',tag:'div',ic:'TAG',lb:'Tag list',d:{w:420,h:'auto',text:'Design|Product|Engineering|Research'},html:e=>D(e,'row wrap gap8',split(e,'Design|Product|Engineering|Research').map(i=>`<span class="tag">${i.trim()}</span>`).join(''))};
REG.breadcrumb={cat:'Lists',tag:'div',ic:'BRD',lb:'Breadcrumb',d:{w:420,h:'auto',text:'Home|Library|Guide'},html:e=>{const p=split(e,'Home|Library|Guide');return D(e,'crumb',p.map((i,n)=>n===p.length-1?`<b>${i.trim()}</b>`:`<a href="#">${i.trim()}</a><span class="muted">/</span>`).join(''))}};
REG.defList={cat:'Lists',tag:'dl',ic:'DFN',lb:'Definition list',d:{w:520,h:'auto',text:'Response time, under 200 milliseconds|Availability, 99.95 percent'},html:e=>D(e,'',`<dl style="display:flex;flex-direction:column;gap:8px">${split(e,'Response time, under 200 milliseconds|Availability, 99.95 percent').map(i=>{const p=i.split(',');return `<div class="row between" style="border-bottom:1px solid var(--wf-line);padding:8px 0"><dt class="w600 fs13">${(p[0]||'').trim()}</dt><dd class="muted fs13">${p.slice(1).join(',').trim()}</dd></div>`}).join('')}</dl>`)};
REG.metricList={cat:'Lists',tag:'div',ic:'MTR',lb:'Metric list',d:{w:420,h:'auto',text:'98%, Customer satisfaction|2.4x, Revenue growth|18h, Saved weekly'},html:e=>D(e,'col gap8',split(e,'98%, Customer satisfaction|2.4x, Revenue growth|18h, Saved weekly').map(i=>{const p=i.split(',');return `<div class="row between"><span class="kpi" style="font-size:22px">${(p[0]||'').trim()}</span><span class="muted fs12">${p.slice(1).join(',').trim()}</span></div>`}).join(''))};
REG.numberedCards={cat:'Lists',tag:'div',ic:'NCD',lb:'Numbered cards',d:{w:900,h:'auto',text:'Discover|Decide|Deliver'},html:e=>D(e,'g3',split(e,'Discover|Decide|Deliver').map((i,n)=>`<div class="tile"><div class="kpi" style="font-size:24px;color:var(--wf-ac)">0${n+1}</div><h4 style="font-size:14px;margin:8px 0 4px">${i.trim()}</h4><p class="muted fs12">A sentence that explains this step.</p></div>`).join(''))};
REG.statusList={cat:'Lists',tag:'div',ic:'STS',lb:'Status list',d:{w:460,h:'auto',text:'API, Operational|Dashboard, Operational|Exports, Degraded'},html:e=>D(e,'col gap8',split(e,'API, Operational|Dashboard, Operational|Exports, Degraded').map(i=>{const p=i.split(',');const state=p.slice(1).join(',').trim();return `<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--wf-line)"><span class="fs13 w600">${(p[0]||'').trim()}</span><span class="badge ${/degrad/i.test(state)?'warn':'ok'}">${state}</span></div>`}).join(''))};
/* Media */
REG.img={cat:'Media',tag:'img',ic:'IMG',lb:'Image',d:{w:560,h:'auto',src:'https://picsum.photos/seed/forge1/1120/700',alt:'A calm landscape'},html:e=>D(e,'media'+(e.nobg?' nobg':''),`<img src="${e.src||'https://picsum.photos/seed/forge1/1120/700'}" alt="${e.alt||''}" style="${e.h&&e.h!=='auto'?'height:'+e.h+'px;':''}${e.obf?'object-fit:'+e.obf+';':''}${e.obp?'object-position:'+e.obp+';':''}">`)};
REG.imgRounded={cat:'Media',tag:'img',ic:'RND',lb:'Rounded image',d:{w:480,h:'auto',src:'https://picsum.photos/seed/forge2/960/960',alt:'Portrait'},html:e=>D(e,'media'+(e.nobg?' nobg':''),`<img src="${e.src||'https://picsum.photos/seed/forge2/960/960'}" alt="${e.alt||''}" style="border-radius:999px;aspect-ratio:1;object-fit:${e.obf||'cover'};${e.obp?'object-position:'+e.obp+';':''}">`)};
REG.figure={cat:'Media',tag:'figure',ic:'FIG',lb:'Figure with caption',d:{w:640,h:'auto',src:'https://picsum.photos/seed/forge3/1200/720',text:'A caption that adds context to the image.'},html:e=>D(e,'',`<figure><div class="media${e.nobg?' nobg':''}"><img src="${e.src||'https://picsum.photos/seed/forge3/1200/720'}" alt="${e.alt||''}" style="${e.obf?'object-fit:'+e.obf+';':''}${e.obp?'object-position:'+e.obp+';':''}"></div><figcaption class="tiny" style="padding-top:8px">${e.text||''}</figcaption></figure>`)};
/* No type attribute on the source: browsers pick the decoder from the file
   itself, while a wrong or strict type can block a file that plays fine. */
REG.video={cat:'Media',tag:'video',ic:'VID',lb:'Video',d:{w:640,h:'auto',src:'https://www.w3schools.com/html/mov_bbb.mp4'},html:e=>D(e,'media',`<video controls playsinline style="width:100%;display:block;border-radius:inherit"><source src="${e.src||'https://www.w3schools.com/html/mov_bbb.mp4'}"></video>`)};
REG.audio={cat:'Media',tag:'div',ic:'AUD',lb:'Audio player',d:{w:440,h:'auto',text:'Episode 12, Designing for trust'},html:e=>D(e,'card',`<p class="w600 fs14 mb8">${e.text||'Episode 12'}</p><audio controls style="width:100%"><source src="${e.src||''}"></audio>`)};
REG.iframe={cat:'Media',tag:'iframe',ic:'EMB',lb:'Embed',d:{w:640,h:360,src:'https://www.youtube.com/embed/aqz-KE-bpKQ'},html:e=>D(e,'media',`<iframe src="${e.src||'https://www.youtube.com/embed/aqz-KE-bpKQ'}" style="width:100%;height:100%;min-height:${parseFloat(e.h)||360}px;border:0;display:block" allowfullscreen loading="lazy" title="Embedded media"></iframe>`)};
REG.svgShapes={cat:'Media',tag:'div',ic:'SVG',lb:'SVG shapes',d:{w:360,h:'auto'},html:e=>D(e,'',`<svg viewBox="0 0 320 160" style="width:100%;height:auto;display:block"><rect x="8" y="20" width="120" height="120" rx="14" fill="var(--wf-acs)"/><circle cx="170" cy="80" r="52" fill="var(--wf-ac)" opacity=".85"/><path d="M230 140 L290 40 L310 140 Z" fill="var(--wf-ink)" opacity=".18"/></svg>`)};
REG.avatar={cat:'Media',tag:'div',ic:'AVT',lb:'Avatar',d:{w:320,h:'auto',text:'Dana Whitfield\nHead of Design',src:'https://i.pravatar.cc/96?img=47'},html:e=>{const l=lines(e, 'Dana Whitfield\nHead of Design');return D(e,'row',`<img class="avatar av-lg" src="${e.src||'https://i.pravatar.cc/96?img=47'}" alt="${l[0]}"><div><p class="w600">${l[0]}</p><p class="tiny">${l[1]||''}</p></div>`)}};
REG.avatarRow={cat:'Media',tag:'div',ic:'AVR',lb:'Avatar row',d:{w:320,h:'auto',text:'Join 4,200 builders'},html:e=>D(e,'row',`<div class="avatar-row">${[11,12,13,14,15].map(n=>`<img src="https://i.pravatar.cc/64?img=${n}" alt="">`).join('')}</div><span class="tiny">${e.text||'Join 4,200 builders'}</span>`)};
REG.gallery3={cat:'Media',tag:'div',ic:'GAL',lb:'Gallery of three',d:{w:900,h:'auto',src:'https://picsum.photos/seed/g1/600/700'},html:e=>D(e,'',`<div class="g3">${[0,1,2].map(i=>`<div class="media" style="aspect-ratio:4/5"><img src="https://picsum.photos/seed/gallery${i+3}/600/750" alt=""></div>`).join('')}</div>`)};
REG.gallery4={cat:'Media',tag:'div',ic:'GL4',lb:'Gallery of four',d:{w:900,h:'auto'},html:e=>D(e,'',`<div class="g2">${[0,1,2,3].map(i=>`<div class="media" style="aspect-ratio:16/10"><img src="https://picsum.photos/seed/grid${i+7}/800/500" alt=""></div>`).join('')}</div>`)};
REG.logoStrip={cat:'Media',tag:'div',ic:'LGO',lb:'Logo strip',d:{w:900,h:'auto',text:'NORTHWIND|ACME|LUMEN|ORBIT|VECTOR'},html:e=>D(e,'logo-strip',split(e,'NORTHWIND|ACME|LUMEN|ORBIT|VECTOR').map(n=>`<span>${n.trim()}</span>`).join(''))};
REG.coverImage={cat:'Media',tag:'div',ic:'CVR',lb:'Cover image',d:{w:700,h:'auto',text:'A story worth telling\nPhotography by Mara Ellis',src:'https://picsum.photos/seed/cover9/1400/900'},html:e=>{const l=lines(e, 'A story worth telling\nPhotography by Mara Ellis');return D(e,'cover',`<img src="${e.src||'https://picsum.photos/seed/cover9/1400/900'}" alt=""><div class="in"><h3>${l[0]}</h3><p>${l[1]||''}</p></div>`)}};
REG.map={cat:'Media',tag:'div',ic:'MAP',lb:'Map placeholder',d:{w:640,h:220,text:'OpenStreetMap embed area'},html:e=>D(e,'map',`<div class="center"><div style="font-family:var(--wf-mono);font-size:10px;letter-spacing:.14em">${e.text||'MAP'}</div><p class="tiny" style="margin-top:6px">Replace with an iframe or a static image</p></div>`)};
REG.mockBrowser={cat:'Media',tag:'div',ic:'BRW',lb:'Browser frame',d:{w:760,h:'auto',src:'https://picsum.photos/seed/screen21/1400/900'},html:e=>D(e,'card flat',`<div class="row" style="gap:5px;padding-bottom:12px;border-bottom:1px solid var(--wf-line);margin-bottom:12px"><span style="width:8px;height:8px;border-radius:50%;background:#f0a3a3"></span><span style="width:8px;height:8px;border-radius:50%;background:#f3d19b"></span><span style="width:8px;height:8px;border-radius:50%;background:#a6dcb6"></span><span class="mono tiny" style="margin-left:8px">app.example.com</span></div><img src="${e.src||'https://picsum.photos/seed/screen21/1400/900'}" alt="" style="border-radius:6px">`)};
REG.phoneMock={cat:'Media',tag:'div',ic:'PHN',lb:'Phone frame',d:{w:260,h:'auto',src:'https://picsum.photos/seed/phone33/600/1200'},html:e=>D(e,'',`<div style="border:8px solid #101318;border-radius:30px;padding:5px;background:#101318"><div style="border-radius:22px;overflow:hidden;background:#fff"><img src="${e.src||'https://picsum.photos/seed/phone33/600/1200'}" alt="" style="width:100%;display:block"></div></div>`)};
REG.videoCard={cat:'Media',tag:'div',ic:'VCD',lb:'Video card',d:{w:420,h:'auto',text:'Product tour, 2 minutes',src:'https://picsum.photos/seed/vid12/800/500'},html:e=>D(e,'card flat',`<div class="media" style="position:relative"><img src="${e.src||'https://picsum.photos/seed/vid12/800/500'}" alt=""><div style="position:absolute;inset:0;display:grid;place-items:center"><span style="width:42px;height:42px;border-radius:50%;background:#fff;display:grid;place-items:center;color:#101318;font-size:12px">PLAY</span></div></div><p class="w600 fs13" style="padding-top:10px">${e.text||'Product tour'}</p>`)};
REG.imageText={cat:'Media',tag:'div',ic:'IMG',lb:'Image and text',d:{w:880,h:'auto',text:'Designed to be read\nA short paragraph that sits beside an image and explains the idea in plain words.',src:'https://picsum.photos/seed/side17/900/700'},html:e=>{const l=lines(e, 'Designed to be read\nA short paragraph.');return D(e,'split',`<div class="media"><img src="${e.src||'https://picsum.photos/seed/side17/900/700'}" alt=""></div><div class="pad" style="display:flex;flex-direction:column;justify-content:center"><h3 style="font-size:24px;margin-bottom:8px">${l[0]}</h3><p class="muted fs14">${l[1]||''}</p></div>`)}};

/* Interactive */
REG.button={cat:'Interactive',tag:'button',ic:'BTN',lb:'Button',d:{w:180,h:'auto',text:'Get started',href:'#'},html:e=>D(e,'',`<a class="btn" href="${e.href||'#'}" data-wf-btn style="${btnCS(e)}">${e.text||'Get started'}</a>`)};
REG.buttonGhost={cat:'Interactive',tag:'button',ic:'BTG',lb:'Ghost button',d:{w:180,h:'auto',text:'Read the docs',href:'#'},html:e=>D(e,'',`<a class="btn ghost" href="${e.href||'#'}" data-wf-btn style="${btnCS(e)}">${e.text||'Read the docs'}</a>`)};
REG.buttonGroup={cat:'Interactive',tag:'div',ic:'BTG',lb:'Button pair',d:{w:400,h:'auto',text:'Start free|Talk to sales'},html:e=>{const p=split(e,'Start free|Talk to sales');return D(e,'row wrap gap8',`<a class="btn" href="#" data-wf-btn style="${btnCS(e)}">${p[0].trim()}</a><a class="btn ghost" href="#" data-wf-btn style="${btnCS(e)}">${(p[1]||'Learn more').trim()}</a>`)}};
REG.link={cat:'Interactive',tag:'a',ic:'LNK',lb:'Text link',d:{w:260,h:'auto',text:'View the changelog',href:'#'},html:e=>D(e,'',`<a href="${e.href||'#'}" style="font-weight:600;font-size:14px">${e.text||'View the changelog'}</a>`)};
REG.linkArrow={cat:'Interactive',tag:'a',ic:'ARR',lb:'Arrow link',d:{w:260,h:'auto',text:'Explore the platform',href:'#'},html:e=>D(e,'',`<a href="${e.href||'#'}" style="font-weight:600;font-size:14px;text-decoration:none;display:inline-flex;gap:7px;align-items:center">${e.text||'Explore the platform'}<span style="font-size:15px">&rarr;</span></a>`)};
REG.accordion={cat:'Interactive',tag:'details',ic:'ACC',lb:'Accordion',d:{w:560,h:'auto',text:'How does billing work\nYou are billed monthly and can cancel at any time.'},html:e=>{const l=lines(e, 'How does billing work\nYou are billed monthly and can cancel at any time.');return D(e,'',`<details class="acc" open><summary>${l[0]}</summary><p>${l.slice(1).join(' ')}</p></details>`)}};
REG.faqList={cat:'Interactive',tag:'div',ic:'FAQ',lb:'FAQ list',d:{w:660,h:'auto',text:'Can I change plans later|Yes, upgrade or downgrade whenever you need.|Is there a free trial|Every plan starts with a fourteen day trial.|Do you offer refunds|Write to us within thirty days.'},html:e=>D(e,'',pairsOf(split(e,'Can I change plans later|Yes, upgrade anytime.|Is there a free trial|Fourteen days, no card required.|Do you offer refunds|Within thirty days.')).map(q=>`<details class="acc"><summary>${(q[0]||'').trim()}</summary><p>${(q[1]||'').trim()}</p></details>`).join(''))};
REG.progress={cat:'Interactive',tag:'div',ic:'PRG',lb:'Progress bar',d:{w:420,h:'auto',text:'Storage used, 68 percent'},html:e=>{const t=e.text||'Storage used, 68 percent';const p=t.split(',');const label=(p[0]||'Storage used').trim();const rest=p.slice(1).join(',')||'68 percent';const n=parseInt(rest.replace(/[^\d.-]/g,''),10);const pct=isFinite(n)?Math.max(0,Math.min(100,n)):68;return D(e,'',`<div class="row between mb8"><span class="fs13 w600">${label}</span><span class="tiny">${rest}</span></div><div class="progress"><i style="width:${pct}%"></i></div>`)}};
REG.progressList={cat:'Interactive',tag:'div',ic:'PRL',lb:'Progress list',d:{w:460,h:'auto',text:'Design, 92|Build, 68|Launch, 40'},html:e=>D(e,'col gap8',split(e,'Design, 92|Build, 68|Launch, 40').map(i=>{const p=i.split(',');const v=Math.max(0,Math.min(100,parseInt((p[1]||'0').trim(),10)||0));return `<div><div class="row between mb8"><span class="fs12 w600">${(p[0]||'').trim()}</span><span class="tiny">${v}%</span></div><div class="progress"><i style="width:${v}%"></i></div></div>`}).join(''))};
REG.tooltip={cat:'Interactive',tag:'div',ic:'TIP',lb:'Tooltip',d:{w:280,h:'auto',text:'Hover to see the detail'},html:e=>D(e,'',`<div style="position:relative;display:inline-block"><span class="tag">${e.text||'Hover to see the detail'}</span><div style="position:absolute;left:50%;top:-38px;transform:translateX(-50%);background:#101318;color:#fff;font-size:11px;padding:6px 9px;border-radius:5px;white-space:nowrap">Useful context</div></div>`)};
REG.tagSingle={cat:'Interactive',tag:'span',ic:'TAG',lb:'Tag',d:{w:120,h:'auto',text:'New'},html:e=>D(e,'',`<span class="tag">${e.text||'New'}</span>`)};
REG.badge={cat:'Interactive',tag:'span',ic:'BDG',lb:'Badge',d:{w:140,h:'auto',text:'Available now'},html:e=>D(e,'',`<span class="badge">${e.text||'Available now'}</span>`)};
REG.rating={cat:'Interactive',tag:'div',ic:'RAT',lb:'Rating',d:{w:240,h:'auto',text:'4.9 from 2,847 reviews'},html:e=>D(e,'row',`<span class="stars">&starf;&starf;&starf;&starf;&starf;</span><span class="tiny">${e.text||'4.9 from 2,847 reviews'}</span>`)};
REG.socialRow={cat:'Interactive',tag:'div',ic:'SOC',lb:'Social links',d:{w:280,h:'auto',text:'LinkedIn|X|Instagram|GitHub'},html:e=>D(e,'row wrap gap8',split(e,'LinkedIn|X|Instagram|GitHub').map(i=>`<a href="#" class="tag">${i.trim()}</a>`).join(''))};
REG.shareRow={cat:'Interactive',tag:'div',ic:'SHR',lb:'Share row',d:{w:360,h:'auto',text:'Share'},html:e=>D(e,'row',`<span class="tiny">${e.text||'Share'}</span><a href="#" class="tag">Copy link</a><a href="#" class="tag">Email</a><a href="#" class="tag">Post</a>`)};
REG.backTop={cat:'Interactive',tag:'div',ic:'TOP',lb:'Back to top',d:{w:160,h:'auto',text:'Back to top'},html:e=>D(e,'',`<a href="#top" class="btn ghost sm">${e.text||'Back to top'}</a>`)};
REG.ctaBanner={cat:'Interactive',tag:'div',ic:'CTA',lb:'CTA banner',d:{w:900,h:'auto',text:'Ready when you are|Start a project in minutes, no credit card needed.'},html:e=>{const l=lines(e, 'Ready when you are|Start a project in minutes.');return D(e,'card',`<div class="row between wrap" style="gap:20px"><div><h3 style="font-size:24px;margin-bottom:5px">${l[0]}</h3><p class="muted fs13">${l[1]||''}</p></div><a class="btn" href="#">Get started</a></div>`)}};
REG.tabsStatic={cat:'Interactive',tag:'div',ic:'TAB',lb:'Tabs',d:{w:600,h:'auto',text:'Overview|Features|Pricing'},html:e=>D(e,'',`<div class="row" style="gap:4px;border-bottom:1px solid var(--wf-line);margin-bottom:14px">${split(e,'Overview|Features|Pricing').map((i,n)=>`<span style="padding:9px 12px;font-size:13px;font-weight:600;border-bottom:2px solid ${n===0?'var(--wf-ac)':'transparent'};color:${n===0?'var(--wf-ac)':'var(--wf-mu)'}">${i.trim()}</span>`).join('')}</div><p class="muted fs13">Tab content appears here. Duplicate this block for each view.</p>`)};
REG.switchRow={cat:'Interactive',tag:'div',ic:'SWT',lb:'Switch rows',d:{w:420,h:'auto',text:'Email notifications|Weekly digest|Product updates'},html:e=>D(e,'col gap8',split(e,'Email notifications|Weekly digest|Product updates').map((i,n)=>`<div class="row between"><span class="fs13">${i.trim()}</span><span class="switch ${n===2?'off':''}"></span></div>`).join(''))};
REG.toggleChip={cat:'Interactive',tag:'div',ic:'CHP',lb:'Chip group',d:{w:420,h:'auto',text:'Monthly|Yearly'},html:e=>D(e,'row gap8',split(e,'Monthly|Yearly').map((i,n)=>`<span class="tag" style="${n===0?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${i.trim()}</span>`).join(''))};

/* Forms */
REG.formContact={cat:'Forms',tag:'form',ic:'FRM',lb:'Contact form',d:{w:520,h:'auto',text:'Start a conversation'},html:e=>D(e,'card',`<h3 style="font-size:21px;margin-bottom:4px">${e.text||'Start a conversation'}</h3><p class="muted fs13 mb16">Tell us what you are building and we will reply within one working day.</p><label class="label">Full name</label><input class="input" type="text" placeholder="Your name" style="margin-bottom:12px"><label class="label">Email</label><input class="input" type="email" placeholder="you@company.com" style="margin-bottom:12px"><label class="label">Project detail</label><textarea class="textarea" placeholder="A short description" style="margin-bottom:14px"></textarea><button class="btn wide" type="button">Send message</button>`)};
REG.formLogin={cat:'Forms',tag:'form',ic:'LGN',lb:'Login form',d:{w:400,h:'auto',text:'Welcome back'},html:e=>D(e,'card',`<h3 style="font-size:20px;margin-bottom:4px">${e.text||'Welcome back'}</h3><p class="muted fs13 mb16">Sign in to continue to your workspace.</p><label class="label">Email</label><input class="input" type="email" placeholder="you@company.com" style="margin-bottom:12px"><label class="label">Password</label><input class="input" type="password" placeholder="Your password" style="margin-bottom:10px"><div class="row between mb16"><span class="tiny">Remember me</span><a href="#" class="tiny">Forgot password</a></div><button class="btn wide" type="button">Sign in</button>`)};
REG.formSignup={cat:'Forms',tag:'form',ic:'SGN',lb:'Signup form',d:{w:420,h:'auto',text:'Create your account'},html:e=>D(e,'card',`<h3 style="font-size:20px;margin-bottom:4px">${e.text||'Create your account'}</h3><p class="muted fs13 mb16">Free for fourteen days. No card required.</p><div class="g2"><div><label class="label">First name</label><input class="input" placeholder="Dana"></div><div><label class="label">Last name</label><input class="input" placeholder="Whitfield"></div></div><div class="mt12"><label class="label">Work email</label><input class="input" type="email" placeholder="you@company.com"></div><div class="mt12 mb16"><label class="label">Password</label><input class="input" type="password" placeholder="Eight characters minimum"></div><button class="btn wide" type="button">Create account</button>`)};
REG.formNewsletter={cat:'Forms',tag:'form',ic:'NWS',lb:'Newsletter form',d:{w:520,h:'auto',text:'A short letter on design and craft, once a month.'},html:e=>D(e,'card tint',`<h3 style="font-size:19px;margin-bottom:5px">Stay in the loop</h3><p class="muted fs13 mb16">${e.text||''}</p><div class="row gap8"><input class="input" type="email" placeholder="you@company.com"><button class="btn" type="button">Subscribe</button></div>`)};
REG.formPayment={cat:'Forms',tag:'form',ic:'PAY',lb:'Payment form',d:{w:460,h:'auto',text:'Payment detail'},html:e=>D(e,'card',`<div class="row between mb16"><h3 style="font-size:18px">${e.text||'Payment detail'}</h3><span class="badge ok">Secure</span></div><label class="label">Cardholder name</label><input class="input" placeholder="Name on card" style="margin-bottom:12px"><label class="label">Card number</label><input class="input" placeholder="4242 4242 4242 4242" style="margin-bottom:12px"><div class="g2"><div><label class="label">Expiry</label><input class="input" placeholder="09 / 28"></div><div><label class="label">CVC</label><input class="input" placeholder="123"></div></div><button class="btn wide mt12" type="button">Pay 49.00</button>`)};
REG.formBooking={cat:'Forms',tag:'form',ic:'BKG',lb:'Booking form',d:{w:480,h:'auto',text:'Book a session'},html:e=>D(e,'card',`<h3 style="font-size:19px;margin-bottom:12px">${e.text||'Book a session'}</h3><label class="label">Full name</label><input class="input" type="text" placeholder="Your name" style="margin-bottom:10px"><label class="label">Email</label><input class="input" type="email" placeholder="you@company.com" style="margin-bottom:10px"><div class="g2"><div><label class="label">Date</label><input class="input" type="date"></div><div><label class="label">People</label><select class="select"><option>One</option><option>Two</option><option>Four</option></select></div></div><button class="btn wide mt12" type="button">Reserve</button>`)};
REG.formFeedback={cat:'Forms',tag:'form',ic:'FBK',lb:'Feedback form',d:{w:480,h:'auto',text:'How did we do'},html:e=>D(e,'card',`<h3 style="font-size:19px;margin-bottom:4px">${e.text||'How did we do'}</h3><p class="muted fs13 mb16">Your notes shape the next release.</p><div class="row gap8 mb16"><span class="stars">&starf;&starf;&starf;&starf;&starf;</span><span class="tiny">Tap a rating</span></div><textarea class="textarea" placeholder="What worked, what did not" style="margin-bottom:12px"></textarea><button class="btn" type="button">Send feedback</button>`)};
REG.searchField={cat:'Forms',tag:'div',ic:'SRH',lb:'Search field',d:{w:440,h:'auto',placeholder:'Search articles'},html:e=>D(e,'',`<div class="row" style="border:1px solid var(--wf-line);border-radius:99px;padding:5px 6px 5px 16px;background:#fff"><input class="input" placeholder="${e.ph||e.placeholder||'Search articles'}" style="border:0;padding:6px 0;background:none"><button class="btn sm" type="button">Search</button></div>`)};
REG.inputText={cat:'Forms',tag:'div',ic:'INP',lb:'Text input',d:{w:360,h:'auto',text:'Email address',placeholder:'you@company.com'},html:e=>D(e,'',`<label class="label">${e.text||'Email address'}</label><input class="input" placeholder="${e.ph||e.placeholder||'you@company.com'}">`)};
REG.textarea={cat:'Forms',tag:'div',ic:'TXA',lb:'Text area',d:{w:440,h:'auto',text:'Message',placeholder:'Write your message'},html:e=>D(e,'',`<label class="label">${e.text||'Message'}</label><textarea class="textarea" placeholder="${e.ph||e.placeholder||'Write your message'}"></textarea>`)};
REG.selectField={cat:'Forms',tag:'div',ic:'SEL',lb:'Select field',d:{w:320,h:'auto',text:'Team size'},html:e=>D(e,'',`<label class="label">${e.text||'Team size'}</label><select class="select"><option>One to ten</option><option>Eleven to fifty</option><option>Fifty one to two hundred</option></select>`)};
REG.checkbox={cat:'Forms',tag:'div',ic:'CBX',lb:'Checkbox',d:{w:340,h:'auto',text:'I agree to the terms'},html:e=>D(e,'check',`<span class="box">&#10003;</span><span>${e.text||'I agree to the terms'}</span>`)};
REG.radioGroup={cat:'Forms',tag:'div',ic:'RDO',lb:'Radio group',d:{w:360,h:'auto',text:'Starter|Growth|Enterprise'},html:e=>D(e,'col gap8',split(e,'Starter|Growth|Enterprise').map((i,n)=>`<div class="row gap8"><span style="width:14px;height:14px;border-radius:50%;border:1px solid ${n===0?'var(--wf-ac)':'var(--wf-line)'};display:grid;place-items:center"><span style="width:6px;height:6px;border-radius:50%;background:${n===0?'var(--wf-ac)':'transparent'}"></span></span><span class="fs13">${i.trim()}</span></div>`).join(''))};
REG.rangeField={cat:'Forms',tag:'div',ic:'RNG',lb:'Range slider',d:{w:380,h:'auto',text:'Monthly budget'},html:e=>D(e,'',`<div class="row between mb8"><span class="label" style="margin:0">${e.text||'Monthly budget'}</span><span class="tiny mono">$2,400</span></div><input type="range" min="0" max="5000" value="2400" style="width:100%;accent-color:var(--wf-ac)">`)};
REG.fileUpload={cat:'Forms',tag:'div',ic:'UPL',lb:'File upload',d:{w:400,h:'auto',text:'Drop a file here or browse'},html:e=>D(e,'dashed',`<div class="mono up muted mb8">Upload</div><p class="fs13">${e.text||'Drop a file here or browse'}</p><p class="tiny mt12">PNG, JPG or PDF up to 10 MB</p>`)};
REG.quantity={cat:'Forms',tag:'div',ic:'QTY',lb:'Quantity stepper',d:{w:200,h:'auto',text:'1'},html:e=>D(e,'',`<div class="row" style="border:1px solid var(--wf-line);border-radius:8px;overflow:hidden;width:fit-content"><button type="button" style="width:34px;height:34px;background:var(--wf-tint);display:grid;place-items:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg></button><span style="width:44px;text-align:center;font-weight:600;font-size:13px">${e.text||'1'}</span><button type="button" style="width:34px;height:34px;background:var(--wf-tint)">+</button></div>`)};
REG.otp={cat:'Forms',tag:'div',ic:'OTP',lb:'Code input',d:{w:320,h:'auto',text:'Verify your email'},html:e=>D(e,'',`<p class="fs13 w600 mb8">${e.text||'Verify your email'}</p><div class="row gap8">${[0,1,2,3].map(i=>`<input class="input" maxlength="1" style="width:44px;height:48px;text-align:center;font-family:var(--wf-mono);font-size:17px">`).join('')}</div><p class="tiny mt12">We sent a four digit code to your inbox.</p>`)};
REG.formTwoCol={cat:'Forms',tag:'form',ic:'F2C',lb:'Two column form',d:{w:760,h:'auto',text:'Request a demo'},html:e=>D(e,'card',`<h3 style="font-size:20px;margin-bottom:12px">${e.text||'Request a demo'}</h3><div class="g2"><div><label class="label">Full name</label><input class="input" type="text" placeholder="Your name"></div><div><label class="label">Company</label><input class="input" placeholder="Company name"></div></div><div class="g2 mt12"><div><label class="label">Email</label><input class="input" type="email" placeholder="you@company.com"></div><div><label class="label">Team size</label><select class="select"><option>One to ten</option><option>Eleven to fifty</option></select></div></div><div class="mt12"><label class="label">What would you like to see</label><textarea class="textarea" placeholder="A short note"></textarea></div><button class="btn mt12" type="button">Request demo</button>`)};

/* Tables are built from text: one row on each line, cells split by |.
   The first line is the header row unless head is false. */
const TBL_DEF={
  table:{head:1,cls:['','','badge',''],text:'Customer|Plan|Status|Spend\nNorthwind Labs|Growth|Active|$1,240\nAcme Studio|Starter|Active|$420\nLumen Group|Enterprise|Review|$4,800\nOrbit Systems|Growth|Active|$980'},
  tableCompare:{head:1,cls:['w600','','',''],text:'Feature|Starter|Growth|Scale\nProjects|3|Unlimited|Unlimited\nTeam seats|2|10|50\nCustom domain|No|Yes|Yes\nAudit log|No|No|Yes\nSupport|Email|Priority|Dedicated'},
  tablePricing:{head:1,cls:['w600','','','btn'],text:'Plan|Monthly|Yearly|\nStarter|$19|$190|Choose\nGrowth|$49|$490|Choose\nScale|$129|$1,290|Choose'},
  tableSchedule:{head:1,cls:['','w600',''],text:'Time|Session|Room\n09:00|Opening notes|Main hall\n10:30|Designing systems|Studio A\n13:00|Shipping with care|Studio B\n15:30|Open workshop|Main hall'},
  tableSpecs:{head:0,cls:['w600',''],text:'Dimensions|320 by 210 by 12 millimetres\nWeight|680 grams\nMaterial|Anodised aluminium\nWarranty|Three years'},
  tableLeaderboard:{head:1,cls:['mono','w600',''],text:'Rank|Name|Points\n1|Mara Ellis|9,820\n2|Jonah Reed|9,140\n3|Iris Chan|8,760\n4|Theo Park|8,310'},
  tableInvoice:{head:1,cls:['','','',''],text:'Description|Qty|Rate|Amount\nBrand system|1|$4,200|$4,200\nLanding page|2|$1,800|$3,600\nContent support|6|$240|$1,440\nTotal|||$9,240'},
  tableUsers:{head:1,cls:['avatar','',''],text:'Member|Role|Access\nMara Ellis|Owner|Full\nJonah Reed|Editor|Content\nIris Chan|Viewer|Read only\nTheo Park|Editor|Content'}
};
function tableRows(text,def){
  const raw=String(text==null?'':text).replace(/\r/g,'');
  const src=raw.trim()?raw:def;
  return src.split('\n').map(r=>r.split('|').map(c=>c.trim())).filter(r=>r.some(c=>c!==''));
}
function tableBlock(e,key){
  const def=TBL_DEF[key],rows=tableRows(e.text,def.text);
  if(!rows.length)return D(e,'table-wrap','<table><tbody><tr><td>Add rows in the Content panel.</td></tr></tbody></table>');
  const cols=Math.min(24,rows.reduce((m,r)=>Math.max(m,r.length),0));
  const hasHead=!!def.head&&!e.nohead;
  const thead=hasHead?rows[0]:null,body=hasHead?rows.slice(1):rows;
  const pad=r=>{const out=r.slice(0,cols);while(out.length<cols)out.push('');return out};
  const td=(txt,cls,i,j,isTotal)=>{
    if(!txt)return `<td${cls?` class="${cls}"`:''}></td>`;
    const h=esc(txt);
    if(cls==='badge'){
      const kind=/^(active|paid|done|complete|completed|approved|online)$/i.test(txt)?'ok':/^(review|pending|overdue|inactive|paused|draft|failed)$/i.test(txt)?'warn':'';
      return kind?`<td><span class="badge ${kind}">${h}</span></td>`:`<td>${h}</td>`;
    }
    if(cls==='avatar')return `<td><div class="avatar-cell"><img src="https://i.pravatar.cc/48?img=${(i%40)+21}" alt=""><span class="w600">${h}</span></div></td>`;
    if(cls==='btn')return `<td><a class="btn${i===0?' ghost':''} sm" href="#">${h}</a></td>`;
    if(isTotal&&(j===0||j===cols-1))cls='w600';
    return `<td${cls?` class="${cls}"`:''}>${h}</td>`;
  };
  let html='<table>';
  if(thead)html+='<thead><tr>'+pad(thead).map(c=>`<th>${esc(c)||'&nbsp;'}</th>`).join('')+'</tr></thead>';
  html+='<tbody>';
  body.forEach((r,i)=>{
    const cells=pad(r);
    const isTotal=key==='tableInvoice'&&i===body.length-1&&/^(total|subtotal|balance|sum|amount due)$/i.test(String(cells[0]||'').trim());
    html+='<tr>'+cells.map((c,j)=>td(c==null?'':String(c),(def.cls&&def.cls[j])||'',i,j,isTotal)).join('')+'</tr>';
  });
  return D(e,'table-wrap',html+'</tbody></table>');
}
REG.table={cat:'Tables',tag:'table',ic:'TBL',lb:'Data table',d:{w:820,h:'auto',text:TBL_DEF.table.text},html:e=>tableBlock(e,'table')};
REG.tableCompare={cat:'Tables',tag:'table',ic:'CMP',lb:'Comparison table',d:{w:820,h:'auto',text:TBL_DEF.tableCompare.text},html:e=>tableBlock(e,'tableCompare')};
REG.tablePricing={cat:'Tables',tag:'table',ic:'PRT',lb:'Pricing table',d:{w:760,h:'auto',text:TBL_DEF.tablePricing.text},html:e=>tableBlock(e,'tablePricing')};
REG.tableSchedule={cat:'Tables',tag:'table',ic:'SCH',lb:'Schedule table',d:{w:720,h:'auto',text:TBL_DEF.tableSchedule.text},html:e=>tableBlock(e,'tableSchedule')};
REG.tableSpecs={cat:'Tables',tag:'table',ic:'SPC',lb:'Specification table',d:{w:640,h:'auto',head:false,text:TBL_DEF.tableSpecs.text},html:e=>tableBlock(e,'tableSpecs')};
REG.tableLeaderboard={cat:'Tables',tag:'table',ic:'LDR',lb:'Leaderboard',d:{w:600,h:'auto',text:TBL_DEF.tableLeaderboard.text},html:e=>tableBlock(e,'tableLeaderboard')};
REG.tableInvoice={cat:'Tables',tag:'table',ic:'INV',lb:'Invoice table',d:{w:700,h:'auto',text:TBL_DEF.tableInvoice.text},html:e=>tableBlock(e,'tableInvoice')};
REG.tableUsers={cat:'Tables',tag:'table',ic:'USR',lb:'User table',d:{w:760,h:'auto',text:TBL_DEF.tableUsers.text},html:e=>tableBlock(e,'tableUsers')};
/* Components */
REG.navbar={cat:'Components',tag:'nav',ic:'NAV',lb:'Navbar dark',d:{w:1180,h:'auto',text:'Forge|Product|Solutions|Pricing|Docs',bg:'#101318',col:'#ffffff'},html:e=>D(e,'nav',`<span class="brand">${lines(e, 'Forge')[0]}</span><div class="links">${split(e,'Forge|Product|Solutions|Pricing|Docs').slice(1).map(i=>`<a href="#">${i.trim()}</a>`).join('')}<a class="btn sm" href="#" style="color:#fff">Start free</a></div>`)};
REG.navbarLight={cat:'Components',tag:'nav',ic:'NVL',lb:'Navbar light',d:{w:1180,h:'auto',text:'Lumen|Work|Studio|Journal|Contact',bg:'#ffffff',col:'#101318'},html:e=>D(e,'nav',`<span class="brand">${lines(e, 'Lumen')[0]}</span><div class="links">${split(e,'Lumen|Work|Studio|Journal|Contact').slice(1).map(i=>`<a href="#">${i.trim()}</a>`).join('')}</div>`)};
REG.heroCenter={cat:'Components',tag:'section',ic:'HRO',lb:'Hero centred',d:{w:1180,h:'auto',text:'Build the page you can picture\nA quiet, fast editor for teams who care about the details. Compose, style and publish without a build step.',bg:'#f8f9fb'},html:e=>{const l=lines(e, '');return S(e,'hero',`<div class="badge mb16">Now in open beta</div><h1>${l[0]}</h1><p>${l[1]||''}</p><div class="btns"><a class="btn" href="#">Start building</a><a class="btn ghost" href="#">See the tour</a></div>`)}};
REG.heroSplit={cat:'Components',tag:'section',ic:'HRS',lb:'Hero split',d:{w:1180,h:'auto',text:'A calmer way to launch\nEvery block is editable, every spacing value is yours. Ship a page in an afternoon.',src:'https://picsum.photos/seed/heroSplit/1200/900',bg:'#ffffff'},html:e=>{const l=lines(e, '');return S(e,'',`<div class="split"><div class="pad" style="padding:56px 44px;display:flex;flex-direction:column;justify-content:center"><div class="eyebrow mb8">For product teams</div><h1 style="font-size:44px;line-height:1.06;margin-bottom:14px">${l[0]}</h1><p class="lead" style="margin-bottom:22px">${l[1]||''}</p><div class="btns" style="display:flex;gap:10px"><a class="btn" href="#">Get started</a><a class="btn ghost" href="#">Book a demo</a></div></div><div class="media" style="border-radius:0"><img src="${e.src||'https://picsum.photos/seed/heroSplit/1200/900'}" alt=""></div></div>`)}};
REG.heroDark={cat:'Components',tag:'section',ic:'HRD',lb:'Hero dark',d:{w:1180,h:'auto',text:'Precision, at speed\nA dark hero for products that want to feel engineered.',bg:'#101318',col:'#ffffff'},html:e=>{const l=lines(e, '');return S(e,'hero',`<div class="eyebrow mb12" style="color:#8fb0ff">Platform</div><h1 style="color:#fff">${l[0]}</h1><p style="color:#c3cad6">${l[1]||''}</p><div class="btns"><a class="btn" href="#">Start free</a><a class="btn ghost" href="#" style="color:#fff;border-color:#3a414d">Talk to us</a></div>`)}};
REG.card={cat:'Components',tag:'div',ic:'CRD',lb:'Content card',d:{w:340,h:'auto',text:'A considered card\nUse cards to group related information into a scannable unit.',src:'https://picsum.photos/seed/card44/700/420'},html:e=>{const l=lines(e, 'A considered card\nSupporting copy.');return D(e,'card flat',`<div class="media"><img src="${e.src||'https://picsum.photos/seed/card44/700/420'}" alt=""></div><div style="padding-top:14px"><h4 style="font-size:16px;margin-bottom:5px">${l[0]}</h4><p class="muted fs13">${l[1]||''}</p><a class="btn ghost sm mt12" href="#">Read more</a></div>`)}};
REG.featureCard={cat:'Components',tag:'div',ic:'FTR',lb:'Feature card',d:{w:300,h:'auto',text:'Realtime sync\nEvery change lands instantly for the whole team.'},html:e=>{const l=lines(e, 'Realtime sync\nEvery change lands instantly.');return D(e,'feature',`<div class="fi">01</div><h4>${l[0]}</h4><p>${l[1]||''}</p>`)}};
REG.featureGrid3={cat:'Components',tag:'div',ic:'FG3',lb:'Feature grid, three',d:{w:1000,h:'auto',text:'Fast by default|Accessible|Portable'},html:e=>D(e,'g3',split(e,'Fast by default|Accessible|Portable').map((t,i)=>`<div class="feature"><div class="fi">0${i+1}</div><h4>${t.trim()}</h4><p>Explain the benefit in one clear sentence, then let the reader decide.</p></div>`).join(''))};
REG.featureGrid4={cat:'Components',tag:'div',ic:'FG4',lb:'Feature grid, four',d:{w:1100,h:'auto',text:'Design|Build|Measure|Improve'},html:e=>D(e,'g4',split(e,'Design|Build|Measure|Improve').map((t,i)=>`<div class="feature"><div class="fi">0${i+1}</div><h4 style="font-size:14px">${t.trim()}</h4><p style="font-size:11.5px">A short supporting line for this feature.</p></div>`).join(''))};
REG.testimonial={cat:'Components',tag:'blockquote',ic:'TST',lb:'Testimonial',d:{w:460,h:'auto',text:'We replaced three tools with one editor and shipped our site in a single week.','src':'https://i.pravatar.cc/96?img=32'},html:e=>D(e,'card',`<p class="quote" style="font-size:15px;border:0;padding:0;margin-bottom:16px">${e.text||''}</p><div class="row"><img class="avatar" src="${e.src||'https://i.pravatar.cc/96?img=32'}" alt=""><div><p class="w600 fs13">Mara Ellis</p><p class="tiny">Head of Design, Northwind</p></div></div>`)};
REG.testimonialGrid={cat:'Components',tag:'div',ic:'TSG',lb:'Testimonial grid',d:{w:1000,h:'auto',text:'A rare tool that respects the craft. It gets out of the way.|Support answered in minutes, not days.|Our whole team edits the site now.'},html:e=>D(e,'g3',split(e,'A rare tool that respects the craft.|Support answered in minutes.|Our whole team edits the site now.').map((t,i)=>`<div class="card"><p class="stars mb8">&starf;&starf;&starf;&starf;&starf;</p><p class="fs13" style="line-height:1.7;margin-bottom:14px">${t.trim()}</p><div class="row"><img class="avatar" style="width:32px;height:32px" src="https://i.pravatar.cc/64?img=${i+40}" alt=""><div><p class="w600" style="font-size:12px">${['Mara Ellis','Jonah Reed','Iris Chan'][i%3]}</p><p class="tiny" style="font-size:10px">${['Northwind','Lumen','Orbit'][i%3]}</p></div></div></div>`).join(''))};
REG.pricingCard={cat:'Components',tag:'div',ic:'PRC',lb:'Pricing card',d:{w:320,h:'auto',text:'Growth\nFor teams finding their rhythm.'},html:e=>{const l=lines(e, 'Growth\nFor teams finding their rhythm.');return D(e,'card',`<div class="row between mb8"><span class="badge">Most popular</span></div><h3 style="font-size:18px;margin-bottom:2px">${l[0]}</h3><p class="tiny mb16">${l[1]||''}</p><div class="price mb16">$49<span>per month</span></div><div class="col gap8 mb16" style="font-size:13px"><span>&#10003; Unlimited pages</span><span>&#10003; Ten team seats</span><span>&#10003; Custom domain</span><span>&#10003; Priority support</span></div><a class="btn wide" href="#">Choose Growth</a>`)}};
REG.pricing3={cat:'Components',tag:'div',ic:'PR3',lb:'Pricing set',d:{w:1000,h:'auto',text:'Starter,19|Growth,49|Scale,129'},html:e=>D(e,'g3',split(e,'Starter,19|Growth,49|Scale,129').map((t,i)=>{const p=t.split(',');const pn=p.slice(0,-1).join(',').trim()||(p[0]||'').trim();const pv=(p.length>1?p[p.length-1]:p[0]||'0').trim();return `<div class="card" style="${i===1?'border-color:var(--wf-ac);box-shadow:0 12px 30px rgba(47,91,234,.12)':''}"><div class="row between mb8"><h4 style="font-size:16px">${pn}</h4>${i===1?'<span class="badge">Popular</span>':''}</div><div class="price mb16">$${pv}<span>per month</span></div><div class="col gap8 mb16" style="font-size:12.5px"><span>&#10003; Core editor</span><span>&#10003; Templates</span><span>&#10003; ${i===0?'Community support':'Priority support'}</span></div><a class="btn ${i===1?'':'ghost'} wide" href="#">Choose plan</a></div>`}).join(''))};
REG.statsRow={cat:'Components',tag:'div',ic:'STA',lb:'Stats row',d:{w:900,h:'auto',text:'12,400:Teams|99.98%:Uptime|38:Countries|4.9:Rating'},html:e=>D(e,'card flat row',split(e,'12,400:Teams|99.98%:Uptime|38:Countries|4.9:Rating').map(i=>{const p=i.split(':');return `<div class="stat"><b>${(p[0]||'').trim()}</b><span>${(p[1]||'').trim()}</span></div>`}).join(''))};
REG.alert={cat:'Components',tag:'div',ic:'ALT',lb:'Alert',d:{w:640,h:'auto',text:'Scheduled maintenance on Sunday from 02:00 to 04:00 UTC.'},html:e=>D(e,'note',`<span class="ni">i</span><span>${e.text||''}</span>`)};
REG.alertOk={cat:'Components',tag:'div',ic:'ALO',lb:'Success alert',d:{w:640,h:'auto',text:'Your changes are saved and exported.'},html:e=>D(e,'note ok',`<span class="ni">&#10003;</span><span>${e.text||''}</span>`)};
REG.alertBad={cat:'Components',tag:'div',ic:'ALB',lb:'Error alert',d:{w:640,h:'auto',text:'That payment method was declined. Try another card.'},html:e=>D(e,'note bad',`<span class="ni">!</span><span>${e.text||''}</span>`)};
REG.footer={cat:'Components',tag:'footer',ic:'FTE',lb:'Footer',d:{w:1180,h:'auto',text:'Forge 2026. All rights reserved.|Privacy|Terms|Status',bg:'#101318',col:'#ffffff'},html:e=>{const p=split(e,'Forge 2026.|Privacy|Terms|Status');return D(e,'footer',`<span>${p[0]||''}</span><div class="links">${p.slice(1).map(i=>`<a href="#">${i.trim()}</a>`).join('')}</div>`)}};
REG.footerBig={cat:'Components',tag:'footer',ic:'FTB',lb:'Footer, large',d:{w:1180,h:'auto',text:'Forge|Product|Company|Resources'},html:e=>D(e,'',`<div style="padding:44px 34px;border-top:1px solid var(--wf-line)"><div class="row between wrap" style="align-items:flex-start;gap:30px"><div style="max-width:280px"><div class="brand" style="font-family:var(--wf-head);font-size:18px;font-weight:800">${lines(e, 'Forge')[0]}</div><p class="tiny mt12">A quiet editor for people who ship. Built for the open web.</p></div><div class="row wrap" style="gap:40px;align-items:flex-start">${[['Product',['Overview','Templates','Pricing']],['Company',['About','Careers','Journal']],['Resources',['Docs','Support','Status']]].map(c=>`<div><div class="up muted mb8">${c[0]}</div><div class="col gap8" style="font-size:12px">${c[1].map(l=>`<a href="#" style="color:var(--wf-ink2);text-decoration:none">${l}</a>`).join('')}</div></div>`).join('')}</div></div><hr class="hr" style="margin:28px 0 16px"><div class="row between wrap tiny"><span>2026 Forge Studio. All rights reserved.</span><span>Made in the browser</span></div></div>`)};
REG.teamGrid={cat:'Components',tag:'div',ic:'TEM',lb:'Team grid',d:{w:1000,h:'auto',text:'Mara Ellis, Founder|Jonah Reed, Engineering|Iris Chan, Design'},html:e=>D(e,'g3',split(e,'Mara Ellis, Founder|Jonah Reed, Engineering|Iris Chan, Design').map((t,i)=>{const p=t.split(',');return `<div class="card center"><img class="avatar av-lg" style="margin:0 auto 10px" src="https://i.pravatar.cc/128?img=${i+20}" alt=""><p class="w600 fs14">${(p[0]||'').trim()}</p><p class="tiny">${p.slice(1).join(',').trim()}</p></div>`}).join(''))};
REG.blogCard={cat:'Components',tag:'article',ic:'BLG',lb:'Article card',d:{w:340,h:'auto',text:'The quiet craft of page speed\nA practical look at the choices that keep a page fast.',src:'https://picsum.photos/seed/article51/700/460'},html:e=>{const l=lines(e, 'The quiet craft of page speed\nA practical look at the choices that keep pages fast.');return D(e,'card flat',`<div class="media"><img src="${e.src||'https://picsum.photos/seed/article51/700/460'}" alt=""></div><div style="padding-top:12px"><div class="up muted mb8">Engineering</div><h4 style="font-size:16px;line-height:1.35;margin-bottom:6px">${l[0]}</h4><p class="muted fs13">${l[1]||''}</p><p class="tiny mt12">8 minute read</p></div>`)}};
REG.productCard={cat:'Components',tag:'div',ic:'PDC',lb:'Product card',d:{w:300,h:'auto',text:'Canvas Tote\nWashed cotton, 38 by 42 centimetres.',src:'https://picsum.photos/seed/tote61/600/700'},html:e=>{const l=lines(e, 'Canvas Tote\nWashed cotton.');return D(e,'card flat',`<div class="media" style="aspect-ratio:4/5"><img src="${e.src||'https://picsum.photos/seed/tote61/600/700'}" alt=""></div><div style="padding-top:12px"><div class="row between"><h4 style="font-size:14px">${l[0]}</h4><span class="w600">$38</span></div><p class="tiny">${l[1]||''}</p><div class="row gap8 mt12"><span class="tag">Add to cart</span><span class="tag">Save</span></div></div>`)}};
REG.faqBlock={cat:'Components',tag:'div',ic:'FQB',lb:'FAQ block',d:{w:760,h:'auto',text:'Common questions\nEverything you need to know before you start.'},html:e=>{const l=lines(e, 'Common questions\nEverything you need to know.');return S(e,'section',`<div class="narrow"><h2 style="font-size:27px;margin-bottom:5px">${l[0]}</h2><p class="muted fs14 mb16">${l[1]||''}</p>${['Can I try it first','Yes, every plan includes a fourteen day trial.','Can I export my work','Every project exports as a standalone HTML file.','Do you offer support','Write to us any time, we reply within a day.'].reduce((a,v,i,arr)=>{if(i%2)return a;return a+`<details class="acc"><summary>${v}</summary><p>${arr[i+1]}</p></details>`},'')}</div>`)}};
REG.ctaSection={cat:'Components',tag:'section',ic:'CTS',lb:'Call to action',d:{w:1180,h:'auto',text:'Start with a blank page\nNo credit card. No lock in. Export whenever you like.',bg:'#101318',col:'#ffffff'},html:e=>{const l=lines(e, 'Start with a blank page\nNo credit card. No lock in.');return S(e,'',`<div style="padding:64px 40px;text-align:center"><h2 style="font-size:38px;color:#fff;margin-bottom:10px">${l[0]}</h2><p style="color:#c3cad6;font-size:15px;margin-bottom:24px">${l[1]||''}</p><div class="row" style="justify-content:center;gap:10px"><a class="btn" href="#">Create a page</a><a class="btn ghost" href="#" style="color:#fff;border-color:#3a414d">Read the guide</a></div></div>`)}};
REG.newsletterBox={cat:'Components',tag:'div',ic:'NLB',lb:'Newsletter box',d:{w:560,h:'auto',text:'One useful letter each month.'},html:e=>D(e,'card tint center',`<div class="eyebrow mb8">Newsletter</div><h3 style="font-size:22px;margin-bottom:6px">Notes on building for the web</h3><p class="muted fs13 mb16">${e.text||''}</p><div class="row gap8" style="max-width:360px;margin:0 auto"><input class="input" type="email" placeholder="you@company.com"><button class="btn" type="button">Join</button></div>`)};
REG.contactCard={cat:'Components',tag:'div',ic:'CNC',lb:'Contact card',d:{w:380,h:'auto',text:'Talk to a human\nMonday to Friday, 09:00 to 18:00.'},html:e=>{const l=lines(e, 'Talk to a human\nMonday to Friday.');return D(e,'card',`<h4 style="font-size:17px;margin-bottom:5px">${l[0]}</h4><p class="muted fs13 mb16">${l[1]||''}</p><div class="col gap8 fs13"><span>hello@forge.studio</span><span>+1 415 555 0134</span><span class="muted">128 Market Street, San Francisco</span></div>`)}};
REG.cookieBanner={cat:'Components',tag:'div',ic:'CKY',lb:'Cookie notice',d:{w:900,h:'auto',text:'We use a few cookies to understand how the site is used.'},html:e=>D(e,'card',`<div class="row between wrap gap16"><p class="fs13" style="max-width:560px">${e.text||''}</p><div class="row gap8"><span class="tag">Essential only</span><span class="btn sm">Accept all</span></div></div>`)};
REG.announcement={cat:'Components',tag:'div',ic:'ANN',lb:'Announcement bar',d:{w:1180,h:'auto',text:'Version 2 is here. Read the release notes.',bg:'#101318',col:'#ffffff'},html:e=>D(e,'banner',`<span>${e.text||''}</span><a href="#" style="color:#fff;font-weight:600">Read more &rarr;</a>`)};
REG.sidebarNav={cat:'Components',tag:'div',ic:'SBN',lb:'Sidebar navigation',d:{w:240,h:'auto',text:'Workspace|Overview|Projects|Members|Settings'},html:e=>{const p=split(e,'Workspace|Overview|Projects|Members|Settings');return D(e,'card flat',`<div class="up muted mb16">${p[0]}</div><div class="col gap8" style="font-size:13px">${p.slice(1).map((i,n)=>`<span style="${n===0?'font-weight:600;color:var(--wf-ac)':'color:var(--wf-ink2)'}">${i.trim()}</span>`).join('')}</div>`)}};
REG.pagination={cat:'Components',tag:'div',ic:'PAG',lb:'Pagination',d:{w:360,h:'auto',text:'Previous|1|2|3|Next'},html:e=>D(e,'row gap4',split(e,'Previous|1|2|3|Next').map((i,n)=>`<span class="tag" style="${n===2?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${i.trim()}</span>`).join(''))};

/* Components, second set */
REG.profileCard={cat:'Components',tag:'div',ic:'PRF',lb:'Profile card',d:{w:340,h:'auto',text:'Iris Chan\nDesign engineer, working on tools that feel calm.'},html:e=>{const l=lines(e, 'Iris Chan\nDesign engineer.');return D(e,'card center',`<img class="avatar av-lg" style="margin:0 auto 12px" src="https://i.pravatar.cc/128?img=45" alt=""><h4 style="font-size:17px">${l[0]}</h4><p class="muted fs13" style="margin:4px 0 14px">${l[1]||''}</p><div class="row" style="justify-content:center;gap:6px"><span class="tag">Design</span><span class="tag">Code</span></div>`)}};
REG.eventCard={cat:'Components',tag:'div',ic:'EVT',lb:'Event card',d:{w:380,h:'auto',text:'Design Systems Night\n18 April, 18:30, Studio A'},html:e=>{const l=lines(e, 'Design Systems Night\n18 April, 18:30.');return D(e,'card',`<div class="row between mb12"><span class="badge">18 April</span><span class="tiny">18:30</span></div><h4 style="font-size:17px;margin-bottom:5px">${l[0]}</h4><p class="muted fs13 mb16">${l[1]||''}</p><div class="row between"><span class="tiny">Studio A, San Francisco</span><a class="btn sm" href="#">Reserve</a></div>`)}};
REG.jobCard={cat:'Components',tag:'div',ic:'JOB',lb:'Job card',d:{w:680,h:'auto',text:'Senior Product Designer|Design, full time, remote'},html:e=>{const l=lines(e, 'Senior Product Designer|Design, remote');return D(e,'card',`<div class="row between wrap gap8"><div><h4 style="font-size:16px">${l[0]}</h4><p class="tiny" style="margin-top:3px">${l[1]||''}</p></div><a class="btn ghost sm" href="#">View role</a></div>`)}};
REG.courseCard={cat:'Components',tag:'div',ic:'CRS',lb:'Course card',d:{w:360,h:'auto',text:'Design systems in practice\nSix weeks, twelve lessons, one project.'},html:e=>{const l=lines(e, 'Design systems in practice\nSix weeks.');return D(e,'card flat',`<div class="media" style="aspect-ratio:16/9"><img src="https://picsum.photos/seed/course71/800/450" alt=""></div><div style="padding-top:12px"><div class="row between"><span class="badge">Course</span><span class="tiny">Six weeks</span></div><h4 style="font-size:16px;margin:9px 0 4px">${l[0]}</h4><p class="muted fs13">${l[1]||''}</p><div class="progress mt12"><i style="width:35%"></i></div></div>`)}};
REG.menuList={cat:'Components',tag:'div',ic:'MNU',lb:'Menu list',d:{w:460,h:'auto',text:'Roast chicken, 24|Market salad, 14|Burrata, 16|Olive oil cake, 11'},html:e=>D(e,'col gap8',split(e,'Roast chicken, 24|Market salad, 14|Burrata, 16|Olive oil cake, 11').map(i=>{const p=i.split(',');return `<div class="row between" style="border-bottom:1px dotted var(--wf-line2);padding-bottom:8px"><span class="fs13 w600">${p.slice(0,-1).join(',').trim()||(p[0]||'').trim()}</span><span class="mono tiny">${(p.length>1?p[p.length-1]:p[0]||'').trim()}</span></div>`}).join(''))};
REG.openingHours={cat:'Components',tag:'div',ic:'HRS',lb:'Opening hours',d:{w:360,h:'auto',text:'Monday to Friday, 08:00 to 18:00|Saturday, 09:00 to 14:00|Sunday, closed'},html:e=>D(e,'card',`<h4 style="font-size:15px;margin-bottom:10px">Opening hours</h4><div class="col gap8" style="font-size:12.5px">${split(e,'Monday to Friday, 08:00 to 18:00|Saturday, 09:00 to 14:00|Sunday, closed').map(i=>`<div class="row between"><span>${i.split(',')[0]}</span><span class="muted">${i.split(',').slice(1).join(',')||''}</span></div>`).join('')}</div>`)};
REG.downloadCard={cat:'Components',tag:'div',ic:'DLD',lb:'Download card',d:{w:420,h:'auto',text:'Product brief\nTwelve pages, 2.4 MB'},html:e=>{const l=lines(e, 'Product brief\nTwelve pages.');return D(e,'card row between',`<div><h4 style="font-size:15px">${l[0]}</h4><p class="tiny" style="margin-top:3px">${l[1]||''}</p></div><a class="btn ghost sm" href="#">Download</a>`)}};
REG.integrationGrid={cat:'Components',tag:'div',ic:'INT',lb:'Integrations',d:{w:900,h:'auto',text:'Slack|Notion|Linear|GitHub|Figma|Stripe'},html:e=>D(e,'',`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${split(e,'Slack|Notion|Linear|GitHub|Figma|Stripe').map(n=>`<div class="tile row between"><span class="fs13 w600">${n.trim()}</span><span class="tiny">Connected</span></div>`).join('')}</div>`)};
REG.guarantee={cat:'Components',tag:'div',ic:'GUA',lb:'Guarantee',d:{w:480,h:'auto',text:'Thirty day refund, no questions asked.'},html:e=>D(e,'note ok',`<span class="ni">&#10003;</span><div><b class="fs13">A simple guarantee</b><p class="fs12 mt8">${e.text||''}</p></div>`)};
REG.countdown={cat:'Components',tag:'div',ic:'CDN',lb:'Countdown',d:{w:420,h:'auto',text:'Launch window closes soon'},html:e=>D(e,'card center',`<p class="up muted mb12">${e.text||'Launch window closes soon'}</p><div class="row" style="justify-content:center;gap:10px">${[['02','Days'],['14','Hours'],['36','Minutes'],['09','Seconds']].map(t=>`<div style="min-width:56px"><div class="kpi" style="font-size:26px">${t[0]}</div><div class="up muted" style="font-size:9px">${t[1]}</div></div>`).join('')}</div>`)};
REG.waitlist={cat:'Components',tag:'div',ic:'WTL',lb:'Waitlist',d:{w:520,h:'auto',text:'Be first through the door\nJoin 4,200 people waiting for access.'},html:e=>{const l=lines(e, 'Be first through the door\nJoin 4,200 people waiting.');return D(e,'card tint center',`<h3 style="font-size:23px;margin-bottom:6px">${l[0]}</h3><p class="muted fs13 mb16">${l[1]||''}</p><div class="row gap8" style="max-width:340px;margin:0 auto"><input class="input" type="email" placeholder="you@company.com"><button class="btn" type="button">Join</button></div><p class="tiny mt12">No spam, one note when we open.</p>`)}};
REG.socialProof={cat:'Components',tag:'div',ic:'SCP',lb:'Social proof',d:{w:420,h:'auto',text:'Trusted by 4,200 teams'},html:e=>D(e,'row',`<div class="avatar-row">${[5,8,10,15].map(n=>`<img src="https://i.pravatar.cc/64?img=${n}" alt="">`).join('')}</div><div><p class="stars" style="font-size:11px">&starf;&starf;&starf;&starf;&starf;</p><p class="tiny">${e.text||''}</p></div>`)};
REG.logoCloud={cat:'Components',tag:'div',ic:'LGC',lb:'Logo cloud',d:{w:900,h:'auto',text:'Northwind|Acme|Lumen|Orbit|Vector|Helio'},html:e=>D(e,'',`<p class="up muted center mb16">Trusted by teams at</p><div class="logo-strip">${split(e,'Northwind|Acme|Lumen|Orbit|Vector|Helio').map(n=>`<span>${n.trim()}</span>`).join('')}</div>`)};
REG.featureCompare={cat:'Components',tag:'div',ic:'FCP',lb:'Before and after',d:{w:800,h:'auto',text:'Before, scattered tools and slow handoffs|After, one quiet workspace'},html:e=>{const l=lines(e, 'Before, scattered tools|After, one workspace');return D(e,'g2',`<div class="tile" style="border-color:#f3d0d0"><div class="badge bad mb8">Before</div><p class="fs13">${l[0]}</p><div class="col gap8 mt12 muted fs12"><span>Six tabs for one page</span><span>Feedback lost in chat</span><span>Slow handoffs</span></div></div><div class="tile" style="border-color:#c7ead8"><div class="badge ok mb8">After</div><p class="fs13">${l[1]||''}</p><div class="col gap8 mt12 muted fs12"><span>One canvas</span><span>Comments in place</span><span>Export in a click</span></div></div>`)}};
REG.stepsSection={cat:'Components',tag:'div',ic:'STP',lb:'Steps section',d:{w:1000,h:'auto',text:'Pick a layout|Make it yours|Export anywhere'},html:e=>D(e,'g3',split(e,'Pick a layout|Make it yours|Export anywhere').map((t,i)=>`<div class="tile"><div class="kpi" style="font-size:26px;color:var(--wf-ac)">0${i+1}</div><h4 style="font-size:15px;margin:8px 0 4px">${t.trim()}</h4><p class="muted fs13">A sentence of guidance for this step.</p></div>`).join(''))};
REG.timelineSection={cat:'Components',tag:'div',ic:'TLS',lb:'Timeline section',d:{w:760,h:'auto',text:'The first version|The rewrite|Today'},html:e=>D(e,'col gap16',split(e,'The first version|The rewrite|Today').map((t,i)=>`<div class="row" style="align-items:flex-start;gap:16px"><span class="mono tiny" style="width:60px;flex-shrink:0;padding-top:3px">0${i+1}</span><div style="border-left:2px solid var(--wf-line);padding-left:18px;padding-bottom:10px"><h4 style="font-size:15px">${t.trim()}</h4><p class="muted fs13" style="margin-top:3px">What changed, and why it mattered.</p></div></div>`).join(''))};
REG.splitFeature={cat:'Components',tag:'div',ic:'SPF',lb:'Split feature',d:{w:940,h:'auto',text:'Every value is editable\nAdjust spacing, colour and type without touching a stylesheet.',src:'https://picsum.photos/seed/split88/900/700'},html:e=>{const l=lines(e, 'Every value is editable\nAdjust anything.');return D(e,'split',`<div class="pad" style="padding:34px"><div class="eyebrow mb8">Detail</div><h3 style="font-size:26px;margin-bottom:8px">${l[0]}</h3><p class="muted fs14">${l[1]||''}</p><div class="col gap8 mt20 fs13"><span>&#10003; Live canvas</span><span>&#10003; Undo history</span><span>&#10003; One file export</span></div></div><div class="media" style="border-radius:0"><img src="${e.src||'https://picsum.photos/seed/split88/900/700'}" alt=""></div>`)}};
REG.statsCards={cat:'Components',tag:'div',ic:'STC',lb:'Stat cards',d:{w:1000,h:'auto',text:'Revenue, 48,290|Active users, 12,480|Churn, 1.8 percent'},html:e=>D(e,'g3',split(e,'Revenue, 48,290|Active users, 12,480|Churn, 1.8 percent').map(i=>{const p=i.split(',');return `<div class="card"><div class="kpi-l mb8">${(p[0]||'').trim()}</div><div class="row between"><span class="kpi">${p.slice(1).join(',').trim()}</span><span class="delta">+12%</span></div><div class="progress mt12"><i style="width:64%"></i></div></div>`}).join(''))};
REG.quoteCard={cat:'Components',tag:'div',ic:'QTC',lb:'Quote card',d:{w:520,h:'auto',text:'The tool disappeared and the work got better.'},html:e=>D(e,'card',`<div class="mono tiny mb12">CASE STUDY</div><p class="quote" style="border:0;padding:0;font-size:18px;margin-bottom:14px">${e.text||''}</p><div class="row"><img class="avatar" src="https://i.pravatar.cc/80?img=14" alt=""><div><p class="w600 fs13">Jonah Reed</p><p class="tiny">Engineering lead, Orbit</p></div></div>`)};
REG.metricRow={cat:'Components',tag:'div',ic:'MTR',lb:'Metric row',d:{w:800,h:'auto',text:'Uptime, 99.98|Latency, 84 ms|Builds, 2,140'},html:e=>D(e,'row between wrap',split(e,'Uptime, 99.98|Latency, 84 ms|Builds, 2,140').map(i=>{const p=i.split(',');return `<div><div class="kpi-l mb8">${(p[0]||'').trim()}</div><div class="kpi">${p.slice(1).join(',').trim()}</div></div>`}).join(''))};
REG.bannerBar={cat:'Components',tag:'div',ic:'BNR',lb:'Banner',d:{w:900,h:'auto',text:'Free shipping on orders over 75.',bg:'#edf1fe',col:'#2f5bea'},html:e=>D(e,'',`<div style="padding:12px 16px;border-radius:8px;font-size:12.5px;text-align:center;background:var(--wf-acs);color:var(--wf-ac);font-weight:600">${e.text||''}</div>`)};
REG.modalCard={cat:'Components',tag:'div',ic:'MDL',lb:'Modal card',d:{w:440,h:'auto',text:'Delete this project\nThis cannot be undone.'},html:e=>{const l=lines(e, 'Delete this project\nThis cannot be undone.');return D(e,'card',`<div class="row between mb8"><h4 style="font-size:16px">${l[0]}</h4><span class="muted" style="font-size:16px">&#215;</span></div><p class="muted fs13 mb16">${l[1]||''}</p><div class="row gap8" style="justify-content:flex-end"><span class="btn ghost sm">Cancel</span><span class="btn sm" style="background:#c02b2b;border-color:#c02b2b">Delete</span></div>`)}};
REG.accordionGroup={cat:'Components',tag:'div',ic:'ACG',lb:'Accordion group',d:{w:660,h:'auto',text:'Getting started|Install in one step|Customisation|Every value is editable|Export|One file, no build'},html:e=>{const p=split(e,'Getting started|Install in one step|Customisation|Every value is editable');const rows=[];for(let i=0;i<p.length;i+=2)rows.push([p[i],p[i+1]||'']);return D(e,'',rows.map((r,i)=>`<details class="acc" ${i===0?'open':''}><summary>${r[0].trim()}</summary><p>${r[1].trim()||'Add the detail here.'}</p></details>`).join(''))}};
REG.galleryMasonry={cat:'Components',tag:'div',ic:'MSN',lb:'Masonry gallery',d:{w:900,h:'auto'},html:e=>D(e,'',`<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;align-items:start">${[0,1,2,3,4,5].map(i=>`<div class="media" style="aspect-ratio:${i%2?'3/4':'1/1'}"><img src="https://picsum.photos/seed/mason${i+30}/700/900" alt=""></div>`).join('')}</div>`)};
REG.pricingToggle={cat:'Components',tag:'div',ic:'PRT',lb:'Pricing toggle',d:{w:320,h:'auto',text:'Monthly|Yearly, save 20 percent'},html:e=>{const p=split(e,'Monthly|Yearly, save 20 percent');return D(e,'center',`<div class="row" style="display:inline-flex;gap:4px;background:var(--wf-tint);padding:4px;border-radius:99px;border:1px solid var(--wf-line)"><span class="tag" style="border:0;background:#fff">${p[0].trim()}</span><span class="tag" style="border:0;background:none">${(p[1]||'Yearly').trim()}</span></div>`)}};
REG.reviewCard={cat:'Components',tag:'div',ic:'RVC',lb:'Review card',d:{w:420,h:'auto',text:'Exactly what the description promised. Arrived early and well packed.'},html:e=>D(e,'card',`<div class="row between mb8"><span class="stars">&starf;&starf;&starf;&starf;&starf;</span><span class="tiny">Verified</span></div><p class="fs13" style="line-height:1.7;margin-bottom:12px">${e.text||''}</p><div class="row"><img class="avatar" style="width:30px;height:30px" src="https://i.pravatar.cc/64?img=52" alt=""><div><p class="w600" style="font-size:12px">Dana W.</p><p class="tiny" style="font-size:10px">Two weeks ago</p></div></div>`)};
REG.authorBio={cat:'Components',tag:'div',ic:'AUT',lb:'Author bio',d:{w:600,h:'auto',text:'Mara Ellis writes about design systems and the craft of shipping software.'},html:e=>D(e,'card row',`<img class="avatar av-lg" src="https://i.pravatar.cc/128?img=47" alt=""><div><p class="up muted mb8">Written by</p><p class="w600 fs14">Mara Ellis</p><p class="muted fs12" style="margin-top:4px">${e.text||''}</p></div>`)};
REG.relatedPosts={cat:'Components',tag:'div',ic:'REL',lb:'Related posts',d:{w:1000,h:'auto',text:'Designing with restraint|A note on type scales|Shipping on a Friday'},html:e=>D(e,'',`<p class="up muted mb12">Keep reading</p><div class="g3">${split(e,'Designing with restraint|A note on type scales|Shipping on a Friday').map((t,i)=>`<div class="tile"><div class="media mb8" style="aspect-ratio:16/10"><img src="https://picsum.photos/seed/rel${i+41}/600/400" alt=""></div><p class="w600 fs13">${t.trim()}</p><p class="tiny" style="margin-top:4px">5 minute read</p></div>`).join('')}</div>`)};
/* Data and charts */
REG.kpiRow={cat:'Data',tag:'div',ic:'KPI',lb:'KPI row',d:{w:900,h:'auto',text:'Revenue, 48,290, 12 percent|Users, 12,480, 8 percent|Orders, 1,240, 4 percent'},html:e=>D(e,'g3',split(e,'Revenue, 48,290, 12 percent|Users, 12,480, 8 percent|Orders, 1,240, 4 percent').map(i=>{const p=i.split(',');const label=(p[0]||'').trim();const delta=p.length>2?(p[p.length-1]||'').trim():'';const value=(p.length>2?p.slice(1,-1):p.slice(1)).join(',').trim();return `<div class="card"><div class="kpi-l mb8">${label}</div><div class="row between"><span class="kpi">${value}</span><span class="delta">${delta?'+'+delta:''}</span></div><div class="bars mt12" style="height:36px"><i style="height:40%"></i><i style="height:65%"></i><i style="height:52%"></i><i style="height:82%"></i><i style="height:70%"></i></div></div>`}).join(''))};
REG.kpiCard={cat:'Data',tag:'div',ic:'KPC',lb:'KPI card',d:{w:260,h:'auto',text:'Monthly revenue\n48,290\nCompared with last month, up 12 percent.'},html:e=>{const l=lines(e, 'Monthly revenue\n48,290\nUp 12 percent.');return D(e,'card',`<div class="kpi-l">${l[0]}</div><div class="row between mt12"><span class="kpi">${l[1]||''}</span><span class="delta">+12%</span></div><p class="tiny" style="margin-top:8px">${l[2]||''}</p>`)}};
REG.barChart={cat:'Data',tag:'div',ic:'BAR',lb:'Bar chart',d:{w:520,h:'auto',text:'Weekly revenue'},html:e=>D(e,'card',`<div class="row between mb8"><h4 style="font-size:14px">${e.text||'Weekly revenue'}</h4><span class="tiny">Last 12 weeks</span></div><div class="bars">${[38,52,44,66,58,74,62,80,71,88,76,94].map(h=>`<i style="height:${h}%"></i>`).join('')}</div><div class="row between mt12 tiny"><span>Week one</span><span>Week twelve</span></div>`)};
REG.lineChart={cat:'Data',tag:'div',ic:'LIN',lb:'Line chart',d:{w:560,h:'auto',text:'Active sessions'},html:e=>D(e,'card',`<div class="row between mb12"><h4 style="font-size:14px">${e.text||'Active sessions'}</h4><span class="badge ok">+18%</span></div><svg viewBox="0 0 400 140" style="width:100%;height:auto;display:block"><g stroke="#eef1f5" stroke-width="1"><line x1="0" y1="20" x2="400" y2="20"/><line x1="0" y1="60" x2="400" y2="60"/><line x1="0" y1="100" x2="400" y2="100"/></g><polyline fill="none" stroke="var(--wf-ac)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="0,110 40,96 80,102 120,74 160,82 200,54 240,62 280,36 320,44 360,20 400,28"/><polygon fill="var(--wf-ac)" opacity=".08" points="0,110 40,96 80,102 120,74 160,82 200,54 240,62 280,36 320,44 360,20 400,28 400,140 0,140"/></svg><div class="row between tiny mt8"><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div>`)};
REG.donut={cat:'Data',tag:'div',ic:'DNT',lb:'Donut chart',d:{w:320,h:'auto',text:'Traffic mix'},html:e=>D(e,'card center',`<p class="up muted mb12">${e.text||'Traffic mix'}</p><div style="width:140px;height:140px;border-radius:50%;margin:0 auto;background:conic-gradient(var(--wf-ac) 0 46%,#8b5cf6 46% 68%,#e0447a 68% 84%,#e4e7ec 84% 100%);display:grid;place-items:center"><div style="width:96px;height:96px;border-radius:50%;background:#fff;display:grid;place-items:center"><div><div class="kpi" style="font-size:22px">46%</div><div class="tiny">Organic</div></div></div></div><div class="row" style="justify-content:center;gap:10px;margin-top:12px;font-size:10.5px"><span class="muted">Organic 46</span><span class="muted">Social 22</span><span class="muted">Direct 16</span></div>`)};
REG.gauge={cat:'Data',tag:'div',ic:'GAU',lb:'Gauge',d:{w:260,h:'auto',text:'Goal completion'},html:e=>D(e,'card center',`<p class="up muted mb12">${e.text||'Goal completion'}</p><svg viewBox="0 0 120 70" style="width:150px;height:auto;margin:0 auto"><path d="M10 65a50 50 0 0199 0" fill="none" stroke="#eef1f5" stroke-width="9" stroke-linecap="round"/><path d="M10 65a50 50 0 0160-48" fill="none" stroke="var(--wf-ac)" stroke-width="9" stroke-linecap="round"/></svg><div class="kpi" style="margin-top:-14px">72%</div>`)};
REG.sparkline={cat:'Data',tag:'div',ic:'SPK',lb:'Sparkline',d:{w:260,h:'auto',text:'Signups'},html:e=>D(e,'card',`<div class="row between"><span class="kpi-l">${e.text||'Signups'}</span><span class="delta">+6.4%</span></div><svg viewBox="0 0 200 50" style="width:100%;height:44px;margin-top:8px"><polyline fill="none" stroke="var(--wf-ac)" stroke-width="2" stroke-linecap="round" points="0,40 22,34 44,38 66,24 88,28 110,16 132,22 154,12 176,18 200,8"/></svg>`)};
REG.activityFeed={cat:'Data',tag:'div',ic:'ACT',lb:'Activity feed',d:{w:420,h:'auto',text:'Mara published the pricing page|Jonah invited two members|Iris left a comment'},html:e=>D(e,'card',`<h4 style="font-size:14px;margin-bottom:10px">Recent activity</h4><div class="col gap8">${split(e,'Mara published the pricing page|Jonah invited two members|Iris left a comment').map((t,i)=>`<div class="row" style="align-items:flex-start"><span style="width:7px;height:7px;border-radius:50%;background:var(--wf-ac);margin-top:6px;flex-shrink:0"></span><div class="flex1"><p class="fs12">${t.trim()}</p><span class="tiny" style="font-size:9.5px">${['2 minutes ago','One hour ago','Yesterday'][i%3]}</span></div></div>`).join('')}</div>`)};
REG.dashboardSidebar={cat:'Data',tag:'div',ic:'DSB',lb:'Dashboard sidebar',d:{w:230,h:'auto',text:'Forge|Overview|Analytics|Customers|Billing|Settings'},html:e=>{const p=split(e,'Forge|Overview|Analytics|Customers|Billing|Settings');return D(e,'',`<div style="padding:18px;border:1px solid var(--wf-line);border-radius:10px;background:var(--wf-tint)"><div class="brand" style="font-size:15px;margin-bottom:18px">${p[0]}</div><div class="col gap8" style="font-size:12.5px">${p.slice(1).map((i,n)=>`<div class="row between" style="padding:6px 8px;border-radius:6px;${n===0?'background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.05);font-weight:600':''}"><span>${i.trim()}</span>${n===2?'<span class="badge">4</span>':''}</div>`).join('')}</div></div>`)}};
REG.dashboardTopbar={cat:'Data',tag:'div',ic:'DTB',lb:'Dashboard topbar',d:{w:900,h:'auto',text:'Overview|Search|Share'},html:e=>{const p=split(e,'Overview|Search|Share');return D(e,'',`<div class="row between" style="padding:12px 16px;border:1px solid var(--wf-line);border-radius:9px;background:#fff"><div class="row gap16"><b class="fs14">${p[0]}</b><span class="tiny">${new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}</span></div><div class="row gap8"><span class="tag">${p[1]}</span><span class="btn sm">${p[2]}</span></div></div>`)}};
REG.filterBar={cat:'Data',tag:'div',ic:'FLT',lb:'Filter bar',d:{w:860,h:'auto',text:'All|Active|Paused|Archived'},html:e=>D(e,'row between wrap gap8',`<div class="row gap6">${split(e,'All|Active|Paused|Archived').map((i,n)=>`<span class="tag" style="${n===0?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${i.trim()}</span>`).join('')}</div><div class="row gap6"><input class="input" placeholder="Search" style="height:32px;width:180px"><span class="tag">Sort</span></div>`)};
REG.emptyState={cat:'Data',tag:'div',ic:'EMP',lb:'Empty state',d:{w:520,h:'auto',text:'No projects yet\nCreate your first project to see it here.'},html:e=>{const l=lines(e, 'No projects yet\nCreate your first project.');return D(e,'dashed',`<div style="width:40px;height:40px;border:1px solid var(--wf-line);border-radius:9px;margin:0 auto 12px;background:#fff"></div><p class="w600 fs14">${l[0]}</p><p class="tiny" style="margin:4px 0 14px">${l[1]||''}</p><span class="btn sm">New project</span>`)}};
REG.notificationList={cat:'Data',tag:'div',ic:'NTF',lb:'Notifications',d:{w:400,h:'auto',text:'Payment received|New member joined|Weekly report ready'},html:e=>D(e,'card',`<div class="row between mb12"><h4 style="font-size:14px">Notifications</h4><span class="tag">Mark all</span></div><div class="col gap8">${split(e,'Payment received|New member joined|Weekly report ready').map((t,i)=>`<div class="row" style="align-items:flex-start"><span style="width:26px;height:26px;border-radius:7px;background:var(--wf-acs);color:var(--wf-ac);display:grid;place-items:center;font-size:10px;font-weight:700;flex-shrink:0">${i+1}</span><div class="flex1"><p class="fs12">${t.trim()}</p><p class="tiny" style="font-size:9.5px">${['Just now','Two hours ago','Yesterday'][i%3]}</p></div></div>`).join('')}</div>`)};
REG.settingsPanel={cat:'Data',tag:'div',ic:'SET',lb:'Settings panel',d:{w:520,h:'auto',text:'Workspace settings'},html:e=>D(e,'card',`<h4 style="font-size:15px;margin-bottom:12px">${e.text||'Workspace settings'}</h4><div class="col gap8">${[['Public profile','on'],['Weekly digest','on'],['Two factor access','off']].map(r=>`<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--wf-line)"><div><p class="fs13 w600">${r[0]}</p><p class="tiny">A short explanation of this setting.</p></div><span class="switch ${r[1]==='off'?'off':''}"></span></div>`).join('')}</div>`)};
REG.dashTable={cat:'Data',tag:'div',ic:'DTS',lb:'Dashboard table',d:{w:820,h:'auto'},html:e=>D(e,'table-wrap',`<table><thead><tr><th>Invoice</th><th>Client</th><th>Amount</th><th>Status</th></tr></thead><tbody>${[['INV 1042','Northwind','$4,200','Paid'],['INV 1041','Lumen','$1,800','Pending'],['INV 1040','Orbit','$980','Paid'],['INV 1039','Acme','$2,400','Overdue']].map(r=>`<tr><td class="mono">${r[0]}</td><td class="w600">${r[1]}</td><td>${r[2]}</td><td><span class="badge ${r[3]==='Paid'?'ok':r[3]==='Pending'?'warn':'bad'}">${r[3]}</span></td></tr>`).join('')}</tbody></table>`)};
REG.goalPanel={cat:'Data',tag:'div',ic:'GOL',lb:'Goal panel',d:{w:420,h:'auto',text:'Quarterly target\n72 percent of the way there.'},html:e=>{const l=lines(e, 'Quarterly target\n72 percent.');return D(e,'card',`<div class="row between mb8"><h4 style="font-size:14px">${l[0]}</h4><span class="badge ok">On track</span></div><p class="tiny mb12">${l[1]||''}</p><div class="progress" style="height:10px"><i style="width:72%"></i></div><div class="row between mt8 tiny"><span>$72,000</span><span>$100,000</span></div>`)}};
REG.heatmap={cat:'Data',tag:'div',ic:'HEA',lb:'Heatmap',d:{w:520,h:'auto',text:'Contribution activity'},html:e=>D(e,'card',`<p class="up muted mb12">${e.text||'Contribution activity'}</p><div style="display:grid;grid-template-columns:repeat(18,1fr);gap:3px">${rep(72,i=>{const a=[.12,.3,.55,.85][i%4];return `<span style="aspect-ratio:1;border-radius:2px;background:var(--wf-ac);opacity:${a}"></span>`})}</div><div class="row between mt8 tiny"><span>Less</span><span>More</span></div>`)};
REG.statTiles={cat:'Data',tag:'div',ic:'STT',lb:'Stat tiles',d:{w:900,h:'auto',text:'Open tickets, 24|Response, 1h 12m|Resolved, 186'},html:e=>D(e,'g3',split(e,'Open tickets, 24|Response, 1h 12m|Resolved, 186').map(i=>{const p=i.split(',');return `<div class="tile"><p class="kpi-l mb8">${(p[0]||'').trim()}</p><div class="row between"><span class="kpi" style="font-size:26px">${p.slice(1).join(',').trim()}</span><span class="tiny">This week</span></div></div>`}).join(''))};
REG.chartCard={cat:'Data',tag:'div',ic:'CHC',lb:'Chart card',d:{w:560,h:'auto',text:'Conversion by channel'},html:e=>D(e,'card',`<div class="row between mb12"><h4 style="font-size:14px">${e.text||'Conversion by channel'}</h4><span class="tag">Last 30 days</span></div><div class="col gap8">${[['Organic search',62],['Direct',48],['Social',34],['Email',21]].map(r=>`<div><div class="row between mb8" style="font-size:11.5px"><span class="muted">${r[0]}</span><span class="mono">${r[1]}%</span></div><div class="progress"><i style="width:${r[1]}%"></i></div></div>`).join('')}</div>`)};
REG.healthList={cat:'Data',tag:'div',ic:'HLT',lb:'Service health',d:{w:460,h:'auto',text:'API|Dashboard|Exports|Webhooks'},html:e=>D(e,'card',`<h4 style="font-size:14px;margin-bottom:10px">Service health</h4><div class="col gap8">${split(e,'API|Dashboard|Exports|Webhooks').map((t,i)=>`<div class="row between"><span class="fs12">${t.trim()}</span><span class="badge ${i===2?'warn':'ok'}">${i===2?'Degraded':'Operational'}</span></div>`).join('')}</div>`)};

/* Commerce */
REG.productDetail={cat:'Commerce',tag:'div',ic:'PDT',lb:'Product detail',d:{w:920,h:'auto',text:'Everyday Backpack\nA quiet pack in waxed canvas with a padded laptop sleeve.',src:'https://picsum.photos/seed/bag81/900/900'},html:e=>{const l=lines(e, 'Everyday Backpack\nA quiet pack in waxed canvas.');return D(e,'g2',`<div class="media" style="aspect-ratio:1"><img src="${e.src||'https://picsum.photos/seed/bag81/900/900'}" alt=""></div><div style="padding:6px 0"><div class="row gap6 mb8"><span class="stars">&starf;&starf;&starf;&starf;&starf;</span><span class="tiny">148 reviews</span></div><h2 style="font-size:32px;margin-bottom:6px">${l[0]}</h2><p class="muted fs14 mb16">${l[1]||''}</p><div class="price mb16">$148<span>tax included</span></div><div class="row gap8 mb16">${['S','M','L'].map((s,i)=>`<span class="tag" style="${i===1?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${s}</span>`).join('')}</div><div class="row gap8"><a class="btn flex1" href="#">Add to cart</a><a class="btn ghost" href="#">Save</a></div><p class="tiny mt12">Free returns within thirty days.</p></div>`)}};
REG.priceTag={cat:'Commerce',tag:'div',ic:'PRT',lb:'Price tag',d:{w:200,h:'auto',text:'$148'},html:e=>D(e,'',`<div class="row" style="align-items:flex-end;gap:8px"><span class="price">${e.text||'$148'}</span><span class="tiny" style="text-decoration:line-through;margin-bottom:4px">$190</span><span class="badge bad">Sale</span></div>`)};
REG.cartRow={cat:'Commerce',tag:'div',ic:'CRT',lb:'Cart row',d:{w:560,h:'auto',text:'Canvas tote, Natural, One size, 1, 38'},html:e=>{const p=(e.text||'Canvas tote, Natural, One size, 1, 38').split(',').map(x=>x.trim());return D(e,'row',`<div style="width:52px;height:62px;border-radius:6px;overflow:hidden;background:var(--wf-tint);flex-shrink:0"><img src="https://picsum.photos/seed/cart91/120/150" alt="" style="width:100%;height:100%;object-fit:cover"></div><div class="flex1"><p class="w600 fs13">${p.slice(0,-4).join(', ')||p[0]||''}</p><p class="tiny">${p[p.length-4]||''}, ${p[p.length-3]||''}</p></div><div class="row gap12"><span class="tiny">Qty ${p[p.length-2]||'1'}</span><span class="w600 fs13">$${p[p.length-1]||'38'}</span></div>`)}};
REG.checkoutSummary={cat:'Commerce',tag:'div',ic:'CHK',lb:'Checkout summary',d:{w:380,h:'auto',text:'Order summary'},html:e=>D(e,'card',`<h4 style="font-size:15px;margin-bottom:12px">${e.text||'Order summary'}</h4><div class="col gap8 fs13"><div class="row between"><span class="muted">Subtotal</span><span>$184.00</span></div><div class="row between"><span class="muted">Shipping</span><span>Free</span></div><div class="row between"><span class="muted">Tax</span><span>$14.72</span></div></div><hr class="hr" style="margin:12px 0"><div class="row between"><b class="fs14">Total</b><b class="fs14">$198.72</b></div><a class="btn wide mt12" href="#">Checkout</a>`)};
REG.reviewStars={cat:'Commerce',tag:'div',ic:'RVS',lb:'Review summary',d:{w:420,h:'auto',text:'4.8 out of 5, 148 reviews'},html:e=>{const text=String(e.text||'4.8 out of 5, 148 reviews');const m=text.match(/[\d.]+/);const score=m?m[0]:text;const rest=m?text.replace(m[0],'').replace(/^[\s,]+/,'').trim():'';return D(e,'row',`<div style="text-align:center;padding-right:16px;border-right:1px solid var(--wf-line)"><div class="kpi">${esc(score)}</div><div class="stars" style="font-size:11px">&starf;&starf;&starf;&starf;&starf;</div>${rest?`<div class="tiny" style="margin-top:3px">${esc(rest)}</div>`:''}</div><div class="flex1"><div class="col gap6">${[5,4,3,2,1].map((n,i)=>`<div class="row gap8"><span class="tiny" style="width:8px">${n}</span><div class="progress"><i style="width:${[82,12,4,1,1][i]}%"></i></div><span class="tiny" style="width:26px;text-align:right">${[82,12,4,1,1][i]}%</span></div>`).join('')}</div></div>`)}};
REG.sizePicker={cat:'Commerce',tag:'div',ic:'SIZ',lb:'Size picker',d:{w:320,h:'auto',text:'XS|S|M|L|XL'},html:e=>D(e,'',`<p class="label">Size</p><div class="row gap6">${split(e,'XS|S|M|L|XL').map((s,i)=>`<span class="tag" style="${i===2?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${s.trim()}</span>`).join('')}</div>`)};
REG.colorPicker={cat:'Commerce',tag:'div',ic:'CLR',lb:'Colour picker',d:{w:280,h:'auto',text:'Colour'},html:e=>D(e,'',`<p class="label">${e.text||'Colour'}</p><div class="swatch-row">${['#101318','#e8e1d5','#7c8a6b','#2f5bea','#c02b2b'].map(c=>`<i style="background:${c}"></i>`).join('')}</div>`)};
REG.shippingInfo={cat:'Commerce',tag:'div',ic:'SHP',lb:'Shipping info',d:{w:440,h:'auto',text:'Free shipping over 75|Dispatched in one working day|Thirty day returns'},html:e=>D(e,'col gap8',split(e,'Free shipping over 75|Dispatched in one working day|Thirty day returns').map(t=>`<div class="row gap8"><span class="badge ok">&#10003;</span><span class="fs13">${t.trim()}</span></div>`).join(''))};
REG.coupon={cat:'Commerce',tag:'div',ic:'CPN',lb:'Coupon field',d:{w:420,h:'auto',text:'Add a discount code'},html:e=>D(e,'',`<label class="label">${e.text||'Add a discount code'}</label><div class="row gap8"><input class="input" placeholder="Enter code"><span class="btn ghost">Apply</span></div>`)};
REG.trustBadges={cat:'Commerce',tag:'div',ic:'TRS',lb:'Trust badges',d:{w:480,h:'auto',text:'Secure checkout|Free returns|Support seven days'},html:e=>D(e,'row wrap gap8',split(e,'Secure checkout|Free returns|Support seven days').map(t=>`<span class="tag">${t.trim()}</span>`).join(''))};
REG.productGrid={cat:'Commerce',tag:'div',ic:'PGR',lb:'Product grid',d:{w:1000,h:'auto',text:'Canvas tote, 38|Wool cap, 32|Field notebook, 18'},html:e=>D(e,'g3',split(e,'Canvas tote, 38|Wool cap, 32|Field notebook, 18').map((t,i)=>{const p=t.split(',');const name=p.slice(0,-1).join(',').trim()||(p[0]||'').trim();const price=(p.length>1?p[p.length-1]:p[0]||'').trim();return `<div class="card flat"><div class="media" style="aspect-ratio:4/5"><img src="https://picsum.photos/seed/prod${i+55}/600/750" alt=""></div><div class="row between" style="padding-top:10px"><span class="w600 fs13">${name}</span><span class="fs13">$${price}</span></div></div>`}).join(''))};
REG.orderSummary={cat:'Commerce',tag:'div',ic:'ORD',lb:'Order tracking',d:{w:460,h:'auto',text:'Order 2841\nArrives Thursday'},html:e=>{const l=lines(e, 'Order 2841\nArrives Thursday');return D(e,'card',`<div class="row between mb12"><h4 style="font-size:15px">${l[0]}</h4><span class="badge ok">In transit</span></div><p class="tiny mb16">${l[1]||''}</p><div class="row" style="gap:4px">${[1,1,1,0].map(s=>`<span style="height:4px;flex:1;border-radius:2px;background:${s?'var(--wf-ac)':'#eef1f5'}"></span>`).join('')}</div><div class="row between mt8 tiny"><span>Packed</span><span>Shipped</span><span>Out for delivery</span><span>Delivered</span></div>`)}};
REG.wishlistItem={cat:'Commerce',tag:'div',ic:'WSH',lb:'Wishlist item',d:{w:480,h:'auto',text:'Wool cap, Charcoal, 32'},html:e=>{const p=split(e,'Wool cap, Charcoal, 32');return D(e,'card row',`<img src="https://picsum.photos/seed/cap99/160/160" alt="" style="width:64px;height:64px;border-radius:8px;object-fit:cover"><div class="flex1"><p class="w600 fs13">${(p[0]||'').trim()}</p><p class="tiny">${(p[1]||'').trim()}</p></div><div style="text-align:right"><p class="w600 fs13">$${(p[2]||'').trim()}</p><span class="tag mt12" style="margin-top:6px">Move to cart</span></div>`)}};
REG.paymentCard={cat:'Commerce',tag:'div',ic:'PMT',lb:'Saved card',d:{w:360,h:'auto',text:'Visa ending 4242\nExpires 09 / 28'},html:e=>{const l=lines(e, 'Visa ending 4242\nExpires 09 / 28');return D(e,'card',`<div class="row between mb16"><span class="badge">Visa</span><span class="tiny">Default</span></div><p class="mono fs16" style="letter-spacing:.12em">4242 &nbsp;4242 &nbsp;4242 &nbsp;4242</p><div class="row between mt16"><span class="tiny">${l[0]}</span><span class="tiny">${l[1]||''}</span></div>`)}};

/* Editorial */
REG.articleHeader={cat:'Editorial',tag:'header',ic:'ATH',lb:'Article header',d:{w:860,h:'auto',text:'The quiet craft of page speed\nA practical look at the choices that keep a page fast, readable and kind to slow networks.'},html:e=>{const l=lines(e, 'The quiet craft of page speed\nA practical look at performance.');return D(e,'',`<div class="crumb mb16"><a href="#">Journal</a><span>/</span><a href="#">Engineering</a></div><div class="eyebrow mb8">Engineering</div><h1 style="font-size:42px;line-height:1.08;margin-bottom:12px">${l[0]}</h1><p class="lead" style="max-width:640px">${l[1]||''}</p><div class="row mt20"><img class="avatar" style="width:36px;height:36px" src="https://i.pravatar.cc/72?img=47" alt=""><div><p class="w600 fs12">Mara Ellis</p><p class="tiny" style="font-size:10px">12 March 2026, 8 minute read</p></div></div>`)}};
REG.toc={cat:'Editorial',tag:'nav',ic:'TOC',lb:'Table of contents',d:{w:320,h:'auto',text:'Why speed matters|The three costs|Measuring honestly|What to do first'},html:e=>D(e,'card flat',`<p class="up muted mb12">In this article</p><div class="col gap8" style="font-size:12.5px">${split(e,'Why speed matters|The three costs|Measuring honestly|What to do first').map((t,i)=>`<a href="#" style="color:${i===0?'var(--wf-ac)':'var(--wf-ink2)'};text-decoration:none;${i===0?'font-weight:600':''}">${String(i+1).padStart(2,'0')} &nbsp;${t.trim()}</a>`).join('')}</div>`)};
REG.byline={cat:'Editorial',tag:'div',ic:'BYL',lb:'Byline',d:{w:420,h:'auto',text:'Mara Ellis|12 March 2026|8 minute read'},html:e=>{const p=split(e,'Mara Ellis|12 March 2026|8 minute read');return D(e,'row gap8',`<span class="w600 fs12">${p[0]}</span><span class="tiny">${p[1]||''}</span><span class="tiny">${p[2]||''}</span>`)}};
REG.commentCard={cat:'Editorial',tag:'div',ic:'CMT',lb:'Comment',d:{w:600,h:'auto',text:'Jonah Reed\nThis is the clearest explanation of the trade off I have read.'},html:e=>{const l=lines(e, 'Jonah Reed\nA useful comment.');return D(e,'row',`<img class="avatar" style="width:34px;height:34px" src="https://i.pravatar.cc/72?img=12" alt=""><div class="flex1"><div class="row gap8"><span class="w600 fs12">${l[0]}</span><span class="tiny" style="font-size:9.5px">2 hours ago</span></div><p class="fs13" style="margin-top:4px">${l[1]||''}</p><div class="row gap12 mt8"><span class="tiny">Reply</span><span class="tiny">Like</span></div></div>`)}};
REG.commentForm={cat:'Editorial',tag:'div',ic:'CMF',lb:'Comment form',d:{w:600,h:'auto',text:'Leave a comment'},html:e=>D(e,'card',`<h4 style="font-size:14px;margin-bottom:10px">${e.text||'Leave a comment'}</h4><div class="g2 mb8"><input class="input" placeholder="Name"><input class="input" type="email" placeholder="Email"></div><textarea class="textarea" placeholder="Your comment"></textarea><div class="row between mt12"><span class="tiny">Be kind, stay on topic.</span><span class="btn sm">Post</span></div>`)};
REG.readingProgress={cat:'Editorial',tag:'div',ic:'RDP',lb:'Reading progress',d:{w:600,h:'auto',text:'68 percent complete'},html:e=>D(e,'',`<div class="row between mb8"><span class="up muted">Reading progress</span><span class="tiny">${e.text||'68 percent'}</span></div><div class="prog-line"><i style="width:68%"></i></div>`)};
REG.tagCloud={cat:'Editorial',tag:'div',ic:'TGC',lb:'Tag cloud',d:{w:440,h:'auto',text:'Design|Type|Systems|Accessibility|Performance|Writing'},html:e=>D(e,'row wrap gap8',split(e,'Design|Type|Systems|Accessibility|Performance|Writing').map(t=>`<span class="tag">${t.trim()}</span>`).join(''))};
REG.newsletterInline={cat:'Editorial',tag:'div',ic:'NLI',lb:'Inline newsletter',d:{w:620,h:'auto',text:'Get the next essay in your inbox.'},html:e=>D(e,'note',`<span class="ni">&#9993;</span><div class="flex1"><b class="fs13">The monthly letter</b><p class="tiny" style="margin:3px 0 10px">${e.text||''}</p><div class="row gap8"><input class="input" type="email" placeholder="you@company.com" style="height:34px"><span class="btn sm">Join</span></div></div>`)};
REG.relatedArticles={cat:'Editorial',tag:'div',ic:'RLA',lb:'Related articles',d:{w:720,h:'auto',text:'A note on type scales|Designing with restraint|The case for fewer tools'},html:e=>D(e,'card flat',`<p class="up muted mb12">Related reading</p><div class="col gap8">${split(e,'A note on type scales|Designing with restraint|The case for fewer tools').map(t=>`<div class="row between" style="border-bottom:1px solid var(--wf-line);padding-bottom:8px"><span class="fs13">${t.trim()}</span><span class="tiny">Read</span></div>`).join('')}</div>`)};
REG.pullStat={cat:'Editorial',tag:'div',ic:'PLS',lb:'Pull statistic',d:{w:640,h:'auto',text:'Forty percent of visitors leave before the first image loads.'},html:e=>D(e,'',`<p style="font-family:var(--wf-head);font-size:28px;line-height:1.4;letter-spacing:-.02em;border-left:3px solid var(--wf-ac);padding-left:18px">${e.text||''}</p>`)};
REG.disclosure={cat:'Editorial',tag:'div',ic:'DSC',lb:'Disclosure',d:{w:600,h:'auto',text:'This article contains no paid placements.'},html:e=>D(e,'note',`<span class="ni">i</span><span class="fs12">${e.text||''}</span>`)};
REG.seriesNav={cat:'Editorial',tag:'div',ic:'SRN',lb:'Series navigation',d:{w:600,h:'auto',text:'Part two of four|Next, measuring what matters'},html:e=>{const l=lines(e, 'Part two of four|Next, measuring what matters');return D(e,'card row between',`<div><p class="up muted">${l[0]}</p><p class="w600 fs13" style="margin-top:4px">${l[1]||''}</p></div><span class="tag">Continue</span>`)}};

/* Semantic and utility */
REG.headerSemantic={cat:'Semantic',tag:'header',ic:'HDR',lb:'Header landmark',d:{w:1180,h:'auto',text:'Site header'},html:e=>D(e,'',`<header class="card flat" style="display:flex;align-items:center;justify-content:space-between"><span class="w600 fs13">${e.text||'Site header'}</span><span class="tiny">Landmark</span></header>`)};
REG.pagenav={cat:'Components',tag:'nav',ic:'MENU',lb:'Page menu',d:{w:1180,h:'auto',text:'My portfolio'},html:e=>{const pages=PREVIEW_PAGES||state.pages;const active=(PREVIEW_PAGES?PREVIEW_PAGES[0]?.slug:(ACTIVE_SLUG||(curPage()?curPage().slug:'')))||'';return D(e,'nav',`<span class="brand">${esc(e.text||'My site')}</span><div class="links">${pages.map(p=>`<a href="${pageHref(p.slug)}" data-slug-link="${esc(p.slug)}"${active===p.slug?' class="on"':''}>${esc(p.name)}</a>`).join('')}</div>`)}};
let PREVIEW_PAGES=null;
REG.navSemantic={cat:'Semantic',tag:'nav',ic:'NVS',lb:'Navigation landmark',d:{w:700,h:'auto',text:'Home|Product|About|Contact'},html:e=>D(e,'card flat row gap16',split(e,'Home|Product|About|Contact').map(t=>`<a href="#" style="font-size:12.5px;color:var(--wf-ink2);text-decoration:none">${t.trim()}</a>`).join(''))};
REG.articleSemantic={cat:'Semantic',tag:'article',ic:'ART',lb:'Article landmark',d:{w:720,h:'auto',text:'Article title\nArticle body content sits inside this landmark.'},html:e=>{const l=lines(e, 'Article title\nBody content.');return D(e,'card',`<article><h3 style="font-size:22px;margin-bottom:8px">${l[0]}</h3><p class="muted fs14">${l.slice(1).join(' ')||''}</p></article>`)}};
REG.asideSemantic={cat:'Semantic',tag:'aside',ic:'ASD',lb:'Aside landmark',d:{w:300,h:'auto',text:'Related links\nA short list of supporting material.'},html:e=>{const l=lines(e, 'Related links\nSupporting material.');return D(e,'card tint',`<aside><p class="up muted mb8">${l[0]}</p><p class="fs12 muted">${l.slice(1).join(' ')}</p></aside>`)}};
REG.figureSemantic={cat:'Semantic',tag:'figure',ic:'FGS',lb:'Figure landmark',d:{w:520,h:'auto',src:'https://picsum.photos/seed/fig114/900/600',text:'A figure with its caption.'},html:e=>D(e,'',`<figure><div class="media"><img src="${e.src||'https://picsum.photos/seed/fig114/900/600'}" alt=""></div><figcaption class="tiny" style="padding-top:8px">${e.text||''}</figcaption></figure>`)};
REG.detailsSemantic={cat:'Semantic',tag:'details',ic:'DTS',lb:'Details disclosure',d:{w:520,h:'auto',text:'A summary line\nHidden detail revealed on demand.'},html:e=>{const l=lines(e, 'A summary line\nHidden detail.');return D(e,'',`<details class="acc"><summary>${l[0]}</summary><p>${l.slice(1).join(' ')}</p></details>`)}};
REG.dialogDemo={cat:'Semantic',tag:'div',ic:'DLG',lb:'Dialog',d:{w:420,h:'auto',text:'Confirm your email\nWe sent a link to your inbox.'},html:e=>{const l=lines(e, 'Confirm your email\nWe sent a link.');return D(e,'card',`<dialog open style="border:0;background:none;width:100%;padding:0"><h4 style="font-size:16px">${l[0]}</h4><p class="muted fs12" style="margin:5px 0 14px">${l[1]||''}</p><div class="row gap8" style="justify-content:flex-end"><span class="btn ghost sm">Later</span><span class="btn sm">Confirm</span></div></dialog>`)}};
REG.skipLink={cat:'Semantic',tag:'a',ic:'SKP',lb:'Skip link',d:{w:220,h:'auto',text:'Skip to content',href:'#main'},html:e=>D(e,'',`<a href="${e.href||'#main'}" style="display:inline-block;font-size:12px;background:var(--wf-ink);color:#fff;padding:8px 12px;border-radius:5px">${e.text||'Skip to content'}</a>`)};
REG.srOnly={cat:'Semantic',tag:'span',ic:'SRT',lb:'Screen reader text',d:{w:300,h:'auto',text:'Opens in a new tab'},html:e=>D(e,'',`<span class="tiny">${e.text||''}</span><span class="sr-note" style="display:block;font-size:9px;color:#b6bdc8;margin-top:4px">Assistive text, visually secondary</span>`)};
REG.metaRow={cat:'Semantic',tag:'div',ic:'MET',lb:'Meta row',d:{w:520,h:'auto',text:'12 March 2026|Engineering|8 minute read'},html:e=>D(e,'row gap8',split(e,'12 March 2026|Engineering|8 minute read').map((t,i)=>`${i?'<span class="muted">,</span>':''}<span class="tiny">${t.trim()}</span>`).join(''))};
REG.anchorNav={cat:'Semantic',tag:'nav',ic:'ANC',lb:'Anchor links',d:{w:520,h:'auto',text:'Overview|Details|Pricing|FAQ'},html:e=>D(e,'row wrap gap16',split(e,'Overview|Details|Pricing|FAQ').map(t=>`<a href="#${t.trim().toLowerCase()}" style="font-size:12.5px;color:var(--wf-ink2)">${t.trim()}</a>`).join(''))};

/* Academic */
REG.academicTitle={cat:'Academic',tag:'header',ic:'ACA',lb:'Academic title',d:{w:920,h:'auto',text:'The effect of remote work on team trust\nA mixed methods study of twelve product teams\nMara Ellis, 2026'},html:e=>{const l=lines(e, '');return D(e,'',`<div class="eyebrow mb8">Research report</div><h1 style="font-size:40px;line-height:1.12;margin-bottom:10px">${l[0]||''}</h1><p class="lead" style="max-width:640px">${l[1]||''}</p><div class="row gap8 mt20"><span class="tag">${l[2]||''}</span><span class="tag">${l[3]||'Word count, 2,400'}</span></div>`)}};
REG.abstractBlock={cat:'Academic',tag:'section',ic:'ABS',lb:'Abstract',d:{w:760,h:'auto',text:'Abstract\nThis study examines how distributed teams build and maintain trust. Twelve teams took part in interviews and a six month survey. The findings suggest that predictable written updates matter more than frequent video calls.'},html:e=>{const l=lines(e, 'Abstract\nThis study examines how teams build trust.');return D(e,'card flat',`<div class="up muted mb8">${l[0]||'Abstract'}</div><p class="fs14" style="line-height:1.8">${l.slice(1).join(' ')||''}</p>`)}};
REG.keywords={cat:'Academic',tag:'div',ic:'KWD',lb:'Keywords',d:{w:620,h:'auto',text:'Keywords|Remote work|Trust|Team culture|Communication'},html:e=>{const p=split(e,'Keywords|Remote work|Trust|Team culture|Communication');return D(e,'row wrap gap8',`<span class="tiny w600">${p[0]}:</span>${p.slice(1).map(t=>`<span class="tag">${t.trim()}</span>`).join('')}`)}};
REG.methodologySection={cat:'Academic',tag:'section',ic:'MET',lb:'Methodology',d:{w:760,h:'auto',text:'Methodology\nThe study used a sequential design with two phases. The first phase collected twelve interviews. The second phase surveyed 148 people across four organisations.'},html:e=>{const l=lines(e, 'Methodology\nThe study used a sequential design.');return D(e,'',`<h2 style="font-size:26px;margin-bottom:8px">${l[0]||'Methodology'}</h2><p class="fs14" style="line-height:1.8">${l.slice(1).join(' ')||''}</p><div class="note mt12"><span class="ni">1</span><span>Ethics approval was granted by the departmental review board in January 2026.</span></div>`)}};
REG.resultsTable={cat:'Academic',tag:'div',ic:'RST',lb:'Results table',d:{w:760,h:'auto'},html:e=>D(e,'table-wrap',`<table><thead><tr><th>Measure</th><th>Remote</th><th>Hybrid</th><th>Change</th></tr></thead><tbody><tr><td>Reported trust, out of 7</td><td>5.8</td><td>5.4</td><td><span class="badge ok">+0.4</span></td></tr><tr><td>Meeting hours each week</td><td>6.2</td><td>9.1</td><td><span class="badge ok">2.9 less</span></td></tr><tr><td>Written updates each day</td><td>3.4</td><td>1.8</td><td><span class="badge">+1.6</span></td></tr><tr><td>Response time, minutes</td><td>24</td><td>51</td><td><span class="badge ok">27 less</span></td></tr></tbody></table>`)};
REG.citationList={cat:'Academic',tag:'div',ic:'CIT',lb:'Reference list',d:{w:760,h:'auto',text:'References\nBrown, A. 2024. Trust at a distance. Journal of Work, 12, pages 44 to 61.|Chen, L. 2023. Writing as coordination. Harvard Business Review, 101, pages 88 to 96.|Okafor, M. 2025. The quiet team. Routledge.'},html:e=>{const l=lines(e, '');return D(e,'',`<h2 style="font-size:24px;margin-bottom:10px">${l[0]||'References'}</h2><div class="col gap8">${l.slice(1).filter(Boolean).map(r=>`<p class="fs13" style="padding-left:22px;text-indent:-22px;line-height:1.7">${r.trim()}</p>`).join('')}</div><p class="tiny mt12">Formatted in Harvard style. Check your department guide before submission.</p>`)}};
REG.appendixBlock={cat:'Academic',tag:'div',ic:'APX',lb:'Appendix',d:{w:700,h:'auto',text:'Appendix A\nInterview schedule and consent form.'},html:e=>{const l=lines(e, 'Appendix A\nSupporting material.');return D(e,'card flat',`<div class="up muted mb8">${l[0]}</div><p class="fs13 muted">${l[1]||''}</p><div class="dashed mt12"><span class="mono tiny">Attach the interview schedule, raw coding sheet or consent form here.</span></div>`)}};
REG.declarationBlock={cat:'Academic',tag:'div',ic:'DCL',lb:'Declaration',d:{w:700,h:'auto',text:'Declaration\nI confirm that this submission is my own work and that all sources are credited in the reference list.'},html:e=>{const l=lines(e, 'Declaration\nI confirm this is my own work.');return D(e,'note warn',`<span class="ni">!</span><div><b class="fs13">${l[0]||'Declaration'}</b><p class="fs12" style="margin-top:5px;line-height:1.7">${l.slice(1).join(' ')||''}</p></div>`)}};
REG.markingGrid={cat:'Academic',tag:'div',ic:'MRK',lb:'Marking criteria',d:{w:760,h:'auto'},html:e=>D(e,'table-wrap',`<table><thead><tr><th>Criterion</th><th>Weight</th><th>Evidence</th></tr></thead><tbody><tr><td>Research question</td><td>20%</td><td>Section 1</td></tr><tr><td>Method and ethics</td><td>25%</td><td>Section 2 and appendix</td></tr><tr><td>Analysis</td><td>30%</td><td>Section 3 and results table</td></tr><tr><td>Presentation and referencing</td><td>25%</td><td>Whole document</td></tr></tbody></table>`)};
REG.reflectionBox={cat:'Academic',tag:'div',ic:'RFL',lb:'Reflection',d:{w:700,h:'auto',text:'Reflection\nThe most useful part of this project was learning to code interviews consistently. If I began again I would test the survey with a smaller group first.'},html:e=>{const l=lines(e, 'Reflection\nWhat I learned.');return D(e,'card tint',`<div class="up muted mb8">${l[0]||'Reflection'}</div><p class="fs14" style="line-height:1.8">${l.slice(1).join(' ')||''}</p>`)}};
REG.equationBlock={cat:'Academic',tag:'div',ic:'EQN',lb:'Equation',d:{w:620,h:'auto',text:'Trust score = (written updates x 2) + response speed'},html:e=>D(e,'card flat center',`<div class="mono fs16" style="letter-spacing:.02em">${e.text||'y = mx + c'}</div><p class="tiny mt12">Equation 1. A worked example of the scoring model.</p>`)};
REG.readingList={cat:'Academic',tag:'div',ic:'RDL',lb:'Reading list',d:{w:700,h:'auto',text:'Week 1, Brown, Trust at a distance|Week 2, Chen, Writing as coordination|Week 3, Okafor, The quiet team'},html:e=>D(e,'card flat',`<div class="up muted mb12">Reading schedule</div><div class="col gap8">${split(e,'Week 1, Brown, Trust at a distance|Week 2, Chen, Writing as coordination').map(r=>{const p=r.split(',');return `<div class="row between" style="border-bottom:1px solid var(--wf-line);padding-bottom:7px"><span class="mono tiny">${(p[0]||'').trim()}</span><span class="fs12" style="text-align:right">${p.slice(1).join(',').trim()}</span></div>`}).join('')}</div>`)};
REG.figureNote={cat:'Academic',tag:'div',ic:'FGN',lb:'Figure note',d:{w:620,h:'auto',text:'Figure 1. Trust scores by team size. Data collected in March 2026.'},html:e=>D(e,'note ok',`<span class="ni">F</span><span class="fs12">${e.text||''}</span>`)};
REG.wordCount={cat:'Academic',tag:'div',ic:'WCT',lb:'Word count',d:{w:320,h:'auto',text:'2,418 words|Excluding references and appendices'},html:e=>{const l=(e.text||'2,418 words|Excluding references.').split(/\n|\|/);return D(e,'card',`<div class="row between mb8"><span class="kpi-l">Word count</span><span class="badge ok">In range</span></div><div class="kpi" style="font-size:30px">${l[0]||''}</div><p class="tiny" style="margin-top:5px">${l[1]||''}</p>`)}};
REG.assignmentBrief={cat:'Academic',tag:'div',ic:'BRF',lb:'Assignment brief',d:{w:720,h:'auto',text:'Assignment brief\nWrite a 2,500 word report on a workplace issue. Use at least eight sources and include one primary research method.|Due 14 May|Weight 60 percent'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="up muted mb8">${l[0]||'Assignment brief'}</div><p class="fs13" style="line-height:1.75">${l[1]||''}</p><div class="row wrap gap8 mt12">${l.slice(2).filter(Boolean).map(t=>`<span class="tag">${t.trim()}</span>`).join('')}</div>`)}};
REG.lectureRecap={cat:'Academic',tag:'div',ic:'LCR',lb:'Lecture recap',d:{w:680,h:'auto',text:'Lecture recap\nThree claims about team communication|Written updates reduce ambiguity|Predictable rhythms build trust|Silence is read as distance'},html:e=>{const l=lines(e, '');return D(e,'card flat',`<div class="up muted mb8">${l[0]}</div><ol class="num mt12">${l.slice(1).map(t=>`<li>${t}</li>`).join('')}</ol>`)}};
REG.researchQuestion={cat:'Academic',tag:'div',ic:'RSQ',lb:'Research question',d:{w:700,h:'auto',text:'How do distributed product teams build trust when they rarely meet in person?'},html:e=>D(e,'',`<div style="border-left:3px solid var(--wf-ac);padding:4px 0 4px 18px"><div class="up muted mb8">Research question</div><p style="font-family:var(--wf-head);font-size:24px;line-height:1.45">${e.text||''}</p></div>`)};
REG.ethicsNote={cat:'Academic',tag:'div',ic:'ETH',lb:'Ethics note',d:{w:680,h:'auto',text:'Ethics\nParticipants gave informed consent. Names and organisations were removed before analysis.'},html:e=>{const l=lines(e, 'Ethics\nConsent was obtained.');return D(e,'note warn',`<span class="ni">i</span><div><b class="fs13">${l[0]}</b><p class="fs12" style="margin-top:4px;line-height:1.7">${l.slice(1).join(' ')}</p></div>`)}};
REG.glossary={cat:'Academic',tag:'div',ic:'GLS',lb:'Glossary',d:{w:680,h:'auto',text:'Asynchronous, communication that does not require both people to be present|Codified, written down in a form others can reuse|Triangulation, checking a finding with more than one method'},html:e=>D(e,'card flat',`<div class="up muted mb12">Glossary</div><div class="col gap8">${lines(e, '').filter(Boolean).map(r=>{const p=r.split(',');return `<div style="border-bottom:1px solid var(--wf-line);padding-bottom:8px"><b class="fs12">${(p[0]||'').trim()}</b><p class="tiny" style="margin-top:3px;line-height:1.6">${p.slice(1).join(',').trim()}</p></div>`}).join('')}</div>`)};
REG.submissionBox={cat:'Academic',tag:'div',ic:'SUB',lb:'Submission details',d:{w:520,h:'auto',text:'Submission details\nModule, MED 402|Student, 24001842|Tutor, Dr A Brown|Submitted, 12 May 2026'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="up muted mb12">${l[0]||'Submission details'}</div><div class="col gap8">${l.slice(1).filter(Boolean).map(t=>`<div class="row between" style="border-bottom:1px solid var(--wf-line);padding-bottom:6px"><span class="tiny">${t.split(',')[0]}</span><span class="fs12 w600">${t.split(',').slice(1).join(',')}</span></div>`).join('')}</div>`)}};

/* Sections */
REG.heroEditorial={cat:'Sections',tag:'section',ic:'HRE',lb:'Editorial hero',d:{w:1180,h:'auto',text:'The long work of making things well\nNotes on design, engineering and the details that survive a deadline.'},html:e=>{const l=lines(e, '');return D(e,'',`<div style="padding:64px 48px 34px;border-bottom:1px solid var(--wf-line)"><div class="crumb mb16"><a href="#">Journal</a><span>/</span><a href="#">Craft</a></div><div class="split" style="grid-template-columns:1.35fr .65fr;align-items:end"><div><h1 style="font-size:58px;line-height:1.02;letter-spacing:-.04em;margin-bottom:16px">${l[0]||''}</h1><p class="lead" style="max-width:560px">${l[1]||''}</p></div><div class="tiny" style="text-align:right">Issue 14<br>March 2026</div></div></div>`)}};
REG.heroImage={cat:'Sections',tag:'section',ic:'HRI',lb:'Image hero',d:{w:1180,h:'auto',text:'Field notes from the coast\nA week of looking closely.',src:'https://picsum.photos/seed/editorialHero/1600/900'},html:e=>{const l=lines(e, '');return D(e,'',`<div style="position:relative;min-height:430px;border-radius:var(--wf-r);overflow:hidden;display:flex;align-items:flex-end"><img src="${e.src||'https://picsum.photos/seed/editorialHero/1600/900'}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.62"><div style="position:relative;padding:38px;color:#fff;background:linear-gradient(0deg,rgba(16,19,24,.78),rgba(16,19,24,0));width:100%"><div class="eyebrow" style="color:#dfe6ff">Photo essay</div><h2 style="font-size:40px;color:#fff;margin:8px 0 6px">${l[0]||''}</h2><p style="font-size:14px;opacity:.85">${l[1]||''}</p></div></div>`)}};
REG.bentoGrid={cat:'Sections',tag:'div',ic:'BNT',lb:'Bento grid',d:{w:1080,h:'auto',text:'A workspace that fits your team|One canvas|Live comments|Shared libraries|Version history|Export anytime'},html:e=>D(e,'',`<div style="display:grid;grid-template-columns:1.4fr 1fr;grid-template-rows:auto auto;gap:12px">${split(e,'A workspace that fits your team|One canvas|Live comments|Shared libraries|Version history|Export anytime').map((t,i)=>`<div class="tile" style="${i===0?'grid-row:span 2;padding:26px;display:flex;flex-direction:column;justify-content:space-between;background:var(--wf-tint);border-color:transparent':''}"><div class="up muted mb8">0${i+1}</div><h4 style="font-size:${i===0?'24px':'15px'};line-height:1.3">${t.trim()}</h4>${i===0?'<p class="muted fs13 mt12">A flexible grid for the ideas that need more room than a three column feature row.</p>':''}</div>`).join('')}</div>`)};
REG.processSection={cat:'Sections',tag:'section',ic:'PRC',lb:'Process section',d:{w:1000,h:'auto',text:'Listen first|Sketch in the open|Build the smallest thing|Measure and refine'},html:e=>{const p=split(e,'Listen first|Sketch in the open|Build the smallest thing|Measure and refine');return S(e,'',`<div style="padding:54px 36px"><div class="narrow center mb16"><div class="eyebrow mb8">How we work</div><h2 style="font-size:32px">A process you can follow</h2></div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">${p.map((t,i)=>`<div style="border-top:2px solid var(--wf-ink);padding-top:12px"><div class="mono tiny mb8">STEP 0${i+1}</div><h4 style="font-size:15px;margin-bottom:5px">${t.trim()}</h4><p class="muted fs12" style="line-height:1.6">A short description of this part of the work.</p></div>`).join('')}</div></div>`)}};
REG.featureRows={cat:'Sections',tag:'section',ic:'FTR',lb:'Feature rows',d:{w:1100,h:'auto',text:'Write once, publish everywhere|Keep the detail in one place and let every page reuse it.|Images that behave|Every image carries a caption, a size and a real alternative text.',src:'https://picsum.photos/seed/rows42/900/620'},html:e=>{const l=lines(e, '');return D(e,'',`<div class="col gap24" style="padding:10px 0">${[0,1].map(i=>`<div style="display:grid;grid-template-columns:1fr 1fr;gap:30px;align-items:center;${i%2?'direction:rtl':''}"><div style="direction:ltr"><div class="eyebrow mb8">0${i+1}</div><h3 style="font-size:28px;margin-bottom:8px">${(l[i*2]||'').trim()}</h3><p class="muted fs14" style="line-height:1.75">${(l[i*2+1]||'').trim()}</p></div><div class="media" style="direction:ltr;aspect-ratio:4/3"><img src="${e.src||'https://picsum.photos/seed/rows42/900/620'}" alt=""></div></div>`).join('')}</div>`)}};
REG.statsBanner={cat:'Sections',tag:'section',ic:'STB',lb:'Stats banner',d:{w:1180,h:'auto',text:'18,400|Pages exported|12|Years of craft|4.9|Average rating',bg:'#101318',col:'#ffffff'},html:e=>{const p=split(e,'18,400|Pages exported|12|Years of craft|4.9|Average rating');const rows=[];for(let i=0;i<p.length;i+=2)rows.push([p[i],p[i+1]]);return S(e,'',`<div style="padding:44px 36px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap">${rows.map(r=>`<div><div style="font-family:var(--wf-head);font-size:38px;font-weight:800;color:#fff;letter-spacing:-.03em">${(r[0]||'').trim()}</div><div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#98a3b6;font-weight:700;margin-top:4px">${(r[1]||'').trim()}</div></div>`).join('')}</div>`)}};
REG.sectionIntro={cat:'Sections',tag:'section',ic:'SIN',lb:'Section intro',d:{w:820,h:'auto',text:'Built for the long run\nEvery page here is a set of decisions you can revisit. Nothing is baked in, and nothing leaves this device without your say.'},html:e=>{const l=lines(e, '');return D(e,'center',`<div class="up muted mb8">Our approach</div><h2 style="font-size:34px;margin-bottom:10px;max-width:680px;margin-left:auto;margin-right:auto">${l[0]||''}</h2><p class="lead" style="max-width:620px;margin:0 auto">${l[1]||''}</p>`)}};
REG.quoteSection={cat:'Sections',tag:'section',ic:'QTS',lb:'Quote section',d:{w:1000,h:'auto',text:'The details are not the details. They make the design.|Charles Eames',bg:'#f8f9fb'},html:e=>{const l=lines(e, '');return S(e,'',`<div style="padding:60px 40px;text-align:center"><div style="font-size:36px;color:var(--wf-ac);font-family:Georgia;line-height:1">&ldquo;</div><p style="font-family:var(--wf-head);font-size:30px;line-height:1.45;letter-spacing:-.02em;max-width:760px;margin:6px auto 14px">${l[0]||''}</p><div class="up muted">${l[1]||''}</div></div>`)}};
REG.comparisonSection={cat:'Sections',tag:'section',ic:'CMP',lb:'Comparison section',d:{w:900,h:'auto',text:'The old way|Scattered files, unclear ownership, slow approvals.|The quiet way|One project, clear layers, a single export.'},html:e=>{const p=split(e,'The old way|Scattered files.|The quiet way|One project.');return D(e,'g2',`<div class="tile" style="border-color:#f0d6d6;background:#fdf7f7"><div class="badge bad mb8">${(p[0]||'').trim()}</div><p class="fs13" style="line-height:1.7">${(p[1]||'').trim()}</p></div><div class="tile" style="border-color:#cfe8dc;background:#f6fbf8"><div class="badge ok mb8">${(p[2]||'').trim()}</div><p class="fs13" style="line-height:1.7">${(p[3]||'').trim()}</p></div>`)}};
REG.teamSection={cat:'Sections',tag:'section',ic:'TMS',lb:'Team section',d:{w:1100,h:'auto',text:'The people behind the work|Small, senior and close to the details.'},html:e=>{const l=lines(e, '');return D(e,'',`<div style="padding:12px 0"><div class="row between wrap mb16"><h2 style="font-size:28px">${l[0]||''}</h2><p class="muted fs13" style="max-width:340px">${l[1]||''}</p></div><div class="g4">${['Mara Ellis, Founder','Jonah Reed, Engineering','Iris Chan, Design','Theo Park, Research'].map((t,i)=>{const q=t.split(',');return `<div><div class="media mb8" style="aspect-ratio:4/5"><img src="https://picsum.photos/seed/team${i+12}/500/620" alt=""></div><p class="w600 fs13">${q[0]}</p><p class="tiny">${q[1]||''}</p></div>`}).join('')}</div></div>`)}};
REG.careerSection={cat:'Sections',tag:'section',ic:'CAR',lb:'Careers section',d:{w:1000,h:'auto',text:'Open roles|We hire slowly and keep teams small.|Senior product designer|Design, remote|Front end engineer|Engineering, remote|Producer|Operations, London'},html:e=>{const l=lines(e,'');const title=l.shift()||'Open roles';const intro=l.shift()||'';return D(e,'',`<div style="padding:12px 0"><h2 style="font-size:28px">${title}</h2><p class="muted fs13 mb16">${intro}</p><div class="col gap8">${pairsOf(l.filter(Boolean)).map(p=>`<div class="card flat row between wrap gap8"><div><b class="fs13">${(p[0]||'').trim()}</b><p class="tiny" style="margin-top:2px">${(p[1]||'').trim()}</p></div><span class="btn ghost sm">View role</span></div>`).join('')}</div></div>`)}};
REG.metricBand={cat:'Sections',tag:'div',ic:'MTB',lb:'Metric band',d:{w:1000,h:'auto',text:'98%|Client retention|2.4x|Average return|18 hours|Saved each week'},html:e=>{const p=split(e,'98%|Client retention|2.4x|Average return|18 hours|Saved each week');const rows=[];for(let i=0;i<p.length;i+=2)rows.push([p[i],p[i+1]]);return D(e,'',`<div style="display:grid;grid-template-columns:repeat(${rows.length},1fr);gap:0;border-top:1px solid var(--wf-line);border-bottom:1px solid var(--wf-line)">${rows.map((r,i)=>`<div style="padding:22px 18px;${i<rows.length-1?'border-right:1px solid var(--wf-line)':''}"><div class="kpi" style="font-size:30px">${(r[0]||'').trim()}</div><div class="tiny" style="margin-top:4px">${(r[1]||'').trim()}</div></div>`).join('')}</div>`)}};
REG.faqTwoCol={cat:'Sections',tag:'section',ic:'FQ2',lb:'FAQ, two columns',d:{w:1000,h:'auto',text:'Common questions|A few things people ask before they start.|Can I export everything|Yes, as HTML, ZIP or a project file.|Is there a subscription|No. There is no account and no billing.|Can I use my own fonts|Yes, through custom CSS and the font family control.'},html:e=>{const l=lines(e,'');return D(e,'split',`<div class="pad" style="padding:26px;background:var(--wf-tint)"><div class="eyebrow mb8">Support</div><h2 style="font-size:28px;margin-bottom:8px">${l.shift()||''}</h2><p class="muted fs13">${l.shift()||''}</p><div class="note mt20"><span class="ni">i</span><span>Still unsure? Add a contact block with a real address.</span></div></div><div class="pad" style="padding:26px">${pairsOf(l).map(q=>`<details class="acc"><summary>${(q[0]||'').trim()}</summary><p>${(q[1]||'').trim()}</p></details>`).join('')}</div>`)}};
REG.splitCTA={cat:'Sections',tag:'section',ic:'SCT',lb:'Split call to action',d:{w:1000,h:'auto',text:'Ready to build the real thing|Start with a template or a blank page. Export when it is right.|Browse templates'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="row between wrap gap20"><div><h3 style="font-size:24px;margin-bottom:6px">${l[0]||''}</h3><p class="muted fs13">${l[1]||''}</p></div><a class="btn" href="#">${l[2]||'Get started'}</a></div>`)}};
REG.newsletterSignup={cat:'Sections',tag:'section',ic:'NLS',lb:'Newsletter signup',d:{w:1180,h:'auto',text:'A letter about building for the web\nOne considered note each month, no noise and no tracking.',bg:'#101318',col:'#ffffff'},html:e=>{const l=lines(e, '');return S(e,'',`<div style="padding:52px 40px;display:grid;grid-template-columns:1.2fr .8fr;gap:30px;align-items:center"><div><h2 style="font-size:30px;color:#fff;margin-bottom:8px">${l[0]||''}</h2><p style="font-size:13px;color:#b9c2d1">${l[1]||''}</p></div><div class="row gap8"><input class="input" type="email" placeholder="you@example.com"><span class="btn">Join</span></div></div>`)}};
REG.blogHero={cat:'Blog',tag:'section',ic:'BLH',lb:'Blog lead story',d:{w:1100,h:'auto',text:'The quiet craft of page speed\nSpeed is a design decision, made in type, images and the honesty of the layout.|Engineering|8 minute read'},html:e=>{const l=lines(e, '');return D(e,'split',`<div class="media" style="min-height:300px"><img src="https://picsum.photos/seed/leadStory/1100/760" alt="" style="height:100%"></div><div class="pad" style="padding:30px;display:flex;flex-direction:column;justify-content:center"><div class="row gap8 mb8"><span class="badge">${l[2]||'Engineering'}</span><span class="tiny">${l[3]||'8 minute read'}</span></div><h2 style="font-size:32px;line-height:1.15;margin-bottom:10px">${l[0]||''}</h2><p class="muted fs14" style="line-height:1.7">${l[1]||''}</p><a class="btn ghost sm mt16" href="#" style="width:fit-content">Read the story</a></div>`)}};
REG.blogList={cat:'Blog',tag:'div',ic:'BLS',lb:'Blog list',d:{w:820,h:'auto',text:'Designing with restraint|A note on type scales|The case for fewer tools|What a good handoff looks like'},html:e=>D(e,'',`<div class="col">${split(e,'Designing with restraint|A note on type scales|The case for fewer tools').map((t,i)=>`<div class="row between" style="padding:16px 0;border-bottom:1px solid var(--wf-line);align-items:flex-start;gap:16px"><div class="row" style="gap:14px;align-items:flex-start"><span class="mono tiny" style="padding-top:3px">0${i+1}</span><div><h3 style="font-size:18px;margin-bottom:3px">${t.trim()}</h3><p class="tiny">A short standfirst that earns the click.</p></div></div><span class="tiny" style="white-space:nowrap">6 min</span></div>`).join('')}</div>`)};
REG.blogGrid={cat:'Blog',tag:'div',ic:'BLG',lb:'Blog grid',d:{w:1100,h:'auto',text:'Designing with restraint|A note on type scales|The case for fewer tools'},html:e=>D(e,'g3',split(e,'Designing with restraint|A note on type scales|The case for fewer tools').map((t,i)=>`<article><div class="media mb8" style="aspect-ratio:4/3"><img src="https://picsum.photos/seed/post${i+81}/700/520" alt=""></div><div class="up muted mb8">Essay</div><h3 style="font-size:16px;line-height:1.35;margin-bottom:4px">${t.trim()}</h3><p class="tiny">5 minute read</p></article>`).join(''))};
REG.postMetaBar={cat:'Blog',tag:'div',ic:'PMB',lb:'Post meta bar',d:{w:720,h:'auto',text:'12 March 2026|Mara Ellis|8 minute read'},html:e=>{const p=split(e,'12 March 2026|Mara Ellis|8 minute read');return D(e,'row between wrap',`<div class="row gap8"><img class="avatar" style="width:28px;height:28px" src="https://i.pravatar.cc/64?img=47" alt=""><span class="fs12 w600">${p[1]||''}</span><span class="tiny">${p[0]||''}</span></div><span class="tiny">${p[2]||''}</span>`)}};
REG.articleBody={cat:'Blog',tag:'article',ic:'ABB',lb:'Article body',d:{w:760,h:'auto',text:'Start with one clear idea\nA page works when a reader can answer three questions in the first ten seconds. What is this, who is it for, and what should I do next?|Write the headline last\nThe headline is a promise. It is easier to make an honest one once the body exists.|Cut until it hurts\nMost drafts improve by a third when the writer removes the warm up and starts at the point.'},html:e=>{const l=lines(e, '');const blocks=[];for(let i=0;i<l.length;i+=2)blocks.push([l[i],l[i+1]||'']);return D(e,'',`<div class="col gap16">${blocks.map(b=>`<div><h2 style="font-size:22px;margin-bottom:7px">${b[0]||''}</h2><p class="fs14" style="line-height:1.85;color:var(--wf-ink2)">${b[1]||''}</p></div>`).join('')}</div>`)}};
REG.articleFooter={cat:'Blog',tag:'footer',ic:'ABF',lb:'Article footer',d:{w:760,h:'auto',text:'Design|Writing|Process|More essays'},html:e=>{const p=split(e,'Design|Writing|Process|More essays');return D(e,'',`<div style="border-top:1px solid var(--wf-line);padding-top:16px"><div class="row between wrap gap12"><div class="row wrap gap6">${p.map(t=>`<span class="tag">${t.trim()}</span>`).join('')}</div><span class="btn ghost sm">Share this essay</span></div></div>`)}};
REG.podcastCard={cat:'Blog',tag:'div',ic:'POD',lb:'Podcast episode',d:{w:620,h:'auto',text:'Episode 14, Designing for trust|A conversation about the small signals that make software feel honest.|42 minutes'},html:e=>{const l=lines(e, '');return D(e,'card row',`<div style="width:76px;height:76px;border-radius:8px;background:var(--wf-acs);color:var(--wf-ac);display:grid;place-items:center;flex-shrink:0;font-family:var(--wf-mono);font-size:11px;letter-spacing:.1em">PLAY</div><div class="flex1"><div class="tiny">${l[2]||'42 minutes'}</div><p class="w600 fs14" style="margin:3px 0 4px">${l[0]||''}</p><p class="muted fs12">${l[1]||''}</p><div class="prog-line mt12"><i style="width:24%"></i></div></div>`)}};
REG.archiveList={cat:'Blog',tag:'div',ic:'ARC',lb:'Archive list',d:{w:620,h:'auto',text:'2026|Seven essays on craft and speed|2025|Notes from a year of building|2024|The first twenty issues'},html:e=>{const l=lines(e, '');const rows=[];for(let i=0;i<l.length;i+=2)rows.push([l[i],l[i+1]||'Archive']);return D(e,'',`<div class="col">${rows.map(r=>`<div class="row between" style="padding:12px 0;border-bottom:1px solid var(--wf-line)"><span class="mono tiny">${(r[0]||'').trim()}</span><span class="fs13">${(r[1]||'').trim()}</span><span class="tiny">&rarr;</span></div>`).join('')}</div>`)}};

/* Trust */
REG.securityBadges={cat:'Trust',tag:'div',ic:'SEC',lb:'Security badges',d:{w:640,h:'auto',text:'SOC 2 Type II|ISO 27001|GDPR ready|Encrypted at rest'},html:e=>D(e,'row wrap gap8',split(e,'SOC 2 Type II|ISO 27001|GDPR ready|Encrypted at rest').map(t=>`<span class="tag"><span class="badge ok" style="padding:1px 4px;margin-right:4px">&#10003;</span>${t.trim()}</span>`).join(''))};
REG.testimonialLarge={cat:'Trust',tag:'blockquote',ic:'TSL',lb:'Large testimonial',d:{w:900,h:'auto',text:'We shipped a site that felt like us in a week.|The editor never got in the way, and the export was clean enough to hand to our developer without a conversation.'},html:e=>{const l=lines(e, '');return D(e,'',`<div style="padding:34px;border:1px solid var(--wf-line);border-radius:var(--wf-r);background:var(--wf-tint)"><div class="stars mb12" style="font-size:14px">&starf;&starf;&starf;&starf;&starf;</div><p style="font-family:var(--wf-head);font-size:28px;line-height:1.4;letter-spacing:-.02em;margin-bottom:18px">${l[0]||''}</p><p class="muted fs13 mb16" style="max-width:600px">${l[1]||''}</p><div class="row"><img class="avatar" src="https://i.pravatar.cc/80?img=32" alt=""><div><p class="w600 fs12">Mara Ellis</p><p class="tiny">Head of Design, Northwind</p></div></div></div>`)}};
REG.caseStudyCard={cat:'Trust',tag:'div',ic:'CSC',lb:'Case study card',d:{w:700,h:'auto',text:'Northwind, a calmer release process|Three tools replaced, one week to launch.|62%|Less time on updates|3x|Faster page loads'},html:e=>{const l=lines(e,'');const title=l.shift()||'';const intro=l.shift()||'';return D(e,'card',`<div class="row between mb12"><span class="badge">Case study</span><span class="tiny">2026</span></div><h3 style="font-size:22px;margin-bottom:6px">${title}</h3><p class="muted fs13 mb16">${intro}</p><div class="row gap24">${pairsOf(l.filter(Boolean)).map(p=>`<div><div class="kpi" style="font-size:28px">${(p[0]||'').trim()}</div><div class="tiny" style="margin-top:3px">${(p[1]||'').trim()}</div></div>`).join('')}</div>`)}};
REG.awardRow={cat:'Trust',tag:'div',ic:'AWD',lb:'Awards row',d:{w:900,h:'auto',text:'Site of the Day, 2026|Design Awards, shortlist|Webby, honourable mention'},html:e=>D(e,'row wrap gap16',split(e,'Site of the Day, 2026|Design Awards, shortlist|Webby, honourable mention').map(t=>`<div class="row gap8"><span style="width:26px;height:26px;border-radius:50%;border:1px solid var(--wf-line);display:grid;place-items:center;font-size:10px;color:var(--wf-ac)">&#9733;</span><span class="tiny">${t.trim()}</span></div>`).join(''))};
REG.guaranteeBand={cat:'Trust',tag:'div',ic:'GRB',lb:'Guarantee band',d:{w:900,h:'auto',text:'Thirty days to change your mind|If the export is not right for your project, write to us and we will help or refund it.'},html:e=>{const l=lines(e, '');return D(e,'note ok',`<span class="ni">&#10003;</span><div><b class="fs14">${l[0]||''}</b><p class="fs12" style="margin-top:5px;line-height:1.7">${l[1]||''}</p></div>`)}};
REG.reviewSummary={cat:'Trust',tag:'div',ic:'RWS',lb:'Review summary',d:{w:520,h:'auto',text:'4.8|Based on 148 verified reviews'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="row gap16"><div style="text-align:center"><div class="kpi" style="font-size:38px">${l[0]||'4.8'}</div><div class="stars" style="font-size:11px">&starf;&starf;&starf;&starf;&starf;</div><div class="tiny" style="margin-top:3px">${l[1]||''}</div></div><div class="flex1"><div class="col gap6">${[82,12,4,1,1].map((p,i)=>`<div class="row gap8"><span class="tiny" style="width:8px">${5-i}</span><div class="progress"><i style="width:${p}%"></i></div><span class="tiny" style="width:26px;text-align:right">${p}%</span></div>`).join('')}</div></div></div>`)}};
REG.pressLogos={cat:'Trust',tag:'div',ic:'PRS',lb:'Press mentions',d:{w:900,h:'auto',text:'The Times|Monocle|Wired|Creative Review|It is Nice That'},html:e=>D(e,'',`<p class="up muted center mb12">As seen in</p><div class="logo-strip">${split(e,'The Times|Monocle|Wired|Creative Review|It is Nice That').map(t=>`<span>${t.trim()}</span>`).join('')}</div>`)};
REG.privacyNote={cat:'Trust',tag:'div',ic:'PRV',lb:'Privacy note',d:{w:640,h:'auto',text:'Your data stays here|This site runs entirely in your browser. There is no account, no upload and no analytics script.'},html:e=>{const l=lines(e, '');return D(e,'note',`<span class="ni">i</span><div><b class="fs13">${l[0]||''}</b><p class="fs12" style="margin-top:4px;line-height:1.7">${l[1]||''}</p></div>`)}};
REG.statusPanel={cat:'Trust',tag:'div',ic:'STP',lb:'Status panel',d:{w:560,h:'auto',text:'All systems normal|Uptime, 99.99 percent|Last checked, two minutes ago'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="row between mb12"><b class="fs14">${l[0]||''}</b><span class="badge ok">Operational</span></div><div class="col gap8">${l.slice(1).filter(Boolean).map(t=>`<div class="row between" style="border-bottom:1px solid var(--wf-line);padding-bottom:7px"><span class="tiny">${t.split(',')[0]}</span><span class="mono tiny">${t.split(',').slice(1).join(',')}</span></div>`).join('')}</div>`)}};

/* Commerce, second set */
REG.collectionHeader={cat:'Commerce',tag:'section',ic:'CLH',lb:'Collection header',d:{w:1100,h:'auto',text:'New season|Quiet pieces in undyed cotton and washed linen, made to be repaired.',src:'https://picsum.photos/seed/collection22/1200/600'},html:e=>{const l=lines(e, '');return D(e,'split',`<div class="pad" style="padding:40px;display:flex;flex-direction:column;justify-content:center;background:var(--wf-tint)"><div class="eyebrow mb8">Collection</div><h2 style="font-size:36px;margin-bottom:8px">${l[0]||''}</h2><p class="muted fs14">${l[1]||''}</p></div><div class="media" style="border-radius:0"><img src="${e.src||'https://picsum.photos/seed/collection22/1200/600'}" alt=""></div>`)}};
REG.productGallery={cat:'Commerce',tag:'div',ic:'PGL',lb:'Product gallery',d:{w:900,h:'auto',src:'https://picsum.photos/seed/bagDetail/1000/1000'},html:e=>D(e,'',`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="media" style="aspect-ratio:1;grid-column:span 2"><img src="${e.src||'https://picsum.photos/seed/bagDetail/1000/1000'}" alt=""></div>${[1,2,3,4].map(i=>`<div class="media" style="aspect-ratio:1"><img src="https://picsum.photos/seed/bagSide${i}/600/600" alt=""></div>`).join('')}</div>`)};
REG.stickyBuyBar={cat:'Commerce',tag:'div',ic:'SBB',lb:'Buy bar',d:{w:900,h:'auto',text:'Everyday Backpack|$148|Add to cart'},html:e=>{const p=split(e,'Everyday Backpack|$148|Add to cart');return D(e,'card row between wrap gap12',`<div class="row gap10"><div style="width:42px;height:42px;border-radius:6px;overflow:hidden;background:var(--wf-tint)"><img src="https://picsum.photos/seed/bagBar/120/120" alt="" style="width:100%;height:100%;object-fit:cover"></div><div><b class="fs13">${p[0]||''}</b><p class="tiny">${p[1]||''}</p></div></div><span class="btn sm">${p[2]||''}</span>`)}};
REG.cartTable={cat:'Commerce',tag:'div',ic:'CRT',lb:'Cart table',d:{w:760,h:'auto'},html:e=>D(e,'table-wrap',`<table><thead><tr><th>Item</th><th>Detail</th><th>Qty</th><th>Price</th></tr></thead><tbody><tr><td class="w600">Canvas tote</td><td>Natural</td><td>1</td><td>$38</td></tr><tr><td class="w600">Wool cap</td><td>Charcoal</td><td>2</td><td>$64</td></tr><tr><td class="w600">Field notebook</td><td>Set of three</td><td>1</td><td>$18</td></tr><tr><td class="w600">Shipping</td><td>Standard</td><td></td><td>Free</td></tr><tr><td class="w600">Total</td><td></td><td></td><td class="w600">$120</td></tr></tbody></table>`)};
REG.lookbookHero={cat:'Commerce',tag:'section',ic:'LKB',lb:'Lookbook hero',d:{w:1180,h:'auto',text:'Spring, quietly|Nine pieces in undyed cotton and washed linen.',src:'https://picsum.photos/seed/lookbook55/1600/900'},html:e=>{const l=lines(e, '');return D(e,'',`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="cover" style="min-height:430px"><img src="${e.src||'https://picsum.photos/seed/lookbook55/1600/900'}" alt=""><div class="in"><div class="eyebrow" style="color:#dfe6ff">Lookbook</div><h3 style="font-size:34px">${l[0]||''}</h3><p>${l[1]||''}</p></div></div><div class="col gap10"><div class="media" style="flex:1"><img src="https://picsum.photos/seed/look2/800/900" alt="" style="height:100%"></div><div class="media" style="flex:1"><img src="https://picsum.photos/seed/look3/800/900" alt="" style="height:100%"></div></div></div>`)}};

/* Navigation and footers */
REG.navbarCenter={cat:'Components',tag:'nav',ic:'NVC',lb:'Navbar centred',d:{w:1180,h:'auto',text:'Aster|Work|Studio|Journal|Contact'},html:e=>{const p=split(e,'Aster|Work|Studio|Journal|Contact');return D(e,'',`<div style="display:flex;align-items:center;justify-content:space-between;padding:18px 30px;border-bottom:1px solid var(--wf-line)"><span class="brand" style="font-family:var(--wf-head);font-weight:800;font-size:17px">${p[0]}</span><div class="row gap24">${p.slice(1).map(t=>`<a href="#" style="font-size:12.5px;color:var(--wf-ink2);text-decoration:none">${t.trim()}</a>`).join('')}</div><span class="btn ghost sm">Enquire</span></div>`)}};
REG.navbarMinimal={cat:'Components',tag:'nav',ic:'NVM',lb:'Navbar minimal',d:{w:1180,h:'auto',text:'Field|Shop'},html:e=>{const p=split(e,'Field|Shop');return D(e,'',`<div style="display:flex;align-items:center;justify-content:space-between;padding:20px 32px"><span class="brand" style="font-family:var(--wf-head);font-weight:800;font-size:19px">${p[0]}</span><div class="row gap18"><a href="#" style="font-size:12.5px;color:var(--wf-ink2)">${p[1]||'Shop'}</a><span class="tag">Cart, 2</span></div></div>`)}};
REG.footerColumns={cat:'Components',tag:'footer',ic:'FTC',lb:'Footer with columns',d:{w:1180,h:'auto',text:'Aster Studio|Studio|About the team|Process|Journal|Work|Selected projects|Archive|Contact|hello@aster.studio'},html:e=>{const p=split(e,'Aster Studio|Studio|About the team|Process|Journal|Work|Selected projects|Archive|Contact|hello@aster.studio');return D(e,'',`<div style="padding:38px 32px;border-top:1px solid var(--wf-line);background:var(--wf-tint)"><div class="row between wrap" style="align-items:flex-start;gap:26px"><div style="max-width:260px"><div style="font-family:var(--wf-head);font-weight:800;font-size:18px">${p[0]||''}</div><p class="tiny mt12">Independent design practice for people who care about the details.</p></div><div class="col gap6"><div class="up muted mb8">Studio</div>${p.slice(2,5).map(t=>`<a href="#" class="fs12" style="color:var(--wf-ink2);text-decoration:none">${t.trim()}</a>`).join('')}</div><div class="col gap6"><div class="up muted mb8">Work</div>${p.slice(6,9).map(t=>`<a href="#" class="fs12" style="color:var(--wf-ink2);text-decoration:none">${t.trim()}</a>`).join('')}</div><div class="col gap6"><div class="up muted mb8">Contact</div><span class="fs12">${p[9]||''}</span></div></div><div class="row between tiny" style="border-top:1px solid var(--wf-line);margin-top:26px;padding-top:12px"><span>2026 Aster Studio. All rights reserved.</span><span>Privacy, terms, accessibility</span></div></div>`)}};
REG.footerMinimal={cat:'Components',tag:'footer',ic:'FTM',lb:'Footer minimal',d:{w:1180,h:'auto',text:'Aster Studio 2026|Privacy|Contact'},html:e=>{const p=split(e,'Aster Studio 2026|Privacy|Contact');return D(e,'footer',`<span>${p[0]||''}</span><div class="links">${p.slice(1).map(t=>`<a href="#">${t.trim()}</a>`).join('')}</div>`)}};

/* Hero variants */
REG.heroProduct={cat:'Sections',tag:'section',ic:'HRP',lb:'Product hero',d:{w:1180,h:'auto',text:'The everyday pack|Waxed canvas, brass hardware and a padded sleeve. Built to be repaired.|$148',src:'https://picsum.photos/seed/productHero/1200/1000'},html:e=>{const l=lines(e, '');return D(e,'split',`<div class="pad" style="padding:58px 44px;display:flex;flex-direction:column;justify-content:center;background:var(--wf-tint)"><div class="eyebrow mb8">Field collection</div><h1 style="font-size:48px;line-height:1.05;margin-bottom:12px">${l[0]||''}</h1><p class="lead" style="margin-bottom:18px">${l[1]||''}</p><div class="row gap12 mb16"><span class="price">${l[2]||'$148'}</span><span class="tag">Free shipping</span></div><div class="row gap8"><a class="btn" href="#">Add to cart</a><a class="btn ghost" href="#">View details</a></div></div><div class="media" style="border-radius:0"><img src="${e.src||'https://picsum.photos/seed/productHero/1200/1000'}" alt=""></div>`)}};
REG.heroMinimal={cat:'Sections',tag:'section',ic:'HRM',lb:'Minimal hero',d:{w:1000,h:'auto',text:'A quieter kind of software.|Small tools for people who would rather be making the thing.',bg:'#ffffff'},html:e=>{const l=lines(e, '');return S(e,'',`<div style="padding:88px 40px 70px"><div class="row between wrap" style="align-items:flex-end;gap:30px"><h1 style="font-size:62px;line-height:1.02;letter-spacing:-.045em;max-width:760px">${l[0]||''}</h1><div style="max-width:300px"><p class="muted fs14" style="line-height:1.7;margin-bottom:12px">${l[1]||''}</p><a href="#" style="font-size:12.5px;font-weight:700">Read the notes &rarr;</a></div></div></div>`)}};

/* Data extras */
REG.areaChart={cat:'Data',tag:'div',ic:'ARC',lb:'Area chart',d:{w:560,h:'auto',text:'Weekly active teams'},html:e=>{const gid='wg-'+String(e.id||'e0').replace(/[^A-Za-z0-9_-]/g,'');return D(e,'card',`<div class="row between mb8"><h4 style="font-size:14px">${e.text||'Weekly active teams'}</h4><span class="badge ok">+14%</span></div><svg viewBox="0 0 420 150" style="width:100%;height:auto;display:block"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--wf-ac)" stop-opacity=".28"/><stop offset="100%" stop-color="var(--wf-ac)" stop-opacity="0"/></linearGradient></defs><g stroke="#eef1f5"><line x1="0" y1="36" x2="420" y2="36"/><line x1="0" y1="78" x2="420" y2="78"/><line x1="0" y1="120" x2="420" y2="120"/></g><polygon fill="url(#${gid})" points="0,120 42,104 84,110 126,82 168,90 210,62 252,72 294,44 336,52 378,30 420,38 420,150 0,150"/><polyline fill="none" stroke="var(--wf-ac)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="0,120 42,104 84,110 126,82 168,90 210,62 252,72 294,44 336,52 378,30 420,38"/></svg><div class="row between tiny mt8"><span>Week 1</span><span>Week 6</span><span>Week 11</span></div>`);}};
REG.funnelChart={cat:'Data',tag:'div',ic:'FNL',lb:'Funnel chart',d:{w:480,h:'auto',text:'Visits|Signups|Active|Paid'},html:e=>D(e,'card',`<h4 style="font-size:14px;margin-bottom:12px">Conversion funnel</h4><div class="col gap8">${split(e,'Visits|Signups|Active|Paid').map((t,i)=>{const w=[100,64,38,21][i]||20;return `<div><div class="row between mb8" style="font-size:11px"><span>${t.trim()}</span><span class="mono">${w}%</span></div><div style="height:9px;border-radius:4px;background:var(--wf-ac);width:${w}%;opacity:${1-i*.16}"></div></div>`}).join('')}</div>`)};
REG.tableCompact={cat:'Data',tag:'div',ic:'TBC',lb:'Compact table',d:{w:560,h:'auto'},html:e=>D(e,'table-wrap',`<table><thead><tr><th>Source</th><th>Sessions</th><th>Rate</th></tr></thead><tbody><tr><td>Organic</td><td>4,280</td><td>4.2%</td></tr><tr><td>Direct</td><td>2,140</td><td>3.8%</td></tr><tr><td>Social</td><td>1,860</td><td>2.1%</td></tr><tr><td>Email</td><td>940</td><td>6.4%</td></tr></tbody></table>`)};

/* Forms, second set */
REG.contactSplit={cat:'Forms',tag:'section',ic:'CTS',lb:'Contact split',d:{w:1000,h:'auto',text:'Tell us about the project|We reply within one working day.|hello@aster.studio|+44 20 7946 0134|London, United Kingdom'},html:e=>{const l=lines(e, '');return D(e,'split',`<div class="pad" style="padding:34px;background:var(--wf-tint)"><div class="eyebrow mb8">Contact</div><h2 style="font-size:30px;margin-bottom:8px">${l[0]||''}</h2><p class="muted fs13 mb16">${l[1]||''}</p><div class="col gap8 fs13"><span>${l[2]||''}</span><span>${l[3]||''}</span><span class="muted">${l[4]||''}</span></div><div class="note mt20"><span class="ni">i</span><span>This form is visual. Connect it to your own form service before publishing.</span></div></div><div class="pad" style="padding:34px"><label class="label">Name</label><input class="input" type="text" placeholder="Your name" style="margin-bottom:12px"><label class="label">Email</label><input class="input" type="email" placeholder="you@example.com" style="margin-bottom:12px"><label class="label">Budget</label><select class="select" style="margin-bottom:12px"><option>Under 5,000</option><option>5,000 to 15,000</option><option>Over 15,000</option></select><label class="label">Project detail</label><textarea class="textarea" placeholder="What are you making?"></textarea><button class="btn wide mt12" type="button">Send enquiry</button></div>`)}};
REG.applicationForm={cat:'Forms',tag:'form',ic:'APF',lb:'Application form',d:{w:640,h:'auto',text:'Apply for this role|Senior product designer'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="row between mb16"><div><h3 style="font-size:20px">${l[0]||''}</h3><p class="tiny" style="margin-top:3px">${l[1]||''}</p></div><span class="badge">Remote</span></div><div class="g2"><div><label class="label">Full name</label><input class="input" type="text" placeholder="Your name"></div><div><label class="label">Email</label><input class="input" type="email" placeholder="you@example.com"></div></div><div class="mt12"><label class="label">Portfolio</label><input class="input" placeholder="https://"></div><div class="mt12"><label class="label">Why this role</label><textarea class="textarea" placeholder="A short note"></textarea></div><div class="mt12"><label class="label">CV</label><div class="dashed"><p class="fs12">Drop a PDF here or browse</p></div></div><button class="btn wide mt12" type="button">Send application</button>`)}};
REG.surveyForm={cat:'Forms',tag:'form',ic:'SVY',lb:'Survey form',d:{w:560,h:'auto',text:'How was the workshop'},html:e=>D(e,'card',`<h3 style="font-size:19px;margin-bottom:4px">${e.text||''}</h3><p class="muted fs12 mb16">Four questions, about two minutes.</p><div class="col gap12">${['The content was useful','The pace was right','I would recommend it','I can apply this at work'].map((q,i)=>`<div><p class="fs12 w600 mb8">${i+1}. ${q}</p><div class="row gap6">${[1,2,3,4,5].map(n=>`<span class="tag" style="${n===4?'background:var(--wf-ac);color:#fff;border-color:var(--wf-ac)':''}">${n}</span>`).join('')}</div></div>`).join('')}</div><textarea class="textarea mt12" placeholder="Anything else"></textarea><button class="btn mt12" type="button">Send answers</button>`)};

/* Interactive extras */
REG.tabsVertical={cat:'Interactive',tag:'div',ic:'TBV',lb:'Vertical tabs',d:{w:760,h:'auto',text:'Overview|Feature detail|Pricing|Support'},html:e=>{const p=split(e,'Overview|Feature detail|Pricing|Support');return D(e,'',`<div style="display:grid;grid-template-columns:190px 1fr;border:1px solid var(--wf-line);border-radius:var(--wf-r);overflow:hidden;background:#fff"><div style="background:var(--wf-tint);padding:10px">${p.map((t,i)=>`<div style="padding:8px 10px;border-radius:5px;font-size:12px;${i===0?'background:#fff;font-weight:600;box-shadow:0 1px 2px rgba(16,24,40,.05)':'color:var(--wf-mu)'}">${t.trim()}</div>`).join('')}</div><div class="pad" style="padding:22px"><h3 style="font-size:20px;margin-bottom:7px">${p[0]||''}</h3><p class="muted fs13" style="line-height:1.7">Tab content lives here. Duplicate this block and change the labels to build a full settings page or documentation view.</p></div></div>`)}};
REG.carousel={cat:'Interactive',tag:'div',ic:'CRS',lb:'Carousel',d:{w:900,h:'auto',text:'Slide one|Slide two|Slide three',src:'https://picsum.photos/seed/slideOne/1200/700'},html:e=>{const p=split(e,'Slide one|Slide two|Slide three');return D(e,'',`<div><div class="media" style="aspect-ratio:16/9;position:relative"><img src="${e.src||'https://picsum.photos/seed/slideOne/1200/700'}" alt=""><div style="position:absolute;left:0;right:0;bottom:0;padding:24px;background:linear-gradient(0deg,rgba(16,19,24,.7),transparent);color:#fff"><h3 style="font-size:24px;color:#fff">${p[0]||''}</h3><p style="font-size:12px;opacity:.82">A short caption for this slide.</p></div></div><div class="row" style="justify-content:center;gap:6px;margin-top:10px">${p.map((t,i)=>`<span style="width:${i===0?'18px':'6px'};height:6px;border-radius:3px;background:${i===0?'var(--wf-ac)':'var(--wf-line2)'}"></span>`).join('')}</div></div>`)}};
REG.detailsGrid={cat:'Interactive',tag:'div',ic:'DTG',lb:'Detail cards',d:{w:1000,h:'auto',text:'Measurements|320 by 210 by 12 millimetres|Material|Anodised aluminium|Weight|680 grams|Warranty|Three years'},html:e=>{const l=lines(e, '');const rows=[];for(let i=0;i<l.length;i+=2)rows.push([l[i],l[i+1]]);return D(e,'g2',rows.map(r=>`<div class="tile"><div class="up muted mb8">${(r[0]||'').trim()}</div><p class="fs14">${(r[1]||'').trim()}</p></div>`).join(''))}};
REG.logoMarquee={cat:'Sections',tag:'div',ic:'LGM',lb:'Logo marquee',d:{w:1100,h:'auto',text:'Northwind|Acme|Lumen|Orbit|Vector|Helio|Aster|Field'},html:e=>D(e,'',`<div style="padding:24px 0;border-top:1px solid var(--wf-line);border-bottom:1px solid var(--wf-line);overflow:hidden"><div class="logo-strip" style="opacity:.55">${split(e,'Northwind|Acme|Lumen|Orbit|Vector|Helio|Aster|Field').map(t=>`<span>${t.trim()}</span>`).join('')}</div></div>`)};
REG.trustStrip={cat:'Trust',tag:'div',ic:'TRS',lb:'Trust strip',d:{w:900,h:'auto',text:'No account needed|Everything is local|Export any time'},html:e=>D(e,'',`<div class="row between wrap" style="padding:16px 0;border-top:1px solid var(--wf-line);border-bottom:1px solid var(--wf-line)">${split(e,'No account needed|Everything is local|Export any time').map(t=>`<span class="row gap8"><span class="badge ok" style="padding:2px 5px">&#10003;</span><span class="fs12">${t.trim()}</span></span>`).join('')}</div>`)};
REG.pricingEnterprise={cat:'Components',tag:'div',ic:'PRE',lb:'Enterprise plan',d:{w:760,h:'auto',text:'Enterprise|For organisations with procurement, security reviews and a long memory.|Custom|Annual agreement|Talk to sales'},html:e=>{const l=lines(e, '');return D(e,'card',`<div class="row between wrap gap20"><div style="max-width:440px"><span class="badge">Enterprise</span><h3 style="font-size:26px;margin:10px 0 6px">${l[0]||''}</h3><p class="muted fs13" style="line-height:1.7">${l[1]||''}</p><div class="row wrap gap8 mt16">${['SSO','Audit log','Custom terms','Priority support'].map(t=>`<span class="tag">${t}</span>`).join('')}</div></div><div style="text-align:right"><div class="price">${l[2]||'Custom'}<span>${l[3]||''}</span></div><a class="btn mt12" href="#">${l[4]||'Talk to sales'}</a></div></div>`)}};

/* ============================================================
   Working interactive blocks and the exported-site runtime
   ============================================================ */

const RUNTIME_CSS = `
.wf-nav{position:relative;display:flex;align-items:center;gap:22px;padding:16px 24px;z-index:30;border-bottom:1px solid var(--wf-line)}
.wf-nav.wf-stuck{position:sticky;top:0;background:var(--wf-bg,#fff);box-shadow:0 6px 22px rgba(16,24,40,.09)}
.wf-nav .wf-brand{font-family:var(--wf-head);font-weight:800;font-size:17px;letter-spacing:-.02em;text-decoration:none;color:inherit;flex:1;min-width:0}
.wf-nav .wf-nav-links{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.wf-nav .wf-nav-links a{font-size:12.5px;font-weight:500;color:inherit;text-decoration:none;opacity:.82;white-space:nowrap}
.wf-nav .wf-nav-links a:hover{opacity:1;color:var(--wf-ac)}
.wf-nav .wf-nav-links .btn{opacity:1}
.wf-nav-toggle{display:none;width:36px;height:34px;border:1px solid var(--wf-line);border-radius:7px;background:transparent;color:inherit;align-items:center;justify-content:center;flex-direction:column;gap:4px;padding:0}
.wf-nav-toggle span{display:block;width:15px;height:1.5px;background:currentColor;border-radius:2px}
.wf-nav.wf-open .wf-nav-toggle span:nth-child(1){transform:translateY(5.5px) rotate(45deg)}
.wf-nav.wf-open .wf-nav-toggle span:nth-child(2){opacity:0}
.wf-nav.wf-open .wf-nav-toggle span:nth-child(3){transform:translateY(-5.5px) rotate(-45deg)}
.wf-tabs{display:block}
.wf-tabs .wf-tablist{display:flex;gap:2px;border-bottom:1px solid var(--wf-line);margin-bottom:16px;flex-wrap:wrap}
.wf-tabs [role="tab"]{border:0;background:none;padding:10px 12px;font:600 13px var(--wf-body);color:var(--wf-mu);border-bottom:2px solid transparent;cursor:pointer}
.wf-tabs [role="tab"][aria-selected="true"]{color:var(--wf-ac);border-bottom-color:var(--wf-ac)}
.wf-tabs [role="tab"]:focus-visible{outline:2px solid var(--wf-ac);outline-offset:2px}
.wf-tabs .wf-tab-panel{padding:2px 0}
.wf-tabs-v{display:grid;grid-template-columns:190px minmax(0,1fr);gap:0;border:1px solid var(--wf-line);border-radius:var(--wf-r);overflow:hidden;background:#fff}
.wf-tabs-v .wf-tablist{display:flex;flex-direction:column;border:0;background:var(--wf-tint);padding:10px;margin:0;gap:2px}
.wf-tabs-v [role="tab"]{text-align:left;border:0;border-radius:5px;padding:9px 10px;border-bottom:0;font-size:12px}
.wf-tabs-v [role="tab"][aria-selected="true"]{background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.06);color:var(--wf-ink)}
.wf-tabs-v .wf-tab-panel{padding:22px}
.wf-carousel{position:relative;border-radius:var(--wf-r);overflow:hidden;background:#101318}
.wf-carousel .wf-slides{position:relative;aspect-ratio:16/9;min-height:220px}
.wf-carousel .wf-slide{position:absolute;inset:0;margin:0;opacity:0;transition:opacity .35s ease;pointer-events:none}
.wf-carousel .wf-slide.wf-on{opacity:1;pointer-events:auto}
.wf-carousel .wf-slide img{width:100%;height:100%;object-fit:cover;display:block}
.wf-carousel .wf-slide figcaption{position:absolute;left:0;right:0;bottom:0;padding:26px;background:linear-gradient(0deg,rgba(16,19,24,.78),transparent);color:#fff}
.wf-carousel .wf-slide h3{font-size:24px;color:#fff;margin:0 0 4px}
.wf-carousel .wf-slide p{font-size:12px;opacity:.84}
.wf-carousel button.wf-prev,.wf-carousel button.wf-next{position:absolute;top:50%;transform:translateY(-50%);width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(16,19,24,.6);color:#fff;display:grid;place-items:center;z-index:2;font-size:17px;line-height:1}
.wf-carousel button.wf-prev{left:12px}.wf-carousel button.wf-next{right:12px}
.wf-carousel .wf-dots{display:flex;justify-content:center;gap:6px;padding:10px 0}
.wf-carousel .wf-dots button{width:7px;height:7px;border-radius:50%;border:0;background:rgba(255,255,255,.45);padding:0}
.wf-carousel .wf-dots button[aria-current="true"]{width:18px;border-radius:4px;background:var(--wf-ac)}
.wf-count{text-align:center}
.wf-count .wf-count-grid{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
.wf-count .wf-count-unit{min-width:58px}
.wf-count .wf-count-unit b{display:block;font-family:var(--wf-head);font-size:27px;line-height:1;letter-spacing:-.03em}
.wf-count .wf-count-unit span{display:block;margin-top:4px;font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--wf-mu)}
.wf-search{position:relative;max-width:560px}
.wf-search input{width:100%;height:42px;border:1px solid var(--wf-line);border-radius:9px;background:#fff;padding:0 42px 0 14px;font:400 14px var(--wf-body);color:var(--wf-ink)}
.wf-search input:focus{outline:0;border-color:var(--wf-ac);box-shadow:0 0 0 3px var(--wf-acs)}
.wf-search .wf-search-icon{position:absolute;right:14px;top:50%;transform:translateY(-50%);color:var(--wf-mu);font-size:15px}
.wf-search-results{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:20;background:#fff;border:1px solid var(--wf-line);border-radius:9px;box-shadow:0 18px 46px rgba(16,24,40,.16);overflow:hidden;max-height:310px;overflow-y:auto}
.wf-search-results a{display:block;padding:10px 12px;border-bottom:1px solid var(--wf-line);text-decoration:none;color:var(--wf-ink)}
.wf-search-results a:last-child{border-bottom:0}.wf-search-results a:hover{background:var(--wf-tint)}
.wf-search-results b{display:block;font-size:12px}.wf-search-results span{display:block;margin-top:2px;font-size:10.5px;color:var(--wf-mu);line-height:1.5}
.wf-search-results .wf-no-hit{padding:12px;font-size:11.5px;color:var(--wf-mu)}
.wf-search-results[hidden],.wf-cart-drawer [hidden],.wf-lightbox[hidden]{display:none!important}
.wf-cart-fab{position:fixed;right:18px;bottom:18px;z-index:80;height:42px;padding:0 15px;border-radius:999px;border:1px solid var(--wf-ac);background:var(--wf-ac);color:#fff;font:700 12px var(--wf-body);box-shadow:0 12px 30px rgba(16,24,40,.24);display:inline-flex;align-items:center;gap:8px}
.wf-cart-fab span{display:inline-grid;place-items:center;min-width:19px;height:19px;padding:0 4px;border-radius:999px;background:rgba(255,255,255,.24);font-size:10px}
.wf-nav-toggle:focus-visible,.wf-carousel button:focus-visible,.wf-cart-fab:focus-visible,.wf-cart-drawer button:focus-visible,.wf-search input:focus-visible{outline:2px solid var(--wf-ac);outline-offset:2px}
.wf-cart-drawer{position:fixed;top:0;right:0;bottom:0;z-index:90;width:min(380px,100%);background:#fff;border-left:1px solid var(--wf-line);box-shadow:-20px 0 60px rgba(16,24,40,.18);transform:translateX(102%);transition:transform .25s ease;display:flex;flex-direction:column}
.wf-cart-drawer.wf-cart-open{transform:none}
.wf-cart-drawer .wf-cart-head{display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-bottom:1px solid var(--wf-line)}
.wf-cart-drawer .wf-cart-head b{font-family:var(--wf-head);font-size:17px}
.wf-cart-drawer .wf-cart-items{flex:1;overflow:auto;padding:6px 18px}
.wf-cart-line{display:grid;grid-template-columns:46px 1fr auto;gap:10px;padding:12px 0;border-bottom:1px solid var(--wf-line);align-items:center}
.wf-cart-line img{width:46px;height:54px;object-fit:cover;border-radius:6px;background:var(--wf-tint)}
.wf-cart-line b{display:block;font-size:12px}.wf-cart-line small{display:block;color:var(--wf-mu);font-size:10px;margin-top:2px}
.wf-cart-line .wf-cart-qty{display:flex;gap:5px;align-items:center;margin-top:5px}
.wf-cart-line .wf-cart-qty button{width:20px;height:20px;border:1px solid var(--wf-line);border-radius:4px;background:#fff;font-size:11px;line-height:1}
.wf-cart-line .wf-cart-price{font-weight:700;font-size:11.5px;text-align:right}
.wf-cart-line .wf-cart-remove{border:0;background:none;color:var(--wf-mu);font-size:9.5px;text-decoration:underline;margin-top:4px;padding:0}
.wf-cart-drawer .wf-cart-foot{padding:14px 18px 18px;border-top:1px solid var(--wf-line)}
.wf-cart-total{display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:12px}
.wf-cart-note{font-size:10px;line-height:1.5;color:var(--wf-mu);margin-top:8px}
.wf-cart-empty{padding:28px 4px;text-align:center;color:var(--wf-mu);font-size:12px;line-height:1.6}
.wf-form-status{margin-top:10px;font-size:11.5px;line-height:1.55;padding:8px 10px;border-radius:6px;background:var(--wf-tint);color:var(--wf-mu)}
.wf-form-status.wf-ok{background:#eaf7f0;color:#0b7a4b}.wf-form-status.wf-bad{background:#fdeeee;color:#a02323}
.wf-invalid{border-color:#c02b2b!important;box-shadow:0 0 0 2px rgba(192,43,43,.12)!important}
.wf-page [data-wf-item][hidden],.wf-page [data-wf-filter][hidden]{display:none!important}
.wf-filter{display:flex;gap:5px;flex-wrap:wrap}
.wf-filter button{border:1px solid var(--wf-line);background:#fff;color:var(--wf-ink2);border-radius:999px;height:28px;padding:0 10px;font:600 11px var(--wf-body)}
.wf-filter button.wf-on{background:var(--wf-ink);border-color:var(--wf-ink);color:#fff}
.wf-filter-search{height:32px;border:1px solid var(--wf-line);border-radius:7px;padding:0 9px;font:400 12px var(--wf-body);max-width:190px;background:#fff;color:var(--wf-ink)}
.wf-lightbox{position:fixed;inset:0;z-index:120;background:rgba(8,10,14,.9);display:none;align-items:center;justify-content:center;padding:30px}
.wf-lightbox.wf-open{display:flex}
.wf-lightbox img{max-width:min(1000px,94vw);max-height:86vh;width:auto;height:auto;border-radius:8px;box-shadow:0 30px 90px rgba(0,0,0,.4)}
.wf-lightbox button{position:absolute;top:18px;right:20px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font-size:18px;line-height:1}
.wf-shot{display:block;cursor:zoom-in}
.wf-shot img{transition:transform .25s ease}.wf-shot:hover img{transform:scale(1.025)}
.wf-qty{display:inline-flex;align-items:center;border:1px solid var(--wf-line);border-radius:8px;overflow:hidden}
.wf-qty button{width:32px;height:32px;border:0;background:var(--wf-tint);color:var(--wf-ink);font-size:14px}
.wf-qty .wf-qty-num{min-width:38px;text-align:center;font-weight:700;font-size:12px}
.wf-cart-count{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;margin-left:4px;border-radius:99px;background:var(--wf-ac);color:#fff;font-size:9px;font-weight:700;vertical-align:2px}
.wf-reveal{opacity:0;transform:translateY(10px);transition:opacity .45s ease,transform .45s ease}.wf-reveal.wf-in{opacity:1;transform:none}
@media (max-width:760px){.wf-nav{padding:14px 16px;gap:10px;flex-wrap:wrap}.wf-nav-toggle{display:flex}.wf-nav .wf-nav-links{display:none;flex-basis:100%;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 0 4px}.wf-nav.wf-open .wf-nav-links{display:flex}.wf-nav .wf-nav-links a{width:100%;padding:9px 4px;font-size:13px}.wf-tabs-v{grid-template-columns:1fr}.wf-tabs-v .wf-tablist{flex-direction:row;overflow-x:auto}.wf-carousel .wf-slide figcaption{padding:16px}.wf-carousel .wf-slide h3{font-size:18px}.wf-cart-fab{right:12px;bottom:12px}.wf-count .wf-count-unit{min-width:48px}.wf-count .wf-count-unit b{font-size:23px}}
@media (prefers-reduced-motion:reduce){.wf-carousel .wf-slide,.wf-cart-drawer,.wf-reveal{transition:none}.wf-reveal{opacity:1;transform:none}}
`;

function wfMoney(e,value,currency){
  const cur=currency||e.currency||'$';
  const n=Number(value);
  return cur+(isFinite(n)?n.toFixed(2):'0.00');
}
function wfProductButton(e,name,price,img,tags){
  const p=Number(price);
  const pid=String(e.id||'product')+'-'+String(name||'item').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  return '<button class="btn sm" type="button" data-wf-add data-wf-id="'+esc(pid)+'" data-wf-name="'+esc(name||'Product')+'" data-wf-price="'+(isFinite(p)?p:0)+'" data-wf-img="'+esc(img||e.src||'')+'" data-wf-currency="'+esc(e.currency||'$')+'" data-wf-checkout="'+esc(e.checkout||'')+'" data-wf-tags="'+esc(tags||'')+'">Add to cart</button>';
}
function wfNav(e,dark,center,minimal){
  const p=split(e,'Forge|Product|Solutions|Pricing|Docs');
  const brand=(p[0]||'Forge').trim();
  const links=p.slice(1).filter(Boolean).map(t=>'<a href="#">'+esc(t.trim())+'</a>').join('');
  const tail=minimal?'<a href="#" class="btn ghost sm">Cart <span class="wf-cart-count" data-wf-cart-count>0</span></a>':center?'<a href="#" class="btn ghost sm">Enquire</a>':'<a href="#" class="btn sm" style="color:#fff;background:var(--wf-ac);border-color:var(--wf-ac)">Start free</a>';
  return `<div class="wfc"><nav class="wf-nav${dark?' wf-nav-dark':''}" data-wf-nav data-wf-sticky="${e.sticky===false?'0':'1'}" data-wf-box style="${cs(e)}"><a class="wf-brand" href="#top">${esc(brand)}</a><button type="button" class="wf-nav-toggle" aria-expanded="false" aria-controls="wfnav-${esc(e.id||'nav')}" aria-label="Open navigation"><span></span><span></span><span></span></button><div class="wf-nav-links" id="wfnav-${esc(e.id||'nav')}">${links}${tail}</div></nav></div>`;
}
function wfTabs(e,vertical){
  const labels=split(e,'Overview|Features|Pricing');
  const uid='wftabs-'+(String(e.id||'tabs').replace(/[^A-Za-z0-9_-]/g,'')||'tabs');
  const tabs=labels.map((t,i)=>`<button type="button" role="tab" id="${uid}-t${i}" aria-controls="${uid}-p${i}" aria-selected="${i===0?'true':'false'}" tabindex="${i===0?'0':'-1'}">${esc(t.trim())}</button>`).join('');
  const panels=labels.map((t,i)=>`<div class="wf-tab-panel" role="tabpanel" id="${uid}-p${i}" aria-labelledby="${uid}-t${i}"${i===0?'':' hidden'}><h3 style="font-size:20px;margin-bottom:7px">${esc(t.trim())}</h3><p class="muted fs13" style="line-height:1.7">${esc(e.tabText||'Write the content for this tab here. Keep it short, useful and specific.')}</p></div>`).join('');
  return `<div class="wfc"><div class="wf-tabs${vertical?' wf-tabs-v':''}" data-wf-tabs data-wf-box style="${cs(e)}"><div class="wf-tablist" role="tablist" aria-label="Tabs">${tabs}</div><div class="wf-tabpanels">${panels}</div></div></div>`;
}
function wfCarousel(e){
  const labels=split(e,'Slide one|Slide two|Slide three');
  const images=(e.images||'').split('|').filter(Boolean);
  const slides=labels.map((t,i)=>{const src=images[i]||e.src||'https://picsum.photos/seed/wfcarousel/1200/700';return `<figure class="wf-slide${i===0?' wf-on':''}"${i===0?'':' hidden'}><img src="${esc(src)}" alt="" loading="${i===0?'eager':'lazy'}"><figcaption><h3>${esc(t.trim())}</h3><p>${esc(e.caption||'A short supporting line for this slide.')}</p></figcaption></figure>`}).join('');
  const dots=labels.map((t,i)=>`<button type="button" aria-label="Go to slide ${i+1}" aria-current="${i===0?'true':'false'}"></button>`).join('');
  return `<div class="wfc"><div class="wf-carousel" data-wf-carousel data-wf-box style="${cs(e)}"><div class="wf-slides">${slides}</div><button type="button" class="wf-prev" aria-label="Previous slide">&#8249;</button><button type="button" class="wf-next" aria-label="Next slide">&#8250;</button><div class="wf-dots">${dots}</div></div></div>`;
}
function wfCountdown(e){
  const units=[['days','Days'],['hours','Hours'],['minutes','Minutes'],['seconds','Seconds']];
  return `<div class="wfc"><div class="wf-count" data-wf-countdown data-deadline="${esc(e.deadline||'')}" data-wf-box style="${cs(e)}"><p class="up muted mb12">${esc(e.text||'Launch window closes soon')}</p><div class="wf-count-grid" aria-live="polite">${units.map(u=>`<div class="wf-count-unit"><b data-wf-unit="${u[0]}">00</b><span>${u[1]}</span></div>`).join('')}</div></div></div>`;
}
function wfProductCard(e){
  const l=lines(e, 'Canvas Tote\nWashed cotton, 38 by 42 centimetres.');
  const name=l[0]||'Product', price=e.price!=null?e.price:(String(l[1]||'').match(/(\d+(?:\.\d+)?)/)||[])[1]||38;
  return D(e,'card flat',`<a class="media wf-shot" href="${esc(e.src||'https://picsum.photos/seed/tote61/900/1100')}" data-wf-lightbox onclick="return false"><img src="${esc(e.src||'https://picsum.photos/seed/tote61/600/700')}" alt="${esc(e.alt||name)}" loading="lazy"></a><div style="padding-top:12px"><div class="row between"><h4 style="font-size:14px">${esc(name)}</h4><span class="w600">${wfMoney(e,price)}</span></div><p class="tiny">${esc(l[1]||'')}</p><div class="row gap8 mt12">${wfProductButton(e,name,price,e.src,e.tags)}<a class="tag" href="#">Save</a></div></div>`);
}
function wfProductGrid(e){
  return D(e,'g3',split(e,'Canvas tote, 38|Wool cap, 32|Field notebook, 18').map((t,i)=>{const p=t.split(',');const name=(p.slice(0,-1).join(',')||p[0]||'Product').trim(),price=(p.length>1?p[p.length-1]:p[0]||'0').trim();return `<div class="card flat" data-wf-item data-wf-name="${esc(name)}" data-wf-price="${esc(price)}" data-wf-tags="${esc(e.tags||'')}"><div class="media wf-shot"><img src="https://picsum.photos/seed/prod${i+55}/600/750" alt="${esc(name)}" loading="lazy"></div><div class="row between" style="padding-top:10px"><span class="w600 fs13">${esc(name)}</span><span class="fs13">${wfMoney(e,price)}</span></div><div class="row gap8 mt8">${wfProductButton(e,name,price,'https://picsum.photos/seed/prod'+(i+55)+'/600/750',e.tags)}</div></div>`}).join(''));
}
function wfProductDetail(e){
  const l=lines(e, 'Everyday Backpack\nA quiet pack in waxed canvas with a padded laptop sleeve.');
  const name=l[0]||'Product', price=e.price!=null?e.price:148;
  return D(e,'g2',`<div class="media wf-shot"><img src="${esc(e.src||'https://picsum.photos/seed/bag81/1000/1000')}" alt="${esc(e.alt||name)}" loading="lazy"></div><div style="padding:6px 0"><div class="row gap6 mb8"><span class="stars">&starf;&starf;&starf;&starf;&starf;</span><span class="tiny">148 reviews</span></div><h2 style="font-size:32px;margin-bottom:6px">${esc(name)}</h2><p class="muted fs14 mb16">${esc(l[1]||'')}</p><div class="price mb16">${wfMoney(e,price)}<span>tax included</span></div><div class="row gap8 mb16">${['S','M','L'].map((s,i)=>`<button type="button" class="tag" style="${i===1?'background:var(--wf-ink);color:#fff;border-color:var(--wf-ink)':''}">${s}</button>`).join('')}</div><div class="row gap8">${wfProductButton(e,name,price,e.src,e.tags)}<a class="btn ghost" href="#">Save</a></div><p class="tiny mt12">Free returns within thirty days.</p></div>`);
}
function wfStickyBuy(e){
  const p=split(e,'Everyday Backpack|148|Add to cart');
  const name=p[0]||'Product', price=(p[1]||'148').replace(/[^0-9.]/g,'')||148;
  return D(e,'card row between wrap gap12','<div class="row gap10"><div style="width:42px;height:42px;border-radius:6px;overflow:hidden;background:var(--wf-tint)"><img src="https://picsum.photos/seed/bagBar/120/120" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div><div><b class="fs13">'+esc(name)+'</b><p class="tiny">'+wfMoney(e,price)+'</p></div></div>'+wfProductButton(e,name,price,'https://picsum.photos/seed/bagBar/120/120',e.tags));
}

/* Existing text blocks now render optional inline rich text. */
REG.h1=Object.assign({},REG.h1,{html:e=>richHeading(e,'h1','A clear and confident headline')});
REG.h2=Object.assign({},REG.h2,{html:e=>richHeading(e,'h2','Section title')});
REG.h3=Object.assign({},REG.h3,{html:e=>richHeading(e,'h3','Subsection title')});
REG.h4=Object.assign({},REG.h4,{html:e=>richHeading(e,'h4','Group heading')});
REG.h5=Object.assign({},REG.h5,{html:e=>richHeading(e,'h5','Small heading')});
REG.h6=Object.assign({},REG.h6,{html:e=>richHeading(e,'h6','Tiny heading')});
REG.p=Object.assign({},REG.p,{html:e=>`<div class="wfc"><p data-wf-box style="${cs(e)}">${richText(e,'Write a short paragraph here.')}</p></div>`});
REG.lead=Object.assign({},REG.lead,{html:e=>`<div class="wfc"><p class="lead" data-wf-box style="${cs(e)}">${richText(e,'A slightly larger paragraph for introductions and summaries.')}</p></div>`});
REG.smallText=Object.assign({},REG.smallText,{html:e=>`<div class="wfc"><p class="tiny" data-wf-box style="${cs(e)}">${richText(e,'Fine print, captions and legal notes.')}</p></div>`});
REG.quote=Object.assign({},REG.quote,{html:e=>D(e,'quote',richText(e,'The details are not the details. They make the design.'))});
REG.pullquote=Object.assign({},REG.pullquote,{html:e=>D(e,'',`<p style="font-family:var(--wf-head);font-size:30px;line-height:1.35;letter-spacing:-.02em;margin-bottom:10px">${richText(e,'Good design is obvious. Great design is transparent.')}</p><div class="up muted">Editorial note</div>`)});
REG.display=Object.assign({},REG.display,{html:e=>D(e,'',`<span class="h" style="font-size:${parseFloat(e.fs)||64}px;line-height:1.02;letter-spacing:-.04em;display:block">${richText(e,'Design with clarity')}</span>`)});
REG.eyebrow=Object.assign({},REG.eyebrow,{html:e=>D(e,'eyebrow',richText(e,'Product overview'))});
REG.overline=Object.assign({},REG.overline,{html:e=>D(e,'up muted',richText(e,'Chapter one'))});
REG.caption=Object.assign({},REG.caption,{html:e=>`<div class="wfc"><p class="tiny" data-wf-box style="${cs(e)}">${richText(e,'Figure 1, conversion by channel.')}</p></div>`});
REG.footnote=Object.assign({},REG.footnote,{html:e=>D(e,'note','<span class="ni">1</span><span>'+richText(e,'All figures are monthly averages for the last quarter.')+'</span>')});

/* Navigation, tabs, carousel, countdown, products, forms and galleries. */
REG.navbar=Object.assign({},REG.navbar,{html:e=>wfNav(e,true,false,false)});
REG.navbarLight=Object.assign({},REG.navbarLight,{html:e=>wfNav(e,false,false,false)});
REG.navbarCenter=Object.assign({},REG.navbarCenter,{html:e=>wfNav(e,false,true,false)});
REG.navbarMinimal=Object.assign({},REG.navbarMinimal,{html:e=>wfNav(e,false,false,true)});
REG.tabsStatic=Object.assign({},REG.tabsStatic,{html:e=>wfTabs(e,false)});
REG.tabsVertical=Object.assign({},REG.tabsVertical,{html:e=>wfTabs(e,true)});
REG.carousel=Object.assign({},REG.carousel,{html:e=>wfCarousel(e)});
REG.countdown=Object.assign({},REG.countdown,{html:e=>wfCountdown(e)});
REG.navbar.d=Object.assign({},REG.navbar.d,{sticky:true});
REG.navbarLight.d=Object.assign({},REG.navbarLight.d,{sticky:true});
REG.countdown.d=Object.assign({},REG.countdown.d,{deadline:''});
REG.tabsStatic.d=Object.assign({},REG.tabsStatic.d,{tabText:''});
REG.tabsVertical.d=Object.assign({},REG.tabsVertical.d,{tabText:''});
REG.carousel.d=Object.assign({},REG.carousel.d,{images:'',caption:'A short supporting line for this slide.'});
REG.productCard.d=Object.assign({},REG.productCard.d,{price:38,currency:'$',checkout:''});
REG.productGrid.d=Object.assign({},REG.productGrid.d,{currency:'$',checkout:''});
REG.productDetail.d=Object.assign({},REG.productDetail.d,{price:148,currency:'$',checkout:''});
REG.productCard=Object.assign({},REG.productCard,{html:e=>wfProductCard(e)});
REG.productGrid=Object.assign({},REG.productGrid,{html:e=>wfProductGrid(e)});
REG.productDetail=Object.assign({},REG.productDetail,{html:e=>wfProductDetail(e)});
REG.stickyBuyBar=Object.assign({},REG.stickyBuyBar,{html:e=>wfStickyBuy(e)});
REG.stickyBuyBar.d=Object.assign({},REG.stickyBuyBar.d,{currency:'$',checkout:''});
REG.gallery3=Object.assign({},REG.gallery3,{html:e=>D(e,'',`<div class="g3">${[0,1,2].map(i=>`<a class="media wf-shot" href="https://picsum.photos/seed/gallery${i+3}/1200/1500" data-wf-lightbox onclick="return false" style="aspect-ratio:4/5"><img src="https://picsum.photos/seed/gallery${i+3}/600/750" alt="" loading="lazy"></a>`).join('')}</div>`)});
REG.gallery4=Object.assign({},REG.gallery4,{html:e=>D(e,'',`<div class="g2">${[0,1,2,3].map(i=>`<a class="media wf-shot" href="https://picsum.photos/seed/grid${i+7}/1600/1000" data-wf-lightbox onclick="return false" style="aspect-ratio:16/10"><img src="https://picsum.photos/seed/grid${i+7}/800/500" alt="" loading="lazy"></a>`).join('')}</div>`)});
REG.backTop=Object.assign({},REG.backTop,{html:e=>D(e,'','<a href="#top" data-wf-top class="btn ghost sm">'+esc(e.text||'Back to top')+'</a>')});
REG.filterBar=Object.assign({},REG.filterBar,{html:e=>D(e,'',`<div class="row between wrap gap8"><div class="wf-filter" data-wf-filter-group>${split(e,'All|Active|Paused|Archived').map((t,i)=>`<button type="button" data-wf-filter="${i===0?'all':esc(t.trim().toLowerCase())}" class="${i===0?'wf-on':''}">${esc(t.trim())}</button>`).join('')}</div><div class="row gap6"><input class="wf-filter-search" data-wf-filter-search placeholder="Search" aria-label="Search items"><select class="input" data-wf-sort style="height:32px;width:105px;padding:0 6px;font-size:11px" aria-label="Sort items"><option value="">Sort</option><option value="price">Price</option><option value="name">Name</option></select></div></div>`)});
REG.siteSearch={cat:'Components',tag:'div',ic:'SRH',lb:'Site search',d:{w:560,h:'auto',placeholder:'Search this site'},html:e=>`<div class="wfc"><div class="wf-search" data-wf-search data-wf-box style="${cs(e)}"><input type="search" data-wf-search-input placeholder="${esc(e.ph||e.placeholder||'Search this site')}" aria-label="Search this site" autocomplete="off"><span class="wf-search-icon" aria-hidden="true">&#9906;</span><div class="wf-search-results" data-wf-search-results aria-live="polite" hidden></div></div></div>`};
REG.quantity=Object.assign({},REG.quantity,{html:e=>D(e,'','<div class="wf-qty" data-wf-qty><button type="button" data-wf-qty-minus aria-label="Decrease quantity">&#8722;</button><span class="wf-qty-num" data-wf-qty-num>'+esc(e.text||'1')+'</span><button type="button" data-wf-qty-plus aria-label="Increase quantity">+</button></div>')});

/* A form wrapper lets the runtime validate locally, while the existing
   Form endpoints tool can still wrap it in a real form when a URL is set. */
function wrapForms(){
  Object.keys(REG).forEach(function(k){
    const r=REG[k];
    if(!r||typeof r.html!=='function'||r._formWrapped)return;
    if(!(/^form/.test(k)||r.tag==='form'||/^(contactSplit|applicationForm|surveyForm)$/.test(k)))return;
    const orig=r.html;
    r.html=function(e){
      const html=orig(e);
      return '<div data-wf-form>'+html+'</div>';
    };
    r._formWrapped=true;
  });
}
function wrapRenderers(){
  Object.keys(REG).forEach(function(k){
    const r=REG[k];
    if(!r||typeof r.html!=='function'||r._safeWrapped||k==='rawHtml')return;
    const orig=r.html;
    r.html=function(e){return orig(escapeEl(e));};
    r._safeWrapped=true;
  });
}
function finalizeBlocks(){wrapForms();wrapRenderers();}
finalizeBlocks();

/* Only a base address that the backend module accepts can reach a page.
   The address goes into the cart code only, so a page with no purchase
   elements carries no backend details. */
function cleanBackendUrl(value){
  var raw=String(value==null?'':value).trim();
  if(!raw)return '';
  var B=typeof window!=='undefined'?window.WFBackend:null;
  if(!B||typeof B.cleanUrl!=='function')return '';
  try{return B.cleanUrl(raw)||''}catch(e){return ''}
}
function siteRuntime(markup,backend){
  /* A cart count in a navigation bar is not a purchase control. Only a page
     with an add button or a cart drawer gets the backend address. */
  const text=String(markup==null?'':markup);
  const purchase=/data-wf-add(?:[\s=>]|$)|wf-cart-drawer|data-wf-cart-checkout/.test(text);
  const backendUrl=purchase?cleanBackendUrl(backend):'';
  const src = `<script>
(function(){
'use strict';
var d=document;
function $(s,c){return (c||d).querySelector(s)}
function $$(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s))}
function on(el,type,fn){if(el)el.addEventListener(type,fn)}
function esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function reduce(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}}
/* Mobile navigation */
$$('[data-wf-nav]').forEach(function(nav){
  var btn=$('.wf-nav-toggle',nav),links=$('.wf-nav-links',nav);
  if(!btn||!links)return;
  function close(){nav.classList.remove('wf-open');btn.setAttribute('aria-expanded','false')}
  on(btn,'click',function(){var open=nav.classList.toggle('wf-open');btn.setAttribute('aria-expanded',open?'true':'false')});
  on(links,'click',function(e){if(e.target.closest('a'))close()});
  on(d,'keydown',function(e){if(e.key==='Escape')close()});
  on(d,'click',function(e){if(!nav.contains(e.target))close()});
});
/* Sticky navigation */
var stickyNavs=$$('[data-wf-nav][data-wf-sticky="1"]');
if(stickyNavs.length){stickyNavs.forEach(function(n){var wrap=n.closest('[data-wf-id]');if(wrap){wrap.style.position='sticky';wrap.style.top='0';wrap.style.zIndex='40';wrap.style.width='100%';wrap.style.maxWidth='100%'}});var onScroll=function(){stickyNavs.forEach(function(n){n.classList.toggle('wf-stuck',window.scrollY>8)})};on(window,'scroll',onScroll,{passive:true});onScroll();}
/* Tabs */
$$('[data-wf-tabs]').forEach(function(box){
  var tabs=$$('[role="tab"]',box),panels=$$('[role="tabpanel"]',box);
  function select(n,focus){
    tabs.forEach(function(t,i){var on=t===tabs[n];t.setAttribute('aria-selected',on?'true':'false');t.setAttribute('tabindex',on?'0':'-1')});
    panels.forEach(function(p,i){p.hidden=i!==n});
    if(focus&&tabs[n])tabs[n].focus();
  }
  tabs.forEach(function(t,i){on(t,'click',function(){select(i,false)});on(t,'keydown',function(e){var n=i;if(e.key==='ArrowRight'||e.key==='ArrowDown')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')n=(i-1+tabs.length)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();select(n,true)})});
});
/* Carousel */
$$('[data-wf-carousel]').forEach(function(box){
  var slides=$$('.wf-slide',box),dots=$$('.wf-dots button',box),at=0;
  function go(n){
    if(!slides.length)return;at=(n+slides.length)%slides.length;
    slides.forEach(function(s,i){s.hidden=i!==at;s.classList.toggle('wf-on',i===at)});
    dots.forEach(function(dot,i){dot.setAttribute('aria-current',i===at?'true':'false')});
  }
  on($('.wf-prev',box),'click',function(){go(at-1)});
  on($('.wf-next',box),'click',function(){go(at+1)});
  dots.forEach(function(dot,i){on(dot,'click',function(){go(i)})});
  on(box,'keydown',function(e){if(e.key==='ArrowLeft'){e.preventDefault();go(at-1)}else if(e.key==='ArrowRight'){e.preventDefault();go(at+1)}});
  go(0);
});
/* Countdown */
$$('[data-wf-countdown]').forEach(function(box){
  var rawDeadline=box.getAttribute('data-deadline')||'';
  var end=rawDeadline?new Date(rawDeadline).getTime():NaN;
  if(!isFinite(end))end=Date.now()+30*86400000;
  function tick(){
    var left=Math.max(0,end-Date.now()),s=Math.floor(left/1000);
    var vals={days:Math.floor(s/86400),hours:Math.floor(s%86400/3600),minutes:Math.floor(s%3600/60),seconds:s%60};
    Object.keys(vals).forEach(function(k){var n=box.querySelector('[data-wf-unit="'+k+'"]');if(n)n.textContent=String(vals[k]).padStart(2,'0')});
  }
  tick();setInterval(tick,1000);
});
/* Quantity steppers */
$$('[data-wf-qty]').forEach(function(box){
  var n=box.querySelector('[data-wf-qty-num]'),v=parseInt(n?n.textContent:'1',10)||1;
  function set(x){v=Math.max(1,Math.min(99,x));if(n){n.textContent=v;n.setAttribute('data-value',v)}}
  on($('[data-wf-qty-minus]',box),'click',function(){set(v-1)});
  on($('[data-wf-qty-plus]',box),'click',function(){set(v+1)});
});
/* Cart */
var BACKEND=${JSON.stringify(backendUrl)};
var CART='wf-cart:'+(location.pathname||'/');
var CART_MEM=[];
function cartRead(){try{var a=JSON.parse(localStorage.getItem(CART)||'[]');return Array.isArray(a)?a:CART_MEM}catch(e){return CART_MEM}}
function cartSave(a){CART_MEM=a;try{localStorage.setItem(CART,JSON.stringify(a))}catch(e){}}
function cash(n,cur){return (cur||'$')+(Number(n)||0).toFixed(2)}
function cartNote(dr,msg){var n=dr.querySelector('.wf-cart-note');if(n)n.textContent=msg}
function cartRender(){
  var items=cartRead(),count=items.reduce(function(n,i){return n+(Number(i.qty)||0)},0);
  $$('[data-wf-cart-count]').forEach(function(n){n.textContent=count});
  var drawer=$('.wf-cart-drawer');
  if(!drawer)return;
  var box=drawer.querySelector('[data-wf-cart-items]'),total=items.reduce(function(n,i){return n+(Number(i.price)||0)*(Number(i.qty)||0)},0);
  if(box)box.innerHTML=items.length?items.map(function(it,i){return '<div class="wf-cart-line"><img src="'+esc(it.img||'')+'" alt=""><div><b>'+esc(it.name||'Item')+'</b><small>'+cash(it.price,it.cur)+' each</small><div class="wf-cart-qty"><button type="button" data-wf-cart-minus="'+i+'" aria-label="Decrease quantity">-</button><span>'+esc(Number(it.qty)||0)+'</span><button type="button" data-wf-cart-plus="'+i+'" aria-label="Increase quantity">+</button></div></div><div><div class="wf-cart-price">'+cash((Number(it.price)||0)*(Number(it.qty)||0),it.cur)+'</div><button type="button" class="wf-cart-remove" data-wf-cart-remove="'+i+'">Remove</button></div></div>'}).join(''):'<div class="wf-cart-empty">Your cart is empty.<br>Add a product to start an order.</div>';
  var t=drawer.querySelector('[data-wf-cart-total]');if(t)t.textContent=cash(total,items[0]&&items[0].cur);
  var checkout=drawer.querySelector('[data-wf-cart-checkout]');
  if(checkout){var url=items[0]&&items[0].checkout;checkout.hidden=!items.length;checkout.setAttribute('data-url',url||'')}
}
function cartOpen(){
  var drawer=$('.wf-cart-drawer');if(!drawer)return;drawer.classList.add('wf-cart-open');drawer.setAttribute('aria-hidden','false');var c=drawer.querySelector('[data-wf-cart-close]');if(c)c.focus();
}
function cartClose(){var drawer=$('.wf-cart-drawer');if(drawer){drawer.classList.remove('wf-cart-open');drawer.setAttribute('aria-hidden','true')}}
function cartBusy(btn,on){if(on){btn.setAttribute('data-busy','1');btn.setAttribute('aria-busy','true')}else{btn.removeAttribute('data-busy');btn.removeAttribute('aria-busy')}}
/* When the backend is on, checkout sends the cart to POST /checkout on the
   user's address. A 2xx JSON reply with a full http or https url opens that
   payment page. Any other reply leaves the cart open with a message. */
function cartDone(btn,dr,data){
  var url=data&&typeof data.url==='string'?data.url:'',safe='';
  if(url){try{var u=new URL(url);if(u.protocol==='https:'||u.protocol==='http:')safe=u.href}catch(e){}}
  if(!safe){cartBusy(btn,false);cartNote(dr,'The backend did not return a checkout link.');return}
  cartBusy(btn,false);window.location.href=safe;
}
function cartCheckout(btn,dr){
  if(btn.getAttribute('data-busy')==='1')return;
  var items=cartRead();if(!items.length)return;
  cartBusy(btn,true);cartNote(dr,'Contacting your backend...');
  var cur=(items[0]&&items[0].cur)||'$';
  var payload={items:items.map(function(i){return {id:i.id,name:i.name,price:Number(i.price)||0,currency:i.cur||'$',quantity:Number(i.qty)||1,image:i.img||''}}),total:items.reduce(function(n,i){return n+(Number(i.price)||0)*(Number(i.qty)||0)},0),currency:cur};
  var ctrl=null,timer=0;
  if(typeof AbortController!=='undefined'){ctrl=new AbortController()}
  function stop(){if(timer){clearTimeout(timer);timer=0}}
  function fail(msg){stop();cartBusy(btn,false);cartNote(dr,msg)}
  if(ctrl)timer=setTimeout(function(){try{ctrl.abort()}catch(e){}},20000);
  var init={method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json'},body:JSON.stringify(payload)};
  if(ctrl)init.signal=ctrl.signal;
  var task;
  try{task=fetch(BACKEND+'/checkout',init)}catch(err){fail('Could not reach your backend. Check that it is online and allows this site (CORS).');return}
  task.then(function(res){
    return res.json().then(function(data){return data},function(){return null}).then(function(data){
      stop();
      if(!res.ok){cartBusy(btn,false);cartNote(dr,'The backend could not start checkout. Try again.');return}
      cartDone(btn,dr,data);
    });
  },function(){fail('Could not reach your backend. Check that it is online and allows this site (CORS).')});
}
function cartSetup(){
  if(!$('[data-wf-add]')&&!cartRead().length)return;
  if(!$('.wf-cart-fab')){
    var fab=d.createElement('button');fab.type='button';fab.className='wf-cart-fab';fab.setAttribute('aria-label','Open cart');fab.innerHTML='Cart <span data-wf-cart-count>0</span>';d.body.appendChild(fab);on(fab,'click',cartOpen);
    var dr=d.createElement('aside');dr.className='wf-cart-drawer';dr.setAttribute('aria-label','Shopping cart');dr.setAttribute('aria-hidden','true');dr.innerHTML='<div class="wf-cart-head"><b>Your cart</b><button type="button" class="wf-x" data-wf-cart-close aria-label="Close cart" style="border:1px solid var(--wf-line);background:#fff;border-radius:6px;width:28px;height:28px">&#10005;</button></div><div class="wf-cart-items" data-wf-cart-items></div><div class="wf-cart-foot"><div class="wf-cart-total"><span>Subtotal</span><b data-wf-cart-total>$0.00</b></div><a class="btn wide teal" href="#" data-wf-cart-checkout data-url="">Continue to checkout</a><p class="wf-cart-note" aria-live="polite">'+(BACKEND?'Checkout sends your cart to your backend. No card details are collected on this site.':'Checkout opens your configured payment link. No card details are collected on this site.')+'</p></div>';d.body.appendChild(dr);
    on(dr,'click',function(e){if(e.target.closest('[data-wf-cart-close]'))cartClose();var m=e.target.closest('[data-wf-cart-minus]');if(m){var a=cartRead(),i=+m.getAttribute('data-wf-cart-minus');a[i].qty=Math.max(1,(+a[i].qty||1)-1);cartSave(a);cartRender()}var p=e.target.closest('[data-wf-cart-plus]');if(p){var b=cartRead(),j=+p.getAttribute('data-wf-cart-plus');b[j].qty=(+b[j].qty||1)+1;cartSave(b);cartRender()}var x=e.target.closest('[data-wf-cart-remove]');if(x){var c=cartRead();c.splice(+x.getAttribute('data-wf-cart-remove'),1);cartSave(c);cartRender()}var co=e.target.closest('[data-wf-cart-checkout]');if(co){e.preventDefault();if(BACKEND){cartCheckout(co,dr);return}var url=co.getAttribute('data-url');if(url){window.location.href=url}else{cartNote(dr,'No checkout URL is configured yet. Add one to the product block in the studio.')}}});
  }
  on(d,'click',function(e){var b=e.target.closest('[data-wf-add]');if(!b)return;e.preventDefault();var a=cartRead(),id=b.getAttribute('data-wf-id')||b.getAttribute('data-wf-name'),f=a.filter(function(x){return x.id===id})[0];if(f)f.qty=(+f.qty||1)+1;else a.push({id:id,name:b.getAttribute('data-wf-name')||'Item',price:Number(b.getAttribute('data-wf-price'))||0,img:b.getAttribute('data-wf-img')||'',cur:b.getAttribute('data-wf-currency')||'$',qty:1,checkout:b.getAttribute('data-wf-checkout')||''});cartSave(a);cartRender();cartOpen()});
  cartRender();
}
cartSetup();
/* Forms */
function formBox(el){return el.closest('[data-wf-form]')||el.closest('form')}
function formStatus(box,msg,kind){if(!box)return;var s=box.querySelector('[data-wf-form-status]');if(!s){s=d.createElement('div');s.className='wf-form-status';s.setAttribute('data-wf-form-status','');s.setAttribute('aria-live','polite');box.appendChild(s)}s.textContent=msg;s.className='wf-form-status'+(kind?' wf-'+kind:'')}
function formValidate(box){var ok=true,first=null;$$('input,textarea,select',box).forEach(function(f){if(f.type==='hidden'||f.name==='_company'||f.disabled)return;f.classList.remove('wf-invalid');f.removeAttribute('aria-invalid');var bad=false;if(f.hasAttribute('required')&&!String(f.value||'').trim())bad=true;if(f.type==='email'&&String(f.value||'').trim()&&f.validity&&f.validity.typeMismatch)bad=true;if(f.type==='checkbox'&&f.hasAttribute('required')&&!f.checked)bad=true;if(bad){ok=false;f.classList.add('wf-invalid');f.setAttribute('aria-invalid','true');if(!first)first=f}});if(first)first.focus();return ok}
$$('[data-wf-form]').forEach(function(box){$$('input[type="email"]',box).forEach(function(f){if(!f.hasAttribute('required'))f.setAttribute('required','')});var firstText=box.querySelector('input[type="text"]:not([name="_company"]):not([tabindex="-1"])');if(firstText&&!firstText.hasAttribute('required'))firstText.setAttribute('required','')});
on(d,'click',function(e){var b=e.target.closest('[data-wf-submit]');if(!b)return;var box=formBox(b);if(!box)return;if(!formValidate(box)){e.preventDefault();formStatus(box,'Check the highlighted fields and try again.','bad');return}var f=b.closest('form');if(f&&f.getAttribute('action'))return;e.preventDefault();formStatus(box,'This form is not connected yet. Add an endpoint in Studio tools, Form endpoints.','');});
on(d,'submit',function(e){var f=e.target;if(!f||!f.matches||!f.matches('form'))return;if(!formValidate(f)){e.preventDefault();formStatus(f,'Check the highlighted fields and try again.','bad');return}if(f.getAttribute('action'))return;e.preventDefault();formStatus(f,'This form is not connected yet. Add an endpoint in Studio tools, Form endpoints.','');});
$$('[data-wf-form]').forEach(function(box){var sub=box.querySelector('button[type="button"]');if(sub)sub.setAttribute('data-wf-submit','')});
/* Site search */
$$('[data-wf-search]').forEach(function(box){
  var input=box.querySelector('[data-wf-search-input]'),out=box.querySelector('[data-wf-search-results]');if(!input||!out)return;
  function run(){var q=input.value.trim().toLowerCase();if(!q){out.hidden=true;out.innerHTML='';return}var pages=$$('.wf-page'),hits=[];pages.forEach(function(p){var text=(p.innerText||p.textContent||'').replace(/[ ]+/g,' ').trim();var i=text.toLowerCase().indexOf(q);if(i>=0){var title=p.getAttribute('data-title')||p.getAttribute('data-slug')||'Page';var slug=p.getAttribute('data-slug')||'';var snip=text.slice(Math.max(0,i-35),i+q.length+80);hits.push({title:title,slug:slug,snip:snip})}});out.innerHTML=hits.length?hits.slice(0,8).map(function(h){return '<a href="#/'+esc(h.slug)+'"><b>'+esc(h.title)+'</b><span>'+esc(h.snip)+'</span></a>'}).join(''):'<div class="wf-no-hit">No matching pages yet.</div>';out.hidden=false}
  on(input,'input',run);on(input,'keydown',function(e){if(e.key==='Escape'){input.value='';run();input.blur()}});on(out,'click',function(e){if(e.target.closest('a')){out.hidden=true;input.value=''}});
});
/* Filters and sorting */
$$('[data-wf-filter-group]').forEach(function(group){
  var page=group.closest('.wf-page')||d;
  function apply(){var active=group.querySelector('button.wf-on');var term=(page.querySelector('[data-wf-filter-search]')||{}).value||'';term=String(term).toLowerCase();var f=active?active.getAttribute('data-wf-filter'):'all';var items=$$('[data-wf-item]',page);items.forEach(function(item){var text=((item.textContent||'')+' '+(item.getAttribute('data-wf-tags')||'')).toLowerCase();var ok=(f==='all'||text.indexOf(f)>=0)&&(!term||text.indexOf(term)>=0);item.hidden=!ok});var sort=page.querySelector('[data-wf-sort]');if(sort&&sort.value){items.sort(function(a,b){if(sort.value==='price')return (Number(a.getAttribute('data-wf-price'))||0)-(Number(b.getAttribute('data-wf-price'))||0);return (a.getAttribute('data-wf-name')||'').localeCompare(b.getAttribute('data-wf-name')||'')});items.forEach(function(item,i){item.style.order=i})}}
  group.addEventListener('click',function(e){var b=e.target.closest('[data-wf-filter]');if(!b)return;$$('button',group).forEach(function(x){x.classList.remove('wf-on');x.setAttribute('aria-pressed','false')});b.classList.add('wf-on');b.setAttribute('aria-pressed','true');apply()});
  $$('button',group).forEach(function(b){b.setAttribute('aria-pressed',b.classList.contains('wf-on')?'true':'false')});
  var s=page.querySelector('[data-wf-filter-search]');if(s)on(s,'input',apply);var so=page.querySelector('[data-wf-sort]');if(so)on(so,'change',apply);
});
/* Lightbox */
var lb=null,lbFocus=null;
function lightboxOpen(src){if(!lb){lb=d.createElement('div');lb.className='wf-lightbox';lb.innerHTML='<button type="button" aria-label="Close image">&#10005;</button><img alt="">';d.body.appendChild(lb);on(lb,'click',function(e){if(e.target===lb||e.target.tagName==='BUTTON')lightboxClose()})}lbFocus=d.activeElement;lb.querySelector('img').src=src;lb.classList.add('wf-open');lb.querySelector('button').focus()}
function lightboxClose(){if(lb)lb.classList.remove('wf-open');if(lbFocus&&lbFocus.focus)lbFocus.focus()}
on(d,'click',function(e){var a=e.target.closest('[data-wf-lightbox]');if(a){e.preventDefault();lightboxOpen(a.getAttribute('href'))}});on(d,'keydown',function(e){if(e.key==='Escape'){lightboxClose();if(typeof cartClose==='function')cartClose()}});
/* Back to top */
$$('[data-wf-top]').forEach(function(a){on(a,'click',function(e){e.preventDefault();window.scrollTo({top:0,behavior:reduce()?'auto':'smooth'})})});
/* Gentle reveal */
if('IntersectionObserver' in window&&!reduce()){var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('wf-in');io.unobserve(x.target)}})},{rootMargin:'0px 0px -10% 0px'});$$('.wf-reveal').forEach(function(n){io.observe(n)})}
})();
<\/script>`;
  return markup == null ? src : pruneRuntime(src, runtimeFeatures(markup));
}

/* ---------- Templates ---------- */
const TPL=[
{cat:'SaaS',name:'Launch page',desc:'A complete product home with proof and pricing.',tags:['landing','product'],els:[
 ['navbarLight',{text:'Forge|Product|Solutions|Pricing|Docs'}],
 ['heroCenter',{text:'Build the page you can picture\nA quiet, fast editor for teams who care about the details. Compose, style and publish without a build step.'}],
 ['logoCloud',{}],['featureGrid3',{text:'Fast by default|Accessible to everyone|Portable by design'}],
 ['statsRow',{}],['testimonialGrid',{}],['ctaSection',{}],['footer',{text:'Forge 2026. All rights reserved.|Privacy|Terms|Status'}]
]},
{cat:'SaaS',name:'Product tour',desc:'Feature led page with a split hero and FAQ.',tags:['product','tour'],els:[
 ['navbar',{}],['heroSplit',{}],['splitFeature',{}],['featureGrid4',{}],['faqBlock',{}],['ctaBanner',{}],['footer',{}]
]},
{cat:'SaaS',name:'Pricing page',desc:'Plans, a comparison table and answers.',tags:['pricing','plans'],els:[
 ['navbarLight',{text:'Lumen|Product|Pricing|Docs'}],
 ['heroCenter',{text:'Simple pricing, no surprises\nStart free, then pick the plan that fits the way your team works.',bg:'#f8f9fb'}],
 ['pricing3',{}],['tableCompare',{}],['faqBlock',{}],['footer',{}]
]},
{cat:'SaaS',name:'Analytics product',desc:'Dark hero with product metrics.',tags:['data','product'],els:[
 ['navbar',{text:'Vector|Platform|Customers|Pricing|Docs'}],
 ['heroDark',{text:'Every signal, one surface\nMeasure what matters without stitching five dashboards together.'}],
 ['kpiRow',{}],['featureGrid3',{}],['testimonial',{}],['newsletterBox',{}],['footer',{}]
]},
{cat:'SaaS',name:'Waitlist',desc:'A single purpose page for a launch.',tags:['launch','waitlist'],els:[
 ['announcement',{text:'Private beta opens in April. Join the list for early access.'}],
 ['heroCenter',{text:'Something calm is coming\nOne workspace for the pages, notes and plans that keep a small team moving.',bg:'#ffffff'}],
 ['waitlist',{}],['logoCloud',{}],['faqList',{}],['footer',{}]
]},
{cat:'Portfolio',name:'Designer portfolio',desc:'Selected work with a quiet editorial tone.',tags:['design','portfolio'],els:[
 ['navbarLight',{text:'Mara Ellis|Work|About|Contact'}],
 ['heroSplit',{text:'Design that makes the next step obvious\nIndependent designer working with small teams on product, brand and the space between.',src:'https://picsum.photos/seed/port1/1200/900'}],
 ['gallery3',{}],['cols3',{text:'Product design|Brand systems|Design engineering'}],
 ['testimonial',{}],['contactCard',{}],['footer',{text:'Mara Ellis 2026.|Work|Notes|Contact'}]
]},
{cat:'Portfolio',name:'Photographer',desc:'Image first portfolio with a cover story.',tags:['photo','portfolio'],els:[
 ['navbar',{text:'Ellis Photo|Work|Stories|About|Book'}],
 ['coverImage',{text:'Light, held still\nSelected work from the last three years.'}],
 ['galleryMasonry',{}],['splitFeature',{text:'Chasing the ordinary\nMost of these frames were made within ten miles of home.',src:'https://picsum.photos/seed/photo2/900/700'}],
 ['contactCard',{}],['footer',{}]
]},
{cat:'Portfolio',name:'Developer portfolio',desc:'Work, stack and availability in one page.',tags:['developer','cv'],els:[
 ['navbar',{text:'Reed|Projects|Writing|About'}],
 ['heroSplit',{text:'I build tools that stay out of the way\nFull stack engineer focused on editors, data and the small details that make software feel quick.',src:'https://picsum.photos/seed/dev2/1200/900'}],
 ['cols3',{text:'Editor engine|Data tooling|Design systems'}],
 ['codeBlock',{text:'const stack = ["TypeScript", "Node", "Postgres", "React"];\nexport default stack;'}],
 ['statsRow',{text:'9 years:Experience|24:Projects|6:Open source'}],['contactCard',{}],['footer',{}]
]},
{cat:'Portfolio',name:'Studio site',desc:'A confident studio home with a team.',tags:['studio','agency'],els:[
 ['navbar',{text:'Northwind|Work|Studio|Journal|Contact'}],
 ['heroDark',{text:'Brand and digital, made to last\nA small studio for companies that would rather be understood than noticed.'}],
 ['gallery4',{}],['cols2',{text:'Strategy, research and naming|Design, systems and build'}],
 ['teamGrid',{}],['ctaBanner',{}],['footerBig',{}]
]},
{cat:'Commerce',name:'Storefront',desc:'A clean shop home with shipping notes.',tags:['shop','store'],els:[
 ['navbarLight',{text:'Field|Shop|Journal|About|Cart'}],
 ['heroSplit',{text:'Made for daily use\nWaxed canvas, brushed steel and merino, built to be repaired rather than replaced.',src:'https://picsum.photos/seed/shop3/1200/900'}],
 ['productGrid',{}],['bannerBar',{text:'Free shipping on orders over 75.'}],['trustBadges',{}],['footerBig',{}]
]},
{cat:'Commerce',name:'Product page',desc:'A single product with detail and reviews.',tags:['product','shop'],els:[
 ['navbarLight',{text:'Field|Shop|Journal|About|Cart'}],
 ['productDetail',{}],['reviewStars',{}],['accordionGroup',{text:'Materials|Waxed canvas with a cotton lining.|Care|Wipe with a damp cloth.|Returns|Thirty days, no questions.'}],
 ['relatedPosts',{text:'Canvas tote|Wool cap|Field notebook'}],['footer',{}]
]},
{cat:'Commerce',name:'Cart and checkout',desc:'Basket summary and a payment step.',tags:['cart','checkout'],els:[
 ['navbarLight',{text:'Field|Shop|Cart'}],
 ['h2',{text:'Your cart',w:1100,fs:30}],['cartRow',{}],['cartRow',{text:'Wool cap, Charcoal, One size, 1, 32'}],
 ['checkoutSummary',{}],['coupon',{}],['trustBadges',{}],['footer',{}]
]},
{cat:'Commerce',name:'Lookbook',desc:'Seasonal collection presented as a story.',tags:['look','fashion'],els:[
 ['navbar',{text:'Field|Collection|Shop|Journal'}],
 ['coverImage',{text:'Spring, quietly\nNine pieces in undyed cotton and washed linen.'}],
 ['gallery3',{}],['colorPicker',{}],['newsletterInline',{}],['footer',{}]
]},
{cat:'Editorial',name:'Long article',desc:'A full reading layout with comments.',tags:['article','blog'],els:[
 ['navbarLight',{text:'The Journal|Stories|Topics|About'}],
 ['articleHeader',{}],['readingProgress',{}],['figure',{}],
 ['p',{text:'Speed is a design decision. It is made in the choice of type, the number of weights, the size of the first image and the honesty of the layout. None of it needs a framework.',w:760}],
 ['pullStat',{}],['p',{text:'The fastest page is the one that asks for the least. Every request is a promise you have to keep on a slow network.',w:760}],
 ['quote',{text:'Good performance is not a feature. It is the shape of the whole thing.',w:760}],['commentForm',{}],['footer',{}]
]},
{cat:'Editorial',name:'Magazine home',desc:'An index of stories with a lead piece.',tags:['magazine','index'],els:[
 ['navbar',{text:'The Journal|Stories|Topics|About'}],
 ['heroSplit',{text:'Notes on making things well\nEssays on design, engineering and the long work of getting the details right.',src:'https://picsum.photos/seed/mag5/1200/900'}],
 ['relatedPosts',{text:'Designing with restraint|A note on type scales|The case for fewer tools'}],
 ['blogCard',{}],['blogCard',{text:'A note on type scales\nWhy one scale, applied with discipline, beats a drawer full of sizes.',src:'https://picsum.photos/seed/mag6/700/460'}],
 ['newsletterBox',{}],['footer',{}]
]},
{cat:'Editorial',name:'Newsletter issue',desc:'A single issue with a signup block.',tags:['newsletter','email'],els:[
 ['navbarLight',{text:'The Letter|Archive|About'}],
 ['newsletterBox',{text:'One useful letter each month, no noise.'}],
 ['blogCard',{}],['blogCard',{text:'The quiet craft of page speed\nA practical look at the choices that keep pages fast.',src:'https://picsum.photos/seed/news7/700/460'}],
 ['relatedArticles',{}],['footer',{}]
]},
{cat:'Editorial',name:'Guide',desc:'A tutorial with contents and code.',tags:['guide','docs'],els:[
 ['navbarLight',{text:'Docs|Guides|Reference|Support'}],
 ['articleHeader',{text:'A short guide to layout\nEverything you need to compose a page that holds together on any screen.'}],
 ['toc',{}],['stepsList',{}],['codeBlock',{text:'<section class="wfc">\n  <h2>Start with one clear idea</h2>\n</section>'}],
 ['accordionGroup',{}],['footer',{}]
]},
{cat:'Dashboard',name:'Analytics',desc:'A reporting view with charts and a table.',tags:['analytics','charts'],els:[
 ['dashboardTopbar',{text:'Analytics|Search|Share'}],['kpiRow',{}],['lineChart',{}],['barChart',{}],['dashTable',{}],['metaRow',{text:'Updated two minutes ago|Source, warehouse|Owner, Mara'}]
]},
{cat:'Dashboard',name:'Admin home',desc:'Operations overview with activity.',tags:['admin','ops'],els:[
 ['dashboardTopbar',{text:'Overview|Search|Invite'}],['statsCards',{}],['dashTable',{}],['activityFeed',{}],['healthList',{}],['alert',{}]
]},
{cat:'Dashboard',name:'Settings',desc:'A preferences page with toggles.',tags:['settings','account'],els:[
 ['dashboardTopbar',{text:'Settings|Search|Save'}],['settingsPanel',{}],['switchRow',{}],['notificationList',{}],['alertOk',{text:'Your preferences are up to date.'}]
]},
{cat:'Dashboard',name:'Billing',desc:'Invoices, plans and usage.',tags:['billing','plans'],els:[
 ['dashboardTopbar',{text:'Billing|Search|Download'}],['kpiRow',{}],['goalPanel',{}],['tablePricing',{}],['dashTable',{}],['alertOk',{}]
]},
{cat:'Personal',name:'Personal home',desc:'A short introduction and recent writing.',tags:['personal','about'],els:[
 ['navbarLight',{text:'Alex Jordan|Writing|Work|About'}],
 ['heroSplit',{text:'Hello, I am Alex\nI write software and occasionally write about it. Currently building tools for small teams.',src:'https://picsum.photos/seed/person1/1000/1000'}],
 ['p',{text:'Most of my work sits at the join between design and engineering. I care about readable code, fast pages and the kind of interface you stop noticing.',w:760}],
 ['ul',{text:'The joy of boring technology|Why I left the platform team|Building in public, one year on'}],
 ['contactCard',{}],['footer',{}]
]},
{cat:'Personal',name:'Curriculum vitae',desc:'A structured professional profile.',tags:['cv','resume'],els:[
 ['navbarLight',{text:'Dana Whitfield|Profile|Experience|Contact'}],
 ['profileCard',{text:'Dana Whitfield\nDesign engineer working on tools that feel calm.'}],
 ['timelineSection',{text:'Northwind, design engineer|Lumen, product designer|Independent practice'}],
 ['progressList',{text:'Interface design, 92|Front end build, 84|Research, 70'}],
 ['tableSpecs',{}],['contactCard',{}],['footer',{}]
]},
{cat:'Personal',name:'Wedding',desc:'An invitation with the important details.',tags:['wedding','event'],els:[
 ['heroCenter',{text:'Sarah and Michael\nSaturday the twenty first of June, two thousand and twenty six.',bg:'#fdf8f5',ff:'Georgia,serif'}],
 ['statsRow',{text:'21 June 2026:The date|15:00:The hour|Grand Hall:The place|Chicago:City'}],
 ['figure',{src:'https://picsum.photos/seed/wedding2/1200/700',text:'The two of us, last summer.'}],
 ['eventCard',{}],['ctaBanner',{text:'Join us for dinner and dancing|Please reply before the first of May.'}],['footer',{}]
]},
{cat:'Personal',name:'Reading list',desc:'A blog index with a newsletter.',tags:['blog','personal'],els:[
 ['navbarLight',{text:'Notes|All posts|Topics|About'}],
 ['blogCard',{}],['blogCard',{text:'A note on type scales\nWhy one scale, applied with discipline, beats a drawer full of sizes.',src:'https://picsum.photos/seed/blog8/700/460'}],
 ['blogCard',{text:'Designing with restraint\nA short argument for removing one thing before adding two.',src:'https://picsum.photos/seed/blog9/700/460'}],
 ['newsletterInline',{}],['footer',{}]
]},
{cat:'Events',name:'Conference',desc:'Agenda, speakers and tickets.',tags:['conference','event'],els:[
 ['announcement',{text:'Early tickets are open until the end of April.'}],
 ['navbar',{text:'Frontier|Programme|Speakers|Venue|Tickets'}],
 ['heroCenter',{text:'A day about the craft\nOne track, six talks and long breaks for the conversations that matter.',bg:'#101318',col:'#ffffff'}],
 ['statsRow',{}],['tableSchedule',{}],['teamGrid',{}],['pricingCard',{}],['footer',{}]
]},
{cat:'Events',name:'Workshop',desc:'A small cohort with a clear promise.',tags:['workshop','course'],els:[
 ['navbarLight',{text:'Studio|Workshops|About|Contact'}],
 ['heroSplit',{text:'Design systems in practice\nA six week workshop for people who maintain a component library in the real world.',src:'https://picsum.photos/seed/work4/1200/900'}],
 ['stepsSection',{}],['pricingCard',{}],['faqBlock',{}],['footer',{}]
]},
{cat:'Events',name:'Meetup',desc:'A local gathering with a map.',tags:['meetup','local'],els:[
 ['navbar',{text:'Design Night|Next|Archive|Venue'}],
 ['coverImage',{text:'Design Night, volume twelve\nThree short talks and a long conversation.'}],
 ['eventCard',{}],['map',{}],['formBooking',{}],['footer',{}]
]},
{cat:'Agency',name:'Agency home',desc:'Services, work and proof in one page.',tags:['agency','services'],els:[
 ['navbar',{text:'Common|Work|Services|Studio|Contact'}],
 ['heroDark',{text:'We make the complicated feel simple\nStrategy, identity and digital products for teams with something to explain.'}],
 ['cols3',{text:'Strategy|Identity|Product'}],['gallery4',{}],['testimonialGrid',{}],['ctaSection',{}],['footerBig',{}]
]},
{cat:'Agency',name:'Consulting',desc:'A precise services page with proof.',tags:['consulting','b2b'],els:[
 ['navbarLight',{text:'Alder|Services|Cases|Team|Contact'}],
 ['heroSplit',{text:'Clarity before code\nWe help product teams decide what to build, then build the first version properly.',src:'https://picsum.photos/seed/consult3/1200/900'}],
 ['statsRow',{}],['featureGrid3',{}],['tableCompare',{}],['contactCard',{}],['footer',{}]
]},
{cat:'Academic',name:'College project',desc:'A four page site for a coursework submission.',tags:['college','coursework','multiple pages'],pages:[
 {name:'Home',slug:'home',title:'Coursework portfolio',desc:'A coursework site covering the brief, the research and the finished outcome.',els:[
  ['pagenav',{text:'Alex Morgan'}],
  ['overline',{text:'Department of Geography, 2026'}],
  ['h1',{text:'Coursework portfolio',fs:52}],
  ['lead',{text:'Public space and everyday life, a study of three neighbourhoods in the city.'}],
  ['divider',{}],
  ['cols3',{text:'The brief|The research|The outcome'}],
  ['section',{text:'About this submission\nIntroduce the module, your question and the argument you make. Replace this writing with your own and keep the layout as it is.'}],
  ['linkArrow',{text:'Read the coursework',href:'#/coursework'}],
  ['footer',{text:'Alex Morgan, 2026. Coursework for the module.|Home|About|Coursework|Contact'}]
 ]},
 {name:'About',slug:'about',title:'About the project',desc:'The question, the method and the reasons behind the project.',els:[
  ['pagenav',{text:'Alex Morgan'}],
  ['h1',{text:'About this project',fs:44}],
  ['lead',{text:'A short introduction to the module, the question and why it matters.'}],
  ['h2',{text:'The question'}],
  ['p',{text:'State the question in one or two sentences. Explain the context, then say what the reader should expect from the pages that follow.'}],
  ['h2',{text:'The method'}],
  ['ol',{text:'Read the required literature|Collect the evidence|Analyse the findings|Write the argument'}],
  ['quote',{text:'A quotation that frames the argument, with the author and the year in the text below.'}],
  ['h2',{text:'Scope'}],
  ['ul',{text:'Three neighbourhoods|Twelve interviews|One term of fieldwork'}],
  ['footer',{text:'Alex Morgan, 2026. Coursework for the module.|Home|About|Coursework|Contact'}]
 ]},
 {name:'Coursework',slug:'coursework',title:'Coursework',desc:'The written submission, the evidence and the references.',els:[
  ['pagenav',{text:'Alex Morgan'}],
  ['h1',{text:'Coursework',fs:42}],
  ['timeText',{text:'Submitted 12 May 2026'}],
  ['h2',{text:'Summary'}],
  ['p',{text:'Summarise the argument in a short paragraph. A reader should understand the claim, the evidence and the conclusion before reading the rest.'}],
  ['h2',{text:'Key terms'}],
  ['defList',{text:'Public space, land that is open to everyone|Third place, a setting that is neither home nor work|Walkability, how easily an area can be crossed on foot'}],
  ['h2',{text:'Findings'}],
  ['ul',{text:'Footpaths carry the most daily use|Shade changes how long people stay|Benches are used in groups, not alone'}],
  ['h2',{text:'References'}],
  ['ol',{text:'Author, A. 2024. Title of the source. Publisher.|Author, B. 2022. Title of the article. Journal, volume, pages.|Author, C. 2020. Title of the report. Organisation.'}],
  ['footer',{text:'Alex Morgan, 2026. Coursework for the module.|Home|About|Coursework|Contact'}]
 ]},
 {name:'Contact',slug:'contact',title:'Contact',desc:'How to reach the author and the module tutor.',els:[
  ['pagenav',{text:'Alex Morgan'}],
  ['h1',{text:'Contact',fs:44}],
  ['lead',{text:'Use this page for your email, your student number and the details your tutor needs.'}],
  ['defList',{text:'Email, alex@example.edu|Student number, 20461873|Module, Public space and everyday life'}],
  ['address',{text:'Department of Geography\nUniversity of the city\n12 College Road'}],
  ['h2',{text:'Office hours'}],
  ['p',{text:'Tuesday and Thursday, 14:00 to 16:00, room 214. Email ahead so we can plan the meeting.'}],
  ['footer',{text:'Alex Morgan, 2026. Coursework for the module.|Home|About|Coursework|Contact'}]
 ]}
]},
{cat:'Academic',name:'Assignment report',desc:'A structured report with headings and references.',tags:['assignment','report','essay'],els:[
 ['overline',{text:'Module code, 2026'}],
 ['h1',{text:'Assignment report title',fs:40}],
 ['timeText',{text:'Submitted 12 May 2026'}],
 ['lead',{text:'A one sentence summary of the argument and the evidence behind it.'}],
 ['h2',{text:'Introduction'}],
 ['p',{text:'Open with the question, say why it matters and set out the order of the report. Keep this section to one or two paragraphs.'}],
 ['h2',{text:'Method'}],
 ['ol',{text:'Describe the sources you used|Explain how you selected them|Say how you analysed the evidence'}],
 ['h2',{text:'Findings'}],
 ['p',{text:'Present the evidence in a clear order. One idea per paragraph, with the source named in the text.'}],
 ['ul',{text:'The first finding, with its source|The second finding, with its source|The pattern that connects them'}],
 ['h2',{text:'Discussion'}],
 ['p',{text:'Explain what the findings mean, where the argument is weaker and what a reader should take away.'}],
 ['h2',{text:'Conclusion'}],
 ['p',{text:'Return to the question and answer it in two sentences. Do not add new evidence here.'}],
 ['h2',{text:'References'}],
 ['ol',{text:'Author, A. 2024. Title of the source. Publisher.|Author, B. 2022. Title of the article. Journal, volume, pages.|Author, C. 2020. Title of the report. Organisation.'}],
 ['footnote',{text:'Word count, 2,480. Figures are your own unless stated.'}]
]},
{cat:'Academic',name:'Lab report',desc:'Aim, method, results and discussion for a practical.',tags:['lab','science','report'],els:[
 ['overline',{text:'Practical two, 2026'}],
 ['h1',{text:'Lab report title',fs:38}],
 ['timeText',{text:'Submitted 5 March 2026'}],
 ['defList',{text:'Author, Alex Morgan|Group, B|Demonstrator, Dr Patel'}],
 ['h2',{text:'Aim'}],
 ['p',{text:'State what the experiment sets out to measure and the prediction you made before starting.'}],
 ['h2',{text:'Method'}],
 ['ol',{text:'Set up the apparatus as shown in the diagram|Record the starting values|Repeat the measurement three times|Record the result for each run'}],
 ['h2',{text:'Results'}],
 ['p',{text:'Report the numbers without interpretation. Put the full table in an appendix if it is long.'}],
 ['figure',{src:'https://picsum.photos/seed/labreport/1200/700',text:'Figure 1, the apparatus in place before the first run.'}],
 ['h2',{text:'Discussion'}],
 ['p',{text:'Explain what the results show, compare them with the prediction and name the main source of error.'}],
 ['h2',{text:'Conclusion'}],
 ['p',{text:'One short paragraph that states the result and whether the aim was met.'}],
 ['h2',{text:'References'}],
 ['ul',{text:'Author, A. 2023. Title of the source. Publisher.|Author, B. 2021. Title of the paper. Journal, volume, pages.'}]
]}
];
TPL.push(
{cat:'Academic',name:'Dissertation report',desc:'A complete research report with abstract, method, results and references.',blurb:'A structured report for a final year project or dissertation. It leads with the research question, sets out the method and ethics, presents a results table, and closes with a full reference list and declaration.',tags:['research','report','university'],new:true,includes:['Research question and abstract','Method, ethics and results table','Harvard style references','Declaration and word count'],els:[
 ['pagenav',{text:'Research project'}],
 ['academicTitle',{}],['abstractBlock',{}],['keywords',{}],['researchQuestion',{}],
 ['methodologySection',{}],['resultsTable',{}],['figure',{text:'Figure 1. Reported trust by team size, collected in March 2026.'}],
 ['citationList',{}],['declarationBlock',{}],['wordCount',{}],['footerMinimal',{text:'Mara Ellis 2026|References|Declaration'}]
]},
{cat:'Academic',name:'Experiment report',desc:'A practical write up with method, results, figure notes and an appendix.',blurb:'Built for science and engineering submissions. The layout keeps the method and results close together, gives figures a proper note, and leaves an appendix for raw readings and the risk assessment.',tags:['lab','science','report'],new:true,includes:['Title and abstract','Method and ethics note','Results table with figure note','Appendix and references'],els:[
 ['pagenav',{text:'Lab report'}],
 ['academicTitle',{text:'Measuring heat loss in a closed vessel\nA controlled experiment across four insulation types\nMara Ellis, Lab group B'},{}],
 ['abstractBlock',{text:'Abstract\nThis experiment compared four insulation materials under the same starting conditions. The cork sample retained heat for the longest period, while the untreated control lost heat fastest.'}],
 ['ethicsNote',{}],['methodologySection',{}],['resultsTable',{}],['figure',{text:'Figure 1. Temperature against time for each sample.'}],
 ['figureNote',{}],['appendixBlock',{}],['citationList',{}],['footerMinimal',{text:'Lab group B 2026|Appendix|References'}]
]},
{cat:'Academic',name:'Literature review',desc:'A reading led essay with themes, quotations and a full bibliography.',blurb:'A calm editorial layout for a review of the literature. Use the themed sections to organise sources by argument rather than by author, and keep every quotation and reference in one visible chain.',tags:['essay','reading','research'],new:true,includes:['Themed sections','Pull quote and key statistic','Reference list','Reading schedule block'],els:[
 ['pagenav',{text:'Literature review'}],
 ['academicTitle',{text:'Trust, distance and the written word\nA review of the literature on distributed team communication\nMara Ellis, 2026'},{}],
 ['abstractBlock',{text:'Abstract\nThe literature on distributed teams agrees that trust is built through predictable signals rather than constant contact. This review groups the evidence into three themes, rhythm, written clarity and visible competence.'}],
 ['keywords',{text:'Keywords|Distributed teams|Trust|Written communication|Review'}],
 ['articleBody',{text:'Theme one, rhythm\nThe strongest studies describe trust as a product of predictability. Teams that publish a clear cadence of updates report higher confidence in each other, even when they meet less often.|Theme two, clarity\nWritten updates reduce ambiguity because they can be read twice. Several authors argue that the quality of the written record matters more than the medium used to share it.|Theme three, visible competence\nTrust also grows when people can see the work. Short demonstrations and open drafts do more than status meetings.'}],
 ['pullStat',{text:'Across twelve studies, the frequency of video calls had no consistent relationship with reported trust.'}],
 ['citationList',{}],['readingList',{}],['footerMinimal',{text:'Mara Ellis 2026|References|Reading list'}]
]},
{cat:'Academic',name:'Research project site',desc:'Four linked pages for a full research project, from question to references.',blurb:'A multi page presentation of a research project. The page menu ties the question, method, findings and references together, which makes it easy for a tutor or panel to move through the argument in order.',tags:['research','multi page','defence'],new:true,includes:['Four pages with a working menu','Question and abstract','Method and ethics','Results and references'],pages:[
 {name:'Overview',slug:'overview',title:'Trust at a distance, project overview',desc:'The research question, abstract and keywords for a study of distributed teams.',els:[
  ['pagenav',{text:'Trust at a distance'}],['academicTitle',{}],['abstractBlock',{}],['researchQuestion',{}],['keywords',{}],['wordCount',{}],['footerMinimal',{text:'Mara Ellis 2026|Overview|Method'}]
 ]},
 {name:'Method',slug:'method',title:'Method and ethics',desc:'The research design, sample and ethical approval for the study.',els:[
  ['pagenav',{text:'Trust at a distance'}],['sectionIntro',{text:'How the study was carried out\nA sequential design with interviews followed by a survey of 148 people.'}],['methodologySection',{}],['ethicsNote',{}],['figure',{text:'Figure 1. The two phases of the study.'}],['citationList',{text:'References\nBrown, A. 2024. Trust at a distance. Journal of Work, 12, pages 44 to 61.'}],['footerMinimal',{text:'Mara Ellis 2026|Method|Results'}]
 ]},
 {name:'Results',slug:'results',title:'Results and discussion',desc:'What the interviews and survey found, with a results table and reflection.',els:[
  ['pagenav',{text:'Trust at a distance'}],['h2',{text:'Findings',w:900,fs:34}],['resultsTable',{}],['pullStat',{text:'Teams that wrote a daily update reported higher trust than teams that met more often.'}],['reflectionBox',{}],['figure',{text:'Figure 2. Written updates against reported trust.'}],['footerMinimal',{text:'Mara Ellis 2026|Results|References'}]
 ]},
 {name:'References',slug:'references',title:'References and appendix',desc:'The full reference list, glossary and supporting appendix.',els:[
  ['pagenav',{text:'Trust at a distance'}],['citationList',{}],['glossary',{}],['appendixBlock',{}],['declarationBlock',{}],['footerMinimal',{text:'Mara Ellis 2026|References|Appendix'}]
 ]}
]},
{cat:'Academic',name:'Course portfolio',desc:'A four page portfolio for a module, with artefacts and a reflection.',blurb:'A submission friendly portfolio that shows the work, explains the thinking and ends with a reflection and references. Each page has a menu, so an assessor can move between artefacts without a separate contents page.',tags:['portfolio','module','reflection'],new:true,includes:['Four linked pages','Artefact cards with captions','Reflection and reading','Reference list'],pages:[
 {name:'Home',slug:'home',title:'Course portfolio, Mara Ellis',desc:'An introduction to a module portfolio in design and communication.',els:[
  ['pagenav',{text:'Course portfolio'}],['academicTitle',{text:'Designing for clarity\nA module portfolio in visual communication\nMara Ellis, MED 402'}],['sectionIntro',{text:'What this portfolio shows\nThree artefacts, the thinking behind each one, and an honest reflection on what changed between the first and last.'}],['cols3',{text:'Artefact one, the briefing page|Artefact two, the reading guide|Artefact three, the final report'}],['wordCount',{text:'2,418 words|Excluding references and appendices'}],['footerMinimal',{text:'Mara Ellis 2026|Home|Artefacts'}]
 ]},
 {name:'Artefacts',slug:'artefacts',title:'Artefacts and process',desc:'Three pieces of work with captions and design decisions.',els:[
  ['pagenav',{text:'Course portfolio'}],['h2',{text:'Artefacts',w:900,fs:36}],['gallery3',{}],['figure',{text:'Figure 1. The reading guide after the second round of feedback.'}],['articleBody',{text:'Artefact one, the briefing page\nThe first artefact condensed a twelve page brief into one page. The main decision was to put the deadline and the deliverable above the reading list.|Artefact two, the reading guide\nThis piece was rebuilt after feedback that the first version assumed too much. The second version adds a short note beside every source.'}],['footerMinimal',{text:'Mara Ellis 2026|Artefacts|Reflection'}]
 ]},
 {name:'Reflection',slug:'reflection',title:'Reflection',desc:'What changed in the work and what would happen next.',els:[
  ['pagenav',{text:'Course portfolio'}],['h2',{text:'Reflection',w:900,fs:36}],['reflectionBox',{}],['quoteSection',{text:'The work got simpler when I stopped trying to show everything.|Mara Ellis'}],['readingList',{}],['footerMinimal',{text:'Mara Ellis 2026|Reflection|References'}]
 ]},
 {name:'References',slug:'references',title:'References',desc:'Sources used across the portfolio.',els:[
  ['pagenav',{text:'Course portfolio'}],['citationList',{}],['declarationBlock',{}],['submissionBox',{}],['footerMinimal',{text:'Mara Ellis 2026|References'}]
 ]}
]},
{cat:'Academic',name:'Seminar paper',desc:'A short paper with a clear argument, quotation and reference list.',blurb:'A compact paper for seminars and tutorials. It keeps the argument in view, gives one quotation room to breathe, and ends with a reference list that is ready to check.',tags:['paper','seminar','writing'],new:true,includes:['Title and abstract','Argument sections','Quotation and word count','Reference list'],els:[
 ['pagenav',{text:'Seminar paper'}],['academicTitle',{text:'The cost of constant contact\nA short paper on attention in distributed teams\nMara Ellis'},{}],['abstractBlock',{}],['articleBody',{text:'The argument\nConstant contact feels like commitment, but it often replaces the work of making decisions. A team that writes a clear update has to choose what matters before it shares.|The evidence\nStudies of meeting load show that the hours saved by written updates are usually spent on the work itself, not on idle time.|The counterpoint\nWritten updates can become performative. The paper argues for short, honest notes rather than polished reports.'}],['quoteSection',{text:'A good update is a decision, written down where everyone can see it.|Mara Ellis'}],['citationList',{}],['wordCount',{}],['footerMinimal',{text:'Mara Ellis 2026|References'}]
]},
{cat:'Academic',name:'Case study report',desc:'Executive summary, background, findings and recommendations.',blurb:'A professional report structure for business and social science modules. It moves from the summary through context and findings to specific recommendations, with a marking grid to check the brief.',tags:['case study','business','report'],new:true,includes:['Executive summary','Context and findings','Recommendations table','Marking grid and declaration'],els:[
 ['pagenav',{text:'Case study report'}],['academicTitle',{text:'Rebuilding a release process\nA case study of one product team over six months\nMara Ellis, 2026'},{}],['abstractBlock',{text:'Executive summary\nThe team replaced a weekly release meeting with a written decision log. Lead time fell by nine days and the number of urgent fixes fell by half.'}],['sectionIntro',{text:'The situation\nA twelve person team had grown from three. The old process depended on people remembering what had been agreed in a room.'}],['resultsTable',{}],['articleBody',{text:'What changed\nThe team moved every decision into a shared log with an owner and a date. Releases became smaller and more frequent.|What it cost\nThe first month added about an hour of writing each week. After that, meeting time fell by two hours.'}],['markingGrid',{}],['citationList',{}],['declarationBlock',{}],['footerMinimal',{text:'Mara Ellis 2026|References|Declaration'}]
]},
{cat:'Education',name:'Course site',desc:'A four page course site with syllabus, assignments and readings.',blurb:'A complete course hub for a module or short course. Students can find the outline, the weekly schedule, the assignment brief and the reading list without opening a PDF.',tags:['course','teaching','multi page'],new:true,includes:['Four linked pages','Syllabus and schedule','Assignment brief and marking grid','Reading list'],pages:[
 {name:'Home',slug:'home',title:'Design systems in practice, course home',desc:'An introduction to a six week course on design systems.',els:[
  ['pagenav',{text:'Design systems in practice'}],['heroMinimal',{text:'Design systems in practice.\nA six week course for people who make interfaces and the rules behind them.'}],['statsBanner',{text:'6|Weeks|12|Lessons|1|Final project|24|Places'}],['courseCard',{}],['sectionIntro',{text:'What you will leave with\nA working component library, a written rationale and a critique you can defend in a portfolio review.'}],['footerMinimal',{text:'Course home 2026|Syllabus|Assignments'}]
 ]},
 {name:'Syllabus',slug:'syllabus',title:'Syllabus and weekly schedule',desc:'The weekly topics, session times and rooms for the course.',els:[
  ['pagenav',{text:'Design systems in practice'}],['h2',{text:'Syllabus',w:900,fs:36}],['tableSchedule',{}],['readingList',{}],['lectureRecap',{}],['footerMinimal',{text:'Course home 2026|Syllabus|Readings'}]
 ]},
 {name:'Assignments',slug:'assignments',title:'Assignments and marking',desc:'The brief, the marking criteria and the submission details.',els:[
  ['pagenav',{text:'Design systems in practice'}],['h2',{text:'Assignments',w:900,fs:36}],['assignmentBrief',{}],['markingGrid',{}],['submissionBox',{}],['wordCount',{}],['footerMinimal',{text:'Course home 2026|Assignments'}]
 ]},
 {name:'Readings',slug:'readings',title:'Reading list',desc:'The core and optional reading for each week.',els:[
  ['pagenav',{text:'Design systems in practice'}],['h2',{text:'Readings',w:900,fs:36}],['readingList',{}],['citationList',{}],['alert',{}],['footerMinimal',{text:'Course home 2026|Readings'}]
 ]}
]},
{cat:'Education',name:'Lecture notes',desc:'A study page that turns a lecture into something revisitable.',blurb:'A clean revision layout with the lecture claims, key terms, a reading schedule and space for your own notes. It is designed to be printed or kept open beside a notebook.',tags:['notes','study','revision'],new:true,includes:['Lecture recap','Glossary','Reading schedule','Key quotation'],els:[
 ['pagenav',{text:'Lecture notes'}],['h2',{text:'Communication and trust',w:900,fs:36}],['postMetaBar',{text:'12 March 2026|MED 402|Week 4'}],['lectureRecap',{}],['pullStat',{text:'The strongest predictor of trust was not contact time, it was predictability.'}],['glossary',{}],['readingList',{}],['footerMinimal',{text:'MED 402 2026|Notes|Readings'}]
]},
{cat:'Education',name:'Student portfolio',desc:'A graduate portfolio with projects, process and a contact block.',blurb:'A confident portfolio for a student or early career designer. It leads with a clear point of view, shows three projects with process notes, and makes the contact route obvious.',tags:['portfolio','graduate','design'],new:true,includes:['Point of view hero','Three project cards','Process and code sample','Contact block'],els:[
 ['navbarMinimal',{text:'Mara Ellis|Work'}],['heroSplit',{text:'I make complex things easier to read\nDesign student working across editorial, interface and research. Looking for a first role in a small team.',src:'https://picsum.photos/seed/studentPort/1200/900'}],['gallery3',{}],['cols3',{text:'Editorial system, a reading guide|Interface study, a booking flow|Research, trust in remote teams'}],['splitFeature',{text:'Process over polish\nEvery project here started with a question, not a mood board.',src:'https://picsum.photos/seed/studentProcess/900/700'}],['contactCard',{text:'Let us talk\nAvailable from September 2026.'}],['footerMinimal',{text:'Mara Ellis 2026|Work|Contact'}]
]},
{cat:'Events',name:'Conference site',desc:'Four pages for a conference, with speakers, schedule and tickets.',blurb:'A complete event site. The home page sells the day, the speaker and schedule pages answer the practical questions, and the ticket page keeps the price and the small print together.',tags:['conference','event','multi page'],new:true,includes:['Four linked pages','Speaker and schedule pages','Ticket tiers and FAQ','Venue and contact details'],pages:[
 {name:'Home',slug:'home',title:'Field Notes 2026, a conference on craft',desc:'A one day conference about design, engineering and the details that last.',els:[
  ['pagenav',{text:'Field Notes 2026'}],['heroDark',{text:'Field Notes 2026\nOne day, twelve sessions and a room full of people who care about the details.'}],['announcement',{text:'Early tickets are open until 30 April.'}],['statsBanner',{text:'12|Sessions|18|Speakers|420|Seats|1|Day'}],['sectionIntro',{text:'Why come\nNo keynote theatre. Every session is a working conversation with someone who has shipped the thing they are describing.'}],['teamSection',{text:'Speakers\nA mix of designers, engineers and writers.'}],['footerMinimal',{text:'Field Notes 2026|Speakers|Tickets'}]
 ]},
 {name:'Speakers',slug:'speakers',title:'Speakers',desc:'The people speaking at Field Notes 2026.',els:[
  ['pagenav',{text:'Field Notes 2026'}],['h2',{text:'Speakers',w:900,fs:38}],['teamSection',{}],['testimonialLarge',{text:'The best single day I have spent on craft in years.|A previous attendee'}],['footerMinimal',{text:'Field Notes 2026|Speakers|Schedule'}]
 ]},
 {name:'Schedule',slug:'schedule',title:'Schedule',desc:'The full day, session by session.',els:[
  ['pagenav',{text:'Field Notes 2026'}],['h2',{text:'Schedule',w:900,fs:38}],['tableSchedule',{}],['tabsStatic',{text:'Main hall|Studio A|Studio B'}],['openingHours',{text:'Doors, 08:30|First session, 09:30|Close, 18:00'}],['footerMinimal',{text:'Field Notes 2026|Schedule|Tickets'}]
 ]},
 {name:'Tickets',slug:'tickets',title:'Tickets',desc:'Prices, what is included and the refund policy.',els:[
  ['pagenav',{text:'Field Notes 2026'}],['h2',{text:'Tickets',w:900,fs:38}],['pricing3',{text:'Standard,120|Team,320|Student,45'}],['faqBlock',{}],['contactCard',{text:'Questions about the day\nWrite to the team and we will reply within a day.'}],['footerMinimal',{text:'Field Notes 2026|Tickets'}]
 ]}
]},
{cat:'Events',name:'Workshop page',desc:'A single page for a paid workshop with a booking form.',blurb:'A focused page for a small workshop. It sets out who it is for, what happens on the day, the price and a simple booking form, without a long sales page.',tags:['workshop','booking','event'],new:true,includes:['Outcome led hero','What is included','Schedule and price','Booking form'],els:[
 ['navbarMinimal',{text:'Aster Workshops|Book'}],['heroSplit',{text:'A day with your design system\nA small, practical workshop for teams who have a component library and want to use it properly.',src:'https://picsum.photos/seed/workshopDay/1200/900'}],['statsBanner',{text:'1|Day|12|People|2|Facilitators|1|System'}],['detailsGrid',{text:'Who it is for|Teams of three to twelve|What to bring|A component library and a laptop|Format|Short talks, then work on your own system|Price|1,200 for the team'}],['tableSchedule',{}],['formBooking',{text:'Reserve a place'}],['footerMinimal',{text:'Aster Workshops 2026|Book|Contact'}]
]},
{cat:'Events',name:'Community meetup',desc:'A friendly meetup page with the next date and a signup.',blurb:'A lightweight page for a recurring meetup. It puts the next date and place first, introduces the hosts, and collects interest without a heavy form.',tags:['meetup','community','event'],new:true,includes:['Next date hero','Hosts and format','Upcoming sessions','Email signup'],els:[
 ['navbarMinimal',{text:'Tuesday Studio|Join'}],['heroMinimal',{text:'A room, a topic and no slides.\nA monthly meetup for people who make things on the web.'}],['eventCard',{text:'Trust and the written word\n28 April, 18:30, Studio A'}],['teamSection',{text:'Who runs it\nTwo hosts and a rotating guest.'}],['timelineSection',{text:'April, trust and writing|May, performance budgets|June, open critique'}],['newsletterSignup',{text:'One note before each meetup\nNo list sharing and no spam.'}],['footerMinimal',{text:'Tuesday Studio 2026|Join|Contact'}]
]});
TPL.push(
{cat:'Restaurant',name:'Restaurant site',desc:'A four page restaurant site with menu, story and visit details.',blurb:'A warm, image led restaurant site. The menu page keeps dishes and prices scannable, the story page gives the kitchen a voice, and the visit page answers every practical question in one place.',tags:['restaurant','menu','multi page'],new:true,includes:['Four linked pages','Full menu with prices','Story and team','Map, hours and booking'],pages:[
 {name:'Home',slug:'home',title:'Bramble, a neighbourhood restaurant',desc:'Seasonal cooking, a short menu and a room that feels like home.',els:[
  ['pagenav',{text:'Bramble'}],['heroImage',{text:'Cooked simply, served slowly\nA short menu that changes with the market.',src:'https://picsum.photos/seed/brambleHero/1600/900'}],['sectionIntro',{text:'A small room and a short menu\nWe cook what is good that week, which means the menu is never quite the same twice.'}],['menuList',{}],['openingHours',{}],['gallery3',{}],['footerMinimal',{text:'Bramble 2026|Menu|Visit'}]
 ]},
 {name:'Menu',slug:'menu',title:'Menu',desc:'The current menu, with prices and notes on allergens.',els:[
  ['pagenav',{text:'Bramble'}],['h2',{text:'This week',w:900,fs:38}],['sectionIntro',{text:'Small plates and one long table\nThe kitchen writes the menu on Monday and changes it when the market runs out.'}],['menuList',{text:'Burrata, olive oil, sea salt, 12|Grilled leeks, hazelnut, 11|Roast chicken, salsa verde, 24|Market fish, brown butter, 26|Olive oil cake, cream, 9'}],['divider',{}],['menuList',{text:'Sourdough, cultured butter, 5|Radishes, anchovy, 7|Beef shin, mustard, 23|Greens, lemon, 6|Chocolate, salt, 8'}],['alert',{text:'Please tell us about allergies when you book. The kitchen can adapt most dishes.'}],['footerMinimal',{text:'Bramble 2026|Menu|Visit'}]
 ]},
 {name:'Story',slug:'story',title:'Our story',desc:'How Bramble began and who cooks the food.',els:[
  ['pagenav',{text:'Bramble'}],['heroSplit',{text:'A restaurant that grew from a market stall\nWe started with a folding table and one dish. Ten years later the room is bigger, the menu is shorter and the idea is the same.',src:'https://picsum.photos/seed/brambleStory/1200/900'}],['articleBody',{text:'The first year\nWe cooked for forty people a week and learned the menu by heart. The best sellers were always the simplest dishes.|The room\nThe dining room was a former hardware shop. We kept the shelves and most of the light.|The kitchen\nFive people, one service, no shortcuts on the stock.'}],['quoteSection',{text:'Good food is mostly a question of paying attention.|The kitchen'}],['teamSection',{text:'The people\nA small team that has cooked together for years.'}],['footerMinimal',{text:'Bramble 2026|Story|Visit'}]
 ]},
 {name:'Visit',slug:'visit',title:'Visit',desc:'Opening hours, address and booking.',els:[
  ['pagenav',{text:'Bramble'}],['h2',{text:'Visit',w:900,fs:38}],['split',{text:'Find us\nFour minutes from the station, on the corner with the green door.'}],['map',{}],['address',{}],['openingHours',{}],['formBooking',{}],['footerMinimal',{text:'Bramble 2026|Visit|Book'}]
 ]}
]},
{cat:'Restaurant',name:'Cafe page',desc:'A one page cafe site with menu, hours and map.',blurb:'A compact cafe site for a small team. It puts the menu and the opening hours above the fold, then gives the room a little personality with photographs and a short note.',tags:['cafe','menu','local'],new:true,includes:['Menu and prices','Opening hours','Photographs','Map and contact'],els:[
 ['navbarMinimal',{text:'Fig and Field|Visit'}],['heroMinimal',{text:'Coffee, toast and a table by the window.\nA small cafe on the corner, open from seven every day.'}],['menuList',{text:'Flat white, 3.40|Filter, 3.00|Sourdough toast, 4.50|Eggs, greens, 9.00|Seasonal cake, 4.00'}],['gallery3',{}],['openingHours',{}],['map',{}],['address',{}],['footerMinimal',{text:'Fig and Field 2026|Visit|Contact'}]
]},
{cat:'Restaurant',name:'Bakery page',desc:'A warm bakery page with a product grid and opening hours.',blurb:'A short, appetite led page for a bakery. It pairs one strong product image with a simple grid of what is baked that day, then gives the practical details.',tags:['bakery','food','shop'],new:true,includes:['Product hero','Daily bakes','Story block','Hours and newsletter'],els:[
 ['announcement',{text:'Fresh loaves out at eight and again at two.'}],['navbarMinimal',{text:'Field Bakery|Order'}],['heroProduct',{text:'Baked this morning\nLong fermented, stone milled flour and nothing you cannot pronounce.',src:'https://picsum.photos/seed/bakeryHero/1200/1000'}],['sectionIntro',{text:'What is on the counter\nA short list, baked in small batches and sold until it runs out.'}],['productGrid',{text:'Country loaf, 5|Rye and seed, 6|Cardamom bun, 3.60'}],['splitFeature',{text:'The starter is older than the shop\nWe feed it twice a day and have done since 2019.',src:'https://picsum.photos/seed/bakeryStory/900/700'}],['openingHours',{}],['newsletterSignup',{text:'Know what is baking\nA short note on Friday with the weekend list.'}],['footerMinimal',{text:'Field Bakery 2026|Order|Visit'}]
]},
{cat:'Commerce',name:'Market store',desc:'A calm shop home with a collection, filters and products.',blurb:'A storefront with an editorial eye. The collection header sets the season, the filter bar keeps browsing quick, and the product grid stays legible at every size.',tags:['shop','store','collection'],new:true,includes:['Collection header','Filter bar','Six product grid','Shipping and newsletter'],els:[
 ['navbarMinimal',{text:'Field|Shop'}],['collectionHeader',{}],['filterBar',{text:'All|New|Tops|Bottoms|Accessories'}],['productGrid',{text:'Washed shirt, 78|Merino crew, 96|Canvas tote, 38|Wool cap, 32|Field notebook, 18|Linen apron, 54'}],['bannerBar',{text:'Free shipping over 75 and thirty day returns.'}],['trustBadges',{}],['newsletterSignup',{text:'First pick of each drop\nOne note a month, no noise.'}],['footerMinimal',{text:'Field 2026|Shop|Returns'}]
]},
{cat:'Commerce',name:'Product launch',desc:'A single product page with gallery, detail and reviews.',blurb:'A focused product page for one object. Large images carry the design, the detail grid answers the practical questions, and the review summary adds proof without a wall of text.',tags:['product','launch','shop'],new:true,includes:['Product hero and price','Image gallery','Specification cards','Reviews, FAQ and buy bar'],els:[
 ['navbarMinimal',{text:'Aster Goods|Shop'}],['heroProduct',{}],['pressLogos',{}],['productGallery',{}],['detailsGrid',{}],['reviewSummary',{}],['faqBlock',{}],['stickyBuyBar',{}],['footerMinimal',{text:'Aster Goods 2026|Shop|Support'}]
]},
{cat:'Nonprofit',name:'Charity site',desc:'Four pages for a charity, from mission to donations.',blurb:'A complete charity site with room for the mission, the programmes and a clear donation path. Each page keeps the action visible without shouting.',tags:['charity','nonprofit','multi page'],new:true,includes:['Four linked pages','Mission and impact','Programme cards','Donation tiers and FAQ'],pages:[
 {name:'Home',slug:'home',title:'The Green Room, a community charity',desc:'A neighbourhood charity turning empty spaces into places to learn and meet.',els:[
  ['pagenav',{text:'The Green Room'}],['heroImage',{text:'Every street needs a room\nWe turn empty shopfronts into free spaces for learning, advice and company.',src:'https://picsum.photos/seed/charityHero/1600/900'}],['statsBanner',{text:'7|Rooms open|1,240|People helped|86|Volunteers|12|Years'}],['sectionIntro',{text:'What we do\nWe take on empty spaces and hand them to the people who live around them.'}],['cols3',{text:'Homework clubs|Advice surgeries|Community kitchens'}],['ctaBanner',{text:'A room costs 400 a month to keep open|Give what you can, or give a few hours.'}],['footerMinimal',{text:'The Green Room 2026|About|Donate'}]
 ]},
 {name:'About',slug:'about',title:'About us',desc:'How the charity began and how it is run.',els:[
  ['pagenav',{text:'The Green Room'}],['heroSplit',{text:'It started with one empty shop and a spare set of keys\nThe first room opened in 2014. There are seven now, all run with volunteers and a very small staff team.',src:'https://picsum.photos/seed/charityAbout/1200/900'}],['articleBody',{text:'How we work\nEvery room is led by a local committee. They decide the opening hours, the programmes and the rules.|Where the money goes\nEighty six pence in every pound pays for rent, heat and the people who keep the doors open.'}],['teamSection',{text:'Trustees and staff\nA small team with deep local roots.'}],['declarationBlock',{text:'Registered charity\nRegistered in England and Wales, number 1184220.'}],['footerMinimal',{text:'The Green Room 2026|About|Donate'}]
 ]},
 {name:'Programmes',slug:'programmes',title:'Programmes',desc:'The clubs and services run from each room.',els:[
  ['pagenav',{text:'The Green Room'}],['h2',{text:'Programmes',w:900,fs:38}],['sectionIntro',{text:'What happens inside\nAll programmes are free. Some need a booking, most do not.'}],['cols3',{text:'Homework club, weekdays after school|Advice surgery, Tuesday and Thursday|Community kitchen, Saturday mornings'}],['caseStudyCard',{text:'A room that became a routine|The Tuesday advice surgery now sees forty people a week.|40|Weekly visits|12|Volunteers|2|Years running'}],['formNewsletter',{text:'Hear when a new room opens.'}],['footerMinimal',{text:'The Green Room 2026|Programmes|Donate'}]
 ]},
 {name:'Donate',slug:'donate',title:'Donate',desc:'What a gift pays for and how to give.',els:[
  ['pagenav',{text:'The Green Room'}],['h2',{text:'Donate',w:900,fs:38}],['pricing3',{text:'Friend,12|Room keeper,400|One off,25'}],['trustStrip',{text:'Every gift is tracked|Annual accounts are public|No cold calls'}],['faqBlock',{}],['contactCard',{text:'Talk to the team\nWe are happy to answer questions before you give.'}],['footerMinimal',{text:'The Green Room 2026|Donate|Contact'}]
 ]}
]},
{cat:'Nonprofit',name:'Community group',desc:'A friendly page for a local group with events and a join form.',blurb:'A small site for a residents group, club or society. It keeps events, people and joining in one place, with a tone that sounds like a neighbour rather than a brand.',tags:['community','club','local'],new:true,includes:['Welcome hero','Upcoming events','Who is involved','Join form and gallery'],els:[
 ['navbarMinimal',{text:'Riverside Society|Join'}],['heroMinimal',{text:'A neighbourhood is a habit of showing up.\nWe meet on the first Thursday, walk on Sundays and fix things together.'}],['eventCard',{}],['eventCard',{text:'Spring litter pick\n6 April, 10:00, Riverside gate'}],['teamSection',{text:'The committee\nFive people and a shared inbox.'}],['gallery3',{}],['formContact',{text:'Join the list'}],['footerMinimal',{text:'Riverside Society 2026|Join|Contact'}]
]},
{cat:'Nonprofit',name:'Fundraiser',desc:'A single campaign page with a goal, story and donation block.',blurb:'A campaign page designed to make the ask clear. The progress block shows the goal, the story explains why it matters, and the donation tiers give people an easy entry point.',tags:['fundraiser','campaign','donate'],new:true,includes:['Campaign hero','Progress and goal','Story sections','Donation tiers and answers'],els:[
 ['navbarMinimal',{text:'Save the Hall|Donate'}],['heroImage',{text:'Help us keep the hall open\nThe roof needs work before winter. We are 68 percent of the way there.',src:'https://picsum.photos/seed/hallCampaign/1600/900'}],['goalPanel',{text:'Roof fund\nWe need 42,000 before October.'}],['articleBody',{text:'Why the hall matters\nIt hosts the food bank, two after school clubs and every birthday party on the street.|What the work involves\nA full roof replacement, new insulation and safe access to the fire escape.|What happens if we do not reach the goal\nWe close the main room from November and move everything into the smaller side hall.'}],['pricing3',{text:'Give once,10|Give monthly,25|Name a slate,250'}],['faqBlock',{}],['footerMinimal',{text:'Save the Hall 2026|Donate|Contact'}]
]},
{cat:'Health',name:'Clinic site',desc:'Four pages for a clinic, with services, team and appointments.',blurb:'A calm, trustworthy clinic site. Services are explained in plain language, the team page puts faces to names, and appointments sit beside the hours and the location.',tags:['clinic','health','multi page'],new:true,includes:['Four linked pages','Service explanations','Practitioner profiles','Appointment form and hours'],pages:[
 {name:'Home',slug:'home',title:'Linden Clinic, care close to home',desc:'A neighbourhood clinic offering physiotherapy, women health and general practice.',els:[
  ['pagenav',{text:'Linden Clinic'}],['heroMinimal',{text:'Care that takes the time it needs.\nA small clinic with same week appointments and clinicians who explain the plan.'}],['trustStrip',{text:'Registered practitioners|Same week appointments|Evening hours'}],['sectionIntro',{text:'What we treat\nMost people come to us with pain, recovery or a question they have been carrying for a while.'}],['cols3',{text:'Physiotherapy|Women health|General practice'}],['statsBanner',{text:'12|Clinicians|4.9|Patient rating|6|Days a week|18|Years'}],['ctaBanner',{text:'Booking is open\nChoose a time that works and we will confirm the same day.'}],['footerMinimal',{text:'Linden Clinic 2026|Services|Appointments'}]
 ]},
 {name:'Services',slug:'services',title:'Services',desc:'What the clinic offers and what to expect at a first visit.',els:[
  ['pagenav',{text:'Linden Clinic'}],['h2',{text:'Services',w:900,fs:38}],['articleBody',{text:'Physiotherapy\nA first appointment lasts forty five minutes. We assess, explain and start treatment in the same visit.|Women health\nAppointments are longer and led by a specialist clinician. You can ask for a particular practitioner.|General practice\nRoutine checks, referrals and advice for adults and children.'}],['detailsGrid',{text:'First visit|Forty five minutes|Bring|Any scans or letters|Cost|85, receipts provided|Cancellation|Free with 24 hours notice'}],['faqTwoCol',{}],['footerMinimal',{text:'Linden Clinic 2026|Services|Team'}]
 ]},
 {name:'Team',slug:'team',title:'Our team',desc:'The clinicians and support staff at Linden Clinic.',els:[
  ['pagenav',{text:'Linden Clinic'}],['h2',{text:'Our team',w:900,fs:38}],['teamSection',{text:'Clinicians\nEvery practitioner is registered and insured.'}],['quoteSection',{text:'The best appointment is the one where you leave knowing what to do next.|Dr Iris Chan'}],['contactCard',{text:'Ask a question\nOur reception team replies within a working day.'}],['footerMinimal',{text:'Linden Clinic 2026|Team|Appointments'}]
 ]},
 {name:'Appointments',slug:'appointments',title:'Appointments',desc:'Book a visit, see the hours and find the clinic.',els:[
  ['pagenav',{text:'Linden Clinic'}],['h2',{text:'Appointments',w:900,fs:38}],['formBooking',{text:'Book an appointment'}],['openingHours',{}],['map',{}],['address',{}],['alertOk',{text:'We confirm every booking by email or phone the same day.'}],['footerMinimal',{text:'Linden Clinic 2026|Appointments'}]
 ]}
]},
{cat:'Health',name:'Therapy practice',desc:'A gentle one page practice site with a clear first step.',blurb:'A quiet, human page for a therapist or counsellor. It explains the approach, introduces the practitioner and makes the first contact feel low pressure.',tags:['therapy','counselling','health'],new:true,includes:['Calm hero','Approach and sessions','Practitioner profile','First contact form'],els:[
 ['navbarMinimal',{text:'Quiet Room|Contact'}],['heroMinimal',{text:'A space to think out loud.\nTalking therapy for adults, in person or online, at a pace that suits you.'}],['trustStrip',{text:'Registered therapist|Free first call|Evening appointments'}],['cols3',{text:'Individual therapy|Couples counselling|Short term support'}],['splitFeature',{text:'The first conversation is a question, not a commitment\nWe use a free twenty minute call to work out whether this is the right fit.',src:'https://picsum.photos/seed/quietRoom/900/700'}],['profileCard',{}],['faqBlock',{}],['formContact',{text:'Ask about a first call'}],['footerMinimal',{text:'Quiet Room 2026|Contact|Privacy'}]
]},
{cat:'Legal',name:'Law firm site',desc:'Four pages for a law firm, with practice areas and people.',blurb:'A restrained professional site for a small law firm. Practice areas are clear, the people page builds confidence, and the contact route is direct without feeling transactional.',tags:['legal','firm','professional'],new:true,includes:['Four linked pages','Practice area detail','People and credentials','Contact and office details'],pages:[
 {name:'Home',slug:'home',title:'Aldridge and Co, solicitors',desc:'A small law firm working on property, employment and family matters.',els:[
  ['pagenav',{text:'Aldridge and Co'}],['heroDark',{text:'Clear advice, plainly given.\nA small firm for property, employment and family matters.'}],['trustStrip',{text:'Regulated by the SRA|First call at no cost|Offices in Leeds and York'}],['sectionIntro',{text:'How we work\nWe take fewer cases than we could, so the person you meet is the person who does the work.'}],['cols3',{text:'Property|Employment|Family'}],['testimonialLarge',{text:'They explained the process in a way I could actually follow, and answered every email the same day.|A client, 2025'}],['footerMinimal',{text:'Aldridge and Co 2026|Practice|Contact'}]
 ]},
 {name:'Practice',slug:'practice',title:'Practice areas',desc:'Property, employment and family law explained.',els:[
  ['pagenav',{text:'Aldridge and Co'}],['h2',{text:'Practice areas',w:900,fs:38}],['articleBody',{text:'Property\nPurchases, leases and disputes. We act for buyers, sellers and small landlords.|Employment\nContracts, settlement agreements and tribunal claims. Advice for employees and employers.|Family\nDivorce, finances and arrangements for children, with a focus on keeping things out of court.'}],['detailsGrid',{text:'First meeting|Thirty minutes, free|Documents|Bring what you have|Fees|Fixed where possible|Location|Leeds or York'}],['faqTwoCol',{}],['footerMinimal',{text:'Aldridge and Co 2026|Practice|People'}]
 ]},
 {name:'People',slug:'people',title:'Our people',desc:'The solicitors and support team.',els:[
  ['pagenav',{text:'Aldridge and Co'}],['h2',{text:'Our people',w:900,fs:38}],['teamSection',{text:'The team\nSix solicitors and a small support team.'}],['awardRow',{}],['contactCard',{text:'Speak to the team\nMonday to Friday, 09:00 to 17:30.'}],['footerMinimal',{text:'Aldridge and Co 2026|People|Contact'}]
 ]},
 {name:'Contact',slug:'contact',title:'Contact',desc:'How to reach the firm and what happens next.',els:[
  ['pagenav',{text:'Aldridge and Co'}],['h2',{text:'Contact',w:900,fs:38}],['contactSplit',{text:'Tell us what has happened\nWe will tell you whether we can help and what it will cost.|hello@aldridge.example|0113 496 0182|Leeds, United Kingdom'}],['openingHours',{}],['map',{}],['footerMinimal',{text:'Aldridge and Co 2026|Contact|Privacy'}]
 ]}
]},
{cat:'Legal',name:'Consultancy site',desc:'A sharp consultancy page with method, proof and contact.',blurb:'A confident page for a small consultancy. It leads with the problem, shows the method, then proves it with two case studies and a clear contact route.',tags:['consulting','business','professional'],new:true,includes:['Problem led hero','Method and services','Case study cards','Metrics and contact'],els:[
 ['navbarMinimal',{text:'Northline|Contact'}],['heroMinimal',{text:'Fewer initiatives, finished properly.\nWe help small teams choose the work that matters and see it through.'}],['pressLogos',{}],['processSection',{text:'Diagnose the real problem|Choose one measurable goal|Build with the team|Hand over the method'}],['caseStudyCard',{text:'A release process that finally held|Two teams, one shared log, nine fewer days of lead time.|9 days|Faster releases|2x|Deploy frequency'}],['caseStudyCard',{text:'A pricing page that paid for itself|One rewrite, one clearer offer, a measurable lift in trials.|31%|More trials|12%|Higher value'}],['metricBand',{}],['testimonialLarge',{}],['formContact',{text:'Start a conversation'}],['footerMinimal',{text:'Northline 2026|Work|Contact'}]
]});
TPL.push(
{cat:'Real estate',name:'Property listing',desc:'A single listing with gallery, specification and agent contact.',blurb:'A listing page that answers the questions buyers actually ask. Large images come first, the specification is scannable, the map is present and the agent is a real person with a direct route.',tags:['property','listing','estate'],new:true,includes:['Image gallery','Specification cards','Floor area and features','Agent profile and viewing form'],els:[
 ['navbarMinimal',{text:'Marlow and Vale|Viewings'}],['productGallery',{src:'https://picsum.photos/seed/listingMain/1200/1000'}],['sectionIntro',{text:'A light filled two bedroom apartment\nA quiet street, a south facing balcony and a kitchen that was replaced last year.'}],['detailsGrid',{text:'Guide price|425,000|Bedrooms|Two|Bathrooms|One|Floor area|68 square metres'}],['cols3',{text:'South facing balcony|Replaced kitchen|Share of freehold'}],['map',{}],['profileCard',{text:'Iris Chan\nProperty consultant, Marlow and Vale.'}],['formBooking',{text:'Arrange a viewing'}],['footerMinimal',{text:'Marlow and Vale 2026|Viewings|Privacy'}]
]},
{cat:'Real estate',name:'Estate agency site',desc:'Four pages for a property agency, with listings and viewings.',blurb:'A complete agency site with a listings index, a short brand story and a contact route. Listings use a consistent card so the index stays readable as it grows.',tags:['estate','property','multi page'],new:true,includes:['Four linked pages','Listing index and cards','About and team','Viewing form and map'],pages:[
 {name:'Home',slug:'home',title:'Marlow and Vale, estate agents',desc:'A small agency selling homes across the city.',els:[
  ['pagenav',{text:'Marlow and Vale'}],['heroImage',{text:'Homes with a story, sold with care\nA small agency for people who would rather deal with a person than a portal.',src:'https://picsum.photos/seed/estateHero/1600/900'}],['statsBanner',{text:'124|Homes sold|18|Years|96%|Asking price achieved|4.9|Client rating'}],['sectionIntro',{text:'What we do differently\nWe take on fewer properties, write every listing ourselves and answer the phone.'}],['filterBar',{text:'All|Apartments|Houses|New build'}],['productGrid',{text:'Two bedroom apartment, 425,000|Victorian terrace, 610,000|Garden flat, 380,000'}],['footerMinimal',{text:'Marlow and Vale 2026|Properties|Contact'}]
 ]},
 {name:'Properties',slug:'properties',title:'Properties for sale',desc:'The current listings from Marlow and Vale.',els:[
  ['pagenav',{text:'Marlow and Vale'}],['h2',{text:'Properties',w:900,fs:38}],['filterBar',{}],['productGrid',{text:'Two bedroom apartment, 425,000|Victorian terrace, 610,000|Garden flat, 380,000|Loft conversion, 540,000|Cottage, 295,000|New build, 470,000'}],['pagination',{}],['trustStrip',{text:'Every listing written in house|Accompanied viewings|No upfront fee'}],['footerMinimal',{text:'Marlow and Vale 2026|Properties|About'}]
 ]},
 {name:'About',slug:'about',title:'About the agency',desc:'How Marlow and Vale works.',els:[
  ['pagenav',{text:'Marlow and Vale'}],['heroSplit',{text:'Eighteen years on the same three streets\nWe know the roads, the schools and which houses get the morning light.',src:'https://picsum.photos/seed/estateAbout/1200/900'}],['articleBody',{text:'How we work\nOne consultant handles a sale from the first valuation to the keys. Nothing is passed to a call centre.|What we charge\nA single percentage, agreed in writing before anything goes live.'}],['teamSection',{text:'The team\nFour consultants and a shared diary.'}],['awardRow',{}],['footerMinimal',{text:'Marlow and Vale 2026|About|Contact'}]
 ]},
 {name:'Contact',slug:'contact',title:'Contact and viewings',desc:'Book a valuation or a viewing.',els:[
  ['pagenav',{text:'Marlow and Vale'}],['h2',{text:'Contact',w:900,fs:38}],['contactSplit',{text:'Book a valuation\nTell us about the property and we will arrange a time.|hello@marlowvale.example|0113 496 0182|Leeds, United Kingdom'}],['openingHours',{}],['map',{}],['footerMinimal',{text:'Marlow and Vale 2026|Contact'}]
 ]}
]},
{cat:'Wedding',name:'Wedding site',desc:'Four pages for a wedding, with story, details and RSVP.',blurb:'A personal wedding site that guests can actually use. The home page sets the tone, the story and details pages answer the questions, and the RSVP is a short form rather than a group chat.',tags:['wedding','event','personal'],new:true,includes:['Four linked pages','Our story','Schedule, travel and stays','RSVP form and answers'],pages:[
 {name:'Home',slug:'home',title:'Mara and Jonah, 12 September 2026',desc:'A wedding in the Yorkshire dales, with all the details guests need.',els:[
  ['pagenav',{text:'Mara and Jonah'}],['heroImage',{text:'Mara and Jonah\n12 September 2026, a barn in the Yorkshire dales.',src:'https://picsum.photos/seed/weddingHero/1600/900'}],['sectionIntro',{text:'We are getting married\nOne long table, a fire outside and as many of our people as the barn will hold.'}],['gallery3',{}],['detailsGrid',{text:'Date|12 September 2026|Ceremony|14:00|Dinner|17:30|Dress|Whatever you are comfortable in'}],['ctaBanner',{text:'Please reply by 1 August|It helps us set the table.'}],['footerMinimal',{text:'Mara and Jonah 2026|RSVP|Details'}]
 ]},
 {name:'Story',slug:'story',title:'Our story',desc:'How we met and how we ended up here.',els:[
  ['pagenav',{text:'Mara and Jonah'}],['heroSplit',{text:'It started with a shared table and a bad bottle of wine\nNine years, two cities and one very old dog later, we are doing it properly.',src:'https://picsum.photos/seed/weddingStory/1200/900'}],['timelineSection',{text:'2017, the first dinner|2019, moving in|2023, the dog|2026, the barn'}],['articleBody',{text:'What we are planning\nA short ceremony, a long dinner and no speeches longer than four minutes.|What we are not planning\nA first dance, a seating chart or anything that needs a rehearsal.'}],['quoteSection',{text:'Bring comfortable shoes. The barn floor is old.|The couple'}],['footerMinimal',{text:'Mara and Jonah 2026|Story|Details'}]
 ]},
 {name:'Details',slug:'details',title:'The day and the place',desc:'Times, travel, stays and what to expect.',els:[
  ['pagenav',{text:'Mara and Jonah'}],['h2',{text:'The day',w:900,fs:38}],['tableSchedule',{}],['detailsGrid',{text:'Parking|In the field opposite|Taxi|Book ahead, signal is poor|Stays|The King George, ten minutes away|Children|Very welcome'}],['map',{}],['address',{text:'Lower Barn, Mill Lane\nYorkshire Dales, BD23 4RT'}],['faqTwoCol',{}],['footerMinimal',{text:'Mara and Jonah 2026|Details|RSVP'}]
 ]},
 {name:'RSVP',slug:'rsvp',title:'RSVP',desc:'Reply by 1 August 2026.',els:[
  ['pagenav',{text:'Mara and Jonah'}],['h2',{text:'RSVP',w:900,fs:38}],['sectionIntro',{text:'Let us know if you can come\nOne reply per invitation, please.'}],['formContact',{text:'Your reply'}],['alertOk',{text:'We will send the final details by email in August.'}],['footerMinimal',{text:'Mara and Jonah 2026|RSVP'}]
 ]}
]},
{cat:'Wedding',name:'Wedding photography',desc:'A portfolio for a wedding photographer with packages.',blurb:'An image first page for a wedding photographer. The gallery does the selling, the approach explains the style, and the packages give a clear starting price without a hard sell.',tags:['wedding','photography','portfolio'],new:true,includes:['Cover story','Masonry gallery','Approach and packages','Enquiry form'],els:[
 ['navbarMinimal',{text:'Ellis Photo|Enquire'}],['coverImage',{text:'Quiet photographs of loud days\nDocumentary wedding photography across the north.',src:'https://picsum.photos/seed/weddingPhoto/1600/900'}],['galleryMasonry',{}],['splitFeature',{text:'No posing, no shot list, no leaving early\nI stay for the whole day and photograph what actually happens.',src:'https://picsum.photos/seed/photoApproach/900/700'}],['pricing3',{text:'Half day,900|Full day,1600|Weekend,2400'}],['reviewSummary',{}],['formContact',{text:'Check your date'}],['footerMinimal',{text:'Ellis Photo 2026|Gallery|Enquire'}]
]},
{cat:'Docs',name:'Documentation site',desc:'Three pages of product documentation with a guide and reference.',blurb:'A documentation set that reads like a good manual. The guide uses numbered steps and code, while the reference keeps specifications and options in tables.',tags:['docs','manual','product'],new:true,includes:['Three linked pages','Getting started guide','Code samples','Reference tables and answers'],pages:[
 {name:'Home',slug:'home',title:'Forge docs, home',desc:'Everything you need to build and export a site with Forge.',els:[
  ['pagenav',{text:'Forge docs'}],['heroMinimal',{text:'Build, style and export.\nThe short manual for a small, opinionated editor.'}],['searchField',{}],['cols3',{text:'Getting started|Components|Reference'}],['alertOk',{text:'New in this version, separate page export and project backups.'}],['footerMinimal',{text:'Forge docs 2026|Guide|Reference'}]
 ]},
 {name:'Guide',slug:'guide',title:'Getting started',desc:'A first page in ten minutes.',els:[
  ['pagenav',{text:'Forge docs'}],['h2',{text:'Getting started',w:900,fs:36}],['toc',{}],['stepsList',{text:'Choose a template|Add your first section|Change the theme|Export the site'}],['articleBody',{text:'Choose a template\nOpen the store and pick the closest match. Every template is fully editable, so start with structure rather than decoration.|Add your first section\nDrag a block from the insert panel. Sections stack automatically, and you can move anything afterwards.'}],['codeBlock',{text:'npm install\nexport default { theme: "editorial" };'}],['accordionGroup',{}],['footerMinimal',{text:'Forge docs 2026|Guide|Reference'}]
 ]},
 {name:'Reference',slug:'reference',title:'Reference',desc:'Blocks, settings and export options.',els:[
  ['pagenav',{text:'Forge docs'}],['h2',{text:'Reference',w:900,fs:36}],['tableSpecs',{}],['detailsGrid',{text:'Blocks|Over 280 ready made blocks|Pages|No limit|Export|ZIP, HTML or project file|Storage|This browser only'}],['faqBlock',{}],['footerMinimal',{text:'Forge docs 2026|Reference'}]
 ]}
]},
{cat:'Docs',name:'Product manual',desc:'A single page manual with contents, steps and specifications.',blurb:'A printable manual for a physical product. It covers setup, use, care and the specification table, with a contents block at the top.',tags:['manual','product','print'],new:true,includes:['Contents','Setup steps','Specification table','Care and answers'],els:[
 ['navbarMinimal',{text:'Aster Goods|Support'}],['h2',{text:'Everyday pack, manual',w:900,fs:38}],['toc',{}],['stepsList',{text:'Unpack and check the parts|Adjust the shoulder straps|Register the guarantee|Clean and store the pack'}],['figure',{text:'Figure 1. Strap adjustment points.'}],['tableSpecs',{}],['faqBlock',{}],['footerMinimal',{text:'Aster Goods 2026|Support|Guarantee'}]
]},
{cat:'Portfolio',name:'Architecture studio',desc:'Four pages for an architecture studio, with projects and people.',blurb:'A restrained studio site where the work is given room. Project images lead, the studio page explains the method, and the contact page handles enquiries without a long form.',tags:['architecture','studio','multi page'],new:true,includes:['Four linked pages','Selected projects','Method and people','Enquiry form and office'],pages:[
 {name:'Home',slug:'home',title:'Morrow Studio, architecture',desc:'A studio working on homes, extensions and public rooms.',els:[
  ['pagenav',{text:'Morrow Studio'}],['heroImage',{text:'Buildings that age well\nHomes, extensions and small public buildings across the north.',src:'https://picsum.photos/seed/archHero/1600/900'}],['sectionIntro',{text:'A studio of six\nWe work on a handful of projects at a time, from the first sketch to the final visit.'}],['gallery4',{}],['statsBanner',{text:'24|Projects|6|People|12|Years|3|Awards'}],['footerMinimal',{text:'Morrow Studio 2026|Projects|Contact'}]
 ]},
 {name:'Projects',slug:'projects',title:'Selected projects',desc:'Homes, extensions and public rooms.',els:[
  ['pagenav',{text:'Morrow Studio'}],['h2',{text:'Projects',w:900,fs:38}],['galleryMasonry',{}],['blogGrid',{text:'A house on a slope|A studio in a garden|A reading room for a school'}],['footerMinimal',{text:'Morrow Studio 2026|Projects|Studio'}]
 ]},
 {name:'Studio',slug:'studio',title:'Studio',desc:'How the studio works and who is in it.',els:[
  ['pagenav',{text:'Morrow Studio'}],['heroSplit',{text:'We build models until the plan feels obvious\nThe first month is spent drawing, cutting card and walking the site.',src:'https://picsum.photos/seed/archStudio/1200/900'}],['articleBody',{text:'How we work\nOne partner leads every project and stays with it. We do not hand drawings to a delivery team and disappear.|Materials\nWe prefer things that can be repaired, and we test samples before specifying them.'}],['teamSection',{text:'The studio\nSix architects and a model maker.'}],['footerMinimal',{text:'Morrow Studio 2026|Studio|Contact'}]
 ]},
 {name:'Contact',slug:'contact',title:'Contact',desc:'Enquiries and the studio address.',els:[
  ['pagenav',{text:'Morrow Studio'}],['h2',{text:'Contact',w:900,fs:38}],['contactSplit',{text:'Tell us about the site\nA short note about the place, the brief and your timing is enough to start.|studio@morrow.example|0113 496 0182|Leeds, United Kingdom'}],['map',{}],['openingHours',{}],['footerMinimal',{text:'Morrow Studio 2026|Contact'}]
 ]}
]},
{cat:'Portfolio',name:'Design agency',desc:'A bold agency page with work, process and proof.',blurb:'A confident agency site with an editorial hero, a selected work grid, a clear method and the kind of proof that survives a procurement conversation.',tags:['agency','design','studio'],new:true,includes:['Editorial hero','Selected work','Four step method','Awards and contact'],els:[
 ['navbarCenter',{text:'Aster|Work|Studio|Journal|Contact'}],['heroEditorial',{text:'Brand and digital, made to last.\nA small studio for companies that would rather be understood than noticed.'}],['gallery4',{}],['processSection',{}],['testimonialLarge',{}],['awardRow',{}],['contactSplit',{text:'Start a project\nTell us what you are making and when it needs to exist.|hello@aster.studio|+44 20 7946 0134|London, United Kingdom'}],['footerColumns',{}]
]},
{cat:'Editorial',name:'Editorial home',desc:'A magazine style home with a lead story and archive.',blurb:'A magazine home that respects the reader. One lead story gets the space, the grid below stays calm, and the newsletter asks once rather than three times.',tags:['magazine','editorial','blog'],new:true,includes:['Lead story','Essay grid','Newsletter block','Archive index'],pages:[
 {name:'Home',slug:'home',title:'The Long Field, essays on craft',desc:'Essays on design, engineering and the long work of getting details right.',els:[
  ['pagenav',{text:'The Long Field'}],['heroEditorial',{}],['blogHero',{}],['blogGrid',{}],['newsletterSignup',{}],['footerMinimal',{text:'The Long Field 2026|Essays|About'}]
 ]},
 {name:'Essays',slug:'essays',title:'Essays',desc:'Every essay, newest first.',els:[
  ['pagenav',{text:'The Long Field'}],['h2',{text:'Essays',w:900,fs:38}],['blogList',{}],['archiveList',{}],['newsletterSignup',{}],['footerMinimal',{text:'The Long Field 2026|Essays'}]
 ]},
 {name:'About',slug:'about',title:'About the journal',desc:'Who writes it and why.',els:[
  ['pagenav',{text:'The Long Field'}],['heroSplit',{text:'A journal about the work behind the work\nPublished slowly, edited properly and never written by a committee.',src:'https://picsum.photos/seed/longField/1200/900'}],['articleBody',{text:'Why it exists\nMost writing about design is either a launch post or a list. This is neither.|How it is made\nOne editor, a small group of contributors and a copy edit before anything goes out.'}],['authorBio',{}],['footerMinimal',{text:'The Long Field 2026|About'}]
 ]}
]},
{cat:'Personal',name:'Personal site',desc:'A short personal home with writing and a contact route.',blurb:'A personal site that stays small on purpose. A clear introduction, a list of recent writing, and one way to get in touch.',tags:['personal','writing','minimal'],new:true,includes:['Short introduction','Recent writing list','Reading block','Contact details'],els:[
 ['navbarMinimal',{text:'Alex Jordan|Writing'}],['heroMinimal',{text:'I write software and occasionally write about it.\nCurrently building tools for small teams, mostly in the browser.',src:''}],['articleBody',{text:'What I am doing now\nWorking on an editor that keeps everything local. Learning to draw again.|What I write about\nInterface design, small tools and the unglamorous parts of shipping.'}],['blogList',{text:'The joy of boring technology|Why I left the platform team|Building in public, one year on'}],['newsletterSignup',{text:'A short note when something ships\nNo schedule and no filler.'}],['contactCard',{}],['footerMinimal',{text:'Alex Jordan 2026|Writing|Contact'}]
]},
{cat:'Podcast',name:'Podcast site',desc:'Three pages for a podcast with episodes and a newsletter.',blurb:'A podcast home with a clear listen path. Episodes are grouped with durations, the about page explains the show, and the newsletter captures the people who prefer email.',tags:['podcast','audio','multi page'],new:true,includes:['Three linked pages','Episode cards','Show notes and host','Newsletter signup'],pages:[
 {name:'Home',slug:'home',title:'The Long Listen, a podcast about craft',desc:'Conversations with people who make things carefully.',els:[
  ['pagenav',{text:'The Long Listen'}],['heroMinimal',{text:'Conversations about the work behind the work.\nOne long interview each month, edited properly.'}],['podcastCard',{}],['podcastCard',{text:'Episode 13, The editor as a tool|A conversation about building software that stays out of the way.|38 minutes'}],['newsletterSignup',{}],['footerMinimal',{text:'The Long Listen 2026|Episodes|About'}]
 ]},
 {name:'Episodes',slug:'episodes',title:'Episodes',desc:'Every episode with show notes.',els:[
  ['pagenav',{text:'The Long Listen'}],['h2',{text:'Episodes',w:900,fs:38}],['podcastCard',{}],['podcastCard',{text:'Episode 13, The editor as a tool|A conversation about building software that stays out of the way.|38 minutes'}],['podcastCard',{text:'Episode 12, Designing for trust|The small signals that make software feel honest.|42 minutes'}],['archiveList',{}],['footerMinimal',{text:'The Long Listen 2026|Episodes'}]
 ]},
 {name:'About',slug:'about',title:'About the show',desc:'Who makes it and how it is recorded.',els:[
  ['pagenav',{text:'The Long Listen'}],['heroSplit',{text:'One conversation, no rush\nRecorded in a small room with a good microphone and very little editing.',src:'https://picsum.photos/seed/podcastRoom/1200/900'}],['authorBio',{text:'Jonah Reed hosts the show and edits every episode.'}],['faqBlock',{}],['footerMinimal',{text:'The Long Listen 2026|About'}]
 ]}
]},
{cat:'Health',name:'Gym and studio',desc:'A membership page with classes, timetable and prices.',blurb:'A straightforward gym site. The timetable and prices are on the page, the classes are named clearly, and the trial offer is easy to find without a pop up.',tags:['gym','fitness','membership'],new:true,includes:['Class led hero','Membership prices','Timetable','Coaches and answers'],els:[
 ['navbarMinimal',{text:'North Line|Join'}],['heroImage',{text:'Strength is a habit\nSmall classes, proper coaching and no mirrors on the ceiling.',src:'https://picsum.photos/seed/gymHero/1600/900'}],['trustStrip',{text:'First class free|No joining fee|Cancel any time'}],['pricing3',{text:'Flexible,18|Unlimited,42|Coached,68'}],['tableSchedule',{}],['teamSection',{text:'The coaches\nFour coaches and a physio.'}],['faqTwoCol',{}],['ctaBanner',{text:'Come and try a class\nNo pressure and no tour unless you want one.'}],['footerMinimal',{text:'North Line 2026|Join|Contact'}]
]},
{cat:'Travel',name:'Travel guide',desc:'A three page guide to a place, with map, stays and walks.',blurb:'A practical travel guide with an editorial feel. It groups the place into where to stay, what to eat and what to walk, with a map and honest notes.',tags:['travel','guide','multi page'],new:true,includes:['Three linked pages','Where to stay and eat','Walks and map','Practical notes'],pages:[
 {name:'Home',slug:'home',title:'Three days in Whitby',desc:'A short guide to the coast, the town and the moors.',els:[
  ['pagenav',{text:'Three days in Whitby'}],['heroImage',{text:'Salt, stone and a very good bakery\nA short guide to three days on the Yorkshire coast.',src:'https://picsum.photos/seed/whitbyHero/1600/900'}],['sectionIntro',{text:'Why go now\nThe town is quiet in March, the light is long and the abbey is a ten minute climb.'}],['detailsGrid',{text:'Getting there|Train from Leeds, two hours|Where to stay|The old town|Best walk|Coast path to Saltwick|Bring|A coat, always'}],['map',{}],['blogGrid',{text:'Where to eat|Where to stay|What to walk'}],['footerMinimal',{text:'Three days in Whitby 2026|Guide|Notes'}]
 ]},
 {name:'Guide',slug:'guide',title:'Where to stay and eat',desc:'Honest recommendations for a short stay.',els:[
  ['pagenav',{text:'Three days in Whitby'}],['h2',{text:'Stay and eat',w:900,fs:38}],['articleBody',{text:'The old town\nStay above the harbour if you can. The walk up the steps is worth it for the morning light.|The bakery on Church Street\nOpen at seven, sold out by eleven. Buy the seeded loaf.|The fish shack\nNo bookings and no frills. Go early or go hungry.'}],['menuList',{text:'The bakery, 7 Church Street|The fish shack, pier|The pub, Market Place|The coffee cart, Abbey steps'}],['quoteSection',{text:'Book the table before you book the train.|A local, correctly'}],['footerMinimal',{text:'Three days in Whitby 2026|Guide|Walks'}]
 ]},
 {name:'Walks',slug:'walks',title:'Walks and practical notes',desc:'Two walks and the things worth knowing.',els:[
  ['pagenav',{text:'Three days in Whitby'}],['h2',{text:'Walks',w:900,fs:38}],['stepsList',{text:'Abbey steps and the cliff path|Coast path to Saltwick Bay|Along the pier at dusk'}],['figure',{text:'Figure 1. The coast path, looking north.'}],['alert',{text:'Check the tide before the Saltwick walk. The beach route closes at high water.'}],['faqTwoCol',{}],['footerMinimal',{text:'Three days in Whitby 2026|Walks'}]
 ]}
]},
{cat:'Personal',name:'Travel journal',desc:'A single trip told as a photo essay.',blurb:'A quiet photo essay layout for one trip. A strong cover, a short narrative and a gallery carry the page without needing a long itinerary.',tags:['travel','journal','photo'],new:true,includes:['Cover story','Narrative sections','Photo gallery','Local notes'],els:[
 ['navbarMinimal',{text:'Field Notes|Journal'}],['coverImage',{text:'Four days on the coast\nPhotographs and notes from a very slow walk.',src:'https://picsum.photos/seed/travelJournal/1600/900'}],['postMetaBar',{text:'12 March 2026|Mara Ellis|6 minute read'}],['articleBody',{text:'Day one\nThe train arrived in rain, which turned out to be the best weather of the week.|Day two\nWe walked north until the path ran out and ate lunch on a wall.|Day three\nNothing. A book, a bench and a very good pot of tea.'}],['gallery3',{}],['quoteSection',{text:'The point was not to see everything. It was to look properly at one thing.|Mara Ellis'}],['footerMinimal',{text:'Field Notes 2026|Journal'}]
]});

const TPL_THEMES={
  SaaS:{accent:'#2f5bea',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:10,tint:'#f8f9fb'},
  Portfolio:{accent:'#101318',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:2,bg:'#fbf9f4',tint:'#f4f0e8'},
  Commerce:{accent:'#3f5b3f',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:4,bg:'#fffefb',tint:'#f5f3ec'},
  Editorial:{accent:'#8a2b2b',head:'Georgia,serif',body:'Georgia,serif',radius:0,bg:'#fdfbf6',tint:'#f7f2e8'},
  Dashboard:{accent:'#0e7490',head:'Inter,system-ui,sans-serif',body:'Inter,system-ui,sans-serif',radius:8,bg:'#f6f8fb',tint:'#eef3f7'},
  Personal:{accent:'#b45309',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:10,bg:'#fffdf8',tint:'#fdf6ea'},
  Academic:{accent:'#1e3a8a',head:'Georgia,serif',body:'Georgia,serif',radius:2,bg:'#ffffff',tint:'#f6f7fb',line:'#dfe3ea'},
  Education:{accent:'#4338ca',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:8,bg:'#ffffff',tint:'#f4f4fd'},
  Events:{accent:'#6d28d9',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:12,bg:'#ffffff',tint:'#f7f4fe'},
  Restaurant:{accent:'#7c2d12',head:'Georgia,serif',body:'Trebuchet MS,sans-serif',radius:2,bg:'#fffdf9',tint:'#f8f1e6'},
  Nonprofit:{accent:'#0f766e',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:8,bg:'#ffffff',tint:'#f0f8f6'},
  Health:{accent:'#0e7490',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:10,bg:'#ffffff',tint:'#f2f9fb'},
  Legal:{accent:'#1f2937',head:'Georgia,serif',body:'Georgia,serif',radius:2,bg:'#fffefb',tint:'#f5f3ee'},
  'Real estate':{accent:'#1e40af',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:4,bg:'#ffffff',tint:'#f2f5fc'},
  Wedding:{accent:'#9d174d',head:'Georgia,serif',body:'Georgia,serif',radius:2,bg:'#fffdfb',tint:'#fcf3f5'},
  Docs:{accent:'#0f766e',head:'Inter,system-ui,sans-serif',body:'Inter,system-ui,sans-serif',radius:6,bg:'#ffffff',tint:'#f2f7f6'},
  Travel:{accent:'#b45309',head:'Georgia,serif',body:'Inter,system-ui,sans-serif',radius:4,bg:'#fffdf8',tint:'#faf3e6'},
  Agency:{accent:'#111827',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:6,bg:'#ffffff',tint:'#f4f5f7'},
  Podcast:{accent:'#7c3aed',head:"'Bricolage Grotesque',Georgia,serif",body:'Inter,system-ui,sans-serif',radius:12,bg:'#ffffff',tint:'#f7f3fe'}
};
function tplTheme(t){return Object.assign(freshTheme(),TPL_THEMES[t.cat]||TPL_THEMES.SaaS,t.theme||{})}
function tplPages(t){return (Array.isArray(t.pages)&&t.pages.length)?t.pages:[{name:'Home',slug:'home',els:t.els||[]}]}
function tplCounts(t){const pages=tplPages(t);return{pages:pages.length,els:pages.reduce((n,p)=>n+(p.els||[]).length,0)}}

const ANIM_CSS='@keyframes fadeIn{from{opacity:0}to{opacity:1}}@keyframes slideUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}@keyframes fadeInLeft{from{opacity:0;transform:translateX(-26px)}to{opacity:1;transform:none}}@keyframes fadeInRight{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}@keyframes zoomIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}@keyframes blurIn{from{opacity:0;filter:blur(9px)}to{opacity:1;filter:blur(0)}}@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}@keyframes spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){[style*="animation:"]{animation:none!important}}';
const BLOCK_CSS = ".wfc{box-sizing:border-box;height:100%;font-family:var(--wf-body,Inter,system-ui,sans-serif);color:var(--wf-ink,#101318);line-height:1.6}\n.wfc *{box-sizing:border-box}\n.wfc h1,.wfc h2,.wfc h3,.wfc h4,.wfc h5,.wfc h6,.wfc .h{font-family:var(--wf-head,\"Bricolage Grotesque\",Georgia,serif);line-height:1.15;letter-spacing:-.02em;margin:0;font-weight:800}\n.wfc p{margin:0}\n.wfc a{color:var(--wf-ac,#2f5bea)}\n.wfc img{max-width:100%;display:block}\n.wfc .muted{color:var(--wf-mu,#6d7480)}\n.wfc .tiny{font-size:11px;color:var(--wf-mu,#6d7480)}\n.wfc .eyebrow{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--wf-ac,#2f5bea)}\n.wfc .lead{font-size:17px;line-height:1.7;color:var(--wf-ink2,#3d444f)}\n.wfc .row{display:flex;gap:12px;align-items:center}\n.wfc .row.wrap{flex-wrap:wrap}\n.wfc .between{justify-content:space-between}\n.wfc .col{display:flex;flex-direction:column;gap:12px}\n.wfc .g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}\n.wfc .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}\n.wfc .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}\n.wfc .card{background:#fff;border:1px solid var(--wf-line,#e4e7ec);border-radius:var(--wf-r,10px);padding:20px;box-shadow:0 1px 2px rgba(16,24,40,.04)}\n.wfc .card.flat{box-shadow:none}\n.wfc .card.tint{background:var(--wf-tint,#f8f9fb);border-color:transparent}\n.wfc .pad{padding:20px}\n.wfc .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--wf-ac,#2f5bea);color:#fff;border:1px solid var(--wf-ac,#2f5bea);border-radius:calc(var(--wf-r,10px) - 2px);padding:11px 20px;font:600 14px/1 var(--wf-body,Inter,sans-serif);cursor:pointer;text-decoration:none}\n.wfc .btn.ghost{background:transparent;color:var(--wf-ink,#101318);border-color:var(--wf-line,#e4e7ec)}\n.wfc .btn.dark{background:var(--wf-ink,#101318);border-color:var(--wf-ink,#101318);color:#fff}\n.wfc .btn.wide{width:100%}\n.wfc .btn.sm{padding:8px 14px;font-size:12.5px}\n.wfc .badge{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:4px 8px;border-radius:4px;background:var(--wf-acs,#edf1fe);color:var(--wf-ac,#2f5bea)}\n.wfc .badge.ok{background:#eaf7f0;color:#0b7a4b}.wfc .badge.warn{background:#fdf6e8;color:#96590a}.wfc .badge.bad{background:#fdeeee;color:#c02b2b}\n.wfc .tag{display:inline-flex;align-items:center;font-size:11px;padding:4px 8px;border-radius:99px;border:1px solid var(--wf-line,#e4e7ec);color:var(--wf-mu,#6d7480);background:#fff}\n.wfc .avatar{width:44px;height:44px;border-radius:50%;object-fit:cover;background:#eef1f5;flex-shrink:0}\n.wfc .av-lg{width:64px;height:64px}\n.wfc .stars{color:#d99a00;letter-spacing:2px;font-size:13px}\n.wfc .label{display:block;font-size:12px;font-weight:600;margin-bottom:6px;color:var(--wf-ink2,#3d444f)}\n.wfc .input,.wfc .select,.wfc .textarea{width:100%;padding:10px 12px;border:1px solid var(--wf-line,#e4e7ec);border-radius:8px;font:400 14px var(--wf-body,Inter,sans-serif);background:#fff;color:var(--wf-ink,#101318)}\n.wfc .textarea{min-height:84px;resize:vertical;line-height:1.6}\n.wfc .hr{border:0;border-top:1px solid var(--wf-line,#e4e7ec);margin:0;width:100%}\n.wfc .divider-text{display:flex;align-items:center;gap:12px;font-size:11px;color:var(--wf-mu,#6d7480);text-transform:uppercase;letter-spacing:.1em}\n.wfc .divider-text::before,.wfc .divider-text::after{content:\"\";height:1px;background:var(--wf-line,#e4e7ec);flex:1}\n.wfc table{width:100%;border-collapse:collapse;font-size:13px}\n.wfc th{text-align:left;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--wf-mu,#6d7480);padding:9px 10px;border-bottom:1px solid var(--wf-line,#e4e7ec);background:var(--wf-tint,#f8f9fb)}\n.wfc td{padding:10px;border-bottom:1px solid var(--wf-line,#e4e7ec);color:var(--wf-ink2,#3d444f)}\n.wfc tr:last-child td{border-bottom:0}\n.wfc .list{display:flex;flex-direction:column;gap:9px;list-style:none}\n.wfc .list li{display:flex;gap:9px;align-items:flex-start;font-size:14px;color:var(--wf-ink2,#3d444f)}\n.wfc .list .dot{width:18px;height:18px;border-radius:50%;background:var(--wf-acs,#edf1fe);color:var(--wf-ac,#2f5bea);display:grid;place-items:center;font-size:10px;font-weight:800;flex-shrink:0;margin-top:2px}\n.wfc .num{counter-reset:n;list-style:none;display:flex;flex-direction:column;gap:12px}\n.wfc .num li{counter-increment:n;display:flex;gap:12px;font-size:14px;color:var(--wf-ink2,#3d444f)}\n.wfc .num li::before{content:counter(n);width:24px;height:24px;border-radius:50%;border:1px solid var(--wf-line,#e4e7ec);display:grid;place-items:center;font-size:11px;font-weight:700;flex-shrink:0;color:var(--wf-ink,#101318)}\n.wfc .quote{border-left:3px solid var(--wf-ac,#2f5bea);padding:6px 0 6px 18px;font-size:17px;line-height:1.65;color:var(--wf-ink,#101318);font-style:italic}\n.wfc .kbd{display:inline-block;font-family:var(--wf-mono,JetBrains Mono,monospace);font-size:11px;background:#fff;border:1px solid var(--wf-line,#e4e7ec);border-bottom-width:2px;border-radius:4px;padding:2px 5px;color:var(--wf-ink2,#3d444f)}\n.wfc .code{background:#0e1117;color:#c9d3e3;border-radius:10px;padding:16px;font-family:var(--wf-mono,JetBrains Mono,monospace);font-size:12.5px;line-height:1.8;overflow:auto;white-space:pre-wrap;margin:0}\n.wfc .note{display:flex;gap:10px;border:1px solid var(--wf-line,#e4e7ec);background:var(--wf-tint,#f8f9fb);border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.6;color:var(--wf-ink2,#3d444f)}\n.wfc .note .ni{font-size:13px;font-weight:800;color:var(--wf-ac,#2f5bea);flex-shrink:0}\n.wfc .note.warn{background:#fdf6e8;border-color:#f2ddb4;color:#7a4900}.wfc .note.warn .ni{color:#96590a}\n.wfc .note.ok{background:#eaf7f0;border-color:#c7ead8;color:#0b5c3b}.wfc .note.ok .ni{color:#0b7a4b}\n.wfc .note.bad{background:#fdeeee;border-color:#f3c9c9;color:#a02323}.wfc .note.bad .ni{color:#c02b2b}\n.wfc .kpi{font-family:var(--wf-head,Georgia,serif);font-size:32px;font-weight:800;line-height:1;letter-spacing:-.03em}\n.wfc .kpi-l{font-size:11px;text-transform:uppercase;letter-spacing:.09em;font-weight:700;color:var(--wf-mu,#6d7480)}\n.wfc .delta{font-size:11px;font-weight:700;color:#0b7a4b}\n.wfc .bars{display:flex;align-items:flex-end;gap:8px;height:130px;padding-top:8px}\n.wfc .bars i{flex:1;background:var(--wf-ac,#2f5bea);border-radius:4px 4px 0 0;display:block;min-height:4px;opacity:.85}\n.wfc .bars i:nth-child(3n){opacity:.55}\n.wfc .progress{height:7px;border-radius:99px;background:#eef1f5;overflow:hidden;width:100%}\n.wfc .progress i{display:block;height:100%;background:var(--wf-ac,#2f5bea);border-radius:99px}\n.wfc .ring{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;position:relative;flex-shrink:0}\n.wfc .ring::after{content:\"\";position:absolute;inset:9px;border-radius:50%;background:#fff}\n.wfc .ring b{position:relative;z-index:2;font-size:16px;font-family:var(--wf-head,Georgia,serif);font-weight:800}\n.wfc .check{display:flex;gap:9px;align-items:flex-start;font-size:13.5px;color:var(--wf-ink2,#3d444f);padding:6px 0}\n.wfc .check .box{width:16px;height:16px;border:1px solid var(--wf-line,#e4e7ec);border-radius:4px;flex-shrink:0;margin-top:2px;background:#fff;display:grid;place-items:center;font-size:10px;color:var(--wf-ac,#2f5bea);font-weight:800}\n.wfc .switch{width:36px;height:20px;border-radius:99px;background:var(--wf-ac,#2f5bea);position:relative;flex-shrink:0}\n.wfc .switch::after{content:\"\";position:absolute;right:2px;top:2px;width:16px;height:16px;background:#fff;border-radius:50%}\n.wfc .switch.off{background:#d8dce4}.wfc .switch.off::after{left:2px;right:auto}\n.wfc .nav{display:flex;align-items:center;gap:26px;padding:16px 26px;width:100%}\n.wfc .nav .links a.on{color:var(--wf-ac);font-weight:600}\n.wfc .nav a{font-size:13px;font-weight:500;color:inherit;text-decoration:none;opacity:.8}\n.wfc .nav a:hover{opacity:1}\n.wfc .nav .brand{font-family:var(--wf-head,Georgia,serif);font-weight:800;font-size:16px;letter-spacing:-.02em}\n.wfc .nav .links{margin-left:auto;display:flex;gap:22px;align-items:center}\n.wfc .hero{padding:64px 40px;text-align:center}\n.wfc .hero.left{text-align:left}\n.wfc .hero h1{font-size:52px;line-height:1.06;letter-spacing:-.035em;margin-bottom:16px}\n.wfc .hero p{font-size:17px;line-height:1.7;max-width:560px;margin:0 auto 26px;opacity:.8}\n.wfc .hero.left p{margin-left:0}\n.wfc .hero .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}\n.wfc .hero.left .btns{justify-content:flex-start}\n.wfc .footer{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 26px;font-size:12px}\n.wfc .footer .links{display:flex;gap:18px}\n.wfc .footer a{color:inherit;text-decoration:none;opacity:.75}\n.wfc .feature{display:flex;flex-direction:column;gap:8px;padding:18px;border:1px solid var(--wf-line,#e4e7ec);border-radius:var(--wf-r,10px);background:#fff}\n.wfc .feature .fi{width:34px;height:34px;border-radius:8px;background:var(--wf-acs,#edf1fe);color:var(--wf-ac,#2f5bea);display:grid;place-items:center;font-family:var(--wf-mono,monospace);font-size:11px;font-weight:700;margin-bottom:4px}\n.wfc .feature h4{font-size:15px;margin:0}\n.wfc .feature p{font-size:12.5px;line-height:1.6;color:var(--wf-mu,#6d7480)}\n.wfc .price{display:flex;align-items:flex-start;gap:4px;font-family:var(--wf-head,Georgia,serif);font-weight:800;font-size:40px;letter-spacing:-.03em;line-height:1}\n.wfc .price span{font-size:13px;font-weight:500;color:var(--wf-mu,#6d7480);margin-top:6px;font-family:var(--wf-body,Inter,sans-serif)}\n.wfc .media{border-radius:var(--wf-r,10px);overflow:hidden;background:#eef1f5;width:100%}\n.wfc .media.nobg{background:transparent}\n.wfc .media img{width:100%;height:100%;object-fit:cover;display:block}\n.wfc .tile{border:1px solid var(--wf-line,#e4e7ec);border-radius:var(--wf-r,10px);padding:16px;background:#fff}\n.wfc .stat{border-right:1px solid var(--wf-line,#e4e7ec);padding:4px 18px;text-align:center;flex:1}\n.wfc .stat:last-child{border-right:0}\n.wfc .stat b{display:block;font-family:var(--wf-head,Georgia,serif);font-size:26px;font-weight:800;letter-spacing:-.02em}\n.wfc .stat span{font-size:11px;color:var(--wf-mu,#6d7480);text-transform:uppercase;letter-spacing:.08em;font-weight:600}\n.wfc .acc{border-bottom:1px solid var(--wf-line,#e4e7ec);padding:14px 2px}\n.wfc .acc summary{cursor:pointer;font-weight:600;font-size:14px;display:flex;justify-content:space-between;gap:12px;list-style:none}\n.wfc .acc summary::-webkit-details-marker{display:none}\n.wfc .acc summary::after{content:\"+\";color:var(--wf-mu,#6d7480);font-weight:400;font-size:18px;line-height:1}\n.wfc .acc[open] summary::after{content:\"\\2212\"}\n.wfc .acc p{font-size:13px;color:var(--wf-mu,#6d7480);line-height:1.7;padding-top:9px}\n.wfc .step{display:flex;gap:12px;align-items:flex-start}\n.wfc .step .sn{width:28px;height:28px;border-radius:50%;background:var(--wf-ink,#101318);color:#fff;display:grid;place-items:center;font-size:11px;font-weight:700;flex-shrink:0}\n.wfc .step h4{font-size:14px;margin-bottom:2px}\n.wfc .step p{font-size:12.5px;color:var(--wf-mu,#6d7480);line-height:1.6}\n.wfc .avatar-row{display:flex}\n.wfc .avatar-row img{width:32px;height:32px;border-radius:50%;border:2px solid #fff;margin-left:-8px}\n.wfc .avatar-row img:first-child{margin-left:0}\n.wfc .logo-strip{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;opacity:.62;font-family:var(--wf-head,Georgia,serif);font-weight:800;font-size:15px;letter-spacing:-.01em;padding:0 4px}\n.wfc .swatch-row{display:flex;gap:7px}\n.wfc .swatch-row i{width:22px;height:22px;border-radius:50%;display:block;border:2px solid #fff;box-shadow:0 0 0 1px var(--wf-line,#e4e7ec)}\n.wfc .crumb{display:flex;gap:8px;align-items:center;font-size:11.5px;color:var(--wf-mu,#6d7480)}\n.wfc .crumb a{color:inherit;text-decoration:none}\n.wfc .crumb b{color:var(--wf-ink,#101318);font-weight:600}\n.wfc .prog-line{height:3px;background:#eef1f5;border-radius:2px;overflow:hidden}\n.wfc .prog-line i{display:block;height:100%;background:var(--wf-ac,#2f5bea)}\n.wfc .toast-demo{display:flex;align-items:center;gap:9px;background:var(--wf-ink,#101318);color:#fff;padding:10px 14px;border-radius:8px;font-size:12.5px;box-shadow:0 8px 24px rgba(16,24,40,.18)}\n.wfc .toast-demo .d{width:6px;height:6px;border-radius:50%;background:var(--wf-ac,#2f5bea)}\n.wfc .banner{display:flex;align-items:center;gap:10px;justify-content:center;font-size:12.5px;padding:10px 16px;background:var(--wf-ink,#101318);color:#fff}\n.wfc .split{display:grid;grid-template-columns:1.05fr .95fr;min-height:300px}\n.wfc .cover{position:relative;border-radius:var(--wf-r,10px);overflow:hidden;background:#101318;min-height:220px}\n.wfc .cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.72}\n.wfc .cover .in{position:relative;padding:26px;color:#fff;height:100%;display:flex;flex-direction:column;justify-content:flex-end;gap:6px}\n.wfc .cover h3{font-size:22px;color:#fff;margin:0}\n.wfc .cover p{font-size:12.5px;opacity:.82}\n.wfc .narrow{max-width:640px;margin:0 auto}\n.wfc .center{text-align:center}\n.wfc .section{padding:52px 34px}\n.wfc .table-wrap{border:1px solid var(--wf-line,#e4e7ec);border-radius:var(--wf-r,10px);overflow:hidden;background:#fff}\n.wfc .avatar-cell{display:flex;align-items:center;gap:9px}\n.wfc .avatar-cell img{width:28px;height:28px;border-radius:50%;object-fit:cover}\n.wfc .map{background:linear-gradient(135deg,#e8eef6,#dfe7f2);border:1px solid var(--wf-line,#e4e7ec);border-radius:var(--wf-r,10px);min-height:190px;display:grid;place-items:center;color:var(--wf-mu,#6d7480);font-size:12px}\n.wfc .dashed{border:1px dashed var(--wf-line2,#d3d8e0);border-radius:var(--wf-r,10px);padding:24px;text-align:center;background:var(--wf-tint,#f8f9fb)}\n.wfc .dotgrid{background-image:radial-gradient(#dfe3ea 1px,transparent 1px);background-size:14px 14px}\n.wfc .mono{font-family:var(--wf-mono,JetBrains Mono,monospace)}\n.wfc .up{text-transform:uppercase;letter-spacing:.1em;font-size:10px;font-weight:700}\n.wfc .flex1{flex:1;min-width:0}\n.wfc .gap4{gap:4px}.wfc .gap8{gap:8px}.wfc .gap16{gap:16px}.wfc .gap24{gap:24px}\n.wfc .mb8{margin-bottom:8px}.wfc .mb16{margin-bottom:16px}.wfc .mt12{margin-top:12px}.wfc .mt20{margin-top:20px}\n.wfc .fs12{font-size:12px}.wfc .fs13{font-size:13px}.wfc .fs14{font-size:14px}.wfc .fs16{font-size:16px}.wfc .fs18{font-size:18px}\n.wfc .b{font-weight:700}.wfc .w600{font-weight:600}";
function hexToRgb(h){h=(h||'').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return isNaN(n)?[47,91,234]:[(n>>16)&255,(n>>8)&255,n&255]}
function mix(hex,white,amt){const[a,b,c]=hexToRgb(hex);const f=v=>Math.round(v+(white-v)*amt);return `rgb(${f(a)},${f(b)},${f(c)})`}
function normalizeHex(v,fb){v=String(v||'').trim();if(/^#[0-9a-f]{6}$/i.test(v))return v;if(/^#[0-9a-f]{3}$/i.test(v))return '#'+v.slice(1).split('').map(c=>c+c).join('');return fb}

/* ---------- Theme tokens ---------- */
const SHADOWS = { none: 'none', soft: '0 1px 2px rgba(16,24,40,.06)', raised: '0 10px 24px rgba(16,24,40,.10)', lifted: '0 24px 60px rgba(16,24,40,.16)' };
const freshTheme = () => ({ accent: '#2f5bea', ink: '#101318', mu: '#6d7480', line: '#e4e7ec', tint: '#f8f9fb', head: "'Bricolage Grotesque',Georgia,serif", body: 'Inter,system-ui,sans-serif', radius: 10, width: 1280, bg: '#ffffff', bgImage: '', space: 8, shadow: 'soft', btnR: 8, tokens: [] });
function tokenVars(t) {
  const out = [];
  out.push('--wf-s:' + (Number(t.space) || 8) + 'px');
  out.push('--wf-sh:' + (SHADOWS[t.shadow] || SHADOWS.soft));
  out.push('--wf-btn-r:' + (t.btnR === undefined ? t.radius : t.btnR) + 'px');
  (Array.isArray(t.tokens) ? t.tokens : []).forEach(function (row) {
    const name = String(row && row.name || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!name) return;
    out.push('--wf-' + name + ':' + String((row && row.value) || ''));
  });
  return out.join(';');
}
const TOKEN_CSS = '.wf-page .btn{border-radius:var(--wf-btn-r,var(--wf-r))}\n.wf-page .btn.primary{box-shadow:var(--wf-sh,none)}\n.wf-page .card{border-radius:var(--wf-r)}';
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap';

/* ---------- Responsive rules ----------
   The same rules are used for the exported site (inside media queries),
   the tablet and mobile canvas, and the preview frame, so all three agree. */
const PAD_PAIRS = [[64, 48], [64, 40], [60, 40], [56, 40], [54, 36], [52, 40], [44, 36], [38, 38], [34, 34], [30, 30], [26, 26], [22, 22], [18, 18]];
function padSelectors(scope) {
  return PAD_PAIRS.map(([a, b]) => `${scope} .wfc [style*="padding:${a}px ${b}px"],${scope} .wfc [style*="padding:${a}px ${b}px ${a}px ${b}px"]`).join(',');
}
function compactTablet(scope) {
  return `
${scope} .wfc{overflow-wrap:break-word}
${scope} .wfc .row{flex-wrap:wrap!important}
${scope} .wfc .links{flex-wrap:wrap!important;min-width:0!important}
${scope} .wfc .nav{flex-wrap:wrap!important}
${scope} .wfc .stat{min-width:0!important;white-space:normal!important}
${scope} .wfc .split>*{min-width:0!important}
${scope} .wfc .g4{grid-template-columns:1fr 1fr!important}
${scope} .wfc [style*="grid-template-columns:repeat(4"]{grid-template-columns:1fr 1fr!important}
${scope} .wfc .split{grid-template-columns:1fr!important}
${scope} .wfc [style*="grid-template-columns:1fr 1fr"]{grid-template-columns:1fr!important}
${scope} .wfc .hero{padding:44px 22px!important}
${scope} .wfc .hero h1{font-size:40px!important}
${scope} .wfc .section{padding:38px 22px!important}
${scope} .wfc .narrow{max-width:100%!important}
${padSelectors(scope)}{padding-left:22px!important;padding-right:22px!important}`;
}
function compactMobile(scope) {
  return `
${scope} .wfc{font-size:14px;overflow-wrap:break-word}
${scope} .wfc .g2,${scope} .wfc .g3,${scope} .wfc .g4{grid-template-columns:1fr!important}
${scope} .wfc [style*="grid-template-columns"]{grid-template-columns:1fr!important}
${scope} .wfc [style*="display:flex"]{flex-wrap:wrap!important}
${scope} .wfc .split{grid-template-columns:1fr!important;min-height:0!important}
${scope} .wfc .split>*{padding:0!important;min-width:0!important}
${scope} .wfc .row{flex-wrap:wrap!important}
${scope} .wfc .row>*{min-width:0}
${scope} .wfc .links{flex-wrap:wrap!important;min-width:0!important}
${scope} .wfc .nav{flex-wrap:wrap!important}
${scope} .wfc .stat{min-width:0!important;flex:1 1 132px!important;white-space:normal!important;border-right:0!important}
${scope} .wfc .input,${scope} .wfc .select,${scope} .wfc .textarea{min-width:0!important;max-width:100%!important}
${scope} .wfc .hero{padding:34px 4px!important}
${scope} .wfc .hero h1{font-size:31px!important;line-height:1.08!important}
${scope} .wfc .hero p{font-size:15px!important}
${scope} .wfc .section{padding:30px 4px!important}
${scope} .wfc .narrow{max-width:100%!important}
${scope} .wfc .card,${scope} .wfc .tile,${scope} .wfc .feature{padding:14px!important}
${scope} .wfc .kpi{font-size:26px!important}
${scope} .wfc .media,${scope} .wfc .cover{min-height:0!important}
${scope} .wfc table{font-size:12px!important}
${scope} .wfc th,${scope} .wfc td{padding:7px 6px!important}
${scope} .wfc h1,${scope} .wfc .h{font-size:30px!important}
${scope} .wfc h2{font-size:24px!important}
${padSelectors(scope)}{padding-left:4px!important;padding-right:4px!important}`;
}
const RESPONSIVE_CSS = `@media (max-width:1024px){${compactTablet('.wf-page')}}
@media (max-width:640px){${compactMobile('.wf-page')}}`;
function canvasDeviceCSS() { return compactTablet('#canvas.dev-t') + compactMobile('#canvas.dev-m'); }

/* ---------- Device overrides ----------
   A tablet or mobile rule can hold any style field from the Inspector plus
   the layout fields below. The same declaration builder feeds the canvas
   preview and the exported media queries, so both always agree. */
const RESP_LAYOUT_KEYS = ['hide', 'order', 'w', 'gap', 'mt', 'align', 'css'];
const RESP_STYLE_KEYS = ['ff', 'fs', 'fw', 'col', 'bg', 'gr', 'nobg', 'pad', 'pt', 'pr', 'pb', 'pl', 'm', 'br', 'brc', 'bd', 'bt', 'bright', 'bb', 'bleft', 'bs', 'mxw', 'miw', 'minh', 'maxh', 'lh', 'ls', 'ta', 'op', 'tf', 'fi', 'tr', 'bm', 'an', 'ov', 'fsi', 'tdu', 'tds', 'tsh', 'bf', 'cp', 'tt', 'ws', 'wb', 'cols', 'lst', 'ppe', 'usel', 'dis', 'cgap', 'ai', 'jc', 'fdir', 'gcols', 'pos', 'top', 'right', 'bottom', 'left', 'obf', 'obp', 'asp', 'cur'];
const RESP_TYPO_PROPS = { 'font-family': 1, 'font-size': 1, 'font-weight': 1, color: 1, 'line-height': 1, 'letter-spacing': 1, 'text-align': 1, 'text-shadow': 1, 'font-style': 1, 'text-decoration-line': 1, 'text-transform': 1, 'white-space': 1, 'word-break': 1 };
const RESP_SKIN_PROPS = { background: 1, color: 1, border: 1, 'border-top': 1, 'border-right': 1, 'border-bottom': 1, 'border-left': 1, 'border-radius': 1, 'box-shadow': 1, padding: 1, 'padding-top': 1, 'padding-right': 1, 'padding-bottom': 1, 'padding-left': 1 };
const RESP_FIELDS = RESP_LAYOUT_KEYS.concat(RESP_STYLE_KEYS);
const RESP_NUM_RULES = { order: [0, 9999, true], w: [10, 100], gap: [0, 400], mt: [0, 400], fs: [8, 160], op: [0, 100] };
const RESP_BOOL_KEYS = ['nobg', 'fsi', 'tdu', 'tds'];
const RESP_ENUM_KEYS = { align: ['left', 'center', 'right'], ta: ['left', 'center', 'right', 'justify'] };
const RESP_STR_KEYS = ['ff', 'fw', 'col', 'bg', 'gr', 'pt', 'pr', 'pb', 'pl', 'm', 'brc', 'bd', 'bt', 'bright', 'bb', 'bleft', 'bs', 'mxw', 'miw', 'minh', 'maxh', 'lh', 'ls', 'tf', 'fi', 'tr', 'bm', 'an', 'ov', 'tsh', 'bf', 'cp', 'tt', 'ws', 'wb', 'cols', 'lst', 'ppe', 'usel', 'dis', 'cgap', 'ai', 'jc', 'fdir', 'gcols', 'pos', 'top', 'right', 'bottom', 'left', 'obf', 'obp', 'asp', 'cur'];
function respRule(el, dev) {
  if (!el || (dev !== 't' && dev !== 'm')) return {};
  const rules = el.rules && typeof el.rules === 'object' ? el.rules : {};
  const newer = rules[dev] || rules[dev === 't' ? 'tablet' : 'mobile'];
  const older = el.resp && el.resp[dev] && typeof el.resp[dev] === 'object' ? el.resp[dev] : null;
  return Object.assign({}, newer && typeof newer === 'object' ? newer : {}, older || {});
}
function respPx(v) {
  const s = String(v == null ? '' : v).trim();
  return /^-?\d+(?:\.\d+)?$/.test(s) ? s + 'px' : len(v);
}
function respStylePairs(r, el) {
  const out = [];
  if (!r) return out;
  const has = k => r[k] !== undefined && r[k] !== null && r[k] !== '';
  const add = (p, v) => { if (v !== undefined && v !== null && v !== '') out.push([p, String(v)]); };
  const truthy = v => v === true || v === 'true' || v === 1 || v === '1';
  if (has('ff')) add('font-family', r.ff);
  if (has('fs')) add('font-size', respPx(r.fs));
  if (has('fw')) add('font-weight', r.fw);
  if (has('col')) add('color', r.col);
  if (truthy(r.nobg)) add('background', 'transparent');
  else if (has('gr')) add('background', r.gr);
  else if (has('bg')) add('background', r.bg);
  else if (r.nobg === false || r.nobg === 'false') { const b = (el && (el.gr || el.bg)) || ''; if (b) add('background', b); }
  if (has('pad')) add('padding', len(r.pad));
  if (has('pt')) add('padding-top', len(r.pt));
  if (has('pr')) add('padding-right', len(r.pr));
  if (has('pb')) add('padding-bottom', len(r.pb));
  if (has('pl')) add('padding-left', len(r.pl));
  if (has('m')) add('margin', len(r.m));
  if (has('br')) add('border-radius', respPx(r.br));
  if (has('brc')) add('border-radius', len(r.brc));
  if (has('bd')) add('border', bdval(r.bd));
  if (has('bt')) add('border-top', bdval(r.bt));
  if (has('bright')) add('border-right', bdval(r.bright));
  if (has('bb')) add('border-bottom', bdval(r.bb));
  if (has('bleft')) add('border-left', bdval(r.bleft));
  if (has('bs')) add('box-shadow', r.bs);
  if (has('mxw')) add('max-width', len(r.mxw));
  if (has('miw')) add('min-width', len(r.miw));
  if (has('minh')) add('min-height', len(r.minh));
  if (has('maxh')) add('max-height', len(r.maxh));
  if (has('lh')) add('line-height', r.lh);
  if (has('ls')) add('letter-spacing', len(r.ls));
  if (has('ta')) add('text-align', r.ta);
  if (has('op')) { const n = Number(r.op); add('opacity', isFinite(n) ? String(clamp(n, 0, 100) / 100) : r.op); }
  if (has('tf')) add('transform', r.tf);
  if (has('fi')) add('filter', r.fi);
  if (has('tr')) add('transition', r.tr);
  if (has('bm')) add('mix-blend-mode', r.bm);
  if (has('an')) add('animation', r.an);
  if (has('ov')) add('overflow', r.ov);
  if (has('fsi')) add('font-style', truthy(r.fsi) ? 'italic' : 'normal');
  if (has('tdu') || has('tds')) {
    const list = [];
    if (truthy(r.tdu)) list.push('underline');
    if (truthy(r.tds)) list.push('line-through');
    add('text-decoration-line', list.length ? list.join(' ') : 'none');
  }
  if (has('tsh')) add('text-shadow', r.tsh);
  if (has('bf')) { add('-webkit-backdrop-filter', r.bf); add('backdrop-filter', r.bf); }
  if (has('cp')) add('clip-path', r.cp);
  if (has('tt')) add('text-transform', r.tt);
  if (has('ws')) add('white-space', r.ws);
  if (has('wb')) add('word-break', r.wb);
  if (has('cols')) add('columns', r.cols);
  if (has('lst')) add('list-style', r.lst);
  if (has('ppe')) add('pointer-events', r.ppe);
  if (has('usel')) add('user-select', r.usel);
  if (has('dis')) add('display', r.dis);
  if (has('cgap')) add('gap', len(r.cgap));
  if (has('ai')) add('align-items', r.ai);
  if (has('jc')) add('justify-content', r.jc);
  if (has('fdir')) add('flex-direction', r.fdir);
  if (has('gcols')) add('grid-template-columns', r.gcols);
  if (has('obf')) add('object-fit', r.obf);
  if (has('obp')) add('object-position', r.obp);
  if (has('asp')) add('aspect-ratio', r.asp);
  if (has('pos')) add('position', r.pos);
  if (has('top')) add('top', len(r.top));
  if (has('right')) add('right', len(r.right));
  if (has('bottom')) add('bottom', len(r.bottom));
  if (has('left')) add('left', len(r.left));
  if (has('cur')) add('cursor', r.cur);
  return out;
}
/* Device custom CSS is declarations only. Strip anything that could close the
   style element or break out of the rule, and keep the same limits everywhere. */
function respSafeCss(v){
  let s = String(v==null?'':v);
  s = s.replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,'').replace(/<\/?\s*(?:script|style)\b[^>]*>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
  return s.replace(/[{}]/g,';').replace(/[<>]/g,'').slice(0,4000).trim();
}
function respCleanText(v, max) {
  return String(v == null ? '' : v).replace(/[<>{};\r\n]/g, '').trim().slice(0, max || 200);
}
/* One cleaner for the studio, the importer and the responsive panel. It drops
   unknown keys, clamps numbers and strips unsafe characters from text and CSS. */
function cleanDeviceBucket(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const out = {};
  if (b.hide === true || b.hide === 'true') out.hide = true;
  Object.keys(RESP_NUM_RULES).forEach(k => {
    const v = b[k];
    if (v === undefined || v === null || v === '' || (typeof v !== 'number' && typeof v !== 'string')) return;
    const n = parseFloat(v);
    if (!isFinite(n)) return;
    const rule = RESP_NUM_RULES[k];
    out[k] = clamp(rule[2] ? Math.round(n) : n, rule[0], rule[1]);
  });
  Object.keys(RESP_ENUM_KEYS).forEach(k => {
    if (RESP_ENUM_KEYS[k].indexOf(b[k]) >= 0) out[k] = b[k];
  });
  RESP_BOOL_KEYS.forEach(k => {
    if (b[k] === true || b[k] === 'true' || b[k] === false || b[k] === 'false') out[k] = b[k] === true || b[k] === 'true';
  });
  ['br', 'pad'].forEach(k => {
    const v = b[k];
    if (v === undefined || v === null || v === '' || (typeof v !== 'number' && typeof v !== 'string')) return;
    if (/^-?\d+(?:\.\d+)?$/.test(String(v).trim())) {
      const n = parseFloat(v);
      if (isFinite(n)) out[k] = clamp(n, 0, 500);
    } else {
      const s = respCleanText(v, 80);
      if (s) out[k] = s;
    }
  });
  RESP_STR_KEYS.forEach(k => {
    const v = b[k];
    if (v === undefined || v === null || v === '' || (typeof v !== 'string' && typeof v !== 'number')) return;
    const s = respCleanText(v, 200);
    if (s) out[k] = s;
  });
  if (typeof b.css === 'string') {
    const c = respSafeCss(b.css);
    if (c) out.css = c;
  }
  return Object.keys(out).length ? out : null;
}
/* Split declarations on top level semicolons only, so url(data:...;base64,...)
   and quoted values stay in one piece. */
function splitCssDecls(css){
  const out=[];let depth=0,quote=null,start=0;
  for(let i=0;i<css.length;i++){
    const ch=css[i];
    if(quote){if(ch==='\\'){i++;continue}if(ch===quote)quote=null;continue}
    if(ch==='"'||ch==="'"){quote=ch;continue}
    if(ch==='('||ch==='[')depth++;else if(ch===')'||ch===']')depth--;
    else if(ch===';'&&!depth){out.push(css.slice(start,i));start=i+1}
  }
  out.push(css.slice(start));
  return out.map(x=>x.trim()).filter(Boolean);
}
function respImportant(pairs) { return pairs.map(x => x[0] + ':' + x[1] + '!important').join(';'); }
function respCssFor(el, dev, wrapSel, opts) {
  if (!el || !wrapSel) return '';
  const r = respRule(el, dev);
  const blocks = [];
  const lay = [];
  if (r.hide === true || r.hide === 'true') lay.push(['display', 'none']);
  if (r.order !== undefined && r.order !== null && r.order !== '' && isFinite(parseInt(r.order, 10))) lay.push(['order', String(parseInt(r.order, 10))]);
  if (r.w !== undefined && r.w !== null && r.w !== '') { const n = parseFloat(r.w); if (isFinite(n)) lay.push(['width', clamp(n, 10, 100) + '%']); }
  if (r.align === 'left' || r.align === 'center' || r.align === 'right') lay.push(['align-self', r.align === 'left' ? 'flex-start' : r.align === 'right' ? 'flex-end' : 'center']);
  const mt = r.gap !== undefined && r.gap !== null && r.gap !== '' ? r.gap : (r.mt !== undefined && r.mt !== null && r.mt !== '' ? r.mt : null);
  if (mt !== null) { const n = parseInt(mt, 10); if (isFinite(n)) lay.push(['margin-top', clamp(n, 0, 400) + 'px']); }
  const safeCss = respSafeCss(r.css);
  const cssDecls = safeCss ? splitCssDecls(safeCss).filter(x => x.indexOf(':') > 0).map(x => /!\s*important\s*$/i.test(x) ? x : x + '!important') : [];
  /* The canvas keeps width, order, alignment and spacing on the wrapper itself,
     so its preview only needs custom declarations there. */
  const skipLayout = !!(opts && opts.skipLayout);
  const layCss = skipLayout ? '' : respImportant(lay);
  if (layCss || cssDecls.length) blocks.push(wrapSel + '{' + (layCss ? layCss + (cssDecls.length ? ';' : '') : '') + cssDecls.join(';') + '}');
  const pairs = respStylePairs(r, el);
  if (!pairs.length) return blocks.join('\n');
  const typo = pairs.filter(x => RESP_TYPO_PROPS[x[0]]);
  if (BTN_TYPES[el.type]) {
    const nonSkin = pairs.filter(x => !RESP_SKIN_PROPS[x[0]]);
    if (nonSkin.length) blocks.push(wrapSel + ' [data-wf-box]{' + respImportant(nonSkin) + '}');
    blocks.push(wrapSel + ' [data-wf-btn]{' + respImportant(pairs) + '}');
  } else {
    /* Image fit and position belong on the image itself, not only the wrapper. */
    const imgPairs = pairs.filter(x => x[0] === 'object-fit' || x[0] === 'object-position');
    const boxPairs = pairs.filter(x => x[0] !== 'object-fit' && x[0] !== 'object-position');
    if (boxPairs.length) blocks.push(wrapSel + ' [data-wf-box]{' + respImportant(boxPairs) + '}');
    if (imgPairs.length) blocks.push(wrapSel + ' img{' + respImportant(imgPairs) + '}');
  }
  if (typo.length) {
    const textSel = wrapSel + ' :is(h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,td,th,label,legend,span,a,button,.lead,.eyebrow,.tiny,.h,.kpi,.btn)';
    blocks.push(textSel + '{' + respImportant(typo) + '}');
  }
  return blocks.join('\n');
}
function deviceRules(pages) {
  let t = '', m = '';
  (pages || []).forEach(p => {
    const list = (p.els || []).filter(el => el && el.id);
    const selOf = el => {
      const id = String(el.id).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return '.wf-page .page > [data-wf-id="' + id + '"]';
    };
    ['t', 'm'].forEach(dev => {
      const ordered = el => {
        const r = respRule(el, dev);
        return r.order !== undefined && r.order !== null && r.order !== '' && isFinite(parseInt(r.order, 10));
      };
      /* CSS order defaults to 0. When any block on this screen has an order,
         every other block needs its natural index so the export matches the canvas. */
      const anyOrder = list.some(ordered);
      let css = '';
      list.forEach((el, i) => {
        const sel = selOf(el);
        const rule = respCssFor(el, dev, sel);
        if (rule) css += rule + '\n';
        if (anyOrder && !ordered(el)) css += sel + '{order:' + i + '!important}\n';
      });
      if (!css) return;
      if (dev === 't') t += css; else m += css;
    });
  });
  /* Tablet overrides stop at 640px so they do not leak into the phone layout.
     The canvas treats each screen's overrides as independent, and the export
     uses the same rule. Automatic compact styles still cascade as before. */
  return (t ? `@media (min-width:641px) and (max-width:1024px){${t}}` : '') + (m ? `@media (max-width:640px){${m}}` : '');
}

/* ---------- Export trimming ----------
   An exported page only carries the CSS and script its own blocks need. The
   renderer writes every class it emits into the page markup, so rules for
   components the site does not contain are left out of the download. */
const CSS_STATE_CLASSES = { on: 1, open: 1, active: 1, selected: 1, hidden: 1, 'wf-on': 1, 'wf-open': 1, 'wf-stuck': 1, 'wf-in': 1, 'wf-invalid': 1, 'wf-cart-open': 1, 'wf-ok': 1, 'wf-bad': 1 };
/* Runtime helpers add these classes with a computed name, so no source text
   contains the full token. They are always allowed on their base class. */
const CSS_RUNTIME_STATE = { 'wf-ok': 1, 'wf-bad': 1 };
const RUNTIME_PARTS = [
  ['nav', '/* Mobile navigation */'],
  ['sticky', '/* Sticky navigation */'],
  ['tabs', '/* Tabs */'],
  ['carousel', '/* Carousel */'],
  ['countdown', '/* Countdown */'],
  ['qty', '/* Quantity steppers */'],
  ['cart', '/* Cart */'],
  ['forms', '/* Forms */'],
  ['search', '/* Site search */'],
  ['filter', '/* Filters and sorting */'],
  ['lightbox', '/* Lightbox */'],
  ['top', '/* Back to top */'],
  ['reveal', '/* Gentle reveal */']
];
function runtimeFeatures(markup) {
  const has = s => markup.indexOf(s) >= 0;
  return {
    nav: has('data-wf-nav'),
    sticky: has('data-wf-sticky="1"'),
    tabs: has('data-wf-tabs'),
    carousel: has('data-wf-carousel'),
    countdown: has('data-wf-countdown'),
    qty: has('data-wf-qty'),
    cart: has('data-wf-add') || has('wf-cart-count') || has('wf-cart-drawer') || has('data-wf-cart'),
    forms: has('data-wf-form') || has('<form'),
    search: has('data-wf-search'),
    filter: has('data-wf-filter-group'),
    lightbox: has('data-wf-lightbox'),
    top: has('data-wf-top'),
    reveal: has('wf-reveal')
  };
}
function pruneRuntime(src, on) {
  /* A site with no interactive blocks needs no runtime at all. Keeping the
     helper shell here wrote an empty script.js into the export. */
  if (!Object.keys(on || {}).some(key => on[key])) return '';
  const tailAt = src.lastIndexOf('})();');
  if (tailAt < 0) return src;
  const marks = RUNTIME_PARTS
    .map(([key, text]) => ({ key, text, at: src.indexOf(text) }))
    .filter(m => m.at >= 0)
    .sort((a, b) => a.at - b.at);
  let head = src.slice(0, marks.length ? marks[0].at : tailAt);
  let body = '';
  marks.forEach((m, i) => {
    if (on[m.key]) body += src.slice(m.at, i + 1 < marks.length ? marks[i + 1].at : tailAt);
  });
  /* Keep only the helper functions the selected features call. */
  const need = {
    dollar: /(^|[^A-Za-z0-9_$.])\$\(/.test(body),
    dollars: /(^|[^A-Za-z0-9_$.])\$\$\(/.test(body),
    on: /(^|[^A-Za-z0-9_$.])on\(/.test(body),
    esc: /(^|[^A-Za-z0-9_$.])esc\(/.test(body),
    reduce: /(^|[^A-Za-z0-9_$.])reduce\(/.test(body),
    d: /(^|[^A-Za-z0-9_$.])d\b/.test(body)
  };
  head = head.split('\n').filter(line => {
    const t = line.trim();
    if (t === 'var d=document;') return need.d || need.dollar || need.dollars;
    if (/^function \$\(/.test(t)) return need.dollar;
    if (/^function \$\$\(/.test(t)) return need.dollars;
    if (/^function on\(/.test(t)) return need.on;
    if (/^function esc\(/.test(t)) return need.esc;
    if (/^function reduce\(/.test(t)) return need.reduce;
    return true;
  }).join('\n');
  return head + body + src.slice(tailAt);
}

/* Split a stylesheet into top level rules, keeping nested at-rule bodies. */
function splitCssRules(css) {
  const rules = [];
  let i = 0;
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) i++;
    if (css[i] === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (i >= css.length) break;
    const start = i;
    let quote = null, j = i;
    while (j < css.length) {
      const ch = css[j];
      if (quote) {
        if (ch === '\\') { j += 2; continue; }
        if (ch === quote) quote = null;
        j++;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; j++; continue; }
      if (ch === '/' && css[j + 1] === '*') { const e = css.indexOf('*/', j + 2); j = e < 0 ? css.length : e + 2; continue; }
      if (ch === '{' || ch === ';' || ch === '}') break;
      j++;
    }
    if (j >= css.length) break;
    if (css[j] === ';') { i = j + 1; continue; }
    if (css[j] === '}') { i = j + 1; continue; }
    const prelude = css.slice(start, j).trim();
    let depth = 1, k = j + 1;
    quote = null;
    while (k < css.length && depth > 0) {
      const ch = css[k];
      if (quote) {
        if (ch === '\\') { k += 2; continue; }
        if (ch === quote) quote = null;
        k++;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; k++; continue; }
      if (ch === '/' && css[k + 1] === '*') { const e = css.indexOf('*/', k + 2); k = e < 0 ? css.length : e + 2; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      k++;
    }
    rules.push({ prelude, body: css.slice(j + 1, k - 1) });
    i = k;
  }
  return rules;
}
function splitSelectorList(prelude) {
  const out = [];
  let depth = 0, quote = null, start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const ch = prelude[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && !depth) { out.push(prelude.slice(start, i).trim()); start = i + 1; }
  }
  out.push(prelude.slice(start).trim());
  return out.filter(Boolean);
}
/* Classes and tags in the rendered page, plus the classes its script adds. */
function cssContext(source) {
  const classes = Object.create(null), tags = Object.create(null);
  let m;
  const classRe = /class\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  while ((m = classRe.exec(source))) {
    String(m[1] || m[2] || '').split(/\s+/).forEach(c => { if (c) classes[c] = 1; });
  }
  const tagRe = /<([a-zA-Z][\w-]*)/g;
  while ((m = tagRe.exec(source))) tags[m[1].toLowerCase()] = 1;
  const wfRe = /\bwf-[a-z0-9-]+\b/g;
  while ((m = wfRe.exec(source))) classes[m[0]] = 1;
  const flow = /\bclass\s*=\s*(?:"[^"]*\bflow\b[^"]*"|'[^']*\bflow\b[^']*')/i.test(source);
  return { raw: source, text: source.toLowerCase(), classes, tags, flow };
}
function cssSelectorUsed(selector, ctx) {
  const sel = String(selector || '').trim();
  if (!sel) return false;
  if (sel === '*' || sel === ':root') return true;
  const attrs = [];
  let text = sel.replace(/\[[^\]]*\]/g, a => { attrs.push(a); return ' '; });
  text = text.replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, ' ');
  for (let i = 0; i < attrs.length; i++) {
    const m = attrs[i].match(/^\[\s*style\s*\*=\s*["']?([^"']*)["']?\s*\]$/i);
    if (m && ctx.text.indexOf(m[1].toLowerCase()) < 0) return false;
    const attr = attrs[i].match(/^\[\s*([a-zA-Z-][\w-]*)/);
    if (attr) {
      const name = attr[1].toLowerCase();
      if (/^(data-wf-|role$|aria-|type$)/.test(name) && ctx.text.indexOf(name) < 0) return false;
    }
  }
  const parts = text.split(/[\s>+~]+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const tags = (part.replace(/\.[-\w]+/g, ' ').match(/[a-zA-Z][\w-]*/g) || []).map(t => t.toLowerCase());
    for (let t = 0; t < tags.length; t++) {
      if (tags[t] === 'html' || tags[t] === 'body' || tags[t] === 'head') continue;
      if (!ctx.tags[tags[t]]) return false;
    }
    const allCls = (part.match(/\.(-?[_a-zA-Z][\w-]*)/g) || []).map(c => c.slice(1));
    const cls = allCls.filter(c => !CSS_STATE_CLASSES[c]);
    /* Every class in a compound selector must match. Keeping a rule when
       only one class matched left .btn.ghost, .card.tint and similar variants
       in pages that never used them. */
    if (cls.length && !cls.every(c => ctx.classes[c])) return false;
    const state = allCls.filter(c => CSS_STATE_CLASSES[c]);
    if (state.some(c => !CSS_RUNTIME_STATE[c] && !ctx.classes[c] && ctx.raw.indexOf(c) < 0)) return false;
  }
  return true;
}
/* Keep only the rules this page can match. @keyframes wait for a second pass
   so animations named in inline styles survive. */
function pruneCss(css, ctx, extraRefs) {
  if (!css || !ctx) return css || '';
  const kept = [], keyframes = [];
  splitCssRules(css).forEach(rule => {
    const p = rule.prelude;
    if (/^@(media|supports)\b/i.test(p)) {
      const inner = pruneCss(rule.body, ctx, extraRefs);
      if (inner) kept.push(p + '{' + inner + '}');
      return;
    }
    if (/^@keyframes\b/i.test(p)) { keyframes.push(rule); return; }
    if (/^@/.test(p) || /^:root\b/.test(p)) { kept.push(p + '{' + rule.body + '}'); return; }
    const selectors = splitSelectorList(p).filter(s => cssSelectorUsed(s, ctx));
    if (selectors.length) kept.push(selectors.join(',') + '{' + rule.body + '}');
  });
  const core = kept.join('\n');
  const refs = core + '\n' + (ctx.raw || '') + '\n' + (extraRefs || '');
  keyframes.forEach(rule => {
    const name = rule.prelude.replace(/^@keyframes\s+/i, '').trim();
    if (name && new RegExp('(^|[^-\\w])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^-\\w]|$)').test(refs)) {
      kept.push(rule.prelude + '{' + rule.body + '}');
    }
  });
  return kept.join('\n');
}
/* The font families this site sets or renders. Each file lives in
   assets/fonts/ and is fetched at runtime by js/studio-fonts.js. */
const FONT_FAMILIES = {
  bricolage: { family: 'Bricolage Grotesque', weights: '400 800', file: 'bricolage-grotesque.woff2', google: 'family=Bricolage+Grotesque:opsz,wght@12..96,400;500;600;700;800' },
  inter: { family: 'Inter', weights: '400 700', file: 'inter.woff2', google: 'family=Inter:wght@400;500;600;700' },
  mono: { family: 'JetBrains Mono', weights: '400 500', file: 'jetbrains-mono.woff2', google: 'family=JetBrains+Mono:wght@400;500' },
  jakarta: { family: 'Plus Jakarta Sans', weights: '200 800', file: 'plus-jakarta-sans.woff2', google: 'family=Plus+Jakarta+Sans:wght@200..800' },
  dmsans: { family: 'DM Sans', weights: '100 1000', file: 'dm-sans.woff2', google: 'family=DM+Sans:opsz,wght@9..40,100..1000' },
  spacegrotesk: { family: 'Space Grotesk', weights: '300 700', file: 'space-grotesk.woff2', google: 'family=Space+Grotesk:wght@300..700' },
  playfair: { family: 'Playfair Display', weights: '400 900', file: 'playfair-display.woff2', google: 'family=Playfair+Display:wght@400..900' },
  lora: { family: 'Lora', weights: '400 700', file: 'lora.woff2', google: 'family=Lora:wght@400..700' },
  oswald: { family: 'Oswald', weights: '200 700', file: 'oswald.woff2', google: 'family=Oswald:wght@200..700' }
};
/* Uploaded fonts live in the studio asset library. Their definitions are
   registered at runtime as window.WFCustomFonts. */
function customFontDefs() {
  const list = typeof window !== 'undefined' && Array.isArray(window.WFCustomFonts) ? window.WFCustomFonts : [];
  const out = {};
  list.forEach(f => { if (f && f.key && f.family) out[f.key] = f; });
  return out;
}
function allFontDefs() {
  const out = {};
  Object.keys(FONT_FAMILIES).forEach(k => { out[k] = Object.assign({ key: k, format: 'woff2' }, FONT_FAMILIES[k]); });
  const custom = customFontDefs();
  Object.keys(custom).forEach(k => { out[k] = custom[k]; });
  return out;
}
function fontFamilyPattern(family) {
  return new RegExp('(^|[^A-Za-z0-9-])' + String(family).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^A-Za-z0-9-])', 'i');
}
/* The font files an exported page needs, so a ZIP can store each one once. */
function fontFiles(theme, markup, css) {
  const defs = allFontDefs();
  return fontKeys(theme, markup, css).map(k => ({ key: k, file: defs[k].file, family: defs[k].family }));
}
function fontKeys(theme, markup, css) {
  const t = Object.assign(freshTheme(), theme || {});
  const mark = String(markup || '');
  const sheet = String(css || '');
  /* A page that shows no text, such as one image on a blank page, needs no
     web font at all. Controls are included because they show text too. */
  const visible = mark.replace(/<head\b[\s\S]*?<\/head>/gi, ' ').replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  const plain = visible.replace(/<[^>]*>/g, ' ').replace(/&[a-z0-9#]+;/gi, 'x').trim();
  const hasText = plain.length > 0 || /<(?:input|textarea|select|option|button)\b/i.test(visible);
  if (!hasText) return [];
  const sheetNoRoot = sheet.replace(/:root\s*\{[^}]*\}/gi, ' ');
  const all = sheetNoRoot + '\n' + visible;
  const usesVar = name => new RegExp('var\\(\\s*--wf-' + name + '\\b', 'i').test(all);
  /* Literal family names only count in a font declaration or a style
     attribute, never in paragraph text or inside a var() fallback. */
  const styles = (visible.match(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi) || []).join('\n');
  const literal = (sheetNoRoot + '\n' + styles).replace(/var\([^)]*\)/g, ' ');
  const keys = [];
  const add = k => { if (keys.indexOf(k) < 0) keys.push(k); };
  const defs = allFontDefs();
  const list = Object.keys(defs).map(k => defs[k]);
  const addStack = stack => {
    const s = String(stack || '');
    list.forEach(def => { if (fontFamilyPattern(def.family).test(s)) add(def.key); });
  };
  if (usesVar('body')) addStack(t.body);
  if (usesVar('head')) addStack(t.head);
  if (usesVar('mono')) add('mono');
  list.forEach(def => { if (fontFamilyPattern(def.family).test(literal)) add(def.key); });
  return keys;
}
/* Only request the Google fonts a host needs when the page cannot carry them. */
function fontFamilies(theme, markup, css) {
  const defs = allFontDefs();
  const families = fontKeys(theme, markup, css).map(k => defs[k] && defs[k].google).filter(Boolean);
  return families.length ? 'https://fonts.googleapis.com/css2?' + families.join('&') + '&display=swap' : '';
}
/* An exported page carries its fonts as data URLs. It needs no font service
   and no extra files, and it also works from a blob or a single file. */
function embeddedFontCss(theme, markup, css, mode) {
  const data = typeof window !== 'undefined' && window.WFFontData;
  const shared = mode === 'files';
  if (!data && !shared) return '';
  const defs = allFontDefs();
  return fontKeys(theme, markup, css).map(k => {
    const f = defs[k], src = (data && data[k]) || (f && f.data);
    if (!f || (!shared && !src)) return '';
    const url = shared ? `fonts/${f.file}` : src;
    const format = f.format || 'woff2';
    const weights = f.weights || 'normal';
    const family = String(f.family).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weights};font-display:swap;src:url(${url}) format('${format}')}`;
  }).filter(Boolean).join('\n');
}

/* ---------- Markup ---------- */
/* Image fit and position belong on the image itself, so apply them to every
   picture a block renders, not only to the block wrapper. */
function fitImages(html, el) {
  if (!el || (!el.obf && !el.obp)) return html;
  const decl = (el.obf ? 'object-fit:' + el.obf + ';' : '') + (el.obp ? 'object-position:' + el.obp + ';' : '');
  return String(html).replace(/<img\b([^>]*)>/gi, function (tag, attrs) {
    if (/\sstyle\s*=\s*"/i.test(attrs)) {
      return tag.replace(/\sstyle\s*=\s*"([^"]*)"/i, function (m, css) {
        return ' style="' + css.replace(/;\s*$/, '') + ';' + decl + '"';
      });
    }
    const selfClose = /\/\s*$/.test(attrs);
    return '<img' + attrs.replace(/\/\s*$/, '') + ' style="' + decl + '"' + (selfClose ? '/' : '') + '>';
  });
}
/* Sample pictures from a template use these hosts. When a user swaps template
   media for their own images, el.mediaSwap maps each sample address to the
   asset data, so the canvas, previews and exports all show the new pictures. */
const DEMO_MEDIA_RE = /^https?:\/\/(?:picsum\.photos|i\.pravatar\.cc|placehold\.co|placehold\.it|via\.placeholder\.com|dummyimage\.com|loremflickr\.com|source\.unsplash\.com)\//i;
function isDemoMedia(url) {
  return DEMO_MEDIA_RE.test(String(url || '').trim());
}
function swapMedia(html, map) {
  if (!map || typeof map !== 'object') return html;
  let out = String(html);
  Object.keys(map).forEach(function (from) {
    const to = map[from];
    if (from && to) out = out.split(from).join(to);
  });
  return out;
}
function blockHtml(el) {
  try {
    const src = REG[el.type];
    return swapMedia(fitImages((src && src.html ? src.html : (x => `<div class="wfc">${esc(x.text || '')}</div>`))(el), el), el && el.mediaSwap);
  } catch (err) { console.warn('WebForge: block render failed', el && el.type, err); return ''; }
}
function elMarkup(el, opt) {
  opt = opt || {};
  const inner = blockHtml(el);
  const eid = el.id ? ` data-wf-id="${el.id}"` : '';
  /* A block resized on the canvas keeps its content scale in the export. */
  const pct = Number(el.scPct);
  const sc = el.fit !== 'reflow' && pct && pct !== 100 ? Math.min(3, Math.max(.35, pct / 100)) : 1;
  /* A fluid page keeps the design width as its reference, but writes the
     horizontal position as a percentage. A block at the left edge stays at the
     left edge of a wide window instead of sitting in a centred 1280px column. */
  const designW = Number(opt.width) || 0;
  const fluid = !!(opt.fluid && designW > 0);
  const scaled = sc !== 1
    ? `<div class="wfx" style="width:${fluid ? (100 / sc).toFixed(3) + '%' : ((el.w || 320) / sc).toFixed(3) + 'px'};${typeof el.h === 'number' ? 'height:' + (el.h / sc).toFixed(3) + 'px;' : 'height:auto;'}zoom:${sc.toFixed(3)}">${inner}</div>`
    : inner;
  /* A text colour chosen in the style tab wins over the block's own colours. */
  const forced = el.forceCol && el.col ? ' wfx-col' : '';
  const colStyle = forced ? 'color:' + esc(el.col) + ';' : '';
  if (opt.layout === 'flow') return `<div class="wfe${forced}"${eid}${colStyle ? ' style="' + colStyle + '"' : ''}>${scaled}</div>`;
  const left = fluid ? ((el.x || 0) / designW * 100).toFixed(4) + '%' : (el.x || 0) + 'px';
  const width = fluid ? ((el.w || 320) / designW * 100).toFixed(4) + '%' : (el.w || 320) + 'px';
  return `<div${eid}${forced ? ' class="wfx-col"' : ''} style="position:absolute;left:${left};top:${el.y || 0}px;width:${width};${typeof el.h === 'number' ? 'height:' + el.h + 'px;' : ''}z-index:${el.zidx || 1};${colStyle}">${scaled}</div>`;
}
function sortEls(page) {
  return (page.els || []).filter(e => e.visible !== false)
    .map((e, i) => ({ e, i }))
    .sort((a, b) => ((a.e.zidx || 1) - (b.e.zidx || 1)) || (a.i - b.i))
    .map(x => x.e);
}
function pageSection(page, opt) {
  opt = opt || {};
  const list = sortEls(page);
  const maxH = list.reduce((mx, e) => Math.max(mx, (e.y || 0) + elHeight(e) + 80), 640);
  const body = opt.layout === 'flow'
    ? `<div class="page flow">${list.map(e => elMarkup(e, opt)).join('\n')}</div>`
    : `<div class="page" style="min-height:${maxH}px">\n${list.map(e => elMarkup(e, opt)).join('\n')}\n</div>`;
  return `<section class="wf-page${opt.active ? ' on' : ''}${opt.fluid ? ' wf-fluid' : ''}" data-slug="${esc(page.slug)}" data-title="${esc(page.title || page.name)}" data-desc="${esc(page.desc || '')}">${body}</section>`;
}
function pruneRootVars(css, refs) {
  const m = css.match(/:root\{([^}]*)\}/);
  if (!m) return css;
  const text = css + '\n' + (refs || '');
  const kept = m[1].split(';').filter(decl => {
    const name = decl.split(':')[0].trim();
    if (!name.startsWith('--')) return true;
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('var\\(\\s*' + safe + '\\b').test(text);
  });
  return css.replace(m[0], kept.length ? ':root{' + kept.join(';') + '}' : '');
}
function themeCSS(theme, extra, ctx, headRefs) {
  const t = Object.assign(freshTheme(), theme || {});
  const extraCss = String(extra || '');
  const refsExtra = extraCss + '\n' + String(headRefs || '');
  /* Prune only the shared component CSS; the page shell below is always needed. */
  const anim = ctx ? pruneCss(ANIM_CSS, ctx, refsExtra) : ANIM_CSS;
  const block = ctx ? pruneCss(BLOCK_CSS, ctx, refsExtra) : BLOCK_CSS;
  const runtime = ctx ? pruneCss(RUNTIME_CSS, ctx, refsExtra) : RUNTIME_CSS;
  const responsive = ctx ? pruneCss(RESPONSIVE_CSS, ctx, refsExtra) : RESPONSIVE_CSS;
  const tokens = ctx ? pruneCss(TOKEN_CSS, ctx, refsExtra) : TOKEN_CSS;
  const fluid = !ctx || !!(ctx.classes && ctx.classes['wf-fluid']);
  const flow = !ctx || !!ctx.flow;
  const wfxCol = !ctx || !!(ctx.classes && ctx.classes['wfx-col']);
  const hasImg = !ctx || !!(ctx.tags && ctx.tags.img);
  const hasLink = !ctx || !!(ctx.tags && ctx.tags.a) || !!(ctx && /<a[\s>]/i.test(ctx.raw || ''));
  const css = `:root{--wf-ac:${t.accent};--wf-acs:${mix(t.accent, 255, .9)};--wf-head:${t.head};--wf-body:${t.body};--wf-r:${t.radius}px;--wf-ink:${t.ink || '#101318'};--wf-ink2:${t.ink2 || mix(t.ink || '#101318', 255, .16)};--wf-mu:${t.mu || '#6d7480'};--wf-line:${t.line || '#e4e7ec'};--wf-tint:${t.tint || '#f8f9fb'};--wf-mono:'JetBrains Mono',monospace;${tokenVars(t)}}
*{margin:0;padding:0;box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{font-family:var(--wf-body);background:${t.bg};color:${t.ink || '#101318'};-webkit-font-smoothing:antialiased;${t.bgImage ? `background-image:url('${esc(t.bgImage)}');background-size:cover;background-attachment:fixed;` : ''}}
${hasImg ? 'img{max-width:100%;height:auto;display:block}\n' : ''}${hasLink ? `a{color:${t.accent}}\n` : ''}.wf-page{display:none;width:100%;max-width:${t.width}px;margin:0 auto;background:${t.bg}}
${fluid ? '.wf-page.wf-fluid{max-width:none;margin:0}\n' : ''}.wf-page.on{display:block}
.wf-page .page{position:relative;width:100%}
${flow ? '.wf-page .page.flow{display:flex;flex-direction:column;gap:0;padding:22px 20px 34px}\n.wf-page .page.flow>.wfe{width:100%}\n' : ''}@media (max-width:1024px){
  .wf-page .page{display:flex;flex-direction:column;gap:14px;padding:16px;min-height:0!important}
  .wf-page .page>[data-wf-id]{position:static!important;width:auto!important;height:auto!important;z-index:auto!important;margin:0!important}
}
@media (max-width:640px){
  .wf-page .page{display:flex;flex-direction:column;gap:12px;padding:12px;min-height:0!important}
  .wf-page .page>[data-wf-id]{position:static!important;width:auto!important;height:auto!important;z-index:auto!important;margin:0!important}
}
@media print{.wf-page{display:block!important;break-after:page;page-break-after:always}}
${anim}
${block}
${runtime}
${responsive}
${tokens}
${extraCss}
${wfxCol ? '.wfx-col *{color:inherit!important}' : ''}`;
  return pruneRootVars(css, (ctx && ctx.raw ? ctx.raw : '') + '\n' + String(headRefs || ''));
}
/* Custom head tags can carry their own style blocks and inline styles. They
   stay in the page as written, but the theme variables, keyframes and fonts
   they use must survive the trim. */
function headCssText(head) {
  if (!head) return '';
  const parts = [];
  const text = String(head);
  text.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m, css) => { parts.push(css); return m; });
  text.replace(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (m, a, b) => { parts.push(a || b || ''); return m; });
  return parts.join('\n');
}
function headBlock(theme, meta, title, desc, css, deviceRulesCSS, ctx, customHead) {
  const m = meta || {};
  const headCss = headCssText(customHead);
  const style = themeCSS(theme, (css || '') + (m.css || '') + (deviceRulesCSS || ''), ctx, headCss);
  const fontCssSource = headCss ? style + '\n' + headCss : style;
  const fontHref = fontFamilies(theme, ctx ? ctx.raw : '', fontCssSource);
  const sharedFonts = !!(ctx && ctx.localFonts === 'files');
  const embed = !!(ctx && ctx.localFonts === 'embed') || sharedFonts;
  const fontCss = sharedFonts ? embeddedFontCss(theme, ctx.raw, fontCssSource, 'files') : embed ? embeddedFontCss(theme, ctx.raw, fontCssSource) : '';
  return `<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">` : ''}
${m.author ? `<meta name="author" content="${esc(m.author)}">` : ''}
${m.og ? `<meta property="og:image" content="${esc(m.og)}">` : ''}
${m.favicon ? `<link rel="icon" href="${esc(m.favicon)}">` : ''}
${embed ? '' : fontHref ? (ctx && ctx.localFonts
? `<link rel="stylesheet" href="css/fonts.css">`
: `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${fontHref}" rel="stylesheet">`) : ''}
<style>
${fontCss}
${style}
</style>
${m.head || ''}`;
}
function routerScript(startSlug) {
  return `<script>
(function(){
  var pages=Array.prototype.slice.call(document.querySelectorAll('.wf-page'));
  if(!pages.length)return;
  function slug(){var h=location.hash.replace('#','');if(h.charAt(0)==='/')h=h.slice(1);return h||document.body.getAttribute('data-start')||pages[0].getAttribute('data-slug')}
  function show(){
    var s=slug(),hit=null;
    pages.forEach(function(p){var on=p.getAttribute('data-slug')===s;p.classList.toggle('on',on);if(on)hit=p});
    if(!hit){hit=pages[0];hit.classList.add('on')}
    document.title=hit.getAttribute('data-title')||document.title;
    var d=hit.getAttribute('data-desc'),m=document.querySelector('meta[name="description"]');
    if(d){if(!m){m=document.createElement('meta');m.setAttribute('name','description');document.head.appendChild(m)}m.setAttribute('content',d)}
    Array.prototype.forEach.call(document.querySelectorAll('[data-slug-link]'),function(a){
      a.classList.toggle('on',a.getAttribute('data-slug-link')===hit.getAttribute('data-slug'));
    });
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',show);show();
})();
<\/script>`;
}

/* Link mode: hash routes in the studio, real file names in an exported folder. */
function buildDoc(o) {
  const prevL = LINKMODE, prevH = HOMESLUG, prevC = COLLECTIONS;
  if (o && o.linkMode === 'file') {
    LINKMODE = 'file';
    HOMESLUG = o.homeSlug || ((o.pages && o.pages[0] && o.pages[0].slug) || 'home');
  }
  if (o && Array.isArray(o.collections)) COLLECTIONS = o.collections;
  try { return buildDocNow(o); }
  finally { LINKMODE = prevL; HOMESLUG = prevH; COLLECTIONS = prevC; }
}

/* Build a full document. mode: site (all pages, hash routing), page (one page), flow (stacked preview). */
/* Page CSS belongs to one page. A single file site holds every page in one
   document, so prefix each page's rules with its own section. The folder export
   already writes one page per file and needs no prefix. */
function scopePageCss(css, slug) {
  if (!css) return '';
  const scope = '.wf-page[data-slug="' + String(slug || '').replace(/"/g, '\\"') + '"]';
  if (typeof window !== 'undefined' && window.WFImport && typeof window.WFImport.scopeCss === 'function') {
    try { return window.WFImport.scopeCss(css, scope); } catch (e) {}
  }
  return css;
}
function buildDocNow(o) {
  o = o || {};
  const backend = o.backend;
  const theme = o.theme || freshTheme();
  const meta = o.meta || {};
  const pages = o.pages || [];
  const page = o.page || pages[0];
  const mode = o.mode || 'page';
  const lang = meta.lang || 'en-GB';
  const title = o.title || (page && (page.title || page.name)) || 'Untitled project';
  const desc = o.desc !== undefined ? o.desc : ((page && page.desc) || '');
  const rules = deviceRules(pages);
  const pageCss = pages.map(p => (!p.css ? '' : (mode === 'site' && pages.length > 1 ? scopePageCss(p.css, p.slug) : p.css))).filter(Boolean).join('\n');
  const pageHead = pages.map(p => (p && p.head) || '').filter(Boolean).join('\n');
  const customHead = [meta && meta.head, pageHead].filter(Boolean).join('\n');
  const bodyScript = (meta && meta.script) ? `<script>${meta.script}</script>` : '';
  const layout = { fluid: !!o.fluid, width: Number(theme.width) || 1280 };
  if (mode === 'site') {
    const bodyHtml = pages.map((p, i) => pageSection(p, Object.assign({}, layout, { active: i === 0 }))).join('\n');
    const runtime = siteRuntime(bodyHtml, backend);
    const ctx = Object.assign(cssContext(bodyHtml + '\n' + runtime + '\n' + bodyScript), { localFonts: o.localFonts || false });
    return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
${headBlock(theme, meta, title, desc, pageCss, rules, ctx, customHead)}
${pageHead}
</head>
<body data-start="${esc(page.slug)}">
${bodyHtml}
${pages.length > 1 && !o.noRouter ? routerScript() : ''}
${runtime}
${bodyScript}
</body>
</html>`;
  }
  if (mode === 'flow') {
    const bodyHtml = pageSection(page, { layout: 'flow', active: true });
    const ctx = Object.assign(cssContext(bodyHtml + '\n' + siteRuntime(bodyHtml, backend)), { localFonts: o.localFonts || false });
    return `<!DOCTYPE html>
<html lang="en">
<head>
${headBlock(theme, meta, title, '', '', '', ctx, (meta && meta.head) || '')}
</head>
<body>
${bodyHtml}
</body>
</html>`;
  }
  const bodyHtml = pageSection(page, Object.assign({}, layout, { active: true }));
  const runtime = siteRuntime(bodyHtml, backend);
  const ctx = Object.assign(cssContext(bodyHtml + '\n' + runtime + '\n' + bodyScript), { localFonts: o.localFonts || false });
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
${headBlock(theme, meta, title, desc, pageCss, rules, ctx, customHead)}
${pageHead}
</head>
<body>
${bodyHtml}
${runtime}
${bodyScript}
</body>
</html>`;
}

/* ---------- Template helpers ---------- */
function elFromTemplate(type, props) {
  const d = (REG[type] && REG[type].d) || {};
  const el = {
    id: '', type, x: 0, y: 0, w: d.w || 900, h: d.h === undefined ? 'auto' : d.h, zidx: 1, visible: true, locked: false, name: '',
    text: d.text || '', src: d.src || '', alt: d.alt || '', href: '', ph: d.ph || d.placeholder || '', ff: 'inherit', fs: d.fs || '', fw: d.fw || '', lh: '', ls: '', ta: d.ta || '', col: d.col || '', bg: d.bg || '', gr: d.gr || '', op: 100,
    price: d.price, currency: d.currency || '$', checkout: d.checkout || '', deadline: d.deadline || '', tabText: d.tabText || '', caption: d.caption || '', sticky: d.sticky === true, images: d.images || '',
    br: d.br || '', bd: d.bd || '', bs: d.bs || '', pad: d.pad || '', mxw: '', ov: 'visible', tf: '', fi: '', tr: '', bm: '', an: '', css: '', fsi: false, tdu: false, tds: false
  };
  return Object.assign(el, props || {});
}
function templatePages(t) {
  const pages = tplPages(t);
  return pages.map((p, i) => ({
    id: 'tp' + i, name: p.name || 'Page', slug: p.slug || 'page' + (i + 1), title: p.title || '', desc: p.desc || '', css: p.css || '', head: p.head || '',
    els: (p.els || []).map(([type, props], j) => Object.assign(elFromTemplate(type, props), { id: 'te' + i + '_' + j }))
  }));
}
/* A real rendered document for a template page, used by the store previews. */
function previewDoc(t, pageIndex, opts) {
  opts = opts || {};
  const pages = templatePages(t);
  const page = pages[pageIndex || 0] || pages[0];
  const theme = tplTheme(t);
  const prev = PREVIEW_PAGES;
  PREVIEW_PAGES = pages.map(p => ({ slug: p.slug, name: p.name }));
  try {
    return buildDoc({ theme, meta: { lang: 'en-GB' }, pages: [page], page, mode: 'flow', title: (page && page.title) || t.name, desc: t.desc || '', localFonts: true });
  } finally { PREVIEW_PAGES = prev; }
}

/* ---------- Shapes ----------
   Every shape is one path in a 0..1 box. The path is used as an SVG clip path
   (objectBoundingBox, so it stretches with the frame) for a div that carries
   the normal style background: colour, gradient or image. A border is drawn
   with the same path as a non-scaling stroke, so the outline follows the shape
   instead of the rectangle. */
function starPath(points, inner) {
  const out = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : .5;
    const a = -Math.PI / 2 + i * Math.PI / points;
    out.push((i ? 'L' : 'M') + (.5 + Math.cos(a) * r).toFixed(4) + ' ' + (.5 + Math.sin(a) * r).toFixed(4));
  }
  return out.join('') + 'Z';
}
const SHAPES = {
  rect: { n: 'Rectangle', ic: '▭', p: 'M0 0H1V1H0Z' },
  rounded: { n: 'Rounded rectangle', ic: '▢', p: 'M.08 0H.92Q1 0 1 .08V.92Q1 1 .92 1H.08Q0 1 0 .92V.08Q0 0 .08 0Z' },
  circle: { n: 'Circle', ic: '●', p: 'M.5 0A.5 .5 0 1 1 .5 1A.5 .5 0 1 1 .5 0Z' },
  ellipse: { n: 'Ellipse', ic: '◯', p: 'M.5 0A.5 .5 0 1 1 .5 1A.5 .5 0 1 1 .5 0Z', w: 220, h: 140 },
  arch: { n: 'Arch', ic: '⌒', p: 'M0 1V.5A.5 .5 0 0 1 1 .5V1Z', w: 200, h: 220 },
  semicircle: { n: 'Half circle', ic: '◖', p: 'M0 1A.5 .5 0 0 1 1 1Z', w: 200, h: 110 },
  quarter: { n: 'Quarter circle', ic: '◔', p: 'M0 1V0A1 1 0 0 1 1 1Z' },
  triangle: { n: 'Triangle', ic: '▲', p: 'M.5 0L1 1H0Z' },
  rightTriangle: { n: 'Right triangle', ic: '◣', p: 'M0 0V1H1Z' },
  diamond: { n: 'Diamond', ic: '◆', p: 'M.5 0L1 .5L.5 1L0 .5Z' },
  pentagon: { n: 'Pentagon', ic: '⬟', p: 'M.5 0L1 .38L.82 1H.18L0 .38Z' },
  hexagon: { n: 'Hexagon', ic: '⬡', p: 'M.25 0H.75L1 .5L.75 1H.25L0 .5Z' },
  hexFlat: { n: 'Flat hexagon', ic: '⬢', p: 'M0 .25L.5 0L1 .25V.75L.5 1L0 .75Z' },
  octagon: { n: 'Octagon', ic: 'OCT', p: 'M.29 0H.71L1 .29V.71L.71 1H.29L0 .71V.29Z' },
  star4: { n: 'Sparkle', ic: '✦', p: starPath(4, .22) },
  star5: { n: 'Star', ic: '★', p: starPath(5, .19) },
  star6: { n: 'Star, six points', ic: '✶', p: starPath(6, .26) },
  star8: { n: 'Star, eight points', ic: '✸', p: starPath(8, .3) },
  burst: { n: 'Burst', ic: '✺', p: starPath(12, .34) },
  seal: { n: 'Seal', ic: '✹', p: starPath(16, .41) },
  heart: { n: 'Heart', ic: '♥', p: 'M.5 1C.22 .78 0 .58 0 .35C0 .14 .16 0 .35 0C.43 0 .48 .04 .5 .1C.52 .04 .57 0 .65 0C.84 0 1 .14 1 .35C1 .58 .78 .78 .5 1Z', w: 180, h: 170 },
  speech: { n: 'Speech bubble', ic: 'SPH', p: 'M.1 0H.9Q1 0 1 .1V.62Q1 .72 .9 .72H.42L.22 1V.72H.1Q0 .72 0 .62V.1Q0 0 .1 0Z', w: 260, h: 190 },
  cloud: { n: 'Cloud', ic: '☁', p: 'M.18 .9H.15A.15 .15 0 0 1 .15 .6A.22 .22 0 0 1 .55 .42A.24 .24 0 0 1 .94 .55A.16 .16 0 0 1 .9 .9Z', w: 280, h: 180 },
  moon: { n: 'Moon', ic: '☾', p: 'M.5 0A.5 .5 0 1 1 .5 1A.5 .5 0 1 1 .5 0ZM.78 0A.5 .5 0 1 1 .78 1A.5 .5 0 1 1 .78 0Z', eo: 1 },
  donut: { n: 'Ring', ic: '◎', p: 'M.5 0A.5 .5 0 1 1 .5 1A.5 .5 0 1 1 .5 0ZM.5 .2A.3 .3 0 1 1 .5 .8A.3 .3 0 1 1 .5 .2Z', eo: 1 },
  frame: { n: 'Frame', ic: '▣', p: 'M0 0H1V1H0ZM.12 .12H.88V.88H.12Z', eo: 1, w: 200, h: 200 },
  blob: { n: 'Blob', ic: 'BLB', p: 'M.5 .02C.76 .02 .96 .18 .98 .42C1 .68 .8 .9 .54 .98C.3 1.04 .08 .88 .02 .64C-.02 .4 .16 .12 .36 .04C.41 .02 .46 .02 .5 .02Z' },
  arrowRight: { n: 'Arrow right', ic: '→', p: 'M0 .28H.55V0L1 .5L.55 1V.72H0Z', w: 320, h: 160 },
  arrowLeft: { n: 'Arrow left', ic: '←', p: 'M1 .28H.45V0L0 .5L.45 1V.72H1Z', w: 320, h: 160 },
  arrowUp: { n: 'Arrow up', ic: '↑', p: 'M.28 1V.45H0L.5 0L1 .45H.72V1Z', w: 160, h: 320 },
  arrowDown: { n: 'Arrow down', ic: '↓', p: 'M.28 0V.55H0L.5 1L1 .55H.72V0Z', w: 160, h: 320 },
  arrowDouble: { n: 'Two-way arrow', ic: '↔', p: 'M0 .5L.18 .25V.4H.82V.25L1 .5L.82 .75V.6H.18V.75Z', w: 320, h: 140 },
  chevronRight: { n: 'Chevron right', ic: '›', p: 'M0 0H.55L1 .5L.55 1H0L.45 .5Z', w: 180, h: 200 },
  chevronLeft: { n: 'Chevron left', ic: '‹', p: 'M1 0H.45L0 .5L.45 1H1L.55 .5Z', w: 180, h: 200 },
  plus: { n: 'Plus', ic: '＋', p: 'M.35 0H.65V.35H1V.65H.65V1H.35V.65H0V.35H.35Z' },
  cross: { n: 'Cross', ic: '✕', p: 'M.18 0L.5 .32L.82 0L1 .18L.68 .5L1 .82L.82 1L.5 .68L.18 1L0 .82L.32 .5L0 .18Z' },
  shield: { n: 'Shield', ic: 'SHD', p: 'M.5 0L1 .12V.55L.5 1L0 .55V.12Z', w: 180, h: 200 },
  parallelogram: { n: 'Parallelogram', ic: '▱', p: 'M.22 0H1L.78 1H0Z', w: 260, h: 160 },
  trapezoid: { n: 'Trapezoid', ic: 'TRZ', p: 'M.2 0H.8L1 1H0Z', w: 260, h: 160 },
  lightning: { n: 'Lightning', ic: '⚡', p: 'M.6 0L1 .05L.7 .42H1L.35 1L.52 .55H.12Z', w: 160, h: 220 },
  wave: { n: 'Wave', ic: 'WAV', p: 'M0 .4Q.125 .08 .25 .4T.5 .4T.75 .4T1 .4V1H0Z', w: 360, h: 140 },
  zigzag: { n: 'Zigzag', ic: 'ZZG', p: 'M0 .32L.16 0L.33 .32L.5 0L.66 .32L.83 0L1 .32V1H0Z', w: 360, h: 140 },
  ticket: { n: 'Ticket', ic: 'TKT', p: 'M.06 0H.94Q1 0 1 .08V.42A.08 .08 0 0 0 1 .58V.92Q1 1 .94 1H.06Q0 1 0 .92V.58A.08 .08 0 0 1 0 .42V.08Q0 0 .06 0Z', w: 320, h: 160 },
  play: { n: 'Play badge', ic: '▶', p: 'M.12 0H.88Q1 0 1 .12V.88Q1 1 .88 1H.12Q0 1 0 .88V.12Q0 0 .12 0ZM.4 .3L.7 .5L.4 .7Z', eo: 1, w: 200, h: 200 },
  line: { n: 'Line', ic: '▬', p: 'M0 0H1V1H0Z', w: 360, h: 8 }
};
function parseBorder(v) {
  const t = String(v == null ? '' : v).trim();
  if (!t) return null;
  const m = t.match(/^(\d+(?:\.\d+)?)(?:px|pt)?\s+([a-z-]+)?\s*(.*)$/i);
  if (!m) return null;
  const w = parseFloat(m[1]) || 1;
  const style = (m[2] || 'solid').toLowerCase();
  const col = (m[3] || '').trim() || '#101318';
  const dash = style === 'dashed' ? (w * 3) + ' ' + (w * 2) : style === 'dotted' ? (w * 1.2) + ' ' + (w * 2.2) : '';
  return { w: w, col: col, dash: dash };
}
function shapeMarkup(e, key) {
  const def = SHAPES[key] || SHAPES.rect;
  const raw = String(e.id || 'e0').replace(/[^A-Za-z0-9_-]/g, '');
  const id = 'wfs-' + key + '-' + raw;
  const bd = parseBorder(e.bd);
  const wrapKeep = {};
  ['op', 'tf', 'tr', 'bm', 'an', 'cur'].forEach(k => { if (e[k] !== undefined && e[k] !== '') wrapKeep[k] = e[k]; });
  const wrapStyle = cs(wrapKeep);
  const keep = {};
  ['bf'].forEach(k => { if (e[k] !== undefined && e[k] !== '') keep[k] = e[k]; });
  const s = [cs(keep)];
  s.push('background:' + (e.nobg ? 'transparent' : (e.gr || e.bg || 'var(--wf-ac)')));
  if (e.br) s.push('border-radius:' + e.br + 'px');
  if (e.brc) s.push('border-radius:' + (len(e.brc) || e.brc));
  s.push('clip-path:' + (e.cp || 'url(#' + id + ')'));
  const filters = [];
  if (e.fi) filters.push(String(e.fi).trim());
  if (e.bs && String(e.bs).trim()) filters.push('drop-shadow(' + String(e.bs).trim() + ')');
  if (filters.length) s.push('filter:' + filters.join(' '));
  if (e.css) s.push(String(e.css).replace(/\n/g, ';'));
  const path = `<path d="${def.p}" clip-rule="${def.eo ? 'evenodd' : 'nonzero'}"/>`;
  const stroke = bd ? `<svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;overflow:visible"><path d="${def.p}" fill="none" stroke="${esc(bd.col)}" stroke-width="${bd.w}"${bd.dash ? ' stroke-dasharray="' + bd.dash + '"' : ''} stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>` : '';
  const arw = Number(e.w) || def.w || 160;
  const arh = typeof e.h === 'number' ? e.h : (def.h || 160);
  return `<div class="wf-shape" style="position:relative;width:100%;height:100%;aspect-ratio:${arw} / ${arh};display:block;box-sizing:border-box;${wrapStyle}">` +
    `<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;left:0;top:0"><defs><clipPath id="${id}" clipPathUnits="objectBoundingBox">${path}</clipPath></defs></svg>` +
    `<div style="position:absolute;inset:0;${s.filter(Boolean).join(';').replace(/"/g,'&quot;')}"></div>${stroke}</div>`;
}
Object.keys(SHAPES).forEach(key => {
  const def = SHAPES[key];
  REG['shape' + key.charAt(0).toUpperCase() + key.slice(1)] = {
    cat: 'Shapes', tag: 'div', ic: def.ic, lb: def.n,
    d: { w: def.w || 160, h: def.h || 160 },
    html: e => shapeMarkup(e, key)
  };
});

/* Wrap the late shape blocks too, so every renderer goes through the same
   escaping boundary. Content packs call finalizeBlocks again after loading. */
finalizeBlocks();

/* ---------- Boot: inject block CSS into whatever page loaded this file ---------- */
if (typeof document !== 'undefined' && document.head) {
  const tag = document.createElement('style');
  tag.id = 'wf-block-css';
  tag.textContent = BLOCK_CSS + '\n' + RUNTIME_CSS + '\n' + canvasDeviceCSS();
  document.head.appendChild(tag);
}

window.StudioData = {
  REG, TPL, TPL_THEMES, SHADOWS, tokenVars, freshTheme, tplTheme, tplPages, tplCounts, templatePages, elFromTemplate,
  cs, S, D, T, esc, split, mix, hexToRgb, normalizeHex, clamp, elHeight, fitImages, isDemoMedia, swapMedia, blockHtml,
  BLOCK_CSS, RUNTIME_CSS, RESPONSIVE_CSS, ANIM_CSS, FONT_LINK, canvasDeviceCSS, deviceRules, respRule, respCssFor, respSafeCss, cleanDeviceBucket, RESP_FIELDS, RESP_STYLE_KEYS, richHtml,
  FONT_FAMILIES, fontFiles, buildDoc, previewDoc, pageSection, elMarkup, siteRuntime, finalizeBlocks, lines, pairsOf,
  bind: function (o) {
    if (o.state) state = o.state;
    if (o.pageHref) PAGEFN = o.pageHref;
    if (o.curPage) CURPAGE = o.curPage;
    if (o.activeSlug !== undefined) ACTIVE_SLUG = o.activeSlug;
  },
  setActiveSlug: function (v) { ACTIVE_SLUG = v; },
  setPreviewPages: function (v) { PREVIEW_PAGES = v; }
};
})();
