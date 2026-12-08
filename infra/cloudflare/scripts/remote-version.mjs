// The version an automatic release gives a remote (docs/adr/0006-automatic-remote-releases.md):
// the commit that last changed anything the remote is built from.
//   node infra/cloudflare/scripts/remote-version.mjs catalog   ->  739a7e73bebc
// The same sources give the same version, so "is the live version this one" answers "did the
// remote change", and running the release again does nothing.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Files outside a package that change every package's build: dependencies (the lockfile and
 * the workspace's overrides), the Node version, the base TypeScript settings.
 */
export const ROOT_INPUTS = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.nvmrc',
  'tsconfig.base.json',
];

/**
 * Fixed length: `git log --format=%h` lengthens abbreviations as a repository grows, and the
 * same commit would then get a new version and be released again.
 */
export const VERSION_LENGTH = 12;

/** @param {string} file */
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/**
 * Package name -> folder, for every workspace package under apps/ and packages/.
 * @param {string} root
 */
function workspacePackages(root) {
  /** @type {Map<string, string>} */
  const packages = new Map();
  for (const group of ['apps', 'packages']) {
    for (const entry of fs.readdirSync(path.join(root, group), { withFileTypes: true })) {
      const manifest = path.join(root, group, entry.name, 'package.json');
      if (entry.isDirectory() && fs.existsSync(manifest)) {
        packages.set(readJson(manifest).name, `${group}/${entry.name}`);
      }
    }
  }
  return packages;
}

/**
 * Paths a remote is built from: its own folder, every workspace package it depends on
 * (directly or through another one), and ROOT_INPUTS.
 * @param {string} root the repository root
 * @param {string} folder the remote's folder under apps/, e.g. "catalog"
 */
export function remoteInputs(root, folder) {
  const packages = workspacePackages(root);
  const seen = new Set([`apps/${folder}`]);
  const queue = [`apps/${folder}`];
  for (let dir = queue.shift(); dir; dir = queue.shift()) {
    const manifest = readJson(path.join(root, dir, 'package.json'));
    const deps = { ...manifest.dependencies, ...manifest.devDependencies };
    for (const [name, range] of Object.entries(deps)) {
      const depDir = packages.get(name);
      if (String(range).startsWith('workspace:') && depDir && !seen.has(depDir)) {
        seen.add(depDir);
        queue.push(depDir);
      }
    }
  }
  return [...seen, ...ROOT_INPUTS];
}

/**
 * @param {string} root
 * @param {string[]} args
 */
const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

/**
 * @param {string} root the repository root, a full clone
 * @param {string} folder the remote's folder under apps/
 */
export function remoteVersion(root, folder) {
  if (!fs.existsSync(path.join(root, 'apps', folder, 'package.json'))) {
    throw new Error(`no remote in apps/${folder}`);
  }
  // In a shallow clone the oldest fetched commit looks as if it added every file, so it would
  // be "the last change" of every remote (docs/pitfalls.md #27).
  if (git(root, ['rev-parse', '--is-shallow-repository']) === 'true') {
    throw new Error('a shallow clone hides history: check out with fetch-depth: 0');
  }
  const commit = git(root, ['log', '-1', '--format=%H', '--', ...remoteInputs(root, folder)]);
  if (!commit) throw new Error(`no commit changes apps/${folder}`);
  return commit.slice(0, VERSION_LENGTH);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2];
  if (!folder) {
    console.error('usage: remote-version.mjs <folder under apps/>');
    process.exit(1);
  }
  try {
    console.log(remoteVersion(process.cwd(), folder));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
