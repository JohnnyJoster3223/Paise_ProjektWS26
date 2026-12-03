import { useContext } from 'react';
import {
  AvailabilityContext,
  type UseAvailabilityWindowsResult,
} from '../context/AvailabilityContext';

export type {
  AddWindowResult,
  RemoveWindowResult,
  UseAvailabilityWindowsResult,
} from '../context/AvailabilityContext';

/** The selected date's availability windows and their actions. Must be used inside an `AvailabilityProvider`. */
export function useAvailabilityWindows(): UseAvailabilityWindowsResult {
  const state = useContext(AvailabilityContext);
  if (state === null) {
    throw new Error('useAvailabilityWindows must be used inside an AvailabilityProvider.');
  }
  return state;
}
