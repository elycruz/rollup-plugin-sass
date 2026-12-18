/**
 * @script clean-and-run-downlevel-dts.js
 * @description Removes '{repo-root}/ts3.5' directory, and regenerates it from the type declarations
 *  in '{repo-root}/dist' (requires `tsc` build to have been run first).
 */
const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');

const { log, error } = console;
const rootDir = path.join(__dirname, '..');
const outputDir = path.join(rootDir, 'ts3.5');

const runDownlevelDts = () =>
  new Promise((resolve, reject) => {
    // Run the package's script via `node`, directly - Spawning 'npm' fails on Windows ('npm' is a '.cmd' file there).
    const subProcess = spawn(
      process.execPath,
      [
        require.resolve('downlevel-dts/index.js'),
        'dist',
        'ts3.5/dist',
        '--to=3.5',
      ],
      { cwd: rootDir, stdio: 'inherit' },
    );

    subProcess.on('error', reject);
    subProcess.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`"downlevel-dts" exited with code ${code}.`)),
    );
  });

(async () => {
  await fs.rm(outputDir, { recursive: true, force: true });
  await runDownlevelDts();

  // Ensure the package's entry point declarations were generated ("typesVersions", in 'package.json', relies on these).
  await fs.access(path.join(outputDir, 'dist/index.d.ts'));

  log('"clean-and-run-downlevel-dts" completed successfully.\n');
})().catch((err) => {
  error(err);
  process.exitCode = 1;
});
