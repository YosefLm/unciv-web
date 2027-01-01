// Original: core/src/com/unciv/models/translations/CompletionPercentage.kt
// Original: core/src/com/unciv/ui/screens/LanguagePickerScreen.kt
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspect } from '../tools/blood-abi/inspect.mjs';

const baseline = JSON.parse(readFileSync(new URL('../tools/blood-abi/baseline.json', import.meta.url)));
async function load(name) {
    const bytes = readFileSync(new URL('../web/build/' + name, import.meta.url));
    inspect('language', bytes, 3072, baseline.language);
    const { instance } = await WebAssembly.instantiate(bytes);
    instance.exports.__wasm_call_ctors?.();
    return instance.exports;
}
const previous = await load('blood/language.wasm');
const current = await load('language-native.wasm');
for (let i = -1; i <= 1001; i++) {
    assert.equal(current.language_fraction(i), previous.language_fraction(i));
    assert.equal(current.language_fraction(i), Number(i >= 990 && i < 1000));
}
for (const width of [0, 60, 320, 800.25, 1280, 1920, 3840, 7680]) {
    assert.equal(current.language_width(width), previous.language_width(width));
    assert.equal(current.language_width(width), width - 60);
}
console.log('Language ABI, 1003 percentage inputs and 8 viewport widths passed.');
