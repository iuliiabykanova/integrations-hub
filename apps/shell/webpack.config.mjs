import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import { ModuleFederationPlugin } from '@module-federation/enhanced/webpack';
import { createSharedConfig } from '@integrations-hub/mf-shared';
import pkg from './package.json' with { type: 'json' };

const dirname = path.dirname(fileURLToPath(import.meta.url));
const registryPath = path.resolve(dirname, '../../infra/registry.json');

/** @type {(env: unknown, argv: { mode?: string }) => import('webpack').Configuration} */
export default (_env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    // In development, src/dev runs first: it prepares the page for the remotes' React Fast
    // Refresh before the shell's react-dom loads (docs/pitfalls.md #28).
    entry: isProduction ? './src/index.ts' : ['./src/dev/index.ts', './src/index.ts'],
    output: {
      path: path.resolve(dirname, 'dist'),
      // The entry (main.js) keeps a stable name: the MF runtime resolves the entry chunk's
      // path before [contenthash] exists. It is tiny (just the async boundary), so it can be
      // served with a short cache like remoteEntry.js. All real code lives in async chunks,
      // which keep content hashes for long-term caching.
      filename: '[name].js',
      // Hashed chunks in their own folder: one path rule caches them for good (nginx regex,
      // Workers _headers `/chunks/*`).
      chunkFilename: isProduction ? 'chunks/[name].[contenthash].js' : '[name].js',
      publicPath: '/',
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
                // *.module.css files are CSS Modules with a default export
                // (`import styles from './index.module.css'` -> `styles.app`), the same
                // convention Vite uses. Plain .css stays global.
                // Hashed class names keep host and remote styles from colliding.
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
        {
          // The link preview image, required from public/index.html. A stable name in the
          // build's root, not a content hash: crawlers cache previews by URL anyway.
          test: /\.png$/,
          type: 'asset/resource',
          generator: { filename: '[name][ext]' },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({ template: './public/index.html' }),
      new ModuleFederationPlugin({
        name: 'shell',
        // The container entry needs a stable name: [contenthash] from output.filename is not
        // available for it.
        filename: 'remoteEntry.js',
        // No remotes at build time: they are registered at runtime from registry.json,
        // so a remote can be redeployed or rolled back without rebuilding the shell.
        remotes: {},
        // The same singleton list and version policy as every remote (packages/mf-shared).
        shared: createSharedConfig(pkg.dependencies),
        // Type sharing between remotes and host is out of scope for now.
        dts: false,
      }),
    ],
    optimization: {
      // Since 5.111 webpack minifies every emitted .html again with its own minifier, which
      // drops attribute quotes (content=https://example.dev/>). Link preview crawlers are not
      // always full HTML parsers, so index.html is minified by HtmlWebpackPlugin alone, which
      // keeps them (docs/pitfalls.md #30).
      minimizeOptions: { html: false },
    },
    devtool: isProduction ? 'source-map' : 'eval-cheap-module-source-map',
    devServer: {
      port: 3000,
      // Serve index.html for unknown paths so client-side routes survive a page reload.
      historyApiFallback: true,
      // Same-origin API: the browser calls /api/* and the dev server forwards it to
      // apps/mock-api. Remotes rendered on this page call /api on this origin too, so they need
      // no API URL and no CORS. In production nginx does the same.
      proxy: [{ context: ['/api'], target: 'http://127.0.0.1:3003' }],
      // The runtime remote registry. Read on every request, so editing infra/registry.json
      // (e.g. pointing a remote at another version) takes effect on the next page load,
      // without rebuilding or restarting the shell. In production nginx serves this file.
      setupMiddlewares: (middlewares) => {
        middlewares.unshift({
          name: 'remote-registry',
          path: '/registry.json',
          middleware: (_req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            fs.createReadStream(registryPath).pipe(res);
          },
        });
        return middlewares;
      },
    },
  };
};
