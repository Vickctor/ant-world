import type { PreyKind } from '../prey/PreyBalance';
import type { FoodKind } from '../world/FoodItem';

/** What a killed insect is as a piece of food (MS-09, content/balance/food.ts). */
export const PREY_MEAT = {
  beetle: 'preyBeetle',
  nymph: 'preyNymph',
  larva: 'preyLarva',
  caterpillar: 'preyCaterpillar',
  spider: 'preySpider',
  carabus: 'preyCarabus',
  grub: 'preyGrub',
  elater: 'preyElater',
} as const satisfies Record<PreyKind, FoodKind>;
