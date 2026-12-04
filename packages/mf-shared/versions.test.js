// Run by `pnpm test` (node's built-in test runner), so CI fails when apps drift apart.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { findVersionMismatches, sharedPackages } from './versions.js';

const appsDir = path.resolve(import.meta.dirname, '../../apps');

/** Every app that builds its Module Federation `shared` option with this package. */
const consumers = fs
  .readdirSync(appsDir)
  .map((dir) => path.join(appsDir, dir, 'package.json'))
  .filter((file) => fs.existsSync(file))
  .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')))
  .filter((pkg) => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    return '@integrations-hub/mf-shared' in all;
  });

describe('shared dependency versions in this repository', () => {
  it('finds the shell and both remotes', () => {
    // Guards against a check that passes because it looked at nothing.
    assert.deepEqual(consumers.map((app) => app.name).sort(), [
      '@integrations-hub/catalog',
      '@integrations-hub/developer-portal',
      '@integrations-hub/shell',
    ]);
  });

  it('are the same in every app', () => {
    const mismatches = findVersionMismatches(consumers);
    assert.deepEqual(
      mismatches,
      [],
      'Shared packages must have the same version in every app (ADR 0005):\n' +
        mismatches
          .map(({ package: name, versions }) => `  ${name}: ${JSON.stringify(versions)}`)
          .join('\n'),
    );
  });
});

describe('findVersionMismatches', () => {
  const app = (name, dependencies) => ({ name, dependencies });
  const same = { react: '19.3.1', 'react-dom': '19.3.1', i18next: '26.7.1' };

  it('maps subpaths to their packages', () => {
    assert.deepEqual(sharedPackages, ['react', 'react-dom', 'i18next', 'react-i18next']);
  });

  it('reports a package whose version differs, with every app', () => {
    const mismatches = findVersionMismatches([
      app('shell', { ...same, 'react-i18next': '17.1.11' }),
      app('catalog', { ...same, 'react-i18next': '17.1.12' }),
    ]);
    assert.deepEqual(mismatches, [
      { package: 'react-i18next', versions: { shell: '17.1.11', catalog: '17.1.12' } },
    ]);
  });

  it('reports a shared package missing from an app', () => {
    const mismatches = findVersionMismatches([
      app('shell', { ...same, 'react-i18next': '17.1.11' }),
      app('catalog', same),
    ]);
    assert.deepEqual(mismatches, [
      { package: 'react-i18next', versions: { shell: '17.1.11', catalog: '(missing)' } },
    ]);
  });

  it('ignores packages that are not shared', () => {
    const shared = { ...same, 'react-i18next': '17.1.11' };
    const mismatches = findVersionMismatches([
      app('shell', { ...shared, classnames: '2.5.1' }),
      app('portal', { ...shared, classnames: '2.5.0', '@reduxjs/toolkit': '2.14.0' }),
    ]);
    assert.deepEqual(mismatches, []);
  });
});
