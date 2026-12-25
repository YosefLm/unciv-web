// Original: web/src/main/kotlin/com/unciv/app/web/WebFontRasterizer.kt
// Original: core/src/com/unciv/logic/map/HexMath.kt
// Original: core/src/com/unciv/models/stats/Stats.kt
// Original: core/src/com/unciv/ui/components/MayaCalendar.kt
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function load(name) {
    const bytes = readFileSync(new URL('../web/build/blood/' + name + '.wasm', import.meta.url));
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes));
    exports.__wasm_call_ctors?.();
    return exports;
}

test('Canvas bounds, fallback metrics, clipping and subpixel rounding', () => {
    const api = load('glyph');
    for (const a of [-8.1, -1, -0, 0, 0.125, 1, 20.1, 32, 112.375]) {
        assert.equal(api.glyph_left(a), Math.min(0, -a));
        assert.equal(api.glyph_extent(a), Math.max(1, Math.ceil(a)));
        assert.equal(api.glyph_round(a), Math.ceil(a));
        for (const b of [-5.1, 0.125, 8.375, 110]) {
            assert.equal(api.glyph_right(a, b), Math.max(a, b));
            assert.equal(api.glyph_baseline(a, b), Math.ceil(a + b));
            assert.equal(api.glyph_metric(a, b), Math.max(a, b));
            assert.equal(api.glyph_metric(undefined, b), b);
        }
    }
});

test('Hex counts and axial distances', () => {
    const api = load('hex');
    for (let x = -80; x <= 80; x++) {
        assert.equal(api.hex_count(x), x < 0 ? 0 : 1 + 3*x*(x+1));
        for (let y = -80; y <= 80; y++) {
            const dx = x - 11, dy = y + 2;
            assert.equal(api.hex_distance(x, y, 11, -2),
                dx*dy >= 0 ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.abs(dx)+Math.abs(dy));
        }
    }
});

test('TeaVM number precision and all seven stat fields', () => {
    const api = load('stats');
    const values = Array(7).fill(0);
    assert.equal(api.stats_empty(...values), 1);
    for (let i = 0; i < 7; i++) {
        values[i] = 1 / (i + 3);
        assert.equal(api.stats_empty(...values), 0);
        assert.equal(api.stats_sum(...values), values[i]);
        values[i] = 0;
    }
    assert.equal(api.stats_sum(1e10, 1, -1e10, 2, 3, 4, 5), 15);
});

test('Maya calendar across negative and positive dates', () => {
    const api = load('calendar');
    for (let year = -5000; year <= 5000; year++) {
        const offset = year + 3000;
        const days = 365 * offset + Math.trunc(offset / 4) + 41291;
        assert.equal(api.maya_tuns(year), (days < 0 ? 5200 : 0) + Math.trunc(days / 360));
    }
});

test('Hex arithmetic retains signed 32-bit wrapping', () => {
    const api = load('hex');
    for (const x of [-2147483648, -1, 0, 40000, 70000, 2147483647]) {
        assert.equal(api.hex_count(x), x < 0 ? 0 : 1 + (Math.imul(6*x, x+1) / 2 | 0));
        for (const y of [-2147483648, -100000, 1, 70000, 2147483647]) {
            const a = Math.abs(x) | 0, b = Math.abs(y) | 0;
            assert.equal(api.hex_distance(x, y, 0, 0),
                Math.imul(x, y) >= 0 ? Math.max(a, b) : (a + b | 0));
        }
    }
});

// Original: core/src/com/unciv/ui/screens/LanguagePickerScreen.kt
// Original: core/src/com/unciv/models/translations/CompletionPercentage.kt
test('Language picker spacing and translation display thresholds', () => {
    const api = load('language');
    for (const w of [640, 768.25, 1280, 1920]) assert.equal(api.language_width(w), w - 60);
    for (let t = 0; t <= 1000; t++)
        assert.equal(api.language_fraction(t), Number(t >= 990 && t < 1000));
});
