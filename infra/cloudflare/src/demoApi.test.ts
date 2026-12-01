import { describe, expect, it } from 'vitest';
import { DemoApi } from './demoApi.ts';
import { FakeDurableStorage } from './test/fakeStorage.ts';

const state = () => ({ storage: new FakeDurableStorage().asStorage() }) as DurableObjectState;
const health = async (api: DemoApi) =>
  (await api.fetch(new Request('https://demo.example/api/health'))).json();

describe('DemoApi', () => {
  // deploy-demo.yml waits for this commit before testing the demo: right after `wrangler
  // deploy`, some requests can still reach the previous version.
  it('reports the deployed commit from GIT_COMMIT', async () => {
    expect(await health(new DemoApi(state(), { GIT_COMMIT: 'abc123' }))).toEqual({
      status: 'ok',
      commit: 'abc123',
    });
  });

  it('reports a null commit when the variable is not set', async () => {
    expect(await health(new DemoApi(state()))).toEqual({ status: 'ok', commit: null });
  });
});
