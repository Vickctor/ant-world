import { Presenter } from '@application/presenters/Presenter';
import type { ShowcaseSlotState } from '@view3d/assets/AssetShowcase';
import type { ShowcaseClip } from '@view3d/assets/CreatureShowcase';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';
import type { ViewerSession, ViewerStatus } from './ViewerSession';

export interface ViewerViewModel {
  readonly status: ViewerStatus;
  readonly error: string | null;
  readonly requestedBackend: RenderBackend;
  readonly backend: RenderBackend | null;
  readonly target: string;
  /** One asset: its three levels of detail side by side, no level switch. */
  readonly single: boolean;
  readonly lod: number;
  readonly showPlaceholders: boolean;
  /** A rigged model's motion; null when the viewer shows props. */
  readonly clip: ShowcaseClip | null;
  readonly slots: readonly ShowcaseSlotState[];
  /** Changes whenever a slot does, so the shallow comparison notices it. */
  readonly slotsKey: string;
}

/** The viewer panel's view model; the session pushes a refresh on every change. */
export class ViewerPresenter extends Presenter<ViewerViewModel> {
  readonly #session: ViewerSession;

  constructor(session: ViewerSession) {
    super(compute(session, null));
    this.#session = session;
    session.subscribe(() => this.refresh());
  }

  protected compute(previous: ViewerViewModel): ViewerViewModel {
    return compute(this.#session, previous);
  }
}

function compute(session: ViewerSession, previous: ViewerViewModel | null): ViewerViewModel {
  const slots = session.states();
  const slotsKey = slots
    .map((s) => `${s.id}:${s.lod}:${s.status}:${s.triangles}:${s.size.join('x')}`)
    .join('|');
  return {
    status: session.status,
    error: session.error,
    requestedBackend: session.options.backend,
    backend: session.backend,
    target: session.options.target,
    single:
      session.creature !== null ||
      (session.slots.length > 0 && session.slots.every((slot) => slot.fixedLod !== null)),
    lod: session.lod,
    showPlaceholders: session.showPlaceholders,
    clip: session.clip,
    slots: previous?.slotsKey === slotsKey ? previous.slots : slots,
    slotsKey,
  };
}
