import { chromium } from 'playwright';

/* Sonda TEMPORÁRIA 6 — página mínima: o hit-test do ::before estende 1px? */

const html = `<!doctype html><html><body style="margin:0">
<div id="wrap" style="position:relative;height:200px;padding:100px 0 0 100px">
<button id="b" style="position:relative;height:24px;width:44px;border:1px solid #f00;border-radius:9999px;outline:none;background:#333;padding:0">
<span id="thumb" style="position:absolute;left:1px;top:1px;height:20px;width:20px;border-radius:50%;background:#0f0;translate:20px 0"></span>
</button>
</div>
<style>
#b::before { content:''; position:absolute; left:-1px; right:-1px; top:-12px; bottom:-12px; }
</style>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
await page.setContent(html);

const measure = label =>
  page.evaluate(label => {
    const el = document.getElementById('b');
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const hits = (x, y) => { const n = document.elementFromPoint(x, y); return n === el || el.contains(n); };
    const bisect = (hitAt, missAt, test) => {
      let hit = hitAt, miss = missAt;
      for (let i = 0; i < 40; i++) { const mid = (hit + miss) / 2; if (test(mid)) hit = mid; else miss = mid; }
      return Math.round(hit * 1000) / 1000;
    };
    const before = getComputedStyle(el, '::before');
    return {
      label,
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height },
      before: { left: before.left, right: before.right, top: before.top, bottom: before.bottom, w: before.width, h: before.height },
      hit: {
        left: bisect(r.left + 0.5, r.left - 3.5, v => hits(v, cy)),
        right: bisect(r.right - 0.5, r.right + 3.5, v => hits(v, cy)),
        top: bisect(r.top + 0.5, r.top - 15, v => hits(cx, v)),
        bottom: bisect(r.bottom - 0.5, r.bottom + 15, v => hits(cx, v)),
      },
      stackLeft: (document.elementsFromPoint(r.left - 0.5, cy) || []).slice(0, 2).map(n => n === el ? 'SELF' : n.tagName),
    };
  }, label);

console.log('COM ::before:', JSON.stringify(await measure('com'), null, 1));

await page.addStyleTag({ content: '#b::before { display: none !important; }' });
console.log('SEM ::before:', JSON.stringify(await measure('sem'), null, 1));

// Sem border-radius
await page.addStyleTag({ content: '#b { border-radius: 0 !important; }' });
console.log('SEM radius:', JSON.stringify(await measure('sem-radius'), null, 1));

await browser.close();
