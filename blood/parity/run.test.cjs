// Original: web/validation/quickstart/run.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {compare, PNG} = require('./run.cjs');

const pixels = Buffer.from([100, 101, 102, 255, 10, 20, 30, 40]);
const encode = (data, width = 2, filterType = 0) =>
    PNG.sync.write({width, height: 2 / width, data}, {filterType});

test('comparison uses decoded RGBA independent of PNG compression', () => {
    const a = encode(pixels), b = encode(pixels, 2, 4);
    assert.notDeepEqual(a, b);
    assert.match(compare(a, b), /^[0-9a-f]{64}$/);
});
test('rejects different dimensions even with the same raw bytes', () => {
    assert.throws(() => compare(encode(pixels), encode(pixels, 1)), /Dimensions/);
});
test('rejects any one-byte change including alpha', () => {
    for (let i = 0; i < pixels.length; i++) {
        const changed = Buffer.from(pixels);
        changed[i]--;
        assert.throws(() => compare(encode(pixels), encode(changed)),
            {message: `1 differing bytes, first at (${i >> 2},0) ${'RGBA'[i % 4]}: ${pixels[i]} vs ${changed[i]}`});
    }
});
test('rejects truncated image data', () => {
    assert.throws(() => compare(encode(pixels), encode(pixels).subarray(0, 25)));
});

test('full route fails when a staged gameplay module stops running', () => {
    const {requireRuntimeCoverage} = require('./run.cjs');
    const names = ['glyph', 'hex', 'stats', 'calendar', 'language', 'research', 'city', 'backend'];
    const usage = Object.fromEntries(names.map(name => [name, {sample: 1}]));
    assert.throws(() => requireRuntimeCoverage(usage), /glyph_valid_metrics/);
    usage.glyph = {glyph_valid_metrics:1,glyph_valid_bounds:2,glyph_clip_warning:1,glyph_left:2,glyph_has_header:2,glyph_valid_dimensions:2,glyph_valid_payload:2};
    assert.throws(() => requireRuntimeCoverage(usage), /Incomplete Blood glyph path/);
    usage.glyph.glyph_clip_warning = 2;
    usage.glyph.glyph_valid_payload = 1;
    assert.throws(() => requireRuntimeCoverage(usage), /Incomplete Blood glyph path/);
    usage.glyph.glyph_valid_payload = 2;
    assert.throws(() => requireRuntimeCoverage(usage), /hex_latitude/);
    usage.hex.hex_latitude = 1;
    assert.throws(() => requireRuntimeCoverage(usage), /hex_longitude/);
    usage.hex.hex_longitude = 1;
    assert.throws(() => requireRuntimeCoverage(usage), /hex_column/);
    usage.hex.hex_column = 1;
    assert.throws(() => requireRuntimeCoverage(usage), /identifiers_with_hash/);
    usage.identifiers = {identifiers_with_hash: 1};
    assert.throws(() => requireRuntimeCoverage(usage), /perlin_fade/);
    usage.perlin = {perlin_fade: 1};
    assert.throws(() => requireRuntimeCoverage(usage), /perlin_lerp/);
    usage.perlin.perlin_lerp = 1;
    assert.throws(() => requireRuntimeCoverage(usage), /perlin_grad3/);
    usage.perlin.perlin_grad3 = 1;
    requireRuntimeCoverage(usage);
    usage.city.sample = 0;
    assert.throws(() => requireRuntimeCoverage(usage), /calls for city/);
    usage.city.sample = 1;
    delete usage.research;
    assert.throws(() => requireRuntimeCoverage(usage), /calls for research/);
});
