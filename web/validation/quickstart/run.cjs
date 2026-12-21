const fs = require('node:fs');
const path = require('node:path');

function loadPlaywright() {
    if (process.env.PLAYWRIGHT_MODULE) return require(process.env.PLAYWRIGHT_MODULE);
    try { return require('playwright'); }
    catch (_) { return require(path.resolve(__dirname, '../../build/validation/headless-browser/node_modules/playwright')); }
}

async function main() {
    const { chromium } = loadPlaywright();
    const output = path.resolve(process.env.UNCIV_QUICKSTART_ARTIFACTS || path.resolve(__dirname, '../../build/validation/quickstart'));
    fs.mkdirSync(output, { recursive: true });
    const options = { headless: true,
        args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
    if (process.env.CHROME_PATH) options.executablePath = process.env.CHROME_PATH;
    else if (process.platform === 'win32' && fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe'))
        options.executablePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(options);
    const errors = [];
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        page.on('pageerror', error => errors.push(error.stack || error.message));
        page.on('console', message => {
            if (message.type() === 'error' && !message.text().startsWith('SLF4J(W)')) errors.push(message.text());
        });
        // Scene2D draws the entire UI in WebGL. Check the composited image, since
        // reading the canvas between animation frames can return an empty buffer.
        const waitForScreen = async (screen) => {
            const file = path.join(output, screen + '.png');
            const deadline = Date.now() + 90000;
            while (Date.now() < deadline) {
                if (errors.length) throw new Error(errors.join('\n'));
                const png = await page.screenshot({ path: file });
                const visible = await page.evaluate(async ({ screen, data }) => {
                    const image = new Image();
                    image.src = 'data:image/png;base64,' + data;
                    await image.decode();
                    const ctx = new OffscreenCanvas(1280, 720).getContext('2d');
                    ctx.drawImage(image, 0, 0);
                    const light = (x, y) => ctx.getImageData(x, y, 1, 1).data[0] > 145;
                    const dark = (x, y) => ctx.getImageData(x, y, 1, 1).data[0] < 100;
                    if (screen === '01-language') {
                        // The flag shifts horizontally with the widest language label.
                        const strip = ctx.getImageData(400, 112, 140, 1).data;
                        let red = 0;
                        for (let i = 0; i < strip.length; i += 4) {
                            if (strip[i] > 150 && strip[i + 1] < 70 && strip[i + 2] < 100) red++;
                        }
                        return red > 25 && dark(380, 112) && dark(900, 180);
                    }
                    if (screen === '02-main-menu') {
                        // White plus on Start new game, below Quickstart.
                        return light(280, 339) && light(280, 379) && light(259, 355)
                            && light(300, 355) && dark(260, 337);
                    }
                    // Three horizontal menu strokes on the world screen, even under the tutorial.
                    return [27, 38, 49].every(y => light(25, y) && light(40, y))
                        && dark(25, 33) && dark(25, 44);
                }, { screen, data: png.toString('base64') });
                if (visible && !errors.length) return;
                await page.waitForTimeout(800);
            }
            throw new Error('Timed out waiting for ' + screen + '. Inspect ' + file);
        };
        await page.goto(process.env.UNCIV_PREVIEW_URL || 'http://127.0.0.1:18082/',
            { waitUntil: 'domcontentloaded', timeout: 120000 });
        await waitForScreen('01-language');
        await page.mouse.click(640, 112);
        await page.waitForTimeout(500);
        await page.mouse.click(1180, 665);
        await waitForScreen('02-main-menu');
        await page.mouse.click(385, 236);
        await waitForScreen('03-world');
        console.log(JSON.stringify({ result: 'Quickstart reached world screen', artifacts: output }));
    } finally {
        await browser.close();
    }
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
