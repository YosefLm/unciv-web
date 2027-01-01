// Original: web/validation/quickstart/run.cjs
'use strict';

function changes(before, after) {
    const delta = {};
    for (const [module, counters] of Object.entries(after)) {
        for (const [name, value] of Object.entries(counters)) {
            const prior = before[module]?.[name];
            if (!Number.isSafeInteger(prior) || !Number.isSafeInteger(value) || value < prior)
                throw Error('Invalid counter for ' + module + '.' + name);
            if (value > prior) (delta[module] ??= {})[name] = value - prior;
        }
    }
    return delta;
}

module.exports = {changes};
