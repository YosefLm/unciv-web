import { compareAbi, inspectModule } from '@viktosou/bloodkit';
import { deepStrictEqual, ok } from 'node:assert/strict';

const byName = (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

export function inspect(name, bytes, limit, expected) {
    ok(bytes.length <= limit, name + ' exceeds budget: ' + bytes.length + ' > ' + limit);
    const { imports, exports, moduleExports } = inspectModule(bytes);
    const other = moduleExports.filter(e => e.kind !== 'function');
    deepStrictEqual(other, [{ name: 'memory', kind: 'memory' }], name + ' memory export');
    const contract = { imports: imports.sort(byName), exports: exports.sort(byName) };
    if (expected) {
        const diff = compareAbi(expected, contract);
        ok(diff.compatible, name + ' ABI drift: ' + JSON.stringify(diff));
        // Also flag compatible changes such as new exports or removed imports.
        deepStrictEqual(contract, expected);
    }
    return contract;
}
