// Pruebas de la app en un navegador real, con datos inventados.
// Uso: node tests/app.test.js   (necesita Playwright con Chromium)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(b); });
});

// Datos con el formato de la versión anterior: sin ingresos ni preferencias
function oldData() {
  const items = []; let n = 0;
  const add = (date, amount, cat, note, pre = 'imp-') => { if (date <= '2026-12-23') items.push({ id: pre + (++n), date, amount, cat, note }); };
  for (let m = 1; m <= 12; m++) {
    const k = '2026-' + String(m).padStart(2, '0') + '-';
    add(k + '01', 65000, 'vivienda', 'Alquiler piso');
    add(k + '03', 1299, 'suscripciones', 'Netflix.com');
    add(k + '27', 4210 + m * 37, 'suministros', 'Pepe energy');
    for (let i = 0; i < 6; i++) add(k + String(2 + i * 4).padStart(2, '0'), 2300 + ((m * 7 + i * 13) % 17) * 190, 'comida', i % 2 ? 'Mercadona la rambla' : 'Mercadona 3087 centro');
    for (let i = 0; i < 9; i++) add(k + String(1 + i * 3).padStart(2, '0'), 421, 'peajes', 'Awai aucat barcelona');
    for (let i = 0; i < 4; i++) add(k + String(5 + i * 6).padStart(2, '0'), 1400 + ((m * 5 + i * 11) % 13) * 210, 'restaurantes', ['Bar la plaza', 'Paypal *glovo', 'Sushi mori', 'Cafe central'][i]);
    add(k + '12', 4500 + m * 100, 'gasolina', 'Plenergy');
  }
  add('2026-12-20', 250, 'restaurantes', 'Café', 'm'); add('2026-12-21', 250, 'restaurantes', 'Café', 'm');
  const cfg = { budget: { total: 150000, cats: { restaurantes: 12000 } }, rules: [{ id: 'gym', amount: 3500, cat: 'cmia', note: 'Gimnasio', day: 28, start: '2026-11', skip: [] }], learn: {}, catx: { cmia: { custom: true, n: 'Deporte', color: '#2DD4BF' } } };
  return { items, cfg };
}
const CSV = 'Fecha operación;Concepto;Importe;Saldo\n01/11/2026;"Pago TIENDA RARA ***1111";-20,00;1\n02/11/2026;"Pago TIENDA RARA ***1111";-30,00;1\n03/11/2026;"Pago AUCAT ***1111";-4,21;1\n03/11/2026;"Pago AUCAT ***1111";-4,21;1\n05/11/2026;"Pago LIBRERIA ***1111";-9,99;1\n16/11/2026;"Traspaso recibido";600,00;1\n30/11/2026;"Ingreso Nómina ABONO NOMINA";1.850,00;1\n';

module.exports = { oldData, server };
if (require.main === module) (async () => {
  await new Promise((ok) => server.listen(0, ok));
  const URL_ = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  let done = 0;
  async function test(name, fn, seed) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-ES', timezoneId: 'Europe/Madrid' });
    const p = await ctx.newPage(), errs = [];
    await p.clock.setFixedTime(new Date('2026-12-23T11:00:00'));
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    if (seed) await p.addInitScript((d) => { if (!localStorage.getItem('gastos.v1')) { localStorage.setItem('gastos.v1', JSON.stringify(d.items)); localStorage.setItem('gastos.cfg.v1', JSON.stringify(d.cfg)); } }, seed);
    await p.goto(URL_);
    const ls = (k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);
    try { await fn(p, ls, ctx); assert.deepStrictEqual(errs, []); done++; console.log('ok  ' + name); }
    catch (e) { process.exitCode = 1; console.log('MAL ' + name + '\n    ' + e.message.split('\n').slice(0, 6).join('\n    ')); }
    await ctx.close();
  }
  const upload = (p, files) => p.setInputFiles('#i-file', files.map((c, i) => ({ name: `e${i}.csv`, mimeType: 'text/csv', buffer: Buffer.from(c) })));

  await test('Los datos de la versión anterior se conservan y cuadran', async (p, ls) => {
    const d = oldData();
    const dec = d.items.filter((i) => i.date.startsWith('2026-12')).reduce((s, i) => s + i.amount, 0);
    const shown = await p.textContent('#home .total');
    assert.strictEqual(Math.round(parseFloat(shown.replace(/[^\d,]/g, '').replace(',', '.')) * 100), dec);
    await p.click('#fab'); await p.fill('#f-amount', '10'); await p.click('#f-save');
    const after = await ls('gastos.v1');
    d.items.forEach((i) => assert.deepStrictEqual(after.find((x) => x.id === i.id), i));
    assert.strictEqual(after.length, d.items.length + 2); // el fijo de noviembre (28) y el nuevo
    const c = await ls('gastos.cfg.v1');
    assert.deepStrictEqual([c.budget, c.catx], [d.cfg.budget, d.cfg.catx]);
  }, oldData());

  await test('Importar agrupa, separa ingresos y no duplica', async (p, ls) => {
    await upload(p, [CSV]);
    await p.waitForSelector('#idlg[open]');
    assert.strictEqual(await p.locator('#i-list .irow').count(), 5);
    assert.match(await p.textContent('#i-go'), /5 gastos \(68,41\s€\) y 1 ingreso/);
    await p.locator('.irow', { hasText: 'Tienda rara' }).locator('select').selectOption('mascotas');
    await p.click('#i-go');
    assert.strictEqual((await ls('gastos.v1')).filter((i) => i.cat === 'mascotas').length, 2);
    assert.deepStrictEqual((await ls('gastos.inc.v1')).map((i) => i.amount), [185000]);
    assert.strictEqual((await ls('gastos.cfg.v1')).learn['tienda rara'], 'mascotas');
    await upload(p, [CSV]); await p.waitForSelector('#idlg[open]');
    assert.ok(await p.isDisabled('#i-go'));
  });

  await test('El texto girado del margen de un PDF no se come un movimiento', async (p) => {
    const t = (x, y, s) => `BT /F1 9 Tf 1 0 0 1 ${x} ${y} Tm (${s}) Tj ET\n`;
    const row = (y, d, s, a, b) => t(55, y, d) + t(130, y, d) + t(196, y, s) + t(435, y, a + ' \\200') + t(528, y, b + ' \\200');
    const body = t(55, 780, 'Saldo Inicial a 01/06/2026') + t(55, 760, 'Cuenta PRUEBA - IBAN: ES00') + t(196, 740, 'Saldo inicial') + t(528, 740, '100,00 \\200') +
      row(720, '11/06', 'Pago CAFE', '-12,95', '87,05') + row(707, '11/06', 'Pago CAFE', '-12,95', '74,10') + t(196, 690, 'Saldo final') + t(528, 690, '74,10 \\200') +
      'BT /F1 6 Tf 0 1 -1 0 29 719 Tm (Texto legal del margen) Tj ET\n';
    const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${body.length}>>stream\n${body}endstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
    let pdf = '%PDF-1.4\n'; const at = objs.map((o, i) => { const n = pdf.length; pdf += `${i + 1} 0 obj${o}endobj\n`; return n; }), x = pdf.length;
    pdf += `xref\n0 6\n0000000000 65535 f \n${at.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
    await p.setInputFiles('#i-file', { name: 'e.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf, 'latin1') });
    await p.waitForSelector('#idlg[open]'); assert.match(await p.textContent('#i-go'), /2 gastos \(25,90\s€\)/); assert.match(await p.textContent('#i-sum'), /cuadran con los saldos/);
  });

  await test('Un traspaso entre tus cuentas no es gasto ni ingreso', async (p, ls) => {
    await upload(p, ['Fecha;Concepto;Importe\n16/11/2026;Traspaso emitido;-600,00\n16/11/2026;Traspaso recibido;600,00\n17/11/2026;Pago LIBRERIA;-9,99\n']);
    await p.waitForSelector('#idlg[open]'); assert.match(await p.textContent('#i-list'), /Traspasos entre tus cuentas/);
    await p.click('#i-go');
    assert.deepStrictEqual((await ls('gastos.v1')).map((i) => i.amount), [999]); assert.strictEqual(((await ls('gastos.inc.v1')) || []).length, 0);
  });

  await test('Marcar como fijo un gasto importado no repite los meses ya importados', async (p, ls) => {
    await upload(p, ['Fecha;Concepto;Importe\n01/08/2026;Recibo CASERO;-500,00\n03/09/2026;Recibo CASERO;-520,00\n01/10/2026;Recibo CASERO;-520,00\n']);
    await p.waitForSelector('#idlg[open]'); await p.click('#i-go');
    await p.goto(URL_ + '#movs'); await p.fill('#q', 'casero'); await p.waitForFunction(() => /^3 mov/.test(document.querySelector('#movSum').textContent));
    await p.locator('#list .row').last().click(); await p.click('.switch:has(#f-rec)'); await p.click('#f-save');
    const dates = async () => (await ls('gastos.v1')).map((i) => i.date).sort();
    const want = ['2026-08-01', '2026-09-03', '2026-10-01', '2026-11-01', '2026-12-01'];
    assert.deepStrictEqual(await dates(), want); await p.reload(); assert.deepStrictEqual(await dates(), want);
  });

  await test('Buscar repetidos quita solo los que sobran, y se puede deshacer', async (p, ls) => {
    const ids = async () => (await ls('gastos.v1')).map((i) => i.id).sort();
    const all = await ids(); assert.strictEqual(all.length, 6);
    await p.goto(URL_ + '#ajustes'); await p.click('#d-dups'); assert.match(await p.textContent('#d-dups'), /quitar 2/); assert.deepStrictEqual(await ids(), all);
    await p.click('#d-dups'); const left = ['imp-a', 'imp-c', 'rec-r-2026-11', 'rec-r-2026-12']; assert.deepStrictEqual(await ids(), left);
    await p.click('#toast-undo'); assert.deepStrictEqual(await ids(), all);
    await p.click('#d-dups'); await p.click('#d-dups'); await p.reload(); assert.deepStrictEqual(await ids(), left);
  }, {
    items: [['imp-a', '2026-10-02', 50000, 'Casero'], ['rec-r-2026-10', '2026-10-01', 50000, 'Casero'], ['rec-r-2026-11', '2026-11-01', 50000, 'Casero'], ['rec-r-2026-12', '2026-12-01', 50000, 'Casero'], ['imp-b', '2026-10-16', 60000, 'Traspaso emitido'], ['imp-c', '2026-10-16', 60000, 'Taller']]
      .map(([id, date, amount, note]) => ({ id, date, amount, note, cat: 'otros', ...(id.startsWith('rec') ? { rec: 'r' } : {}) })),
    cfg: { rules: [{ id: 'r', amount: 50000, cat: 'otros', note: 'Casero', day: 1, start: '2026-10', skip: [] }] },
  });

  await test('Dos archivos solapados a la vez cuentan una sola vez', async (p, ls) => {
    await upload(p, [CSV, CSV + '29/11/2026;"Pago PANADERIA";-3,00;1\n']);
    await p.waitForSelector('#idlg[open]'); await p.click('#i-go');
    assert.strictEqual((await ls('gastos.v1')).length, 6); assert.strictEqual((await ls('gastos.inc.v1')).length, 1);
  });

  await test('Un gasto apuntado a mano se reconoce aunque el banco lo cargue días después', async (p) => {
    await upload(p, ['Fecha;Concepto;Importe\n23/12/2026;"Pago LIBRERIA";-9,99\n']);
    await p.waitForSelector('#idlg[open]');
    assert.match(await p.textContent('#i-list'), /Ya los tienes/); assert.ok(await p.isDisabled('#i-go'));
  }, { items: [{ id: 'a1', date: '2026-12-20', amount: 999, cat: 'compras', note: 'Libro' }], cfg: {} });

  await test('Ingreso: crear, repetir, editar y borrar con deshacer', async (p, ls) => {
    await p.click('#fab'); await p.click('#f-kind label:last-child');
    assert.ok(!(await p.isVisible('#f-catbox')));
    await p.fill('#f-amount', '1.500,50'); await p.fill('#f-note', 'Nómina'); await p.click('.switch:has(#f-rec)'); await p.click('#f-save');
    let inc = await ls('gastos.inc.v1'); assert.strictEqual(inc[0].amount, 150050);
    assert.strictEqual((await ls('gastos.cfg.v1')).rules[0].kind, 'in'); assert.deepStrictEqual(await ls('gastos.v1'), []);
    await p.click('.row'); await p.fill('#f-amount', '1600'); await p.click('#f-save');
    inc = await ls('gastos.inc.v1'); assert.deepStrictEqual(inc.map((i) => i.amount), [160000]);
    await p.click('.row'); await p.click('#f-del'); assert.deepStrictEqual(await ls('gastos.inc.v1'), []);
    await p.click('#toast-undo'); assert.strictEqual((await ls('gastos.inc.v1')).length, 1);
  });

  await test('Detecta recibos y suscripciones, pero no peajes ni compras', async (p) => {
    await p.goto(URL_ + '#analisis');
    const t = await p.textContent('#ana .card:last-child');
    ['Alquiler piso', 'Netflix', 'Pepe energy', 'Gimnasio'].forEach((x) => assert.ok(t.includes(x), x));
    ['aucat', 'Mercadona', 'Plenergy'].forEach((x) => assert.ok(!t.includes(x), x));
  }, oldData());

  await test('Buscar en todos los meses y filtrar', async (p) => {
    await p.click('.tabs a[href="#movs"]'); await p.fill('#q', 'netflix'); await p.waitForFunction(() => /^12 mov/.test(document.querySelector('#movSum').textContent));
    await p.fill('#q', ''); await p.selectOption('#fcat', 'gasolina'); await p.waitForFunction(() => /^1 mov/.test(document.querySelector('#movSum').textContent));
  }, oldData());

  await test('Tras editar un gasto se vuelve al punto de partida', async (p) => {
    await p.goto(URL_ + '#analisis'); await p.click('#v-analisis [data-shift="-1"]');
    await p.click('#ana [data-kcat="restaurantes"]'); await p.locator('#k-body [data-merch]', { hasText: 'Sushi' }).click();
    await p.waitForSelector('#backBtn:visible'); assert.match(await p.textContent('#backBtn'), /Volver a Análisis/);
    await p.locator('#list .row').nth(3).click(); await p.fill('#f-amount', '77'); await p.click('#f-save');
    await p.click('#backBtn'); await p.waitForSelector('#kdlg[open]');
    assert.match(await p.textContent('#anaLabel'), /Noviembre/); assert.strictEqual(await p.textContent('#kdlg-title'), 'Restaurantes y bares');
    // Editar desde la hoja de la categoría deja la hoja abierta y al día
    await p.locator('#k-body .row').first().click(); await p.fill('#f-amount', '88'); await p.click('#f-save');
    assert.ok(await p.isVisible('#kdlg')); assert.match(await p.locator('#k-body .row').first().textContent(), /88,00/);
    // Volver con el formulario abierto cierra solo el formulario
    await p.locator('#k-body .row').first().click(); await p.goBack(); await p.waitForFunction(() => !document.querySelector('#dlg').open);
    assert.ok(await p.isVisible('#kdlg')); await p.click('#k-close');
    await p.click('.tabs a[href="#movs"]'); assert.strictEqual(await p.inputValue('#q'), ''); assert.ok(!(await p.isVisible('#backBtn')));
    await p.fill('#q', 'netflix'); await p.click('#qClear'); assert.strictEqual(await p.inputValue('#q'), ''); assert.ok(await p.isVisible('#movNav .month'));
    await p.click('#list .row'); await p.click('#f-cancel'); assert.ok(!(await p.isVisible('#dlg')));
  }, oldData());

  await test('Cambiar la categoría de varios y deshacer', async (p, ls) => {
    await p.goto(URL_ + '#movs'); await p.selectOption('#fcat', 'peajes'); await p.click('#selBtn'); await p.click('#selAll'); await p.selectOption('#selCat', 'transporte');
    const n = async () => (await ls('gastos.v1')).filter((i) => i.cat === 'transporte').length;
    assert.strictEqual(await n(), 8); await p.click('#toast-undo'); assert.strictEqual(await n(), 0);
  }, oldData());

  await test('Al corregir una categoría ofrece cambiar los iguales', async (p, ls) => {
    await p.goto(URL_ + '#movs'); await p.locator('.row', { hasText: 'Sushi mori' }).first().click();
    await p.click('#f-morecats'); await p.locator('#f-cats label', { hasText: 'Ocio' }).click(); await p.click('#f-save');
    assert.strictEqual(await p.textContent('#toast-undo'), 'Cambiar todos'); await p.click('#toast-undo');
    assert.strictEqual((await ls('gastos.v1')).filter((i) => i.note === 'Sushi mori' && i.cat === 'ocio').length, 12);
  }, oldData());

  await test('Copia: ida y vuelta, y una copia antigua conserva los ingresos', async (p, ls) => {
    await upload(p, [CSV]); await p.waitForSelector('#idlg[open]'); await p.click('#i-go');
    const openText = async () => { await p.click('#d-adv summary'); await p.waitForFunction(() => document.querySelector('#d-text').value); };
    await p.goto(URL_ + '#ajustes'); await openText();
    const copy = await p.inputValue('#d-text'), before = [await ls('gastos.v1'), await ls('gastos.inc.v1')];
    await p.click('#d-wipe'); await p.click('#d-wipe'); assert.deepStrictEqual(await ls('gastos.v1'), []);
    await openText(); await p.fill('#d-text', copy); await p.click('#d-restore');
    assert.deepStrictEqual([await ls('gastos.v1'), await ls('gastos.inc.v1')], before);
    const old = JSON.parse(copy); delete old.incomes; old.version = 2;
    await openText(); await p.fill('#d-text', JSON.stringify(old)); await p.click('#d-restore');
    assert.strictEqual((await ls('gastos.inc.v1')).length, 1);
  });

  await test('Ocultar importes quita todas las cifras de la pantalla', async (p) => {
    await p.click('#hideBtn');
    for (const v of ['inicio', 'movs', 'analisis']) { await p.goto(URL_ + '#' + v); const h = await p.innerHTML('#v-' + v); assert.ok(!/\d+,\d\d|\d\s?€/.test(h), v + ': ' + (h.match(/.{30}(\d+,\d\d|\d\s?€)/) || [])[0]); }
  }, oldData());

  await test('El texto de un extracto no puede inyectar HTML', async (p) => {
    await upload(p, ['Fecha;Concepto;Importe\n20/12/2026;"<img src=x onerror=window.pwn=1>";-9,99\n']);
    await p.waitForSelector('#idlg[open]'); await p.click('#i-go');
    for (const v of ['inicio', 'movs', 'analisis']) { await p.goto(URL_ + '#' + v); assert.ok(!(await p.evaluate(() => window.pwn))); }
  });

  await test('Nada se sale de la pantalla en 320, 360, 390 y 430 px', async (p) => {
    for (const w of [320, 360, 390, 430]) for (const v of ['inicio', 'movs', 'analisis', 'ajustes']) {
      await p.setViewportSize({ width: w, height: 800 }); await p.goto(URL_ + '#' + v);
      const bad = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#app *, .tabs *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).slice(0, 3).map((e) => e.outerHTML.slice(0, 90)); });
      assert.deepStrictEqual(bad, [], w + ' ' + v);
    }
  }, oldData());

  await test('Funciona sin conexión', async (p, ls, ctx) => {
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => caches.match('fonts/space-grotesk.woff2').then(Boolean));
    await p.reload(); await ctx.setOffline(true); await p.goto(URL_ + '?add=1'); await p.waitForSelector('#dlg[open]');
    assert.ok(await p.evaluate(() => document.fonts.load('16px "Space Grotesk"').then((f) => f.length > 0)));
  });

  await browser.close(); server.close(); console.log(done + ' pruebas correctas');
})();
