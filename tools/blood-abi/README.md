# Unciv Blood ABI checks

Build the WebAssembly modules with `blood/build.sh` first. From this directory, use Node 20 or later.

```sh
npm ci --ignore-scripts
npm run check
npm test
```

The check reads the production modules in `web/build/blood` without executing them. It checks the exact function signatures and host imports in `baseline.json`, the memory export, per-module raw byte limits and the generated declarations. The limits in `check.mjs` leave room for small compiler changes. When adding a production module to `blood/stage.mjs`, give it a limit as well.

For an intentional ABI change, run `npm run update` and review the diff in both generated files. This replaces all signatures and host imports with those in the current build. Review any new imports against the host functions in `blood/stage.mjs`. The update leaves size limits unchanged.

`BloodExports` describes the raw application functions across modules. `UncivBlood` describes the staged JavaScript API, including the typed-array wrapper for bulk hex distances. Battle and Perlin use the existing host math bindings. BloodKit runs only during validation and declaration generation.
