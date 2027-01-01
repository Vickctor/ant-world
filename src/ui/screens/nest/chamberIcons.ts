import type { NestChamberKind } from '@application/presenters/nestOverview';
import type { CommandIcon } from '../console/commandIcons';

/** The drawn icon of each kind of chamber, on its sign and in the nest's list. */
export const CHAMBER_ICONS: Readonly<Record<NestChamberKind, CommandIcon>> = {
  founding: 'home',
  brood: 'eggs',
  sun: 'sun',
  store: 'honeydew',
  wintering: 'wintering',
  rest: 'rest',
  queen: 'queen',
  waste: 'waste',
  hollow: 'nest',
  treasury: 'treasury',
};
