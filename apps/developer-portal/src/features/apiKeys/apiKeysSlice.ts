import { createEntityAdapter, createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { seedApiKeys } from '../../data/seed';
import type { AppThunk, RootState } from '../../store';

export type ApiKeyStatus = 'active' | 'revoked';

export interface ApiKey {
  id: string;
  name: string;
  /** The last characters of the secret, to tell keys apart. The full secret is never stored. */
  hint: string;
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601; null if the key has not been used yet. */
  lastUsedAt: string | null;
  status: ApiKeyStatus;
}

const SECRET_PREFIX = 'ih_live_';
const SECRET_BYTES = 16;
const HINT_LENGTH = 4;

const apiKeysAdapter = createEntityAdapter<ApiKey>({
  // Newest first.
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});

const apiKeysSlice = createSlice({
  name: 'apiKeys',
  initialState: apiKeysAdapter.setAll(apiKeysAdapter.getInitialState(), seedApiKeys),
  reducers: {
    keyAdded: apiKeysAdapter.addOne,
    keyRevoked(state, action: PayloadAction<string>) {
      const key = state.entities[action.payload];
      if (key) key.status = 'revoked';
    },
  },
});

export const { keyAdded, keyRevoked } = apiKeysSlice.actions;
export default apiKeysSlice;

function generateSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SECRET_BYTES));
  return SECRET_PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Create a key and return its secret, e.g. `const secret = dispatch(createApiKey('CRM'))`.
 *
 * The secret exists only in the return value, so the UI can show it once. Neither the action
 * nor the store contains it (not even the Redux DevTools log); the store keeps a short hint,
 * as real API consoles do.
 */
export function createApiKey(name: string, now: Date = new Date()): AppThunk<string> {
  return (dispatch) => {
    const secret = generateSecret();
    dispatch(
      keyAdded({
        id: nanoid(),
        name: name.trim(),
        hint: secret.slice(-HINT_LENGTH),
        createdAt: now.toISOString(),
        lastUsedAt: null,
        status: 'active',
      }),
    );
    return secret;
  };
}

export const { selectAll: selectAllApiKeys, selectById: selectApiKeyById } =
  apiKeysAdapter.getSelectors((state: RootState) => state.apiKeys);
