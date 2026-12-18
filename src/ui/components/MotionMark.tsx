import type { SettingsViewModel } from '@application/presenters/SettingsPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect } from 'react';
import { useViewModel } from '../hooks/useViewModel';

/**
 * Marks the page with the player's wish for fewer moving things (M5-02): `data-motion="calm"`
 * on the document, which the stylesheets read to drop their animations.
 */
export function MotionMark(props: { settings: ViewModelSource<SettingsViewModel> }) {
  const { calmMotion } = useViewModel(props.settings);
  useEffect(() => {
    const root = document.documentElement;
    if (calmMotion) root.dataset.motion = 'calm';
    else delete root.dataset.motion;
  }, [calmMotion]);
  return null;
}
