import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ROOT_INPUTS, VERSION_LENGTH, remoteInputs, remoteVersion } from './remote-version.mjs';

/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** @param {string} root @param {string[]} args */
const git = (root, args) =>
  execFileSync(
    'git',
    // Independent of the user's git config: identity, signing, default branch.
    [
      '-c',
      'user.name=test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
    ].concat(args),
    { cwd: root, encoding: 'utf8' },
  ).trim();

/** @param {string} root @param {string} file @param {string} content */
function write(root, file, content) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), content);
}

/** @param {string} root @param {string} message */
function commit(root, message) {
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']).slice(0, VERSION_LENGTH);
}

/** A workspace like this one: two remotes, a shell, shared packages. */
function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-version-'));
  dirs.push(root);
  const pkg = (name, deps = {}) => JSON.stringify({ name, devDependencies: deps });
  write(root, 'package.json', '{}');
  write(root, 'pnpm-lock.yaml', 'lockfileVersion: 9\n');
  write(root, 'apps/catalog/package.json', pkg('catalog', { contracts: 'workspace:*' }));
  write(root, 'apps/portal/package.json', pkg('portal', { bus: 'workspace:*', react: '19.2.0' }));
  write(root, 'apps/shell/package.json', pkg('shell', { contracts: 'workspace:*' }));
  write(root, 'packages/contracts/package.json', pkg('contracts'));
  write(root, 'packages/bus/package.json', pkg('bus', { contracts: 'workspace:*' }));
  git(root, ['init', '-q']);
  const first = commit(root, 'init');
  return { root, first };
}

describe('remoteInputs', () => {
  it('is the remote, its workspace dependencies (also indirect ones) and the root files', () => {
    const { root } = makeRepo();

    expect(remoteInputs(root, 'portal')).toEqual([
      'apps/portal',
      'packages/bus',
      'packages/contracts',
      ...ROOT_INPUTS,
    ]);
    expect(remoteInputs(root, 'catalog')).toEqual([
      'apps/catalog',
      'packages/contracts',
      ...ROOT_INPUTS,
    ]);
  });
});

describe('remoteVersion', () => {
  it('stays the same when only other apps change', () => {
    const { root, first } = makeRepo();
    write(root, 'apps/shell/index.ts', 'export {};');
    commit(root, 'shell only');
    write(root, 'docs/notes.md', '# notes');
    commit(root, 'docs only');

    expect(remoteVersion(root, 'catalog')).toBe(first);
  });

  it('changes with the remote, a workspace package it uses, or the lockfile', () => {
    const { root } = makeRepo();

    write(root, 'apps/catalog/index.ts', 'export {};');
    const own = commit(root, 'catalog');
    expect(remoteVersion(root, 'catalog')).toBe(own);

    write(root, 'packages/contracts/index.ts', 'export {};');
    const shared = commit(root, 'contracts');
    expect(remoteVersion(root, 'catalog')).toBe(shared);
    expect(remoteVersion(root, 'portal')).toBe(shared);

    write(root, 'packages/bus/index.ts', 'export {};');
    commit(root, 'bus');
    expect(remoteVersion(root, 'catalog')).toBe(shared);

    write(root, 'pnpm-lock.yaml', 'lockfileVersion: 9\n# changed\n');
    const lock = commit(root, 'lockfile');
    expect(remoteVersion(root, 'catalog')).toBe(lock);
  });

  it('refuses a shallow clone, where every remote would look changed', () => {
    const { root } = makeRepo();
    write(root, 'apps/catalog/index.ts', 'export {};');
    commit(root, 'catalog');
    write(root, 'apps/shell/index.ts', 'export {};');
    commit(root, 'shell');
    const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-version-shallow-'));
    dirs.push(clone);
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${root}`, clone]);

    expect(() => remoteVersion(clone, 'catalog')).toThrow(/fetch-depth: 0/);
  });

  it('refuses a folder that is not a remote', () => {
    const { root } = makeRepo();

    expect(() => remoteVersion(root, 'missing')).toThrow(/no remote in apps\/missing/);
  });
});
