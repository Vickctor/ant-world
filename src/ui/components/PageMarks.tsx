import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useLayoutEffect } from 'react';
import { useViewModel } from '../hooks/useViewModel';

/**
 * Marks the page with what the player asked for, which the stylesheets read: `data-motion="calm"`
 * for fewer moving things (M5-02), `data-text="large"` or `"largest"` for bigger letters (M11-03).
 * The bars grow with the letters, so the 3D view is told to measure the window again.
 */
export function PageMarks(props: { settings: ViewModelSource<SettingsViewModel> }) {
  const { calmMotion, textSize } = useViewModel(props.settings);
  useLayoutEffect(() => mark('motion', calmMotion ? 'calm' : null), [calmMotion]);
  useLayoutEffect(() => {
    mark('text', textSize === 'normal' ? null : textSize);
    window.dispatchEvent(new Event('resize'));
  }, [textSize]);
  return null;
}

function mark(name: 'motion' | 'text', value: string | null): void {
  const { dataset } = document.documentElement;
  if (value === null) delete dataset[name];
  else dataset[name] = value;
}
