/* Responsive check for every WebForge page.
   Loads each page at common device widths and reports horizontal overflow.
   Run with the site served on http://127.0.0.1:3100. */
const { chromium } = require('@playwright/test');

const BASE = process.env.BASE || 'http://127.0.0.1:3100';
const PAGES = (process.env.PAGES || '/,/dashboard.html,/store.html,/guide.html,/code-guide.html,/privacy.html,/terms.html,/sitemap.html,/404.html').split(',');
const WIDTHS = (process.env.WIDTHS || '280,320,360,390,414,480,600,768,820,900,1024,1180,1280,1440,1920').split(',').map(Number);

function collect() {
  const vw = window.innerWidth;
  const doc = document.documentElement;
  const scrollers = [];
  const isScroller = (el) => {
    const s = getComputedStyle(el);
    return /(auto|scroll)/.test(s.overflowX) || /(auto|scroll)/.test(s.overflow);
  };
  const clipped = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const s = getComputedStyle(p);
      if (/(hidden|clip)/.test(s.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  };
  const offenders = [];
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (r.right <= vw + 1 && r.left >= -1) continue;
    if (clipped(el)) continue;
    let inScroller = false;
    let p = el.parentElement;
    while (p && p !== document.body) {
      if (isScroller(p)) { inScroller = true; break; }
      p = p.parentElement;
    }
    if (inScroller) continue;
    offenders.push({
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      cls: String(el.className).slice(0, 60),
      right: Math.round(r.right),
      left: Math.round(r.left),
      width: Math.round(r.width),
      text: (el.textContent || '').trim().slice(0, 40)
    });
  }
  offenders.sort((a, b) => (b.right - vw) - (a.right - vw));
  return {
    vw,
    scrollWidth: doc.scrollWidth,
    clientWidth: doc.clientWidth,
    bodyScroll: document.body.scrollWidth,
    offenders: offenders.slice(0, 12)
  };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let failures = 0;
  for (const path of PAGES) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width <= 480 ? 740 : 900 });
      await page.goto(BASE + path, { waitUntil: 'load' });
      await page.waitForTimeout(path === '/' ? 500 : 120);
      const r = await page.evaluate(collect);
      const over = r.scrollWidth - r.clientWidth;
      if (over > 1 || r.offenders.length) {
        failures++;
        console.log(`FAIL ${path} @${width}px scroll=${r.scrollWidth}/${r.clientWidth} over=${over}`);
        for (const o of r.offenders) {
          console.log(`   +${o.right - width}px <${o.tag}${o.id ? '#' + o.id : ''}${o.cls ? '.' + o.cls.split(/\s+/).join('.') : ''}> w=${o.width} "${o.text}"`);
        }
      } else {
        console.log(`ok   ${path} @${width}px`);
      }
    }
  }
  await browser.close();
  console.log(failures ? `\n${failures} failing page/width pairs` : '\nAll page/width pairs have no horizontal overflow');
  process.exit(failures ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
