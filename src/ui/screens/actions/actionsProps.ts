import type { GuardController } from '@application/controllers/GuardController';
import type { SquadController } from '@application/controllers/SquadController';
import type { TrailController } from '@application/controllers/TrailController';
import type { AlarmPresenter, AlarmViewModel } from '@application/presenters/AlarmPresenter';
import type {
  EntrancePresenter,
  EntranceViewModel,
} from '@application/presenters/EntrancePresenter';
import type { PostsViewModel } from '@application/presenters/PostPresenter';
import type { SquadsViewModel } from '@application/presenters/SquadPresenter';
import type { TrailsViewModel } from '@application/presenters/TrailPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { WorksProps } from '../WorksSection';

/**
 * The player's actions in the garden and at the nest's mouth: their buttons on the actions
 * sheet, their events in the top right corner (the owner's choice of 2026-12-17).
 */
export interface ActionsProps {
  readonly squads: ViewModelSource<SquadsViewModel>;
  readonly controller: SquadController;
  /** A squad's, a post's or a trail's place is in the garden: the view turns there. */
  readonly onArm: () => void;
  /** The spider's news and the alarm (MS-11). */
  readonly alarm: ViewModelSource<AlarmViewModel> &
    Pick<AlarmPresenter, 'toggle' | 'dismissWarning' | 'dismissBird'>;
  /** The nest entrance and the rescue of the young (MS-07, MS-07b). */
  readonly entrance: ViewModelSource<EntranceViewModel> &
    Pick<EntrancePresenter, 'toggle' | 'toggleRescue' | 'toggleAuto'>;
  readonly onShowSpider: (id: number) => void;
  /** Turns to the bird on the clearing (MV-02). */
  readonly onShowBird: () => void;
  /** The guard posts (MS-10). */
  readonly posts: {
    readonly posts: ViewModelSource<PostsViewModel>;
    readonly controller: GuardController;
  };
  /** The pheromone trails (MS-06). */
  readonly trails: {
    readonly trails: ViewModelSource<TrailsViewModel>;
    readonly controller: TrailController;
  };
  /** The rampart and the depots (M8-03). */
  readonly works: WorksProps;
}
