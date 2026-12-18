/**
 * @script get-npm-dist-tag.js
 * @description Prints the npm dist-tag that this package's current version should be published under, so that only the
 *  highest stable version is ever tagged as 'latest':
 *
 *  - 'latest' / 'next' - Stable / prerelease version that is higher than everything published so far.
 *  - 'latest-1' / 'next-1' - Highest version of an older major (e.g., 1.17.1, when 2.0.0 is already published).
 *  - 'latest-1.16' / 'next-1.16' - Any other older version (e.g., 1.16.1, when 1.17.0 is already published).
 *
 *  Stable versions are only compared with other stable versions.
 * @usage `npm publish --tag "$(node scripts/get-npm-dist-tag.js)"`
 */
const { execFileSync } = require('child_process');
const semver = require('semver');

const getNpmDistTag = (version, publishedVersions) => {
  const { major, minor, prerelease } = new semver.SemVer(version);
  const isPrerelease = prerelease.length > 0;
  const baseTag = isPrerelease ? 'next' : 'latest';

  const higherVersions = publishedVersions.filter(
    (it) => semver.gt(it, version) && (isPrerelease || !semver.prerelease(it)),
  );

  if (!higherVersions.length) return baseTag;

  return higherVersions.some((it) => semver.major(it) === major)
    ? `${baseTag}-${major}.${minor}`
    : `${baseTag}-${major}`;
};

module.exports = { getNpmDistTag };

if (require.main === module) {
  const { name, version } = require('../package.json');

  // Throws, and so stops the release, if the published versions can't be read.
  const publishedVersions = JSON.parse(
    execFileSync(
      'npm',
      ['view', name, 'versions', '--json', '--prefer-online'],
      { encoding: 'utf8' },
    ),
  );

  console.log(getNpmDistTag(version, publishedVersions));
}
