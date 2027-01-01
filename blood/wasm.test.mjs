// Original: web/src/main/kotlin/com/unciv/app/web/WebFontRasterizer.kt
// Original: core/src/com/unciv/logic/map/HexMath.kt
// Original: core/src/com/unciv/models/stats/Stats.kt
// Original: core/src/com/unciv/ui/components/MayaCalendar.kt
import { createHexBatch } from './hex-batch.mjs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function load(name) {
    const bytes = readFileSync(new URL('../web/build/blood/' + name + '.wasm', import.meta.url));
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes), {env: {battle_pow: Math.pow, perlin_cos: Math.cos, perlin_sin: Math.sin}});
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

// Original: core/src/com/unciv/logic/civilization/managers/TechManager.kt
test('Research discounts, per-city cost, overflow and agreement truncation', () => {
    const r = load('research');
    for (let total = 1; total <= 30; total++) {
        for (let n = 0; n <= total; n++) {
            const cost = 515 / (1 + n / total * Math.fround(0.3));
            assert.equal(r.research_discount(515, n, total), cost);
            assert.equal(r.research_cities(n, 0.05), (n-1) * 0.05);
            assert.equal(r.research_total(cost, n/20), cost*(1+n/20));
            assert.equal(r.research_remaining(515, n, total), 515-n-total);
            assert.equal(r.research_agreement(total, 0.7), (total/3|0)*0.7);
            assert.equal(r.research_turns(cost, total), Math.ceil(cost/total));
            assert.equal(r.research_overflow(total, n*5, 10), Math.min(total, Math.max(n*5, 10)));
        }
    }
});

// Original: core/src/com/unciv/logic/battle/BattleDamage.kt
test('Battle magnitude and inverse power match TeaVM before rounding', () => {
    const b = load('battle');
    for (let i = 1; i <= 100; i++) {
        assert.equal(b.battle_health(i), 1-(100-i)/300);
        for (let j = 1; j <= 100; j++) {
            const ratio = i/j;
            const factor = Math.pow(ratio, ratio < 1 ? -1 : 1);
            const modifier = (Math.pow((factor+3)/4,4)+1)/2;
            for (const toAttacker of [0,1]) {
                const reverse = toAttacker ? ratio > 1 : ratio < 1;
                const damage = 30 * (reverse ? Math.pow(modifier, -1) : modifier);
                assert.equal(b.battle_damage(ratio, toAttacker, 0.5), damage);
            }
        }
    }
});

// Original: core/src/com/unciv/logic/city/managers/CityPopulationManager.kt
// Original: core/src/com/unciv/logic/city/CityStats.kt
test('Food and growth thresholds agree with TeaVM', () => {
    const c = load('city');
    for (let n = 0; n < 1000; n++) {
        const food = 15 + 8*n + Math.floor(Math.pow(n, 1.5));
        assert.equal(c.city_food_base(n+1), food);
        assert.equal(c.city_food_carry(food, n%96), food*(n%96)/100|0);
        const extra = n/10;
        assert.equal(c.city_excess_production(extra), extra >= 4 ? 2+(extra/4|0) : Math.min(2, Math.floor(extra)));
    }
});

// Original: web/dependencies.lock.properties
test('TeaVM conversions, frame times and physical canvas pixels', () => {
    const api = load('backend');
    for (const n of [Infinity,-Infinity,NaN,0,-0,-2.99,1.9,2147483647.99,2147483648,-2147483649,1e30]) {
        assert.equal(api.backend_int(n), Math.abs(n) < 2147483648 ? n|0 :
            Number.isNaN(n) ? 0 : n > 0 ? 2147483647 : -2147483648);
    }
    for (const d of [0.85,1,1.25,1.33,1.5,2,3]) {
        assert.equal(api.backend_pixels(1023, d), 1023*d|0);
        assert.equal(api.backend_ppi(d), 96*d);
    }
    for (const ms of [-1, 0, 16, 999, 1000, 1001, 5000]) {
        assert.equal(api.backend_delta(ms), ms/1000);
        assert.equal(api.backend_sample(ms/1000), Number(ms > 1000));
    }
});

// Original: core/src/com/unciv/models/ruleset/Speed.kt
// Original: core/src/com/unciv/logic/GameInfo.kt
test('Equivalent turn and fractional years use generated TeaVM arithmetic', () => {
    const api = load('calendar');
    for (let t = 1; t <= 1000; ++t) {
        const turn = api.calendar_turn(t, 251, 30, -3);
        assert.equal(turn, t + Math.trunc(251*30/100) - 3);
        assert.equal(api.calendar_year(-3900, 10, turn, 0.125), -3900 + (turn-10)*0.125);
    }
});

// Original: core/src/com/unciv/logic/map/HexMath.kt
test('generated Kotlin coordinate methods preserve signed Int overflow', () => {
    const api = load('hex');
    for (const x of [-2147483648, -5, 0, 9, 2147483647])
        for (const y of [-2147483648, -2, 0, 3, 2147483647]) {
            assert.equal(api.hex_latitude(x, y), (x + y) | 0);
            assert.equal(api.hex_longitude(x, y), (x - y) | 0);
            assert.equal(api.hex_column(x, y), (y - x) | 0);
            assert.equal(api.hex_row(x, y), ((x + y) | 0) / 2 | 0);
        }
});

test('browser metric validation and glyph clipping follow WebFontRasterizer', () => {
    const api = load('glyph');
    for (const a of [-2,0,0.25,5,NaN,Infinity,-Infinity]) {
        for (const d of [-3,0,2,NaN,Infinity]) {
            assert.equal(api.glyph_valid_metrics(a,d), Number(Number.isFinite(a) && Number.isFinite(d) && a+d>0));
        }
        for (let i=0;i<5;i++) {
            const bounds=[4,0,3,2,1];
            bounds[i]=a;
            assert.equal(api.glyph_valid_bounds(...bounds), Number(bounds.every(Number.isFinite)));
        }
    }
    for (const ascent of [7,8,8.25]) for (const descent of [1,2,2.25]) {
        for (const warned of [0,8,9,10,11]) {
            const clipped=8<ascent || 8+descent>10;
            assert.equal(api.glyph_clip_warning(8,ascent,descent,10,warned),
                clipped && warned<10 ? (warned===9 ? 2 : 1) : 0);
        }
    }
});

// Original: web/src/main/kotlin/com/unciv/app/web/WebFont.kt
test('WebFont checks the header before dimensions and uses signed Long payload arithmetic', () => {
    const api = load('glyph');
    for (const length of [0,1,2,5,6,26,2147483647]) {
        assert.equal(api.glyph_has_header(length), Number(length >= 2));
        for (const w of [-1,0,1,2,65536,2147483647]) for (const h of [0,-1,1,3,65536,2147483647]) {
            assert.equal(api.glyph_valid_dimensions(w,h), Number(w>0 && h>0));
            const expected = BigInt.asIntN(64, 2n + BigInt(w)*BigInt(h)*4n);
            assert.equal(api.glyph_valid_payload(w,h,length), Number(expected===BigInt(length)));
        }
    }
});

// Original: core/src/com/unciv/utils/Randomness.kt
test('generated Kotlin Int extension wraps multiplication and addition', () => {
    const api = load('identifiers');
    const values = [-2147483648, -1, 0, 1, 31, 2147483647];
    for (const seed of values) for (const hash of values)
        assert.equal(api.identifiers_with_hash(seed, hash), (Math.imul(seed, 31) + hash) | 0);
    assert.equal(values.reduce(api.identifiers_with_hash, 0), values.reduce((v,h) => (31*v+h)|0,0));
});

// Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
test('Perlin gradients preserve Kotlin dot-product order and all masked rows', () => {
    const { perlin_grad3 } = load('perlin');
    const vectors = [
        [1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],
        [1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],
        [0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1],
        [1,0,-1],[-1,0,-1],[0,-1,1],[0,1,1]
    ];
    for (let hash = -32; hash < 256; hash++) {
        const [a,b,c] = vectors[hash & 15];
        for (const [x,y,z] of [[1,0,0],[0,1,0],[0,0,1],[-0,-0,-0],[0.25,-0.625,0.875],[Infinity,1,2]]) {
            assert.equal(perlin_grad3(hash,x,y,z), x*a+y*b+z*c);
        }
    }
});

// Original: core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt
test('FixedPointMovement preserves wrapped raw addition and subtraction', () => {
    const api = load('movement');
    const bits = [-2147483648, -31, -15, -1, 0, 1, 15, 30, 2147483647];
    for (const a of bits) for (const b of bits) {
        assert.equal(api.movement_plus(a, b), (a + b) | 0);
        assert.equal(api.movement_minus(a, b), (a - b) | 0);
    }
});

// Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
test('Perlin interpolation keeps the Kotlin order of floating point operations', () => {
    const api = load('perlin');
    const values = [-0, 0, 0.1, 0.125, 0.5, 0.99, 1 - Number.EPSILON, 1];
    for (const t of values) {
        assert.equal(api.perlin_fade(t), t*t*t*(t*(t*6-15)+10));
        for (const a of values) for (const b of values)
            assert.equal(api.perlin_lerp(t, -a, b), -a + t*(b - -a));
    }
});

// Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
test('Blood matches the original TeaVM noise functions and tables', () => {
    const app = readFileSync(new URL('../web/build/dist/js/webapp/app.js', import.meta.url), 'utf8');
    const start = app.indexOf('culmm_Perlin_noise3d = (');
    const end = app.indexOf('\n};', app.indexOf('culmm_Perlin__clinit_ = () =>', start)) + 3;
    assert.ok(start > 0 && end > start);
    const index = (i, array) => {
        assert.ok(Number.isInteger(i) && i >= 0 && i < array.length);
        return i;
    };
    const env = {
        $rt_checkBounds: index, $rt_checkUpperBound: index,
        $rt_nullCheck: value => value,
        $rt_doubleToInt: n => Math.max(-2147483648, Math.min(2147483647, n)) | 0,
        $rt_createArray: (_, n) => ({data: Array(n)}),
        $rt_createIntArray: n => ({data: new Int32Array(n)}),
        $rt_createIntArrayFromData: data => ({data}),
        $rt_arraycls: x => x, $rt_intcls: {},
        culmm_Perlin__init_0: () => ({})
    };
    runInNewContext(app.slice(start, end) + '\nculmm_Perlin__clinit_();', env, {timeout: 1000});
    const api = load('perlin');
    const values = [-Infinity, -1e30, -2147483649, -256.25, -0.75, -0, 0.5, 255.875, 2147483648, Infinity, NaN];
    for (let i = -128; i <= 128; i++) values.push(i * 0.137);
    for (const x of values) {
        const xyz = [x, 0.125, -3.875];
        assert.equal(api.perlin_noise(...xyz), env.culmm_Perlin_noise(null, ...xyz));
        for (const settings of [[3,0.5,2,10],[5,0.75,1.5,8],[0,0,1,1],[2,0.5,2,0]]) {
            const args = [...xyz, ...settings];
            assert.equal(api.perlin_noise3d(...args), env.culmm_Perlin_noise3d(null, ...args));
            assert.equal(api.perlin_ridged_noise3d(...args), env.culmm_Perlin_ridgedNoise3d(null, ...args));
        }
    }
});

// Original: core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt
test('Movement comparisons, clamping and conversions preserve TeaVM Number semantics', () => {
    const api = load('movement');
    const bits = [-2147483648,-100000001,-1,0,1,15,30,16383,2147483647];
    const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
    for (const a of bits) for (const b of bits) {
        assert.equal(api.movement_compare(a,b),compare(a,b));
        assert.equal(api.movement_compare_int(a,b),compare(a,Math.imul(b,30)));
        assert.equal(api.movement_equal(a,b),Number(a===b));
        assert.equal(api.movement_limit(a,b),Math.min(a,b));
    }
    for (let i=0; i<16384; ++i) {
        assert.equal(api.movement_web_value(i),i/30);
        assert.equal(api.movement_web_bits(i/30),i);
    }
    for (const value of [NaN,-Infinity,Infinity,-0.05,0.05,-1/60,1/60,0.04999999999,2147483647/60,-2147483648/60]) {
        const n = Math.max(-2147483648,Math.min(2147483647,value*60)) | 0;
        assert.equal(api.movement_web_bits(value),(n >> 1)+(n & 1));
    }
});

// Original: core/src/com/unciv/logic/map/pathingmap/RouteNode.kt
test('RouteNode reads packed 64-bit data without truncating the high fields', () => {
    const api = load('hex');
    assert.equal(api.hex_route_initialized(0n), 0);
    const vectors = [1n, -1n, 1n << 63n, 0x7fffffffffffffffn, 0x6aa5fe0180800123n];
    for (let i=0n; i<64n; ++i) vectors.push(1n << i, ~(1n << i));
    for (const bits of vectors) {
        const part = (shift, mask) => Number((bits >> shift) & mask);
        assert.equal(api.hex_route_initialized(bits), 1);
        assert.equal(api.hex_route_since_stop(bits), part(23n,511n));
        assert.equal(api.hex_route_used(bits), part(32n,511n));
        assert.equal(api.hex_route_turns(bits), part(41n,63n));
        assert.equal(api.hex_route_direction(bits), 2*part(47n,7n));
        assert.equal(api.hex_route_safe(bits), 1-part(50n,1n));
        assert.equal(api.hex_route_damage(bits), part(61n,3n));
    }
});

// Original: core/src/com/unciv/logic/map/mapgenerator/MapGenerationRandomness.kt
test('Wrapped projection preserves Kotlin seed conversion and unsigned shifts', () => {
    const api = load('perlin');
    for (const seed of [NaN, Infinity, -Infinity, -3.25, 0, 1, 2 ** 63, 21.5]) {
        const s = Number.isNaN(seed) ? 0n : seed >= 2 ** 63 ? 9223372036854775807n :
            seed <= -(2 ** 63) ? -9223372036854775808n : BigInt(Math.trunc(seed));
        const offset = m => Number(BigInt.asUintN(64, s * m) >> 32n) / 4294967296 * 2560;
        for (const [rect, size] of [[0, 33], [1, 80], [1, 81]]) {
            const period = 3 * (rect ? Math.floor(size / 2) : size);
            const angle = -13 / period * 2 * Math.PI;
            const radius = period / (2 * Math.PI);
            const xyz = [radius * Math.cos(angle) + offset(-7046029254386353131n),
                radius * Math.sin(angle) + offset(-4658895280553007687n), 7 + offset(-7723592293110705685n)];
            for (const ridge of [0, 1]) {
                const noise = ridge ? api.perlin_ridged_noise3d : api.perlin_noise3d;
                assert.equal(api.perlin_wrapped(-13, 7, seed, 5, 0.7, 1.5, 10, rect, size, ridge),
                    noise(...xyz, 5, 0.7, 1.5, 10));
            }
        }
    }
});

// Original: core/src/com/unciv/logic/map/HexMath.kt
test('World projection matches original TeaVM Vector2 scaling and addition', () => {
    const api = load('hex');
    const app = readFileSync(new URL('../web/build/dist/js/webapp/app.js', import.meta.url), 'utf8').replaceAll('\r\n','\n');
    const env = {$rt_resuming: () => false, $rt_suspending: () => false, $rt_nullCheck: v => v,
        $rt_s: String, cbgm_Vector2: function () {}, kji_Intrinsics_checkNotNullParameter() {},
        kji_Intrinsics_checkNotNullExpressionValue() {}};
    for (const name of ['jl_Math_sin','jl_Math_cos','cbgm_Vector2__init_0','cbgm_Vector2_scl',
        'cbgm_Vector2_add','culm_HexMath_getVectorForAngle','culm_HexMath_getVectorByClockHour','culm_HexMath_hex2WorldCoords']) {
        const start = app.indexOf('\n' + name + ' = ');
        assert.ok(start > 0);
        runInNewContext(app.slice(start, app.indexOf('\n},', start) + 2), env);
    }
    const values = [-2147483648, -500, -8, -1, 0, 1, 42, 2147483647];
    for (const x of values) for (const y of values) {
        const result = env.culm_HexMath_hex2WorldCoords({}, {$x2:x, $y2:y});
        for (const [axis, trig] of [['$x', Math.sin], ['$y', Math.cos]]) {
            assert.equal(api.hex_world_component(x, y, trig(api.hex_world_angle(0)),
                trig(api.hex_world_angle(1))), result[axis]);
        }
    }
});

// Original: core/src/com/unciv/logic/map/pathingmap/PrioritizedNode.kt
test('Priority replaces only the estimate field before Kotlin validation', () => {
    const api = load('hex');
    for (const node of [0n, -1n, 0x6007430180f20001n, -(1n << 63n), (1n << 63n) - 1n]) {
        for (const total of [-2147483648, -1, 0, 1, 8193, 16383, 16384, 2147483647]) {
            const packed = api.hex_priority_pack(node, total);
            assert.equal(packed, BigInt.asIntN(64, (node & -2305702271725338625n) | (BigInt(total) << 47n)));
            assert.equal(api.hex_priority_total(packed), total & 16383);
        }
    }
});

// Original: core/src/com/unciv/logic/map/TileMap.kt
test('Neighbor clock matches TeaVM including radius threshold and signed overflow', () => {
    const api = load('hex');
    const app = readFileSync(new URL('../web/build/dist/js/webapp/app.js', import.meta.url), 'utf8').replaceAll('\r\n','\n');
    const env = {$rt_resuming: () => false, $rt_suspending: () => false, $rt_nullCheck: v => v,
        $rt_s: String, $rt_compare: (a,b) => Math.sign(a-b), kji_Intrinsics_checkNotNullParameter() {},
        kji_Intrinsics_areEqual: (a,b) => a === b};
    const start = app.indexOf('\nculm_TileMap_getNeighborTileClockPosition = ');
    assert.ok(start > 0);
    runInNewContext(app.slice(start, app.indexOf('\n},', start) + 2), env);
    const tile = (x,y) => ({$position2: {$x2:x, $y2:y}});
    for (const radius of [0, 2, 3, 7, 100]) {
        const map = {$mapParameters: {$shape: null, $mapSize: {$radius:radius}}};
        const values = [-2147483648, 2147483647, 0, 1, -1, 1-radius, radius-1];
        for (const origin of [0, -2147483648, 2147483647]) for (const x of values) for (const y of values)
            assert.equal(api.hex_neighbor_clock(origin, origin, x, y, radius),
                env.culm_TileMap_getNeighborTileClockPosition(map, tile(origin, origin), tile(x,y)));
    }
});

// Original: core/src/com/unciv/logic/map/TileMap.kt
test('Tile matrix offsets and both seam candidates preserve Kotlin Int overflow', () => {
    const api = load('hex');
    const values = [-2147483648, -1, 0, 1, 2147483647];
    for (const x of values) for (const y of values) {
        assert.equal(api.hex_matrix_offset(x,y), (x-y)|0);
        for (const r of [0, 1, 39, 2147483647]) for (const right of [0,1]) {
            const delta = right ? r : -r;
            assert.equal(api.hex_wrap_x(x,y,r,right), (x+delta)|0);
            assert.equal(api.hex_wrap_y(x,y,r,right), (y-delta)|0);
        }
    }
});

// Original: core/src/com/unciv/logic/map/HexMath.kt

test('hex batch reuses scratch storage and matches scalar distances across growth', () => {
    const wasm = load('hex');
    const batch = createHexBatch(wasm);
    for (const count of [0, 1, 128, 7, 5000, 2]) {
        const input = Int32Array.from({ length: 4 * count }, (_, i) =>
            (Math.imul(i + count, 7919) % 701) - 350);
        const output = new Int32Array(count + 1).fill(-1);
        assert.equal(batch(input, output), count);
        for (let i = 0; i < count; i++)
            assert.equal(output[i], wasm.hex_distance(...input.subarray(i*4, i*4+4)));
        assert.equal(output[count], -1);
        wasm.memory.grow(1);
    }
    batch.dispose();
    batch.dispose();
    const shared = Int32Array.of(4, -2, 1, 3);
    assert.equal(batch(shared, shared), 1);
    assert.equal(shared[0], 8);
    batch.dispose();
});

test('hex batch rejects malformed buffers before writing', () => {
    const wasm = load('hex');
    const batch = createHexBatch(wasm);
    const out = Int32Array.of(42);
    assert.throws(() => batch(new Int32Array(3), out), RangeError);
    assert.throws(() => batch(new Int32Array(8), out), RangeError);
    assert.throws(() => batch(new Float32Array(4), out), TypeError);
    assert.throws(() => batch(new Int32Array(wasm.memory.buffer, 0, 4), out), TypeError);
    assert.equal(out[0], 42);
});

// Original: core/src/com/unciv/ui/components/tilegroups/UpdateKey.kt
test('tile update keys preserve TeaVM signed Long wrapping', () => {
    const { update_key_mix } = load('update_key');
    for (const seed of [0n, 1n, -1n, 2n**63n - 1n, -(2n**63n)])
        for (const value of [-2147483648, -1, 0, 1, 2147483647])
            assert.equal(update_key_mix(seed, value), BigInt.asIntN(64, seed * 31n + BigInt(value)));
});

// Original: core/src/com/unciv/logic/city/CityStats.kt
test('Connected city gold matches TeaVM widened Float constants', () => {
    const api = load('city');
    for (const capital of [1, 2, 15, 40, 100, 2147483647])
        for (const citizens of [1, 3, 10, 50, 1000])
            assert.equal(api.city_trade_gold(capital, citizens),
                capital * Math.fround(0.15) + citizens * Math.fround(1.1) - 1);
});
