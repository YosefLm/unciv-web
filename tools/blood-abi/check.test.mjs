import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { throws } from 'node:assert/strict';
import { inspect } from './inspect.mjs';

const bytes = readFileSync(new URL('../../web/build/blood/battle.wasm', import.meta.url));
const { battle } = JSON.parse(readFileSync(new URL('baseline.json', import.meta.url), 'utf8'));

test('reject unexpected host imports', () => {
    throws(() => inspect('battle', bytes, bytes.length, { ...battle, imports: [] }), /ABI drift.*battle_pow/);
});

test('reject changed argument types', () => {
    const old = structuredClone(battle);
    old.exports.find(e => e.name.startsWith('battle_')).params.push('f64');
    throws(() => inspect('battle', bytes, bytes.length, old), /ABI drift.*changed.*battle_/);
});

test('reject excess module size', () => {
    throws(() => inspect('battle', bytes, bytes.length - 1, battle), /exceeds budget/);
});
