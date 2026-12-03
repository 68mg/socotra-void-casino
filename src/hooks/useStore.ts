import { useSyncExternalStore } from 'react';
import { store, AppState } from '../services/store';

/** Subscribe to a slice of the global app state. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()));
}
