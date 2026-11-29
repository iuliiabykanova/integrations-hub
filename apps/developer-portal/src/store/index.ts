import {
  combineSlices,
  configureStore,
  type Action,
  type Middleware,
  type ThunkAction,
} from '@reduxjs/toolkit';
import { portalApi } from '../api/portalApi';

// The portal's own store. It is created inside this remote and never shared through Module
// Federation: the shell and other remotes see only the exposed React component. Talking to
// other remotes will go through typed events (the planned packages/event-bus), not through a
// common store.
//
// All state is server state now (RTK Query cache). Client-only state, such as the form input
// or the one-time secret, lives in components.

const rootReducer = combineSlices(portalApi);

export type RootState = ReturnType<typeof rootReducer>;

interface StoreOptions {
  preloadedState?: Partial<RootState>;
  /** Extra middleware after RTK Query's, e.g. to record dispatched actions in tests. */
  middleware?: Middleware[];
}

/** A fresh store with an empty cache, e.g. one per test. */
export function makeStore({ preloadedState, middleware = [] }: StoreOptions = {}) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(portalApi.middleware, ...middleware),
    // A named instance in Redux DevTools: each remote's store shows up separately.
    devTools: { name: 'developerPortal' },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
export type AppThunk<ReturnType = void> = ThunkAction<ReturnType, RootState, unknown, Action>;

/**
 * The store the page renders with. It lives as long as this remote's module does, i.e. the
 * whole page session: leaving the route and coming back reuses the cache (RTK Query drops an
 * unused entry after 60 s and refetches it on the next visit).
 */
export const store = makeStore();
