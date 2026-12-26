// Original: web/validation/display-options/run.cjs
// Original: core/src/com/unciv/ui/popups/options/OptionsPopup.kt
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {compare, PNG} = require('./run.cjs');
const steps = [
    ['options-gameplay', 870, 540],
    ['options-display', 430, 80],
    ['options-automation', 790, 80],
    ['options-language', 925, 80],
];

async function captureOptions(page, dir) {
    const seen = [PNG.sync.read(fs.readFileSync(path.join(dir, '02-main-menu.png'))).data];
    for (const [name, x, y] of steps) {
        await page.mouse.click(x, y);
        await page.mouse.move(15, 15);
        await page.waitForTimeout(900);
        const deadline = Date.now() + 30000;
        let last, count = 0;
        for (;;) {
            const bytes = await page.screenshot();
            const pixels = PNG.sync.read(bytes).data;
            count = last?.equals(pixels) ? count + 1 : 1;
            if (count >= 3 && !seen.some(prev => prev.equals(pixels))) {
                if (name === 'options-display') {
                    const reads = await page.evaluate(() => window.parityFpsReads);
                    if (!(reads > 0)) throw Error('No DisplayTab FPS telemetry reads');
                    console.log('DisplayTab FPS telemetry reads:', reads);
                }
                fs.writeFileSync(path.join(dir, name + '.png'), bytes);
                seen.push(pixels);
                console.log('Captured', name);
                break;
            }
            if (Date.now() > deadline) throw Error('Missing distinct stable screen ' + name);
            last = pixels;
            await page.waitForTimeout(400);
        }
    }
    await page.mouse.click(15, 15);
    await page.waitForTimeout(1200);
}

function compareOptions(reference, port) {
    for (const [name] of steps) {
        const read = dir => fs.readFileSync(path.join(dir, name + '.png'));
        console.log(name, compare(read(reference), read(port)));
    }
}
module.exports = {captureOptions, compareOptions};
if (require.main === module) compareOptions(...process.argv.slice(2));
