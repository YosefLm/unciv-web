// Original: core/src/com/unciv/logic/map/HexMath.kt
// Original: core/src/com/unciv/logic/map/MapSize.kt
// Build hex.wasm first, then run: node blood/hex-bench.mjs
// Append --browser to measure the staged bootstrap in headless Edge.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { createHexBatch } from './hex-batch.mjs';

const warmups = 4, samples = 16;

// Keep this function self-contained so both runtimes execute exactly the same workload.
function measure({ radius, warmups, samples }, api = uncivBlood) {
    const distance = api.hex_distance, batch = api.hex_distance_batch;
    function check(actual, expected) {
        if (actual !== expected) throw new Error('Radius ' + radius + ': expected ' + expected + ', got ' + actual);
    }
    function checkOutput() {
        for (let i = 0; i < n; i++) check(output[i], expected[i]);
    }
    function median(values) {
        const sorted = [...values].sort((a, b) => a - b);
        const mid = sorted.length >> 1;
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
    // Scan an entire axial hexagon from a fixed, off-centre tile.
    const tiles = [];
    for (let x = -radius; x <= radius; x++) {
        for (let y = -radius; y <= radius; y++) {
            if (Math.abs(x - y) <= radius) tiles.push({ x, y });
        }
    }
    const n = tiles.length, ox = Math.ceil(radius / 3), oy = -Math.floor(radius / 3);
    check(n, api.hex_count(radius));
    const expected = Int32Array.from(tiles, ({ x, y }) =>
        Math.max(Math.abs(x - ox), Math.abs(y - oy), Math.abs((x - ox) - (y - oy))));
    const input = new Int32Array(4 * n), output = new Int32Array(n);
    function pack() {
        for (let i = 0; i < n; i++) {
            input[4*i] = tiles[i].x;
            input[4*i+1] = tiles[i].y;
            input[4*i+2] = ox;
            input[4*i+3] = oy;
        }
    }
    pack();
    // Both paths reuse caller-owned arrays. Batch timings include both WASM copies.
    const runs = [
        function objectScalar() {
            for (let i = 0; i < n; i++) output[i] = distance(tiles[i].x, tiles[i].y, ox, oy);
            return n;
        },
        function objectBatch() { pack(); return batch(input, output); },
        function packedScalar() {
            for (let i = 0; i < n; i++) {
                const j = 4 * i;
                output[i] = distance(input[j], input[j+1], input[j+2], input[j+3]);
            }
            return n;
        },
        function packedBatch() { return batch(input, output); },
    ];
    const rounds = Math.ceil(300_000 / n);
    const timings = runs.map(() => []);
    for (let pass = 0; pass < warmups + samples; pass++) {
        // Rotate the first timed case to distribute order and CPU warmup effects.
        for (let step = 0; step < runs.length; step++) {
            const k = (step + pass) % runs.length, run = runs[k];
            output.fill(-1);
            check(run(), n);
            checkOutput();
            let checksum = 0, reference = 0;
            for (let i = 0; i < rounds; i++) reference += n + expected[i % n];
            const start = performance.now();
            for (let i = 0; i < rounds; i++) checksum += run() + output[i % n];
            const ns = (performance.now() - start) * 1e6 / (rounds * n);
            check(checksum, reference);
            checkOutput();
            if (pass >= warmups) timings[k].push(ns);
        }
    }
    const [scalar, withPack, packedScalar, packedBatch] = timings.map(median);
    return {
        radius, tiles: n, objectScalar: scalar.toFixed(2), objectBatch: withPack.toFixed(2),
        objectSpeedup: (scalar / withPack).toFixed(2) + 'x',
        packedScalar: packedScalar.toFixed(2), packedBatch: packedBatch.toFixed(2),
        packedSpeedup: (packedScalar / packedBatch).toFixed(2) + 'x',
    };
}

const cases = [1, 3, 10, 20, 40].map(radius => ({ radius, warmups, samples }));
function nodeRun() {
    const bytes = readFileSync(new URL('../web/build/blood/hex.wasm', import.meta.url));
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes));
    exports.__wasm_call_ctors?.();
    const batch = createHexBatch(exports);
    try {
        const api = { hex_count: exports.hex_count, hex_distance: exports.hex_distance, hex_distance_batch: batch };
        return cases.map(options => measure(options, api));
    } finally {
        batch.dispose();
    }
}

async function browserRun() {
    const load = createRequire(new URL('../web/build/validation/blood/runner.cjs', import.meta.url));
    const { chromium } = load('playwright');
    const app = readFileSync(new URL('../web/build/blood/site/app.js', import.meta.url), 'utf8');
    const boot = app.match(/^[\s\S]*?return Object\.freeze\(api\);\s*\}\)\(\);/);
    if (!boot) throw new Error('Missing Blood bootstrap in staged app.js');
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        console.log('Headless Edge', browser.version());
        const page = await browser.newPage();
        await page.addScriptTag({ content: boot[0] });
        const rows = [];
        for (const options of cases) rows.push(await page.evaluate(measure, options));
        await page.evaluate(() => uncivBlood.hex_distance_batch.dispose());
        return rows;
    } finally {
        await browser.close();
    }
}

console.log(process.version, process.platform, process.arch, cpus()[0].model);
console.log('Median ns/tile, %d warmups and %d samples. Speedup = scalar / batch.', warmups, samples);
console.table(process.argv.includes('--browser') ? await browserRun() : nodeRun());
