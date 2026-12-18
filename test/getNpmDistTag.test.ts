import test from 'ava';
import { createRequire } from 'module';

// Plain js file, without type declarations, so it can't be `import`ed here.
const { getNpmDistTag } = createRequire(__filename)(
  '../scripts/get-npm-dist-tag',
) as {
  getNpmDistTag: (version: string, publishedVersions: string[]) => string;
};

const v1 = ['1.9.0', '1.15.3', '1.16.0-rc.1'];
const v2Rc = [...v1, '1.16.0', '1.17.0', '2.0.0-rc.0'];
const v2 = [...v2Rc, '2.0.0'];

(
  [
    // Highest version
    ['1.16.0', v1, 'latest'],
    ['1.15.4', v1, 'latest'],
    ['1.16.0-rc.3', v1, 'next'],
    ['2.0.0', v2Rc, 'latest'],
    ['2.0.1', v2, 'latest'],
    ['2.1.0-rc.0', v2, 'next'],

    // Stable version, when only a prerelease is higher
    ['1.17.1', v2Rc, 'latest'],

    // Older major
    ['1.17.1', v2, 'latest-1'],
    ['1.18.0', v2, 'latest-1'],
    ['1.18.0-rc.0', v2Rc, 'next-1'],
    ['1.18.0-rc.0', v2, 'next-1'],

    // Older minor
    ['1.16.1', v2, 'latest-1.16'],
    ['1.16.1', ['1.16.0', '1.17.0'], 'latest-1.16'],
    ['1.16.1-rc.0', v2, 'next-1.16'],
  ] as [string, string[], string][]
).forEach(([version, published, expected]) => {
  test(`${version} should be tagged '${expected}' when the last published version is ${published[published.length - 1]}`, (t) => {
    t.is(getNpmDistTag(version, published), expected);
  });
});

test('should throw on an invalid version', (t) => {
  t.throws(() => getNpmDistTag('not-a-version', v1));
});
