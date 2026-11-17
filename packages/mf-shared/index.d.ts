export declare const singletonDependencies: readonly [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'i18next',
  'react-i18next',
];

export type SharedConfig = Record<string, { singleton: true; requiredVersion: string }>;

/**
 * Build the `shared` option for @module-federation/enhanced (Webpack) and
 * @module-federation/vite: every singleton dependency with `requiredVersion: ^<major>.0.0`,
 * taken from the app's exact dependency versions.
 */
export declare function createSharedConfig(
  dependencies: Readonly<Record<string, string>>,
): SharedConfig;
