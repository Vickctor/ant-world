import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useSyncExternalStore } from 'react';

/** Subscribes a component to a presenter's view model; re-renders only when it changes. */
export function useViewModel<T>(source: ViewModelSource<T>): T {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
