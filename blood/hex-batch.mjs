// Original: core/src/com/unciv/logic/map/HexMath.kt
// Self-contained because stage.mjs embeds this factory in the browser bootstrap.
export function createHexBatch(wasm) {
    let ptr = 0, capacity = 0;
    function dispose() {
        if (ptr) wasm.blood_free(ptr, capacity * 20);
        ptr = capacity = 0;
    }
    function batch(input, output) {
        if (!(input instanceof Int32Array) || !(output instanceof Int32Array))
            throw new TypeError('Expected two Int32Arrays');
        const rows = input.length / 4;
        if (!Number.isInteger(rows) || output.length < rows || rows > 0x7fffffff / 20)
            throw new RangeError('Expected four coordinates and one output per row');
        if (!rows) return 0;
        if (input.buffer === wasm.memory.buffer || output.buffer === wasm.memory.buffer)
            throw new TypeError('Use host buffers independent of WASM memory');
        if (rows > capacity) {
            dispose();
            ptr = wasm.blood_alloc(rows * 20, 16) >>> 0;
            if (!ptr) throw new RangeError('Hex scratch allocation failed');
            capacity = rows;
        }
        const result = ptr + rows * 16;
        new Int32Array(wasm.memory.buffer, ptr, input.length).set(input);
        const written = wasm.hex_distance_batch(ptr, input.length, result, rows);
        if (written !== rows) throw new Error('Unexpected hex batch result length ' + written);
        // The call may grow memory and detach the previous view.
        output.set(new Int32Array(wasm.memory.buffer, result, rows));
        return written;
    }
    batch.dispose = dispose;
    return batch;
}
