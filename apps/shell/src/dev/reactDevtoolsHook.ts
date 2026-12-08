// React Fast Refresh of remotes on the shell's page, in development (docs/pitfalls.md #28).
//
// A Vite remote brings its own Fast Refresh runtime (`@vitejs/plugin-react/preamble`). That
// runtime learns about React renderers through `__REACT_DEVTOOLS_GLOBAL_HOOK__`: react-dom
// registers itself there when it loads, if the hook exists. On the shell's page react-dom is the
// shell's and loads first, before any remote code. Without a hook at that moment it registers
// nowhere; the remote's runtime then creates an empty hook, and every hot update is accepted
// but never rendered. The React DevTools extension creates the hook before the page, so the bug
// only shows without it.
//
// The fix is the extension's part, minimally: a hook that exists before react-dom and keeps
// the renderers that register in it. A refresh runtime installed later finds them in
// `hook.renderers`.

/** The part of the DevTools hook that renderers and refresh runtimes use. */
export interface ReactDevtoolsHook {
  renderers: Map<number, unknown>;
  supportsFiber: true;
  inject(renderer: unknown): number;
  onScheduleFiberRoot(): void;
  onCommitFiberRoot(): void;
  onCommitFiberUnmount(): void;
}

interface HookHolder {
  __REACT_DEVTOOLS_GLOBAL_HOOK__?: unknown;
}

/**
 * Creates the hook on `target` (the page's window) unless one exists already, e.g. from the
 * DevTools extension, which stays in charge then. Returns the hook in use.
 */
export function installReactDevtoolsHook(target: HookHolder): unknown {
  if (target.__REACT_DEVTOOLS_GLOBAL_HOOK__ !== undefined) {
    return target.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  }
  const renderers = new Map<number, unknown>();
  let nextId = 0;
  const hook: ReactDevtoolsHook = {
    renderers,
    supportsFiber: true,
    inject(renderer) {
      const id = nextId++;
      renderers.set(id, renderer);
      return id;
    },
    // Called by react-dom on every render; a refresh runtime wraps them to track roots.
    onScheduleFiberRoot() {},
    onCommitFiberRoot() {},
    onCommitFiberUnmount() {},
  };
  target.__REACT_DEVTOOLS_GLOBAL_HOOK__ = hook;
  return hook;
}
