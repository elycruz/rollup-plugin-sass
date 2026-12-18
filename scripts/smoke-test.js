/**
 * @script smoke-test.js
 * @description Installs a packed tarball of this package into a temporary project, and bundles a few fixtures with it.
 *  Uses no dev dependencies, so it can run on the lowest Node version in "engines" even when the dev tooling can't.
 * @usage `node scripts/smoke-test.js {path-to-tarball}`
 */
const assert = require('assert');
const { execSync } = require('child_process');
const fs = require('fs');
const { createRequire } = require('module');
const os = require('os');
const path = require('path');

const rootDir = path.join(__dirname, '..');

const cases = [
  { fixture: 'basic', options: {} },
  { fixture: 'import', options: {} },
  { fixture: 'insert', options: { insert: true } },
];

const run = async (tmpDir, tarball) => {
  fs.writeFileSync(
    path.join(tmpDir, 'package.json'),
    JSON.stringify({ name: 'smoke-test', private: true }),
  );

  // `--engine-strict` fails the install if any runtime dependency doesn't support the current Node version.
  execSync(
    `npm install --engine-strict --no-audit --no-fund "${tarball}" rollup@3`,
    { cwd: tmpDir, stdio: 'inherit' },
  );

  ['fixtures', 'assets'].forEach((name) =>
    fs.cpSync(
      path.join(rootDir, 'test', name),
      path.join(tmpDir, 'test', name),
      { recursive: true },
    ),
  );

  // Resolve from the temporary project, not from this repo's `node_modules`.
  const tmpRequire = createRequire(path.join(tmpDir, 'package.json'));
  const { rollup } = tmpRequire('rollup');
  const sass = tmpRequire('rollup-plugin-sass');

  process.chdir(tmpDir);

  await Promise.all(
    ['legacy', 'modern'].flatMap((api) =>
      cases.map(async ({ fixture, options }) => {
        const bundle = await rollup({
          input: `test/fixtures/${fixture}/index.js`,
          plugins: [
            sass({
              api,
              ...options,
              options: { silenceDeprecations: ['legacy-js-api', 'import'] },
            }),
          ],
        });
        const { output } = await bundle.generate({ format: 'es' });
        const code = output.map((it) => it.code || '').join('\n');

        assert.match(code, /\{[^}]*color:/, `${fixture} (${api}): no css`);

        if (options.insert) {
          assert.match(code, /createElement\(['"]style['"]\)/);
        }

        console.log(`ok - ${fixture} (${api})`);
      }),
    ),
  );
};

(async () => {
  assert.ok(process.argv[2], 'Expected a path to a package tarball.');

  const tarball = path.resolve(process.argv[2]);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rollup-plugin-sass-'));

  try {
    await run(tmpDir, tarball);
    console.log(`Smoke test passed on Node ${process.version}.`);
  } finally {
    process.chdir(rootDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
