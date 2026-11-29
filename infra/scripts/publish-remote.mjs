// Publish a remote build as a new version (docs/adr/0001-versioned-remote-releases.md):
//   RELEASE_VERSION=1.1.0 node publish-remote.mjs <folder> <build dir>
// Run by the release-<remote> compose services: copies the build into
// $REMOTES_DIR/<folder>/<version>/. A published version never changes (nginx caches it as
// immutable for a year), so publishing an existing version again fails; ship a new version.
// Publishing does not make the version live: that is `registry set` (registry.mjs).

import fs from 'node:fs';
import path from 'node:path';

const REMOTES_DIR = process.env.REMOTES_DIR ?? '/srv/remotes';
const VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]*$/;

function fail(message) {
  console.error(`publish: ${message}`);
  process.exit(1);
}

const [folder, buildDir] = process.argv.slice(2);
const version = process.env.RELEASE_VERSION ?? '';

if (!folder || !buildDir)
  fail('usage: RELEASE_VERSION=<version> publish-remote.mjs <folder> <build dir>');
if (!VERSION.test(version)) fail(`invalid or missing RELEASE_VERSION "${version}"`);
if (!fs.existsSync(path.join(buildDir, 'mf-manifest.json')))
  fail(`${buildDir} has no mf-manifest.json`);

// A build with a fixed public path (the catalog: Vite bakes its base in) only works from that
// folder. Publishing it under another version would load every asset from the wrong place.
// 'auto' (the portal: Webpack) works from any folder.
const { publicPath } = JSON.parse(
  fs.readFileSync(path.join(buildDir, 'mf-manifest.json'), 'utf8'),
).metaData;
const expected = `/remotes/${folder}/${version}/`;
if (publicPath !== 'auto' && publicPath !== expected) {
  fail(
    `this build expects to be served from ${publicPath}, not ${expected}; build it for ${version}`,
  );
}

const target = path.join(REMOTES_DIR, folder, version);
if (fs.existsSync(target))
  fail(`${folder} ${version} is already published; versions are immutable`);

// Copy next to the target, then rename: a version folder appears complete or not at all.
const tmp = path.join(REMOTES_DIR, folder, `.${version}.${process.pid}.tmp`);
fs.mkdirSync(path.dirname(tmp), { recursive: true });
fs.cpSync(buildDir, tmp, { recursive: true });
fs.renameSync(tmp, target);
console.log(`published ${folder} ${version} -> ${target}`);
