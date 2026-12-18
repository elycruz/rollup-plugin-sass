/**
 * Exercises real watch mode rebuilds - rollup reuses its cached `transform` results for unchanged
 *  modules here, which sequential `rollup()` calls (without `cache`) don't reproduce.
 */
import test from 'ava';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { watch } from 'rollup';
import type { RollupWatcher } from 'rollup';

import sass from '../src/index';
import type { RollupPluginSassOptions } from '../src/types';

// Gives the file watcher time to start watching files before we change them.
const WATCHER_SETTLE_MS = 500;

const API_OPTIONS: RollupPluginSassOptions[] = [
  { api: 'legacy', options: { outputStyle: 'compressed' } },
  { api: 'modern', options: { style: 'compressed' } },
];

const nextBuild = (watcher: RollupWatcher): Promise<void> =>
  new Promise((resolve, reject) => {
    watcher.on('event', (event) => {
      if (event.code === 'END') {
        resolve();
      } else if (event.code === 'ERROR') {
        reject(event.error);
      }
    });
  });

type WatchContext = {
  /** Writes given source file, and waits for the resulting rebuild. */
  rebuildWith: (fileName: string, content: string) => Promise<void>;
  readCss: () => Promise<string>;
};

/** Runs an initial watch mode build, of two stylesheets, followed by the given callback. */
const withWatcher = async (
  pluginOptions: RollupPluginSassOptions,
  callback: (context: WatchContext) => Promise<void>,
) => {
  // Real path is required since rollup resolves symlinks (e.g., macOS's temp directory).
  const dir = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'rollup-plugin-sass-')),
  );
  const write = (fileName: string, content: string) =>
    fs.writeFile(path.join(dir, fileName), content);

  await Promise.all([
    write('a.scss', '.a{color:red}'),
    write('b.scss', '.b{color:red}'),
    write('index.js', `import './a.scss';\nimport './b.scss';`),
  ]);

  const watcher = watch({
    input: path.join(dir, 'index.js'),
    plugins: [sass({ output: true, ...pluginOptions })],
    output: { file: path.join(dir, 'dist/bundle.js'), format: 'es' },
    onwarn: () => undefined,
  });

  try {
    await nextBuild(watcher);
    await callback({
      rebuildWith: async (fileName, content) => {
        await new Promise((resolve) => setTimeout(resolve, WATCHER_SETTLE_MS));
        const build = nextBuild(watcher);
        await Promise.all([build, write(fileName, content)]);
      },
      readCss: async () =>
        (await fs.readFile(path.join(dir, 'dist/bundle.css'), 'utf8')).trim(),
    });
  } finally {
    await watcher.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
};

API_OPTIONS.forEach((apiOptions) => {
  const { api } = apiOptions;

  test(`[api: ${api}] rebuilds should keep styles of unchanged files`, async (t) => {
    await withWatcher(apiOptions, async ({ rebuildWith, readCss }) => {
      const initial = await readCss();
      t.true(initial.includes('.a{color:red}'));
      t.true(initial.includes('.b{color:red}'));

      await rebuildWith('a.scss', '.a{color:blue}');

      const rebuilt = await readCss();
      t.true(rebuilt.includes('.a{color:blue}'));
      t.false(rebuilt.includes('.a{color:red}'));
      t.true(rebuilt.includes('.b{color:red}'));
    });
  });

  test(`[api: ${api}] rebuilds should only include styles that are still imported`, async (t) => {
    await withWatcher(apiOptions, async ({ rebuildWith, readCss }) => {
      await rebuildWith('index.js', `import './a.scss';`);
      t.is(await readCss(), '.a{color:red}');

      // Removing the last import should clear previously written styles.
      await rebuildWith('index.js', `export default 1;`);
      t.is(await readCss(), '');

      await rebuildWith('index.js', `import './b.scss';`);
      t.is(await readCss(), '.b{color:red}');
    });
  });

  test(`[api: ${api}] output function should only receive current styles`, async (t) => {
    let received: string[] = [];

    await withWatcher(
      {
        ...apiOptions,
        output: (_css, styles) => {
          received = styles.map(({ id }) => path.basename(id ?? '')).sort();
        },
      },
      async ({ rebuildWith }) => {
        await rebuildWith('a.scss', '.a{color:blue}');
        t.deepEqual(received, ['a.scss', 'b.scss']);

        await rebuildWith('index.js', `import './a.scss';`);
        t.deepEqual(received, ['a.scss']);
      },
    );
  });
});
