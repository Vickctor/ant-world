import { CameraController } from '@application/controllers/CameraController';
import { MinimapPresenter, type MinimapSources } from '@application/presenters/MinimapPresenter';
import type { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { GameContainer } from './GameContainer';

/** The minimap (M7-02d) and the camera it sends. */
export interface MinimapParts {
  readonly camera: CameraController;
  readonly presenter: MinimapPresenter;
}

/** The minimap over the game's 20 m forest, refreshed with the other presenters. */
export function assembleMinimap(
  game: Pick<GameContainer, 'world' | 'port' | 'snapshots'>,
  prey: SnapshotBuffer,
  scheduler: PresenterScheduler,
): MinimapParts {
  const camera = new CameraController();
  const { ground } = game.world;
  const { sizeMm, entrance } = ground.blueprint;
  const sources: MinimapSources = { port: game.port, ants: game.snapshots, prey, camera };
  const presenter = new MinimapPresenter(sources, {
    halfMm: ground.outer?.halfMm ?? sizeMm / 2,
    innerHalfMm: sizeMm / 2,
    entranceX: entrance.x,
    entranceZ: entrance.z,
  });
  scheduler.add(presenter);
  return { camera, presenter };
}
