/**
 * What was over the size limits when they came (M2-02b, ADR-0033). Both lists may only
 * shrink: a file or a function is split when it is next changed, and its entry goes.
 */

/** Source files longer than the limit then, at their length then (lines). */
export const LONG_FILES: Readonly<Record<string, number>> = {
  'src/app/colonyLabor.ts': 415,
  'src/app/spike/gardenProps.ts': 417,
  'src/application/LocalSimulationPort.ts': 462,
  'src/application/presenters/DebugPresenter.ts': 483,
  'src/domain/colony/Brood.ts': 433,
  'src/domain/labor/LaborAllocator.ts': 462,
  'tools/assets/validate.ts': 466,
};

/**
 * Functions too long or too complex then: how many `biome-ignore` comments for the size rules
 * each file holds. The count must match: a new one is refused, a removed one is struck here.
 */
export const SIZE_SUPPRESSIONS: Readonly<Record<string, number>> = {
  'src/app/colonyLabor.ts': 1,
  'src/app/debug/saveBench.ts': 1,
  'src/app/scene/SelectionView.ts': 1,
  'src/app/spike/SpikePanel.tsx': 1,
  'src/app/spike/SpikeScene.ts': 1,
  'src/app/spike/SpikeWorld.ts': 1,
  'src/app/spike/gardenProps.ts': 3,
  'src/app/startGame.tsx': 1,
  'src/application/LocalSimulationPort.ts': 1,
  'src/domain/agents/Locomotion.ts': 2,
  'src/domain/agents/RouteFollower.ts': 2,
  'src/domain/climate/MoistureRules.ts': 2,
  'src/domain/colony/Brood.ts': 3,
  'src/domain/labor/ColonyLabor.ts': 1,
  'src/domain/labor/DemandPlanner.ts': 1,
  'src/domain/labor/LaborActivities.ts': 1,
  'src/domain/labor/LaborAllocator.ts': 2,
  'src/domain/nav/DistanceField.ts': 1,
  'src/domain/nav/NavSpace.ts': 5,
  'src/domain/nav/Pathfinder.ts': 2,
  'src/domain/rules/BroodDevelopment.ts': 1,
  'src/domain/rules/BroodSiting.ts': 1,
  'src/domain/soil/VoxelGrid.ts': 1,
  'src/domain/soil/soilCommandHandlers.ts': 1,
  'src/domain/world/FoodSystem.ts': 2,
  'src/domain/world/PlantNav.ts': 1,
  'src/domain/world/SurfaceNav.ts': 1,
  'src/domain/world/markCommandHandlers.ts': 1,
  'src/meshing/surfaceNets.ts': 4,
  'src/ui/screens/ColonyPanel.tsx': 1,
  'src/view3d/assets/bakeCopies.ts': 1,
  'src/view3d/crowd/CrowdLod.ts': 1,
  'src/view3d/crowd/SnapshotCrowdWriter.ts': 1,
  'src/view3d/crowd/placeholderAnt.ts': 1,
  'src/view3d/garden/AphidView.ts': 1,
  'src/view3d/garden/GardenDecorView.ts': 1,
  'src/view3d/garden/GrassField.ts': 1,
  'src/view3d/nest/BroodView.ts': 1,
  'src/view3d/picking/GroundPicker.ts': 1,
  'src/view3d/picking/pickInstance.ts': 1,
  'tools/assets/bakeAnim.ts': 1,
  'tools/assets/build.ts': 1,
  'tools/assets/cli.ts': 1,
  'tools/assets/validate.ts': 3,
};
