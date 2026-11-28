const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('all production files are present', () => {
  for (const f of ['index.html', 'style.css', 'script.js', 'aqi-guide.js', 'vercel.json', 'SECURITY.md']) {
    assert.ok(fs.existsSync(path.join(root, f)), `${f} exists`);
  }
});

test('user-submitted report fields are escaped before DOM insertion (stored-XSS guard)', () => {
  const js = read('script.js');
  assert.match(js, /function escapeHtml\(/, 'escapeHtml helper is defined');
  const uses = (js.match(/escapeHtml\(report\./g) || []).length;
  assert.ok(uses >= 10, `expected >=10 escaped report interpolations, found ${uses}`);
  assert.doesNotMatch(js, /\$\{report\.(description|colony|issue_category)}/, 'no raw user text interpolation remains');
});

test('Air Guide page is wired into navigation, markup and scripts', () => {
  const html = read('index.html');
  assert.match(html, /id="guide-page"/);
  assert.match(html, /data-page="guide"/);
  assert.match(html, /src="aqi-guide\.js"/);
  const js = read('script.js');
  assert.match(js, /function showAqiAdvice\(/);
  assert.match(js, /'guide': 4/, 'nav map includes the guide page');
});

test('accessibility basics: labelled form controls and focus styles', () => {
  const html = read('index.html');
  const fors = (html.match(/<label class="vm-label" for="/g) || []).length;
  assert.ok(fors >= 7, `expected >=7 labels with for=, found ${fors}`);
  assert.match(html, /aria-label="Toggle colour theme"/);
  assert.match(html, /aria-live="polite"/, 'AQI result region announces updates');
  assert.match(read('style.css'), /:focus-visible/, 'visible keyboard focus styles exist');
});

test('deployment ships baseline security headers', () => {
  const cfg = JSON.parse(read('vercel.json'));
  const flat = JSON.stringify(cfg);
  for (const h of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options']) {
    assert.ok(flat.includes(h), `${h} header configured`);
  }
});

test('no eval or document.write in application code', () => {
  const js = read('script.js') + read('aqi-guide.js');
  assert.doesNotMatch(js, /\beval\s*\(/);
  assert.doesNotMatch(js, /document\.write\s*\(/);
});
