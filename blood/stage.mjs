// Original: web/build.gradle.kts
// Original: web/src/main/kotlin/com/unciv/app/web/WebFontRasterizer.kt
// Original: core/src/com/unciv/logic/map/HexMath.kt
// Original: core/src/com/unciv/ui/components/MayaCalendar.kt
import { createHexBatch } from './hex-batch.mjs';
import { integrateGameplay } from './gameplay.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const build = fileURLToPath(new URL('../web/build/', import.meta.url));
const input = path.join(build, 'dist/js/webapp');
const output = path.join(build, 'blood/site');
let app = fs.readFileSync(path.join(input, 'app.js'), 'utf8');
function replaceOne(pattern, value) {
    const matches = [...app.matchAll(pattern)];
    assert.equal(matches.length, 1, 'Unexpected TeaVM output for ' + pattern);
    app = app.replace(pattern, value);
}

const modules = {};
for (const name of ['update_key', 'glyph', 'hex', 'stats', 'calendar', 'language', 'research', 'battle', 'city', 'backend', 'identifiers', 'perlin', 'movement']) {
    const bytes = fs.readFileSync(path.join(build, 'blood', name + '.wasm'));
    modules[name] = bytes.toString('base64');
}

// Original: core/src/com/unciv/ui/components/tilegroups/UpdateKey.kt
// The Boolean and nullable-object overloads delegate here after TeaVM computes
// the object's Kotlin hash. Preserve suspension and null handling in the caller.
replaceOne(/(cuuct_UpdateKeyKt_mix1 = \(var\$1, var\$2\) => \{\s*)return Long_asIntN\(64, Long_asIntN\(64, var\$1 \* 31n\) \+ Long_fromInt\(var\$2\)\);/g,
    (_, signature) => signature + 'return uncivBlood.update_key_mix(var$1, var$2);');

// Keep Canvas text measurement and drawing on the same browser backend.
for (const axis of ['Ascent', 'Descent']) {
    const font = 'm.fontBoundingBox' + axis;
    const actual = 'm.actualBoundingBox' + axis;
    replaceOne(new RegExp('const raw' + axis + ' = Number\\.isFinite.+?;', 'g'),
        'const raw' + axis + ' = uncivBlood.glyph_metric(' + font + ', ' + actual + ');');
}
replaceOne(/!Number\.isFinite\(rawAscent\) \|\| !Number\.isFinite\(rawDescent\) \|\| rawAscent \+ rawDescent <= 0/g,
    '!uncivBlood.glyph_valid_metrics(rawAscent, rawDescent)');
replaceOne(/const bounds = \[m\.width, m\.actualBoundingBoxLeft, m\.actualBoundingBoxRight, m\.actualBoundingBoxAscent, m\.actualBoundingBoxDescent\];\s+if \(!bounds\.every\(Number\.isFinite\)\)/g,
    'if (!uncivBlood.glyph_valid_bounds(m.width, m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent))');
replaceOne(/if \(baseline < m\.actualBoundingBoxAscent \|\| baseline \+ m\.actualBoundingBoxDescent > (var\$\d+)\) \{\s+const warned = root\.__uncivFontClipWarnings \|\| 0;\s+if \(warned < 10\) \{/g,
    '{ const warned = root.__uncivFontClipWarnings || 0; const warning = uncivBlood.glyph_clip_warning(baseline, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent, $1, warned); if (warning) {');
replaceOne(/warned === 9 \? ' \(further warnings suppressed\)'/g,
    "warning === 2 ? ' (further warnings suppressed)'");
replaceOne(/Math\.ceil\(rawAscent\)/g, 'uncivBlood.glyph_round(rawAscent)');
replaceOne(/Math\.ceil\(rawDescent\)/g, 'uncivBlood.glyph_round(rawDescent)');
replaceOne(/const left = Math\.min\(0,\s*-m\.actualBoundingBoxLeft\);/g,
    'window.bloodGlyphCalls++; const left = uncivBlood.glyph_left(m.actualBoundingBoxLeft);');
replaceOne(/Math\.max\(m\.width, m\.actualBoundingBoxRight\)/g,
    'uncivBlood.glyph_right(m.width, m.actualBoundingBoxRight)');
replaceOne(/Math\.max\(1, Math\.ceil\(right - left\)\)/g, 'uncivBlood.glyph_extent(right - left)');
replaceOne(/const baseline = Math\.ceil\((var\$\d+) \+ (var\$\d+)\);/g,
    'const baseline = uncivBlood.glyph_baseline($1, $2);');
replaceOne(/(var\$\d+) = Math\.max\(1, Math\.ceil\(\1\)\);/g,
    '$1 = uncivBlood.glyph_extent($1);');

// Original: core/src/com/unciv/logic/map/HexMath.kt
// Bind only the reviewed methods. Keep the TeaVM call frame and null check.
for (const [method, symbol, expression] of [
    ['getLatitude', 'hex_latitude', '$hexCoord.$x2 + $hexCoord.$y2'],
    ['getLongitude', 'hex_longitude', '$hexCoord.$x2 - $hexCoord.$y2'],
    ['getColumn', 'hex_column', '$hexCoord.$y2 - $hexCoord.$x2']
]) {
    const signature = 'culm_HexMath_' + method + ' = ($this, $hexCoord) => {';
    const start = app.indexOf(signature);
    const end = app.indexOf('\n},', start);
    assert.ok(start >= 0 && end > start && start === app.lastIndexOf(signature), method);
    const body = app.slice(start, end);
    const old = 'return ' + expression + ' | 0;';
    assert.equal(body.split(old).length, 2, method);
    assert.equal(body.match(/\breturn\b/g)?.length, 1, method);
    const routed = body.replace(old, () => 'return uncivBlood.' + symbol + '($hexCoord.$x2, $hexCoord.$y2);');
    assert.ok(!routed.includes(old));
    app = app.slice(0, start) + routed + app.slice(end);
}

// Original: web/src/main/kotlin/com/unciv/app/web/WebFont.kt
// TeaVM inlines HexMath.getRow into Tile.getRow. Retain its checked receiver.
{
    const start = app.indexOf('culmt_Tile_getRow = $this => {');
    const end = app.indexOf('\n},', start);
    assert.ok(start >= 0 && end > start, 'Missing Tile.getRow');
    const body = app.slice(start, end);
    const before = 'return (var$1.$x2 + var$1.$y2 | 0) / 2 | 0;';
    assert.equal(body.split(before).length, 2, 'Unexpected Tile.getRow expression');
    app = app.slice(0, start) + body.replace(before, () =>
        'return uncivBlood.hex_row(var$1.$x2, var$1.$y2);') + app.slice(end);
}

// TeaVM duplicates getCharPixmap across suspension paths. Match complete guards
// together so a changed producer, field read or extra copy cannot silently bypass Blood.
const header = 'var$3 = $rasterized.length;';
const guards = [
    header,
    'if (var$3 >= 2 ? 1 : 0) {',
    '$width = $rasterized[$rt_checkUpperBound(0, $rasterized)];',
    '$height = $rasterized[$rt_checkUpperBound(1, $rasterized)];',
    'if ($width > 0 && $height > 0 ? 1 : 0) {',
    'if (!(Long_asIntN(64, 2n + Long_asIntN(64, Long_asIntN(64, Long_fromInt($width) * Long_fromInt($height)) * 4n)) === Long_fromInt(var$3) ? 1 : 0)) {'
];
const guardPattern = new RegExp(guards.map(s => s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join('\\s+'), 'g');
assert.equal(app.split('$rasterized.length').length - 1, 4);
assert.equal([...app.matchAll(guardPattern)].length, 4);
app = app.replace(guardPattern, () => [
    header, 'if (uncivBlood.glyph_has_header(var$3)) {', guards[2], guards[3],
    'if (uncivBlood.glyph_valid_dimensions($width, $height)) {',
    'if (!uncivBlood.glyph_valid_payload($width, $height, var$3)) {'
].join('\n'));

// Original: core/src/com/unciv/utils/Randomness.kt
// Route every existing caller through the generated JVM Int calculation.
replaceOne(/cuu_RandomnessKt_withHash = \(\$\$this\$withHash, \$hash\) => \{\s+return \(\$\$this\$withHash \* 31 \| 0\) \+ \$hash \| 0;\s+\},/g,
    () => 'cuu_RandomnessKt_withHash = uncivBlood.identifiers_with_hash,');

// Retain TeaVM null checks and suspension bookkeeping.
replaceOne(/if \(\$size >= 0\)\s+return 1 \+ \(\$rt_imul\(6 \* \$size [^;]+;\s+return 0;/g,
    'return uncivBlood.hex_count($size);');
replaceOne(/(\$destination\.\$y\d*;\s+)(var\$\d+) = \2 - (var\$\d+) \| 0;\s+(var\$\d+) = \4 - (var\$\d+) \| 0;\s+return \$rt_imul\(\2, \4\)[^;]+;/g,
    '$1return uncivBlood.hex_distance($2, $4, $3, $5);');

// Original: core/src/com/unciv/models/stats/Stats.kt
const fields = '$this.$production, $this.$food, $this.$gold, $this.$science, $this.$culture, $this.$happiness, $this.$faith';
replaceOne(/return \$this\.\$production \+ \$this\.\$food \+ \$this\.\$gold \+ \$this\.\$science \+ \$this\.\$culture \+ \$this\.\$happiness \+ \$this\.\$faith;/g,
    'return uncivBlood.stats_sum(' + fields + ');');
replaceOne(/var\$1 = \$this\.\$production === 0\.0 \? 1 : 0;\s+return var\$1 && [^;]+\$this\.\$faith === 0\.0 \? 1 : 0\) \? 1 : 0;/g,
    'return uncivBlood.stats_empty(' + fields + ');');
replaceOne(/\$year = \$year \+ 3000 \| 0;\s+\$mayaDays = [^;]+41291 \| 0;\s+\$totalTuns = [^;]+;/g,
    '$totalTuns = uncivBlood.maya_tuns($year);');
// Original: core/src/com/unciv/ui/screens/LanguagePickerScreen.kt
// Original: core/src/com/unciv/models/translations/CompletionPercentage.kt
replaceOne(/(var\$10 = )(cbgss_Stage_getWidth\(\$rt_nullCheck\(var\$3\.\$stage\)\)) - 60\.0;/g,
    '$1uncivBlood.language_width($2);');
replaceOne(/990 <= var\$4 \? \(var\$4 < 1000 \? 1 : 0\) : 0/g,
    'uncivBlood.language_fraction(var$4)');
// Original: core/src/com/unciv/logic/map/mapgenerator/Perlin.kt
// Verify the entire TeaVM implementation and tables before replacing them.
// The surrounding TeaVM code still needs a non-null singleton receiver.
const begin = app.indexOf('culmm_Perlin_noise3d = (');
const end = app.indexOf('\n};', app.indexOf('culmm_Perlin__clinit_ = () =>', begin)) + 3;
const original = app.slice(begin, end);
assert.equal(createHash('sha256').update(original.replaceAll('\r\n','\n')).digest('hex'),
    '4107e9ba562267e29233ea1aede1e0bd4af77937344c8123a4ede84e389de935', 'Unexpected TeaVM Perlin code or tables');
app = app.slice(0, begin) + `
culmm_Perlin_noise3d = (_, x, y, z, n, p, l, s) => uncivBlood.perlin_noise3d(x, y, z, n, p, l, s),
culmm_Perlin_ridgedNoise3d = (_, x, y, z, n, p, l, s) => uncivBlood.perlin_ridged_noise3d(x, y, z, n, p, l, s),
culmm_Perlin__clinit_ = () => { culmm_Perlin_INSTANCE = culmm_Perlin__init_0(); };` + app.slice(end);
// Original: core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt
replaceOne(/culmp_FixedPointMovement_plus_MKOfCEU = \(\$arg0, \$other\) => \{\s+return \$arg0 \+ \$other \| 0;\s+\},/g,
    () => 'culmp_FixedPointMovement_plus_MKOfCEU = uncivBlood.movement_plus,');
replaceOne(/culmp_FixedPointMovement_minus_MKOfCEU = \(\$arg0, \$other\) => \{\s+return \$arg0 - \$other \| 0;\s+\},/g,
    () => 'culmp_FixedPointMovement_minus_MKOfCEU = uncivBlood.movement_minus,');
replaceOne(/culmp_FixedPointMovement_compareTo_qOO9JR8 = \(\$arg0, \$other\) => \{\s+return kji_Intrinsics_compare\(\$arg0, \$other\);\s+\},/g,
    () => 'culmp_FixedPointMovement_compareTo_qOO9JR8 = uncivBlood.movement_compare,');
replaceOne(/culmp_FixedPointMovement_compareTo_impl = \(\$arg0, \$other\) => \{\s+return kji_Intrinsics_compare\(\$arg0, \$other \* 30 \| 0\);\s+\},/g,
    () => 'culmp_FixedPointMovement_compareTo_impl = uncivBlood.movement_compare_int,');
replaceOne(/culmp_FixedPointMovement_coerceAtMost_MKOfCEU = \(\$arg0, \$max\) => \{\s+return kr_RangesKt___RangesKt_coerceAtMost\(\$arg0, \$max\);\s+\},/g,
    () => 'culmp_FixedPointMovement_coerceAtMost_MKOfCEU = uncivBlood.movement_limit,');
replaceOne(/culmp_FixedPointMovement_equals_impl0 = \(\$p1, \$p2\) => \{\s+return \$p1 == \$p2 \? 1 : 0;\s+\},/g,
    () => 'culmp_FixedPointMovement_equals_impl0 = uncivBlood.movement_equal,');
replaceOne(/culmp_FixedPointMovement_toFloat_impl = \$arg0 => \{\s+return \$arg0 \/ 30\.0;\s+\},/g,
    () => 'culmp_FixedPointMovement_toFloat_impl = uncivBlood.movement_web_value,');
replaceOne(/culmp_FixedPointMovement\$Companion_fpmFromMovement_QJhfNxU = \(\$this, \$move\) => \{\s+let \$plusOneBit;\s+\$plusOneBit = \$rt_doubleToInt\(\$move \* 60\.0\);\s+return \(\$plusOneBit >> 1\) \+ \(\$plusOneBit & 1\) \| 0;\s+\},/g,
    () => 'culmp_FixedPointMovement$Companion_fpmFromMovement_QJhfNxU = (_, move) => uncivBlood.movement_web_bits(move),');
// Original: core/src/com/unciv/logic/map/pathingmap/RouteNode.kt
// Leave TeaVM class initialization, suspend/resume and require(initialized)
// in place. Only replace the unboxed read, retaining all 64 bits as BigInt.
// Original: core/src/com/unciv/logic/map/TileMap.kt
// Keep nullable matrix access and coroutine suspension points in TeaVM.
for (const [method, changes] of [
    ['getOrNull', [
        ['$x = $x - $this.$leftX | 0;', '$x = uncivBlood.hex_matrix_offset($x, $this.$leftX);'],
        ['$x = $y - $this.$bottomY | 0;', '$x = uncivBlood.hex_matrix_offset($y, $this.$bottomY);']
    ]],
    ['getIfTileExistsOrNull', [
        ['var$6 = $x + $radius | 0;\n        var$7 = $y - $radius | 0;',
         'var$6 = uncivBlood.hex_wrap_x($x, $y, $radius, 1);\n        var$7 = uncivBlood.hex_wrap_y($x, $y, $radius, 1);'],
        ['$x = $x - $radius | 0;\n            $y = $y + $radius | 0;',
         'var$6 = uncivBlood.hex_wrap_x($x, $y, $radius, 0);\n            $y = uncivBlood.hex_wrap_y($x, $y, $radius, 0);\n            $x = var$6;']
    ]]
]) {
    const marker = 'culm_TileMap_' + method + ' = ($this, $x, $y) => {';
    assert.equal(app.split(marker).length, 2);
    const start = app.indexOf(marker);
    const end = app.indexOf('\n},', start);
    assert.ok(end > start);
    let body = app.slice(start, end);
    for (const [source, replacement] of changes) {
        assert.equal(body.split(source).length, 2, 'Unexpected tile lookup in ' + method);
        body = body.replace(source, () => replacement);
    }
    app = app.slice(0, start) + body + app.slice(end);
}
// Preserve the shape lookup and the coroutine's null checks.
{
    const marker = 'culm_TileMap_getNeighborTileClockPosition = ';
    assert.equal(app.split(marker).length, 2);
    const start = app.indexOf('        $xDifference = $x1 - $x2 | 0;', app.indexOf(marker));
    const end = app.indexOf('    default: $rt_invalidPointer();', start);
    assert.ok(start > 0 && end > start);
    assert.equal(createHash('sha256').update(app.slice(start, end).replaceAll('\r\n','\n')).digest('hex'),
        'a9ebc3a70a3ef6f188e198cba493bf33cbc8b9916e5bc6bd2f92c1dd8d7836c0');
    app = app.slice(0, start) +
        '        return uncivBlood.hex_neighbor_clock($x1, $y1, $x2, $y2, $radius);\n' + app.slice(end);
}
// Original: core/src/com/unciv/logic/map/pathingmap/PrioritizedNode.kt
// Keep the class initialization, require checks and Kotlin error paths intact.
{
    const marker = 'culmp_PrioritizedNode_constructor_impl = ($node, $underestimatedTotal) => {';
    assert.equal(app.split(marker).length, 2);
    const start = app.indexOf(marker);
    const end = app.indexOf('\n},', start);
    assert.ok(end > start);
    const body = app.slice(start, end);
    const pack = [
        '$node = Long_asIntN(64, $node & (-2305702271725338625n));',
        'var$3 = $rt_nullCheck(culmp_PrioritizedNode_Companion);',
        '$node = Long_asIntN(64, $node | Long_asIntN(64, Long_fromInt($underestimatedTotal) << 47n));'
    ].join('\n        ');
    assert.equal(body.split(pack).length, 2);
    app = app.slice(0, start) + body.replace(pack, () =>
        'var$3 = $rt_nullCheck(culmp_PrioritizedNode_Companion);\n        ' +
        '$node = uncivBlood.hex_priority_pack($node, $underestimatedTotal);') + app.slice(end);
}
function routeRead(getter, source, replacement) {
    const marker = 'culmp_RouteNode_get' + getter + ' = $arg0 => {';
    assert.equal(app.split(marker).length, 2, 'Missing RouteNode getter ' + getter);
    const start = app.indexOf(marker);
    const end = app.indexOf('\n},', start);
    assert.ok(end > start);
    const body = app.slice(start, end);
    assert.equal(body.split(source).length, 2, 'Unexpected RouteNode read ' + getter);
    app = app.slice(0, start) + body.replace(source, () => replacement) + app.slice(end);
}
routeRead('Initialized_impl', 'return $arg0 !== 0n ? 1 : 0;', 'return uncivBlood.hex_route_initialized($arg0);');
for (const [getter, offset, symbol] of [
    ['MoveSinceStoppable_hrXod6w', 23, 'since_stop'],
    ['MoveUsedThisTurn_hrXod6w', 32, 'used']
]) {
    routeRead(getter, '$bits = Long_asIntN(64, Long_asIntN(64, $arg0 >> ' + offset + 'n) & 511n);',
        '$bits = BigInt(uncivBlood.hex_route_' + symbol + '($arg0));');
}
routeRead('Turns_impl', 'return Long_lo(Long_asIntN(64, Long_asIntN(64, $arg0 >> 41n) & 63n));',
    'return uncivBlood.hex_route_turns($arg0);');
routeRead('ParentClockDir_impl', 'return Long_lo(Long_asIntN(64, Long_asIntN(64, Long_asIntN(64, $arg0 >> 47n) & 7n) * 2n));',
    'return uncivBlood.hex_route_direction($arg0);');
routeRead('EndTurnWithoutMoreDamage_impl', 'return Long_asIntN(64, Long_asIntN(64, $arg0 >> 50n) & 1n) === 0n ? 1 : 0;',
    'return uncivBlood.hex_route_safe($arg0);');
routeRead('DamagingTiles_impl', 'return Long_lo(Long_asIntN(64, Long_asIntN(64, $arg0 >> 61n) & 3n));',
    'return uncivBlood.hex_route_damage($arg0);');
// Original: core/src/com/unciv/logic/map/HexMath.kt
{
    const marker = 'culm_HexMath_hex2WorldCoords = ';
    assert.equal(app.split(marker).length, 2);
    const start = app.indexOf('        var$3 = 10;', app.indexOf(marker));
    const end = app.indexOf('        $xVector = $rt_s(4712);', start);
    assert.ok(start > 0 && end > start);
    assert.equal(createHash('sha256').update(app.slice(start, end).replaceAll('\r\n','\n')).digest('hex'),
        '65bb77677620926fe0294befa981e3e67e73bf22329683eb8852204454c89c82');
    app = app.slice(0, start) + [
        '        $hexCoord = $rt_nullCheck($hexCoord);',
        '        $xVector = new cbgm_Vector2;',
        '        cbgm_Vector2__init_0($xVector,',
        '            uncivBlood.hex_world_x($hexCoord.$x2, $hexCoord.$y2),',
        '            uncivBlood.hex_world_y($hexCoord.$x2, $hexCoord.$y2));',
        '        $hexCoord = $xVector;', ''
    ].join('\n') + app.slice(end);
}
// Original: core/src/com/unciv/logic/map/mapgenerator/MapGenerationRandomness.kt
// Both callers inline getNoise. Preserve the coroutine and the planar fast path.
for (const [caller, ridged, signature] of [
    ['culmm_MapGenerationRandomness_getPerlinNoise$default', 0, 'aa1690ee0979da25d9e789175364d802e621703a32070f639208be84dd2dcf82'],
    ['culmm_MapLandmassGenerator_getRidgedPerlinNoise$default', 1, 'c0b3817aefaaed4b3237c65948bd0ce4da41ca55b0b13a5d062af0748b9c8000']
]) {
    const start = app.indexOf('        if (var$8) {', app.indexOf(caller + ' = ('));
    const stop = app.indexOf('    default: $rt_invalidPointer();', start);
    assert.ok(start > 0 && stop > start && app.split(caller + ' = (').length === 2);
    assert.equal(createHash('sha256').update(app.slice(start, stop).replaceAll('\r\n','\n')).digest('hex'),
        signature, 'Unexpected wrapped map calculation in ' + caller);
    app = app.slice(0,start) +
        '        var$12 = $rt_nullCheck(var$10.$mapSize);\n' +
        '        var$2 = $rt_nullCheck(var$2);\n' +
        '        $rt_nullCheck(var$1);\n' +
        '        return uncivBlood.perlin_wrapped(var$2.$x, var$2.$y, var$3, var$4, var$5, var$6, var$7, ' +
        'var$8, var$8 ? var$12.$width6 : var$12.$radius, ' + ridged + ');\n' + app.slice(stop);
}
app = integrateGameplay(app);
const boot = `
window.bloodGlyphCalls = 0;
const uncivBlood = (() => {
    const api = {};
    const usage = window.bloodUsage;
    for (const [name, data] of Object.entries(${JSON.stringify(modules)})) {
        const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        const exports = new WebAssembly.Instance(new WebAssembly.Module(bin), {env: {battle_pow: Math.pow, perlin_cos: Math.cos, perlin_sin: Math.sin}}).exports;
        exports.__wasm_call_ctors?.();
        const batch = name === "hex" ? (${createHexBatch})(exports) : null;
        for (const [key, raw] of Object.entries(exports))
            if (/^(update_key|glyph|hex|stats|maya|language|research|battle|city|backend|calendar|identifiers|perlin|movement)_/.test(key)) {
                const fn = key === "hex_distance_batch" ? batch : raw;
                if (!usage) { api[key] = fn; continue; }
                const counts = usage[name] ??= {};
                counts[key] = 0;
                api[key] = (...args) => {
                    counts[key]++;
                    return fn(...args);
                };
            }
    }
    // Cache host trigonometry once, preserving TeaVM Number precision.
    const angles = [api.hex_world_angle(0), api.hex_world_angle(1)];
    const [ax, bx] = angles.map(Math.sin);
    const [ay, by] = angles.map(Math.cos);
    api.hex_world_x = (x, y) => api.hex_world_component(x, y, ax, bx);
    api.hex_world_y = (x, y) => api.hex_world_component(x, y, ay, by);
    return Object.freeze(api);
})();
`;
const api = vm.runInNewContext(boot + 'uncivBlood', {window: {}, atob});
for (const [, symbol] of app.matchAll(/uncivBlood\.(\w+)/g)) assert.equal(typeof api[symbol], 'function');
// Exercise the same embedded bridge that ships with the browser build.
vm.runInNewContext(boot + `
    const distances = new Int32Array(2);
    if (uncivBlood.hex_distance_batch(new Int32Array([0,0,1,0, 2,-3,0,0]), distances) !== 2 ||
        distances[0] !== 1 || distances[1] !== 5) throw new Error("Hex batch smoke test failed");
`, {window: {bloodUsage: {}}, atob});
new vm.Script(boot + app);
fs.cpSync(input, output, {recursive: true});
fs.writeFileSync(path.join(output, 'app.js'), boot + app);
console.log(output);

