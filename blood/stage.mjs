// Original: web/build.gradle.kts
// Original: web/src/main/kotlin/com/unciv/app/web/WebFontRasterizer.kt
// Original: core/src/com/unciv/logic/map/HexMath.kt
// Original: core/src/com/unciv/ui/components/MayaCalendar.kt
import { integrateGameplay } from './gameplay.mjs';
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
for (const name of ['glyph', 'hex', 'stats', 'calendar', 'language', 'research', 'battle', 'city', 'backend', 'identifiers', 'perlin', 'movement']) {
    const bytes = fs.readFileSync(path.join(build, 'blood', name + '.wasm'));
    modules[name] = bytes.toString('base64');
}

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
// Match the complete generated method so an upstream semantic change fails staging.
const gradientBody = "culmm_Perlin_grad3 = ($this, $hash, $x, $y, $z) => {\n    let $h, var$6, var$7, var$8;\n    $h = $hash & 15;\n    var$6 = ($rt_nullCheck(culmm_Perlin_grad30)).data;\n    $h = $rt_checkBounds($h, var$6);\n    var$7 = ($rt_nullCheck(var$6[$h])).data;\n    var$8 = $x * var$7[$rt_checkUpperBound(0, var$7)];\n    $h = $rt_checkUpperBound($h, var$6);\n    var$7 = ($rt_nullCheck(var$6[$h])).data;\n    $x = var$8 + $y * var$7[$rt_checkUpperBound(1, var$7)];\n    var$6 = ($rt_nullCheck(var$6[$rt_checkUpperBound($h, var$6)])).data;\n    return $x + $z * var$6[$rt_checkUpperBound(2, var$6)];\n},";
assert.equal(app.split(gradientBody).length, 2, 'Unexpected Perlin gradient implementation');
app = app.replace(gradientBody, () =>
    'culmm_Perlin_grad3 = ($this, hash, x, y, z) => uncivBlood.perlin_grad3(hash, x, y, z),');
replaceOne(/culmm_Perlin_fade = \(\$this, \$t\) => \{\s+return \$t \* \$t \* \$t \* \(\$t \* \(\$t \* 6\.0 - 15\.0\) \+ 10\.0\);\s+\},/g,
    () => 'culmm_Perlin_fade = (_, t) => uncivBlood.perlin_fade(t),');
replaceOne(/culmm_Perlin_lerp = \(\$this, \$t, \$a, \$b\) => \{\s+return \$a \+ \$t \* \(\$b - \$a\);\s+\},/g,
    () => 'culmm_Perlin_lerp = (_, t, a, b) => uncivBlood.perlin_lerp(t, a, b),');
// Original: core/src/com/unciv/logic/map/pathingmap/FixedPointMovement.kt
replaceOne(/culmp_FixedPointMovement_plus_MKOfCEU = \(\$arg0, \$other\) => \{\s+return \$arg0 \+ \$other \| 0;\s+\},/g,
    () => 'culmp_FixedPointMovement_plus_MKOfCEU = uncivBlood.movement_plus,');
replaceOne(/culmp_FixedPointMovement_minus_MKOfCEU = \(\$arg0, \$other\) => \{\s+return \$arg0 - \$other \| 0;\s+\},/g,
    () => 'culmp_FixedPointMovement_minus_MKOfCEU = uncivBlood.movement_minus,');
app = integrateGameplay(app);
const boot = `
window.bloodGlyphCalls = 0;
const uncivBlood = (() => {
    const api = {};
    const usage = window.bloodUsage;
    for (const [name, data] of Object.entries(${JSON.stringify(modules)})) {
        const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        const exports = new WebAssembly.Instance(new WebAssembly.Module(bin), {env: {battle_pow: Math.pow}}).exports;
        exports.__wasm_call_ctors?.();
        for (const [key, fn] of Object.entries(exports))
            if (/^(glyph|hex|stats|maya|language|research|battle|city|backend|calendar|identifiers|perlin|movement)_/.test(key)) {
                if (!usage) { api[key] = fn; continue; }
                const counts = usage[name] ??= {};
                counts[key] = 0;
                api[key] = (...args) => {
                    counts[key]++;
                    return fn(...args);
                };
            }
    }
    return Object.freeze(api);
})();
`;
const api = vm.runInNewContext(boot + 'uncivBlood', {window: {}, atob});
for (const [, symbol] of app.matchAll(/uncivBlood\.(\w+)/g)) assert.equal(typeof api[symbol], 'function');
new vm.Script(boot + app);
fs.cpSync(input, output, {recursive: true});
fs.writeFileSync(path.join(output, 'app.js'), boot + app);
console.log(output);
