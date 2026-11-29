import path from 'node:path';
import { fileURLToPath } from 'node:url';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import { ModuleFederationPlugin } from '@module-federation/enhanced/webpack';
import { createSharedConfig } from '@integrations-hub/mf-shared';
import pkg from './package.json' with { type: 'json' };

const dirname = path.dirname(fileURLToPath(import.meta.url));
const port = 3002;

/** @type {(env: unknown, argv: { mode?: string }) => import('webpack').Configuration} */
export default (_env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    entry: './src/index.ts',
    output: {
      path: path.resolve(dirname, 'dist'),
      // Stable entry names (main.js, remoteEntry.js), content hashes on async chunks only:
      // the same scheme as the shell (see apps/shell/webpack.config.mjs).
      filename: '[name].js',
      chunkFilename: isProduction ? '[name].[contenthash].js' : '[name].js',
      // Chunks are loaded relative to wherever remoteEntry.js was served from, so the same
      // build works on its own origin and on the shell's page, in any environment.
      publicPath: 'auto',
      clean: true,
    },
    resolve: {
      extensions: ['.tsx', '.ts', '.js'],
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          exclude: /node_modules/,
          use: {
            // Transpile only; type checking is done by `tsc --noEmit` (the typecheck script).
            loader: 'swc-loader',
            options: {
              jsc: {
                parser: { syntax: 'typescript', tsx: true },
                transform: {
                  react: { runtime: 'automatic', development: !isProduction },
                },
                target: 'es2022',
              },
            },
          },
        },
        {
          test: /\.css$/,
          use: [
            'style-loader',
            {
              loader: 'css-loader',
              options: {
                // *.module.css are CSS Modules with a default export, plain .css is global:
                // the same convention as the shell and the Vite catalog. Hashed class names
                // keep the portal's styles from colliding with the host's.
                modules: {
                  auto: true,
                  namedExport: false,
                  exportLocalsConvention: 'as-is',
                  localIdentName: isProduction
                    ? '[hash:base64:6]'
                    : '[folder]__[local]--[hash:base64:5]',
                },
              },
            },
          ],
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: './public/index.html',
        // Only the app entry. remoteEntry.js is for hosts: on this page it would be a second
        // webpack runtime with the same uniqueName, and the last one loaded takes over the
        // global HMR callback, so hot updates crash (docs/pitfalls.md #18). The standalone
        // page does not need the container: bootstrap imports the exposed module directly.
        chunks: ['main'],
      }),
      new ModuleFederationPlugin({
        // A container name is a JS identifier on the page, so no dashes.
        name: 'developerPortal',
        filename: 'remoteEntry.js',
        // mf-manifest.json lets the shell discover exposes, shared deps and assets at runtime.
        manifest: true,
        exposes: {
          './DeveloperPortalPage': './src/exposes/DeveloperPortalPage.ts',
        },
        // The same singleton list and version policy as the shell (packages/mf-shared).
        // Redux Toolkit and react-redux are deliberately not shared: the store is an internal
        // detail of this remote, and sharing it would tie its versions and releases to others.
        shared: createSharedConfig(pkg.dependencies),
        // Type sharing between remotes and host is out of scope for now.
        dts: false,
      }),
    ],
    devtool: isProduction ? 'source-map' : 'eval-cheap-module-source-map',
    devServer: {
      port,
      historyApiFallback: true,
      // The shell (localhost:3000) fetches mf-manifest.json with fetch(), which needs CORS.
      // Vite's dev server allows it by default; webpack-dev-server does not.
      headers: { 'Access-Control-Allow-Origin': '*' },
      // Standalone runs call /api on this origin, as they do on the shell's page (where the
      // shell's dev server proxies it). Either way the request ends up at apps/mock-api.
      proxy: [{ context: ['/api'], target: 'http://127.0.0.1:3003' }],
    },
  };
};
