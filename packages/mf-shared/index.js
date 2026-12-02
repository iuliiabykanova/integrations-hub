// @ts-check
// Plain JS (checked by tsc via JSDoc) so that both webpack.config.mjs (run by Node) and
// vite.config.ts can import it without a build step.

/**
 * Dependencies that must exist exactly once on the page, whichever app loads first.
 * Two Reacts break hooks; two i18next instances break the shared language switch.
 * Subpaths are listed explicitly because bundlers share them as separate modules.
 */
export const singletonDependencies = /** @type {const} */ ([
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'i18next',
  'react-i18next',
]);

/**
 * @param {string} specifier e.g. "react/jsx-runtime" or "@scope/pkg/sub"
 * @returns {string} the package name, e.g. "react" or "@scope/pkg"
 */
function packageNameOf(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
}

/**
 * Build the `shared` option for @module-federation/enhanced (Webpack) and
 * @module-federation/vite from an app's own (exact) dependency versions.
 *
 * Version policy: every app pins exact versions, but the federation contract only requires
 * the same major (`^19.0.0` for react 19.3.1). A remote deployed with a newer patch or minor
 * still shares the single instance; a major mismatch is reported by the MF runtime.
 *
 * @param {Readonly<Record<string, string>>} dependencies the app's package.json "dependencies"
 * @returns {Record<string, { singleton: true; requiredVersion: string }>}
 */
export function createSharedConfig(dependencies) {
  /** @type {Record<string, { singleton: true; requiredVersion: string }>} */
  const shared = {};

  // MEASUREMENTS ONLY (docs/measurements.md): MF_SHARED=none builds every app with its own
  // copy of each dependency, to measure what sharing saves. Such a build is broken: in the
  // measurement the shell showed its fallback for both remotes.
  const env = /** @type {{ process?: { env?: Record<string, string | undefined> } }} */ (globalThis)
    .process?.env;
  if (env?.MF_SHARED === 'none') return shared;

  for (const specifier of singletonDependencies) {
    const name = packageNameOf(specifier);
    const version = dependencies[name];
    if (!version) {
      throw new Error(`mf-shared: "${name}" is shared but missing from the app's dependencies`);
    }
    const major = /^(\d+)\./.exec(version)?.[1];
    if (!major) {
      throw new Error(`mf-shared: "${name}" must be pinned to an exact version, got "${version}"`);
    }
    shared[specifier] = { singleton: true, requiredVersion: `^${major}.0.0` };
  }

  return shared;
}
