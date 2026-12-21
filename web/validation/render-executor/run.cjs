const variant = process.argv[2];
if (!['stock', 'fork'].includes(variant)) throw new Error('Expected stock or fork');
const app = require('../../build/render-executor/' + variant + '/probe.js');
const info = console.info;
let passed = false;
console.info = (...args) => {
    if (args.join(' ') === 'render-executor=ok') passed = true;
    info(...args);
};
const timer = setTimeout(() => {
    console.error('Render task timed out');
    process.exit(1);
}, 6000);
app.main([], error => {
    clearTimeout(timer);
    if (error || !passed) {
        console.error(error || 'Missing success marker');
        process.exitCode = 1;
    }
});
