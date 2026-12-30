import antPortrait from '../assets/console/portrait_ant.jpg';
import caterpillarPortrait from '../assets/console/portrait_cat.jpg';
import queenPortrait from '../assets/console/portrait_queen.jpg';
import spiderPortrait from '../assets/console/portrait_spider.jpg';

/** The portraits of the console's selection and of the player's profile. */
export const PORTRAITS = {
  ant: antPortrait,
  queen: queenPortrait,
  spider: spiderPortrait,
  caterpillar: caterpillarPortrait,
} as const;

export type PortraitKind = keyof typeof PORTRAITS;
