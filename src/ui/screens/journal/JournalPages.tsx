import type { AwaySummaryViewModel } from '@application/presenters/AwaySummaryPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { type ComponentProps, useState } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import type { FlightNewsProps } from '../FlightNews';
import { ColonyClosingPage } from './ColonyClosingPage';
import { FlightOverPage } from './FlightOverPage';

export interface JournalPagesProps {
  readonly summary: ViewModelSource<AwaySummaryViewModel>;
  readonly closing: ComponentProps<typeof ColonyClosingPage>['closing'];
  readonly flight: FlightNewsProps | undefined;
  readonly onNewColony: (() => void) | undefined;
  readonly onSaves: (() => void) | undefined;
}

/**
 * After the summary, the closing page of a colony that died out (it can be
 * closed to look at the garden; the news keeps the way to a new colony), and a flight's (M6-02).
 */
export function JournalPages(props: JournalPagesProps) {
  const { summary, closing, flight, onNewColony, onSaves } = props;
  const { open } = useViewModel(summary);
  const [closingShut, setClosingShut] = useState(false);
  // The summary is on its page of the field journal until it is read.
  if (open) return null;
  return (
    <>
      {!closingShut && (
        <ColonyClosingPage
          closing={closing}
          onClose={() => setClosingShut(true)}
          onNewColony={onNewColony}
          onSaves={onSaves}
        />
      )}
      {flight && <FlightOverPage {...flight} />}
    </>
  );
}
