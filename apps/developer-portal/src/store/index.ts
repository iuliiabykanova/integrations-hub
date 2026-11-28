import { combineSlices, configureStore, type Action, type ThunkAction } from '@reduxjs/toolkit';
import apiKeysSlice from '../features/apiKeys/apiKeysSlice';
import usageSlice from '../features/usage/usageSlice';

// The portal's own store. It is created inside this remote and never shared through Module
// Federation: the shell and other remotes see only the exposed React component. Talking to
// other remotes will go through typed events (the planned packages/event-bus), not through a
// common store.

const rootReducer = combineSlices(apiKeysSlice, usageSlice);

export type RootState = ReturnType<typeof rootReducer>;

/** A fresh store, e.g. one per test. */
export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    // A named instance in Redux DevTools: each remote's store shows up separately.
    devTools: { name: 'developerPortal' },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
export type AppThunk<ReturnType = void> = ThunkAction<ReturnType, RootState, unknown, Action>;

/**
 * The store the page renders with. It lives as long as this remote's module does, i.e. the
 * whole page session: leaving the route and coming back keeps the state.
 */
export const store = makeStore();
