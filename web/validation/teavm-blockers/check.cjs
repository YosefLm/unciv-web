const path = require('node:path');
const [file, name] = process.argv.slice(2);
const expected = 'PASS:' + name;
const info = console.info;
let seen = false;
console.info = (...args) => {
    if (args.join(' ') === expected) seen = true;
    info(...args);
};
const timer = setTimeout(() => { console.error('Timeout waiting for main'); process.exit(2); }, 10000);
require(path.resolve(file)).main([], error => {
    clearTimeout(timer);
    if (error || !seen) {
        console.error(error || 'Missing marker ' + expected);
        process.exitCode = 1;
    }
});
