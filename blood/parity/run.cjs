// Original: web/validation/quickstart/run.cjs
// Original: web/validation/display-options/run.cjs
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const load = createRequire(path.resolve(__dirname, '../../web/build/validation/blood/runner.cjs'));
const { PNG } = load('pngjs');
const screens = ['01-language', '02-main-menu', '03-world'];

function decode(bytes) {
    const image = PNG.sync.read(bytes);
    if (image.depth !== 8) throw Error('Expected an 8-bit screenshot');
    return image;
}

function compare(reference, candidate) {
    const a = decode(reference), b = decode(candidate);
    if (a.width !== b.width || a.height !== b.height)
        throw Error(`Dimensions ${a.width}x${a.height} vs ${b.width}x${b.height}`);
    let first = -1, count = 0;
    for (let i = 0; i < a.data.length; i++) {
        if (a.data[i] === b.data[i]) continue;
        if (first === -1) first = i;
        count++;
    }
    if (count) {
        const x = Math.floor(first / 4) % a.width, y = Math.floor(first / 4 / a.width);
        throw Error(`${count} differing bytes, first at (${x},${y}) ${'RGBA'[first % 4]}: ${a.data[first]} vs ${b.data[first]}`);
    }
    return createHash('sha256').update(a.data).digest('hex');
}

// The visual cues identify a screen only. Comparison includes every pixel.
function ready(image, screen) {
    const { width, height, data } = image;
    if (width !== 1280 || height !== 720) throw Error('Expected 1280x720 at DPR 1');
    const red = (x, y) => data[4 * (x + y * width)];
    if (screen === '01-language') {
        let flags = 0;
        for (let x = 400; x < 540; x++) {
            const i = 4 * (x + 112 * width);
            if (data[i] > 150 && data[i + 1] < 70 && data[i + 2] < 100) flags++;
        }
        return flags > 25 && red(380, 112) < 100 && red(900, 180) < 100;
    }
    if (screen === '02-main-menu')
        return red(280, 339) > 145 && red(280, 379) > 145 && red(259, 355) > 145
            && red(300, 355) > 145 && red(260, 337) < 100;
    return [27, 38, 49].every(y => red(25, y) > 145 && red(40, y) > 145)
        && red(25, 33) < 100 && red(25, 44) < 100;
}

function requireRuntimeCoverage(usage) {
    for (const key of ['glyph_valid_metrics','glyph_valid_bounds','glyph_clip_warning','glyph_has_header','glyph_valid_dimensions','glyph_valid_payload']) {
        const n = usage?.glyph?.[key];
        if (!Number.isSafeInteger(n) || n <= 0) throw Error('No observed Blood calls for ' + key);
    }
    if (usage.glyph.glyph_has_header !== usage.glyph.glyph_valid_dimensions ||
        usage.glyph.glyph_valid_dimensions !== usage.glyph.glyph_valid_payload ||
        usage.glyph.glyph_valid_bounds !== usage.glyph.glyph_clip_warning ||
        usage.glyph.glyph_clip_warning !== usage.glyph.glyph_left)
        throw Error('Incomplete Blood glyph path');
    for (const key of ['hex_latitude', 'hex_longitude', 'hex_column', 'hex_route_initialized']) {
        const n = usage?.hex?.[key];
        if (!Number.isSafeInteger(n) || n <= 0) throw Error('No observed Blood calls for ' + key);
    }
    const hashCalls = usage?.identifiers?.identifiers_with_hash;
    if (!Number.isSafeInteger(hashCalls) || hashCalls <= 0) throw Error('No observed Blood calls for identifiers_with_hash');
    // Fade, interpolation and gradients are now internal Wasm calls.
    const noiseCalls = usage?.perlin?.perlin_noise3d;
    if (!Number.isSafeInteger(noiseCalls) || noiseCalls <= 0) throw Error('No observed Blood calls for perlin_noise3d');
    for (const name of ['glyph', 'hex', 'stats', 'calendar', 'language', 'research', 'city', 'backend']) {
        if (!Object.values(usage?.[name] ?? {}).some(n => Number.isSafeInteger(n) && n > 0))
            throw Error('No observed Blood calls for ' + name);
    }
}

// Original: core/src/com/unciv/logic/map/pathingmap/PathingMap.kt
// Original: core/src/com/unciv/logic/civilization/managers/UnitManager.kt
// This function is installed inside the same TeaVM closure in both parity builds.
function unitRoute() {
    const game = cu_UncivGame_getGameInfo(cu_UncivGame_Current);
    const player = cul_GameInfo_getCurrentPlayerCiv(game);
    const units = culcm_UnitManager_getCivUnits(culc_Civilization_getUnits(player)).$iterator();
    const xy = tile => {
        const p = culmt_Tile_getPosition(tile);
        return [culm_HexCoord_getX(p), culm_HexCoord_getY(p)];
    };
    while (units.$hasNext()) {
        const unit = units.$next();
        if (!culmm_MapUnit_isMilitary(unit)) continue;
        const from = culmm_MapUnit_getTile(unit);
        culmp_PathingMap_$callClinit();
        const map = culmp_PathingMap$Companion_createUnitPathingMap$default(
            culmp_PathingMap_Companion, unit, 1, 1, 6, null);
        const neighbors = culmt_Tile_getNeighbors(from).$iterator();
        while (neighbors.$hasNext()) {
            const target = neighbors.$next();
            const tiles = culmp_PathingMap_getShortestPath(map, target, 2);
            if (!tiles) continue;
            const route = tiles.$iterator(), steps = [];
            while (route.$hasNext()) steps.push(xy(route.$next()));
            if (!steps.length) continue;
            // Sample the ridged map function on the actual path endpoints. The
            // normal seed uses only regular noise during map generation.
            const ridge = [xy(from), xy(target)].map(([x, y]) =>
                culmm_Perlin_ridgedNoise3d(culmm_Perlin_INSTANCE, x, y, 0.375, 5, 0.7, 1.5, 10));
            // Original: core/src/com/unciv/logic/map/mapgenerator/MapGenerationRandomness.kt
            const wrapped = [];
            for (const rectangular of [false, true]) {
                const tile = {$position2: from.$position2, $tileMap13: {$mapParameters: {
                    $worldWrap: 1, $shape: rectangular ? $rt_s(2357) : null, $mapSize: {$width6: 81, $radius: 33}
                }}};
                const args = [{}, tile, -137.625, 5, 0.7, 1.5, 10, 0, null];
                wrapped.push(culmm_MapGenerationRandomness_getPerlinNoise$default(...args),
                    culmm_MapLandmassGenerator_getRidgedPerlinNoise$default(...args));
            }
            // Original: core/src/com/unciv/logic/map/pathingmap/PrioritizedNode.kt
            const priorities = [1, 8193].map(total =>
                culmp_PrioritizedNode_constructor_impl(0x6007430180f20001n, total).toString(16));
            // Original: core/src/com/unciv/logic/map/pathingmap/RouteNode.kt
            const tileMap = culmt_Tile_getTileMap(target);
            const parentHour = culm_TileMap_getNeighborTileClockPosition(tileMap, target, from);
            if (culm_TileMap_getClockPositionNeighborTile(tileMap, target, parentHour) !== from)
                throw Error('Route parent did not round-trip');
            // Original: core/src/com/unciv/logic/map/TileMap.kt
            // Keep the live matrix read-only. A large synthetic radius forces
            // each fallback to find the same tile through a different seam.
            const [tx, ty] = xy(target);
            for (const rectangular of [false, true]) {
                const probe = {$tileMatrix:tileMap.$tileMatrix, $leftX:tileMap.$leftX, $bottomY:tileMap.$bottomY,
                    $mapParameters: {$worldWrap:1, $shape:rectangular ? $rt_s(2357) : null,
                        $mapSize:{$radius:10000, $width6:24001}}};
                const r = rectangular ? 12000 : 10000;
                for (const shift of [0, r, -r, 2*r]) {
                    const found = culm_TileMap_getIfTileExistsOrNull(probe, tx+shift, ty-shift);
                    if (found !== (shift === 2*r ? null : target)) throw Error('Wrapped tile identity mismatch');
                }
            }
            return {unit: $rt_ustr(culmm_MapUnit_getName(unit)), from: xy(from), to: xy(target), steps, ridge, wrapped, priorities, parentHour};
        }
    }
    throw Error('No reachable neighbor found for active military unit');
}

// Read-only game query after all screenshots. Compare actual waypoints, then
// separately require both Wasm counters to advance during this query.
async function checkUnitRoute(page, dir) {
    const {route, delta, ridgeCalls, wrapCalls, priorityCalls, neighborCalls, lookupCalls} = await page.evaluate(() => {
        const counts = window.bloodUsage?.movement;
        const before = {...counts};
        const beforeHex = {...window.bloodUsage?.hex};
        const beforeNeighbor = window.bloodUsage?.hex?.hex_neighbor_clock ?? 0;
        const beforePriority = window.bloodUsage?.hex?.hex_priority_pack ?? 0;
        const beforeWrap = window.bloodUsage?.perlin?.perlin_wrapped ?? 0;
        const samples = window.bloodUsage?.perlin?.perlin_ridged_noise3d;
        const route = window.parityUnitRoute();
        const delta = ['movement_plus', 'movement_minus'].map(key => counts?.[key] - before[key]);
        const lookupCalls = ['hex_matrix_offset','hex_wrap_x','hex_wrap_y'].map(key =>
            window.bloodUsage?.hex?.[key] - (beforeHex[key] ?? 0));
        return {route, delta, lookupCalls, neighborCalls: window.bloodUsage?.hex?.hex_neighbor_clock - beforeNeighbor, priorityCalls: window.bloodUsage?.hex?.hex_priority_pack - beforePriority, wrapCalls: window.bloodUsage?.perlin?.perlin_wrapped - beforeWrap, ridgeCalls: window.bloodUsage?.perlin?.perlin_ridged_noise3d - samples};
    });
    if (process.env.BLOOD_EXPECT_CALLS === '1' && delta.some(n => !Number.isSafeInteger(n) || n <= 0))
        throw Error('Missing movement calls while finding path: ' + JSON.stringify(delta));
    if (process.env.BLOOD_EXPECT_CALLS === '1' && lookupCalls.some(n => !(n >= 10)))
        throw Error('Missing wrapped lookup calls ' + JSON.stringify(lookupCalls));
    if (![2,4,6,8,10,12].includes(route.parentHour) ||
        (process.env.BLOOD_EXPECT_CALLS === '1' && !(neighborCalls > 0)))
        throw Error('Invalid parent hour or missing Wasm call');
    if (route.priorities.join() !== '6000c30180f20001,7000c30180f20001' ||
        (process.env.BLOOD_EXPECT_CALLS === '1' && !(priorityCalls >= 2)))
        throw Error('Invalid packed priorities or missing Wasm calls');
    if (route.wrapped.length !== 4 || !route.wrapped.every(Number.isFinite) ||
        (process.env.BLOOD_EXPECT_CALLS === '1' && wrapCalls !== 4))
        throw Error('Invalid wrapped noise samples or missing Wasm calls');
    if (route.ridge.length !== 2 || !route.ridge.every(Number.isFinite) ||
        (process.env.BLOOD_EXPECT_CALLS === '1' && ridgeCalls !== 2))
        throw Error('Invalid ridged noise samples or missing Wasm calls');
    const valid = point => point.length === 2 && point.every(Number.isSafeInteger);
    if (!route.unit || ![route.from, route.to, ...route.steps].every(valid) ||
        route.from.join() === route.to.join() || route.steps.at(-1).join() !== route.to.join())
        throw Error('Invalid unit path: ' + JSON.stringify(route));
    fs.writeFileSync(path.join(dir, 'unit-route.json'), JSON.stringify(route));
    console.log('Unit path', JSON.stringify(route), 'movement calls', delta.every(Number.isSafeInteger) ? delta : 'baseline');
}


async function capture(url, dir, last) {
    const { chromium } = load('playwright');
    const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH || (fs.existsSync(chrome) ? chrome : undefined),
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl',
            '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb',
            '--font-render-hinting=none', '--disable-font-subpixel-positioning', '--disable-lcd-text']
    });
    try {
        console.log('Browser', browser.version());
        fs.mkdirSync(path.dirname(dir), {recursive: true});
        fs.mkdirSync(dir); // Never mix a failed run with existing captures.
        const page = await browser.newPage({
            viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
            locale: 'en-US', timezoneId: 'UTC', reducedMotion: 'reduce'
        });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => {
            if (message.type() === 'error' && !message.text().startsWith('SLF4J(W)'))
                errors.push(message.text());
        });

        // Original: core/src/com/unciv/logic/GameInfo.kt
        // Original: core/src/com/unciv/logic/GameStarter.kt
        // Original: core/src/com/unciv/logic/map/MapParameters.kt
        // TeaVM inlines randomGameId. Supply identical game and map inputs to both builds
        // in this browser context only. Leave the clock, crypto and renderer untouched.
        await page.route('**/app.js', async route => {
            const response = await route.fetch();
            let source = await response.text();
            function fixture(pattern, expected, replacement) {
                const count = [...source.matchAll(pattern)].length;
                if (count !== expected) throw Error('Unexpected fixture sites for ' + pattern + ': ' + count);
                source = source.replace(pattern, () => replacement);
            }
            fixture(/\$this\.\$gameId0 = var\$2;(?=\s*\$this\.\$checksum0 = )/g, 1,
                '$this.$gameId0 = $rt_str("a1120f23-f36f-47a3-b4e2-fdb29fc3baa6"); window.parityGameIds++;');
            fixture(/\$this\.\$seed = jl_System_currentTimeMillis\(\);/g, 2,
                '$this.$seed = 1736942400000n; window.paritySeedReads++;');
            // Original: core/src/com/unciv/ui/popups/options/DisplayTab.kt
            // Original: core/src/com/unciv/ui/components/fonts/NativeBitmapFontData.kt
            // DisplayTab measures its offscreen FPS label while laying out the tab.
            // Different digits change the order of glyph packing and mipmap sampling
            // later in LanguageTab. Control only the reported telemetry in this label.
            // No clocks, frame scheduling, text rendering or screenshots are modified.
            if (process.env.BLOOD_OPTIONS === '1') {
                const label = /cuupo_DisplayTab_lateInitialize\$fpsText = [^}]+\}[\s\S]*?\n\},/g;
                const matches = source.match(label);
                if (matches?.length !== 1) throw Error('Unexpected DisplayTab FPS label count');
                const read = 'cgxgtbw_WebGraphics_getFramesPerSecond($rt_nullCheck(cbg_Gdx_graphics))';
                const parts = matches[0].split(read);
                if (parts.length !== 2) throw Error('Unexpected DisplayTab FPS telemetry source');
                fixture(label, 1, parts.join('(++window.parityFpsReads, 60)'));
            }
            if (process.env.BLOOD_WORLD === '1' && last === '03-world')
                fixture(/\$rt_exports\.main = \$rt_export_main;/g, 1,
                    '$rt_exports.main = $rt_export_main; window.parityUnitRoute = ' + unitRoute.toString() + ';');
            await route.fulfill({response, body: source});
        });
        await page.addInitScript(() => {
            window.paritySeedReads = 0;
            window.parityGameIds = 0;
            window.parityFpsReads = 0;
            let state = 12345;
            Math.random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
        });
        if (process.env.BLOOD_EXPECT_CALLS === '1')
            await page.addInitScript(() => { window.bloodUsage = {}; });
        await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 120000});
        for (const name of screens) {
            const deadline = Date.now() + 120000;
            let previous, stable = 0;
            let worldSettled = false;
            while (true) {
                const bytes = await page.screenshot({timeout: 120000});
                if (process.env.BLOOD_DIAGNOSTICS) fs.writeFileSync(path.join(dir, 'latest.png'), bytes);
                const image = decode(bytes);
                if (errors.length || Date.now() > deadline) {
                    fs.writeFileSync(path.join(dir, 'failed-' + name + '.png'), bytes);
                    throw Error(errors.join('\n') || 'No stable image for ' + name);
                }
                if (ready(image, name)) {
                    // Original: core/src/com/unciv/ui/screens/worldscreen/worldmap/WorldMapHolder.kt
                    // setCenterPosition blinks the selected tile for three 600 ms cycles.
                    // Wait past the animation, then sample off-cycle so low frame rates
                    // cannot alias a blinking highlight into a supposedly stable frame.
                    if (name === '03-world' && !worldSettled) {
                        await page.waitForTimeout(4500);
                        worldSettled = true;
                        continue;
                    }
                    stable = previous?.equals(image.data) ? stable + 1 : 1;
                    previous = image.data;
                    if (stable >= 3) {
                        const [calls, seeds, ids] = await page.evaluate(() =>
                            [window.bloodGlyphCalls, window.paritySeedReads, window.parityGameIds]);
                        if (name === '03-world' && !(seeds > 0 && ids > 0))
                            throw Error('World was captured without both fixture inputs');
                        if (process.env.BLOOD_EXPECT_CALLS === '1') {
                            if (!Number.isSafeInteger(calls) || calls <= 0)
                                throw Error('No Blood glyph calls recorded on ' + name);
                            console.log('Cumulative Blood glyph calls:', calls);
                        } else if (calls !== undefined) {
                            throw Error('Reference must be unmodified. Use BLOOD_EXPECT_CALLS=1 for the candidate.');
                        }
                        fs.writeFileSync(path.join(dir, name + '.png'), bytes);
                        console.log('Captured', name, 'map seeds', seeds, 'game IDs', ids);
                        break;
                    }
                } else stable = 0;
                await page.waitForTimeout(name === '03-world' ? 431 : 600);
            }
            if (name === '03-world' && process.env.BLOOD_WORLD === '1') {
                await require('./world.cjs').capture(page, dir);
                // Keep actual screen traffic separate from the synthetic route probes.
                if (process.env.BLOOD_EXPECT_CALLS === '1') {
                    const observed = await page.evaluate(() => window.bloodUsage);
                    fs.writeFileSync(path.join(dir, 'screen-usage.json'), JSON.stringify(observed, null, 2));
                }
                await checkUnitRoute(page, dir);
                if (errors.length) throw Error(errors.join('\n'));
            }
            if (name === last) break;
            if (name === '02-main-menu' && process.env.BLOOD_OPTIONS === '1')
                await require('./options.cjs').captureOptions(page, dir);
            if (name === '01-language') {
                await page.mouse.click(640, 112);
                await page.waitForTimeout(500);
                await page.mouse.click(1180, 665);
            } else await page.mouse.click(385, 236);
        }
        if (process.env.BLOOD_EXPECT_CALLS === '1') {
            const usage = await page.evaluate(() => window.bloodUsage);
            if (!usage?.glyph?.glyph_left) throw Error('Missing Blood export measurements');
            if (process.env.BLOOD_WORLD === '1' && last === '03-world') requireRuntimeCoverage(usage);
            fs.writeFileSync(path.join(dir, 'blood-usage.json'), JSON.stringify(usage, null, 2));
            for (const [name, counts] of Object.entries(usage))
                console.log('Blood calls', name, Object.values(counts).reduce((a, b) => a + b, 0));
        }
    } finally {
        await browser.close();
    }
}

async function main([mode, left, right, last = screens.at(-1), ...extra]) {
    if (!left || !right || extra.length || !screens.includes(last) || !['capture', 'compare'].includes(mode))
        throw Error('Expected capture URL NEW_DIR [LAST_SCREEN] or compare REFERENCE_DIR CANDIDATE_DIR [LAST_SCREEN]');
    if (mode === 'capture') return capture(left, right, last);
    if (fs.realpathSync(left) === fs.realpathSync(right)) throw Error('Use two different capture directories');
    for (const name of screens) {
        const read = dir => fs.readFileSync(path.join(dir, name + '.png'));
        try {
            const a = read(left), b = read(right);
            if (!ready(decode(a), name)) throw Error('Unexpected reference screen');
            console.log(name, compare(a, b));
        } catch (error) {
            console.error(name, error.message);
            process.exitCode = 1;
        }
        if (name === last) break;
    }
    if (process.env.BLOOD_OPTIONS === '1' && last === '03-world')
        require('./options.cjs').compareOptions(left, right);
    if (process.env.BLOOD_WORLD === '1' && last === '03-world') {
        require('./world.cjs').verify(left, right);
        const route = dir => fs.readFileSync(path.join(dir, 'unit-route.json'));
        if (!route(left).equals(route(right))) throw Error('Unit paths differ');
    }
}

module.exports = {compare, PNG, requireRuntimeCoverage};

if (require.main === module) main(process.argv.slice(2)).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
