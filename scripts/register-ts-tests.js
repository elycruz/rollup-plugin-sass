/**
 * @script register-ts-tests.js
 * @description Lets ava (v8+) run our typescript tests via `ts-node`, see "ava.require" in 'package.json'.
 *
 *  Ava loads test files using native `import()`, which bypasses the `require()` hooks that `ts-node`, and `nyc`,
 *  rely on.  Here we resolve imported '*.test.ts' files to a small module that loads the actual file with `require()`.
 */
const { registerHooks } = require('module');
const { fileURLToPath } = require('url');

require('ts-node/register');

registerHooks({
  resolve(specifier, context, nextResolve) {
    const isImportedTest =
      specifier.startsWith('file:') &&
      specifier.endsWith('.test.ts') &&
      context.conditions.includes('import');

    if (!isImportedTest) return nextResolve(specifier, context);

    const filePath = JSON.stringify(fileURLToPath(specifier));
    const source = `import { createRequire } from 'node:module';
createRequire(${filePath})(${filePath});`;

    return {
      url: `data:text/javascript,${encodeURIComponent(source)}`,
      format: 'module',
      shortCircuit: true,
    };
  },
});
