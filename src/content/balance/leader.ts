/**
 * A squad's leader (M10-04, ADR-0135; the game's own numbers): its ants hold an insect this
 * many times as well, more with every task the leader has seen through, up to `most` more.
 */
export const LEADER_BALANCE = { base: 0.05, perDeed: 0.03, most: 0.3 } as const;
