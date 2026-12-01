import type { CreateApiKeyRequest, CreateApiKeyResponse } from '@integrations-hub/contracts';
import { emit } from '@integrations-hub/event-bus';
import i18next from 'i18next';
import { API_BASE_URL, portalApi } from '../../api/portalApi';
import { DEVELOPER_PORTAL_NS } from '../../i18n/namespace';
import type { AppThunk } from '../../store';

/**
 * Create a key and return its secret: `const secret = await dispatch(createApiKey('CRM'))`.
 *
 * A plain thunk with fetch, not an RTK Query mutation and not createAsyncThunk: both put the
 * response into a dispatched action (and RTK Query also into the store), and the response
 * contains the one-time secret. Here the secret exists only in the return value, so the UI can
 * show it once. The new key (with its hint only) is added to the cached list directly, without
 * refetching it.
 */
export function createApiKey(name: string): AppThunk<Promise<string>> {
  return async (dispatch) => {
    const body: CreateApiKeyRequest = { name };
    const response = await fetch(`${API_BASE_URL}/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(
        i18next.t('errors.createKeyRequest', { ns: DEVELOPER_PORTAL_NS, status: response.status }),
      );
    }
    const { key, secret } = (await response.json()) as CreateApiKeyResponse;
    dispatch(
      portalApi.util.updateQueryData('getApiKeys', undefined, (keys) => {
        keys.unshift(key);
      }),
    );
    // Tell the rest of the hub (e.g. the shell's notifications). Only what happened, never the
    // secret: anything on the page can listen to these events.
    emit('apiKey:created', { version: 1, keyId: key.id, name: key.name });
    return secret;
  };
}
