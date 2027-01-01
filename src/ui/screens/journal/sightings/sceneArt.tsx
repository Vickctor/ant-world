import type { WATCHED_SCENES } from '@domain/progress/Sighting';
import type { ReactNode } from 'react';
import { ANIMAL_PICTURES } from '../../sighting/SightingPicture';
import { SMALL_ART } from './smallArt';

type Scene = (typeof WATCHED_SCENES)[number];

/** `art` drawn at (x, y), `size` times as big; `flip`: it looks the other way. */
function at(art: ReactNode, x: number, y: number, size = 1, flip = false): ReactNode {
  const place = flip ? `translate(${x + 40 * size} ${y})` : `translate(${x} ${y})`;
  return <g transform={`${place} scale(${flip ? -size : size} ${size})`}>{art}</g>;
}

const ANT = (
  <g fill="#2b1b12" stroke="#2b1b12" strokeWidth="2.2">
    <ellipse cx="10" cy="22" rx="8" ry="6" />
    <circle cx="21" cy="21" r="4" />
    <circle cx="31" cy="19" r="5.5" />
    <path d="M20 24l-5 9m7-9 1 10m1-11 8 8m1-17 5-6" fill="none" />
  </g>
);

const GROUND = <path d="M0 35h80" stroke="#b8a37c" strokeWidth="1.4" strokeLinecap="round" />;

/** The scenes, drawn in 80 × 40 (MV-06). */
export const SCENE_ART: Readonly<Record<Scene, ReactNode>> = {
  robinMeal: (
    <>
      {GROUND}
      {at(ANIMAL_PICTURES.robin, 30, -1)}
      <path
        d="M34 13c-4 1-3 6-7 7s-4 6-7 7"
        fill="none"
        stroke="#7fae3a"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M34 13c-4 1-3 6-7 7s-4 6-7 7"
        fill="none"
        stroke="#4e7420"
        strokeWidth="4"
        strokeDasharray="0.6 2.2"
      />
    </>
  ),
  hedgehogMeal: (
    <>
      {GROUND}
      {at(ANIMAL_PICTURES.hedgehog, 38, 2)}
      {at(SMALL_ART.earthworm, 6, 6, 0.9)}
    </>
  ),
  webCatch: (
    <>
      <g fill="none" stroke="#a59c8c" strokeWidth="0.8">
        <path d="M40 20 4 3m36 17L2 26m38-6L22 39m18-19 12 19m-12-19 38 6M40 20 76 3M40 20V1" />
        <path d="M28 14l-3 8 6 8 13 1 9-8-1-9-12-4zM17 9l-4 15 13 13 24-1 16-12-3-15-23-5z" />
      </g>
      {at(SMALL_ART.butterfly, 16, 7, 0.65)}
      <circle cx="59" cy="19" r="5.5" fill="#3b2b1a" />
      <circle cx="52.5" cy="19" r="3" fill="#3b2b1a" />
      <path
        d="M55 16l-4-8m6 6 1-9m-4 16-4 9m7-7 2 9m4-15 7-5m-6 8 9 3"
        fill="none"
        stroke="#3b2b1a"
        strokeWidth="1.4"
      />
    </>
  ),
  cricketEscape: (
    <>
      {GROUND}
      {at(ANIMAL_PICTURES.toad, 1, 3, 0.95)}
      <path d="M37 31c5-14 9-19 15-21" fill="none" stroke="#b8a988" strokeDasharray="2 2.5" />
      {at(SMALL_ART.bushCricket, 48, 0, 0.75)}
    </>
  ),
  dragonflyHunt: (
    <>
      <path d="M4 34c14-4 26-4 40 0" fill="none" stroke="#9cc3cc" strokeWidth="2.4" />
      {at(SMALL_ART.dragonfly, 6, -4)}
      <path d="M50 16h7M51 21h5" stroke="#b8a988" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M65 15c-2-6 4-7 4-1zm3 0c3-5 8-2 3 1z" fill="#bcd6d8" />
      <ellipse cx="67" cy="17" rx="4" ry="2" fill="#3a3128" />
    </>
  ),
  fireflyPair: (
    <>
      {GROUND}
      {at(SMALL_ART.firefly, 42, -4, 0.8)}
      <circle cx="18" cy="30" r="9" fill="#d8ee6a" opacity="0.45" />
      <circle cx="18" cy="31" r="5" fill="#ecf98f" />
      <path d="M9 32c4-4 13-4 18 0-4 3-14 3-18 0z" fill="#8a7452" />
      <path
        d="M4 35c0-8 1-12 4-16M32 35c0-7-1-10-3-13"
        stroke="#6f8f3a"
        strokeWidth="1.6"
        fill="none"
      />
    </>
  ),
  toadStrike: (
    <>
      {GROUND}
      {at(ANIMAL_PICTURES.toad, 1, 2)}
      <path
        d="M35 24c9-2 16 1 24 5"
        fill="none"
        stroke="#d4766e"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {at(ANT, 58, 21, 0.5)}
    </>
  ),
  lizardStrike: (
    <>
      {GROUND}
      {at(ANIMAL_PICTURES.lizard, 14, 0)}
      <path d="M2 16h11M0 22h10M4 10h12" stroke="#b8a988" strokeWidth="1.4" strokeLinecap="round" />
      {at(ANT, 58, 16, 0.5)}
    </>
  ),
  antlionStrike: (
    <>
      {at(SMALL_ART.antlion, 4, -13, 1.8)}
      {at(ANT, 50, 9, 0.42, true)}
      <g fill="#e6cd97">
        <circle cx="45" cy="26" r="1.6" />
        <circle cx="49" cy="20" r="1.3" />
        <circle cx="44" cy="15" r="1.4" />
        <circle cx="52" cy="11" r="1.2" />
        <circle cx="38" cy="22" r="1.2" />
      </g>
    </>
  ),
  ladybirdHunt: (
    <>
      <path d="M0 33c26-3 52-3 80-1" fill="none" stroke="#6f8f3a" strokeWidth="4" />
      {at(SMALL_ART.ladybird, 6, 3, 0.85)}
      <g fill="#9cbf55" stroke="#5f7a2e" strokeWidth="0.8">
        <path d="M47 30c0-6 9-6 10 0zm13 0c0-6 9-6 10 0zm-6-6c0-5 8-5 9 0z" />
        <path d="M47 29l-4-3m17 3-3-3m-3-3-4-3" fill="none" />
      </g>
    </>
  ),
};
