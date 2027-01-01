// Original: core/src/com/unciv/ui/screens/worldscreen/WorldScreen.kt
// Original: core/src/com/unciv/ui/screens/overviewscreen/EmpireOverviewScreen.kt
// Original: web/validation/quickstart/run.cjs
// Original: core/src/com/unciv/ui/screens/basescreen/TutorialController.kt
// Original: core/src/com/unciv/ui/screens/worldscreen/AlertPopup.kt
// Original: core/src/com/unciv/ui/screens/overviewscreen/StatsOverviewTab.kt
// Original: core/src/com/unciv/ui/screens/overviewscreen/UnitOverviewTab.kt
// Original: core/src/com/unciv/ui/screens/cityscreen/CityScreen.kt
// Original: core/src/com/unciv/ui/screens/pickerscreens/TechPickerScreen.kt
// Original: core/src/com/unciv/logic/map/mapunit/actions/UnitActions.kt
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {PNG, compare} = require('./run.cjs');

const {changes} = require('./action-usage.cjs');

const route = [
    ['04-tutorial', 640, 430],
    ['05-leader', 640, 408],
    ['06-map', 640, 620],
    ['07-overview', 1200, 40],
    ['08-overview-stats', 167, 42],
    ['09-overview-units', 420, 42],
    ['10-map-return', 1236, 46],
    ['10-warrior-route', 566, 396],
    ['11-settler', 640, 385],
    ['12-capital', 65, 400],
    ['13-tech-tree', 130, 143],
    ['14-capital-return', 50, 660],
    ['15-construction', 1090, 135],
];

// Screen identity cues only. Byte comparison still covers the entire viewport.
// Test the darkened menu and popup bounds, clear map, then overview tab highlights.
function ready(name, frame) {
    const red = (x, y) => frame.data[4 * (x + y * frame.width)];
    const menu = red(25, 27);
    const stats = red(162, 61);
    const units = red(409, 61);
    switch (name) {
        case '04-tutorial': return menu > 150 && menu < 225 && red(640, 240) > 40 && red(640, 580) > 40;
        case '05-leader': return menu > 150 && menu < 225 && red(640, 240) < 20 && red(640, 580) < 20;
        case '06-map': return menu > 240 && red(15, 95) < 10 && red(640, 580) < 10;
        case '07-overview': return menu < 50 && stats > 40 && units > 40;
        case '08-overview-stats': return menu < 50 && stats < 10 && units > 40;
        case '09-overview-units': return menu < 50 && stats > 40 && units < 10 && red(220, 243) > 40;
        case '10-map-return': return menu > 240 && red(154, 412) < 10 && red(80, 125) < 5;
        case '10-warrior-route': return menu > 240 && red(80, 125) < 5 && red(567, 322) > 245 && red(567, 340) < 30;
        case '11-settler': return menu > 240 && red(154, 412) > 40 && red(80, 125) < 5;
        case '12-capital':
        case '14-capital-return': return menu > 240 && red(80, 125) > 5 && red(650, 355) > 200;
        case '13-tech-tree': return menu < 15 && red(200, 235) > 235 && red(40, 660) > 40;
        case '15-construction': return red(40, 660) < 10 && red(1250, 35) > 40 && red(75, 390) < 30;
        default: throw Error('No cue for ' + name);
    }
}

async function capture(page, dir) {
    let prior = PNG.sync.read(fs.readFileSync(path.join(dir, '03-world.png'))).data;
    const measured = process.env.BLOOD_EXPECT_CALLS === '1';
    const actions = {};
    for (const [name, x, y] of route) {
        const before = measured && await page.evaluate(() => window.bloodUsage);
        await page.mouse.click(x, y);
        await page.mouse.move(1000, 660);
        await page.waitForTimeout(1200);
        let last, stable = 0;
        for (let attempt = 0; attempt < 30; ++attempt) {
            const bytes = await page.screenshot();
            const frame = PNG.sync.read(bytes);
            if (frame.width !== 1280 || frame.height !== 720) throw Error('Invalid viewport');
            stable = last?.equals(frame.data) ? stable + 1 : 1;
            last = frame.data;
            if (stable >= 3 && !prior.equals(last) && ready(name, frame)) {
                fs.writeFileSync(path.join(dir, name + '.png'), bytes);
                console.log('Captured', name);
                if (measured) {
                    const after = await page.evaluate(() => window.bloodUsage);
                    actions[name] = changes(before, after);
                }
                prior = last;
                break;
            }
            if (attempt === 29) {
                fs.writeFileSync(path.join(dir, 'failed-' + name + '.png'), bytes);
                throw Error('No stable transition to ' + name);
            }
            await page.waitForTimeout(500);
        }
    }
    if (measured)
        fs.writeFileSync(path.join(dir, 'action-usage.json'), JSON.stringify(actions, null, 2));
}

function verify(left, right) {
    for (const [name] of route) {
        const read = dir => fs.readFileSync(path.join(dir, name + '.png'));
        const original = read(left);
        if (!ready(name, PNG.sync.read(original))) throw Error('Unexpected screen ' + name);
        console.log(name, compare(original, read(right)));
    }
}
module.exports = {capture, verify};


