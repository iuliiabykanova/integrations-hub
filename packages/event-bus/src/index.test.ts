import { afterEach, describe, expect, it, vi } from 'vitest';
import { emit, on, type Unsubscribe } from './index';

const created = { version: 1, keyId: 'k1', name: 'CRM' } as const;
const subscriptions: Unsubscribe[] = [];
const listen: typeof on = (type, handler, target) => {
  const off = on(type, handler, target);
  subscriptions.push(off);
  return off;
};

afterEach(() => {
  subscriptions.splice(0).forEach((off) => off());
});

describe('event bus', () => {
  it('delivers an event to every subscriber of its type', () => {
    const first = vi.fn();
    const second = vi.fn();
    listen('apiKey:created', first);
    listen('apiKey:created', second);

    emit('apiKey:created', created);

    expect(first).toHaveBeenCalledWith(created);
    expect(second).toHaveBeenCalledWith(created);
  });

  it('keeps event types apart', () => {
    const revoked = vi.fn();
    listen('apiKey:revoked', revoked);

    emit('apiKey:created', created);

    expect(revoked).not.toHaveBeenCalled();
  });

  it('stops delivering after unsubscribe', () => {
    const handler = vi.fn();
    const off = listen('apiKey:created', handler);

    off();
    emit('apiKey:created', created);

    expect(handler).not.toHaveBeenCalled();
  });

  // The point of the window channel: two separately bundled copies of the bus (like the shell
  // and a remote) talk without sharing a module, through raw window events.
  it('receives events sent by another copy of the bus, as plain window events', () => {
    const handler = vi.fn();
    listen('apiKey:created', handler);

    window.dispatchEvent(new CustomEvent('integrations-hub:apiKey:created', { detail: created }));

    expect(handler).toHaveBeenCalledWith(created);
  });

  it.each([
    ['a newer version', { ...created, version: 2 }],
    ['no version', { keyId: 'k1', name: 'CRM' }],
    ['no payload', undefined],
  ])('ignores a payload with %s instead of misreading it', (_case, detail) => {
    const handler = vi.fn();
    listen('apiKey:created', handler);

    window.dispatchEvent(new CustomEvent('integrations-hub:apiKey:created', { detail }));

    expect(handler).not.toHaveBeenCalled();
  });

  it('gives subscribers a frozen copy: one cannot change what another or the emitter sees', () => {
    const payload = { ...created };
    let received: unknown;
    listen('apiKey:created', (p) => {
      received = p;
    });

    emit('apiKey:created', payload);

    expect(received).toEqual(payload);
    expect(received).not.toBe(payload);
    expect(Object.isFrozen(received)).toBe(true);
  });

  it('reports a failing handler without breaking the emitter or the other subscribers', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const after = vi.fn();
    listen('apiKey:created', () => {
      throw new Error('subscriber bug');
    });
    listen('apiKey:created', after);

    expect(() => emit('apiKey:created', created)).not.toThrow();
    expect(after).toHaveBeenCalledWith(created);
    expect(error).toHaveBeenCalledWith(
      '[event-bus] a "apiKey:created" handler failed',
      expect.any(Error),
    );
  });

  it('can run on any EventTarget, e.g. to keep tests apart', () => {
    const target = new EventTarget();
    const onTarget = vi.fn();
    const onWindow = vi.fn();
    listen('apiKey:created', onTarget, target);
    listen('apiKey:created', onWindow);

    emit('apiKey:created', created, target);

    expect(onTarget).toHaveBeenCalledWith(created);
    expect(onWindow).not.toHaveBeenCalled();
  });
});
