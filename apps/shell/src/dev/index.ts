// Development-only entry, run before src/index.ts (webpack.config.mjs adds it in dev mode
// only, so production builds do not contain it). No imports of shared dependencies: it must
// run before react-dom.
import { installReactDevtoolsHook } from './reactDevtoolsHook';

installReactDevtoolsHook(window);
