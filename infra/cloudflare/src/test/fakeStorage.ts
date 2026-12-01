// In-memory stand-ins for the demo API's storage, for tests.

/** The parts of a Durable Object's storage that durableKeysStore uses. */
export class FakeDurableStorage {
  readonly data = new Map<string, unknown>();
  writes = 0;

  async get<T>(key: string): Promise<T | undefined> {
    // Copies in and out, like real storage: callers cannot change what is stored by reference.
    const value = this.data.get(key);
    return value === undefined ? undefined : (structuredClone(value) as T);
  }

  async put<T>(key: string, value: T): Promise<void> {
    this.writes += 1;
    this.data.set(key, structuredClone(value));
  }

  /** Typed as the real storage, for the code under test. */
  asStorage(): DurableObjectStorage {
    return this as unknown as DurableObjectStorage;
  }
}
