import type { AntCardViewModel } from '@application/presenters/AntCardPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useEffect } from 'react';
import { useViewModel } from '../../hooks/useViewModel';

export interface QueenPickProps {
  readonly card: ViewModelSource<AntCardViewModel>;
  /** Opens the queen's panel; the same function between renders. */
  readonly onQueen: () => void;
}

/** Picking the living queen in the scene opens her panel (M8-21). It draws nothing itself. */
export function QueenPick({ card: source, onQueen }: QueenPickProps) {
  const { card } = useViewModel(source);
  const picked = card !== null && card.caste === 'queen' && card.gone === null;
  useEffect(() => {
    if (picked) onQueen();
  }, [picked, onQueen]);
  return null;
}
