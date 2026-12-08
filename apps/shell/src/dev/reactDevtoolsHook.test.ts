import { describe, expect, it } from 'vitest';
import { installReactDevtoolsHook, type ReactDevtoolsHook } from './reactDevtoolsHook';

describe('installReactDevtoolsHook', () => {
  it('creates a hook that keeps the renderers registering in it', () => {
    const page: { __REACT_DEVTOOLS_GLOBAL_HOOK__?: unknown } = {};

    const hook = installReactDevtoolsHook(page) as ReactDevtoolsHook;
    const shellReactDom = { name: 'shell react-dom' };
    const otherReactDom = { name: 'another react-dom' };

    expect(page.__REACT_DEVTOOLS_GLOBAL_HOOK__).toBe(hook);
    expect(hook.supportsFiber).toBe(true);
    expect(hook.inject(shellReactDom)).toBe(0);
    expect(hook.inject(otherReactDom)).toBe(1);
    // What a refresh runtime installed later reads to find the renderers.
    expect([...hook.renderers.values()]).toEqual([shellReactDom, otherReactDom]);
  });

  it('leaves a hook that exists already, e.g. the DevTools extension', () => {
    const extensionHook = { renderers: new Map() };
    const page = { __REACT_DEVTOOLS_GLOBAL_HOOK__: extensionHook };

    expect(installReactDevtoolsHook(page)).toBe(extensionHook);
    expect(page.__REACT_DEVTOOLS_GLOBAL_HOOK__).toBe(extensionHook);
  });
});
