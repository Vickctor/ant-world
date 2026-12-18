import type { FoodItem } from '@domain/world/FoodItem';
import type { FoodItemInfo } from '../gardenInfo';

/** A piece of the garden's food, as plain data. */
export function foodItemInfo(item: FoodItem): FoodItemInfo {
  return {
    id: item.id,
    kind: item.kind,
    scale: item.scale,
    x: item.x,
    z: item.z,
    yaw: item.yaw,
    spoiled: item.spoiled,
    rotting: item.rotting,
    left: item.leftShare,
  };
}
