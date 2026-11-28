const test = require('node:test');
const assert = require('node:assert/strict');
const { AQI_BANDS, GROUPS, getBandForAqi, adviceFor } = require('../aqi-guide.js');

test('six CPCB bands with contiguous 0-500 coverage', () => {
  assert.equal(AQI_BANDS.length, 6);
  assert.equal(AQI_BANDS[0].min, 0);
  assert.equal(AQI_BANDS[AQI_BANDS.length - 1].max, 500);
  for (let i = 1; i < AQI_BANDS.length; i++) {
    assert.equal(AQI_BANDS[i].min, AQI_BANDS[i - 1].max + 1, 'bands must be contiguous');
  }
});

test('band boundaries resolve to the right band', () => {
  const cases = [[0, 'Good'], [50, 'Good'], [51, 'Satisfactory'], [100, 'Satisfactory'],
    [101, 'Moderate'], [200, 'Moderate'], [201, 'Poor'], [300, 'Poor'],
    [301, 'Very Poor'], [400, 'Very Poor'], [401, 'Severe'], [500, 'Severe']];
  for (const [aqi, name] of cases) assert.equal(getBandForAqi(aqi).name, name, `AQI ${aqi}`);
});

test('out-of-range and invalid input handled safely', () => {
  assert.equal(getBandForAqi(750).name, 'Severe', 'values above 500 clamp to Severe');
  assert.equal(getBandForAqi(-1), null);
  assert.equal(getBandForAqi('abc'), null);
  assert.equal(getBandForAqi(''), null);
  assert.equal(getBandForAqi(285).name, 'Poor', 'string numbers are accepted');
});

test('every band gives advice for every family group', () => {
  for (const band of AQI_BANDS) {
    for (const g of GROUPS) {
      assert.ok(band.advice[g] && band.advice[g].length > 20, `${band.name}/${g} advice present`);
    }
  }
});

test('adviceFor returns group-specific guidance and falls back to general', () => {
  const kids = adviceFor(320, 'children');
  assert.equal(kids.band, 'Very Poor');
  assert.match(kids.advice, /indoors/i);
  const fallback = adviceFor(320, 'unknown-group');
  assert.equal(fallback.advice, adviceFor(320, 'general').advice);
  assert.equal(adviceFor(-5, 'general'), null);
});
