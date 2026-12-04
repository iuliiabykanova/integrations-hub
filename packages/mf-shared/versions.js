// @ts-check
// The other half of the version policy (docs/adr/0005-shared-dependencies.md): the federation
// contract only asks for the same major, but all apps keep the same exact version of every
// shared package, so the page never runs a combination that no app was built and tested with.

import { singletonDependencies } from './index.js';

/** Package names of the shared modules: `react/jsx-runtime` → `react`, without duplicates. */
export const sharedPackages = [
  ...new Set(
    singletonDependencies.map((specifier) => {
      const parts = specifier.split('/');
      return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
    }),
  ),
];

/**
 * @typedef {{ name: string; dependencies?: Readonly<Record<string, string>> }} AppManifest
 * @typedef {{ package: string; versions: Record<string, string> }} VersionMismatch
 */

/**
 * Shared packages whose version differs between apps (or is missing in some of them).
 *
 * @param {readonly AppManifest[]} apps package.json contents of the apps that use mf-shared
 * @returns {VersionMismatch[]} one entry per package, with every app's version
 */
export function findVersionMismatches(apps) {
  /** @type {VersionMismatch[]} */
  const mismatches = [];
  for (const pkg of sharedPackages) {
    /** @type {Record<string, string>} */
    const versions = {};
    for (const app of apps) versions[app.name] = app.dependencies?.[pkg] ?? '(missing)';
    if (new Set(Object.values(versions)).size > 1) mismatches.push({ package: pkg, versions });
  }
  return mismatches;
}
