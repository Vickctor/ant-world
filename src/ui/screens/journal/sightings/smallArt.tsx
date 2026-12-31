import type { SightingKind } from '@application/controllers/SightingController';
import type { WATCHED_ANIMALS } from '@domain/progress/Sighting';
import type { ReactNode } from 'react';

type SmallOne = Exclude<(typeof WATCHED_ANIMALS)[number], SightingKind>;

const INK = '#1a120d';

/** A fly's or a bee's glassy wings over its back. */
const WINGS = (
  <path
    d="M20 19C14 8 20 3 25 5c4 3 1 10-5 14zm1 0c5-10 13-10 15-6 1 4-7 7-15 6z"
    fill="#cfd9da"
    opacity="0.85"
  />
);

/** The small animals of the forest, drawn in 40 × 40 (MV-06). */
export const SMALL_ART: Readonly<Record<SmallOne, ReactNode>> = {
  antlion: (
    <>
      <path d="M1 15h38L24 37h-8z" fill="#cfae74" />
      <path d="M6 15h28l-9 19h-9z" fill="#a98450" />
      <path d="M10 15h20l-7 17h-6z" fill="#8a683c" />
      <ellipse cx="20" cy="32" rx="5" ry="4" fill="#5a4329" />
      <path d="M17 29c-4-3-4-7-1-9m7 9c4-3 4-7 1-9" fill="none" stroke={INK} strokeWidth="1.8" />
    </>
  ),
  ladybird: (
    <>
      <path d="M9 27l-4 4m11-2-2 5m11-5 2 5m6-7 4 4" stroke={INK} strokeWidth="1.8" />
      <path d="M6 27C6 15 13 9 21 9s13 7 13 18z" fill="#c8301c" />
      <path d="M29 14c5 1 8 6 8 11l-4 2c0-5-1-9-4-13z" fill={INK} />
      <g fill={INK}>
        <circle cx="13" cy="19" r="2.3" />
        <circle cx="20" cy="14" r="2.2" />
        <circle cx="21" cy="22" r="2.5" />
        <circle cx="28" cy="21" r="2" />
      </g>
      <circle cx="34.6" cy="19.5" r="1.2" fill="#fff" />
    </>
  ),
  butterfly: (
    <>
      <path
        d="M19 19C13 6 4 4 3 9c-1 7 7 12 16 12zm2 0C27 6 36 4 37 9c1 7-7 12-16 12z"
        fill="#d9822b"
      />
      <path
        d="M19 21C10 21 6 27 9 32c4 4 9-3 10-11zm2 0c9 0 13 6 10 11-4 4-9-3-10-11z"
        fill="#c4611f"
      />
      <g fill="#3b2b1a">
        <circle cx="9" cy="12" r="2" />
        <circle cx="31" cy="12" r="2" />
      </g>
      <path d="M20 14v16" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M20 14 16 6m4 8 4-8" stroke={INK} strokeWidth="1" />
    </>
  ),
  bumblebee: (
    <>
      {WINGS}
      <ellipse cx="20" cy="25" rx="14" ry="9" fill="#2a2018" />
      <path
        d="M26 17.2c-3 4-3 12 0 15.6 3-1 4-2 5-3.3-2-3-2-6 0-9-1-1.5-3-2.6-5-3.3z"
        fill="#e2b031"
      />
      <path
        d="M15 16.7c-2 5-2 12 0 16.6-3-.5-5-1.5-6-2.6-1-3-1-8 0-11.4 2-1.4 4-2.2 6-2.6z"
        fill="#e2b031"
      />
      <path d="M9 19.3c-4 3-4 8 0 11.4-1-4-1-8 0-11.4z" fill="#f3ead6" />
      <circle cx="33" cy="24" r="4" fill={INK} />
    </>
  ),
  bee: (
    <>
      {WINGS}
      <ellipse cx="16" cy="25" rx="11" ry="6" fill="#d8982f" />
      <path d="M9 20.5v9m5-10.5v12m5-11.5v11" stroke="#3b2414" strokeWidth="2.4" />
      <circle cx="27" cy="23" r="5" fill="#9a6a30" />
      <circle cx="33" cy="24" r="3.4" fill="#3b2414" />
      <path d="M35 21.5l3-3m-13 9-2 5m6-5 1 5" stroke="#3b2414" strokeWidth="1.4" />
    </>
  ),
  dragonfly: (
    <>
      <path
        d="M24 18C18 6 12 2 9 4c-1 4 6 11 15 14zm2 0C27 5 31 0 34 2c2 4-2 12-8 16z"
        fill="#bcd6d8"
      />
      <path
        d="M24 20C16 23 8 30 10 33c4 2 11-5 14-13zm2 0c1 9 5 16 8 15 3-3-1-11-8-15z"
        fill="#a9c8cc"
      />
      <path d="M26 19 3 21" stroke="#2f7f8a" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="27" cy="19" rx="4.5" ry="3" fill="#2a6670" />
      <circle cx="33" cy="19" r="3" fill="#4a3a1c" />
    </>
  ),
  firefly: (
    <>
      <circle cx="12" cy="25" r="11" fill="#d8ee6a" opacity="0.45" />
      <circle cx="12" cy="25" r="6" fill="#ecf98f" />
      <path d="M13 21c6-6 14-7 19-3 0 5-9 10-17 10z" fill="#4a3826" />
      <path d="M31 16c4 0 6 2 6 5-2 2-5 1-7-1z" fill="#8a5a38" />
      <path d="M36 17l3-4M20 27l-1 5m7-7 1 5" stroke={INK} strokeWidth="1.2" />
    </>
  ),
  midges: (
    <g stroke={INK} strokeWidth="1" strokeLinecap="round">
      {(
        [
          ...([
            [8, 10],
            [20, 6],
            [31, 12],
            [13, 20],
          ] as const),
          ...([
            [25, 19],
            [34, 25],
            [7, 30],
            [19, 30],
            [28, 33],
          ] as const),
        ] as const
      ).map(([x, y]) => (
        <path key={x} d={`M${x - 2} ${y}h4m-3-1-2-3m3 3 2-3m-3 5-1 3m3-3 1 3`} fill="none" />
      ))}
    </g>
  ),
  bushCricket: (
    <>
      <path d="M12 23C10 12 7 8 4 8c1 8 1 16 1 24" fill="none" stroke="#5f8a2c" strokeWidth="2.6" />
      <path d="M6 24c8-7 18-9 27-6 3 2 3 5 0 7-9 4-19 4-27-1z" fill="#76a336" />
      <path d="M7 22c8-6 16-7 21-5-5 3-13 5-21 5z" fill="#4f7a24" />
      <path
        d="M33 18c1-8-3-13-12-15m13 15c3-6 3-9 2-13"
        fill="none"
        stroke="#3f5f1e"
        strokeWidth="1"
      />
      <circle cx="33" cy="20" r="1.2" fill={INK} />
      <path d="M19 26l-2 6m9-6 1 6" stroke="#4f7a24" strokeWidth="1.6" />
    </>
  ),
  snail: (
    <>
      <path d="M3 32c6-3 20-1 25-3 3-2 3-8 6-9 3 0 4 3 3 6-2 5-6 7-12 7H3z" fill="#b59a72" />
      <circle cx="17" cy="19" r="11" fill="#a8743c" />
      <path
        d="M17 19c0-3 5-2 5 1 0 5-8 6-10 1-1-6 5-10 10-8"
        fill="none"
        stroke="#6a4420"
        strokeWidth="2"
      />
      <path d="M34 20l-1-6m3 6 2-5" stroke="#8d744f" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  earthworm: (
    <>
      <path
        d="M4 29c6 6 11-1 13-7s7-12 12-6c3 4-1 8 3 11"
        fill="none"
        stroke="#c07a68"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M17 22c1-4 3-6 5-7" fill="none" stroke="#d99a80" strokeWidth="5.6" />
      <path
        d="M4 29c6 6 11-1 13-7s7-12 12-6c3 4-1 8 3 11"
        fill="none"
        stroke="#8c5044"
        strokeWidth="5"
        strokeDasharray="0.6 2.4"
      />
    </>
  ),
  woodlice: (
    <>
      <path d="M5 27c1-10 9-15 17-14 8 0 13 6 13 14z" fill="#6f7276" />
      <path
        d="M11 27c0-6 1-10 3-12m3 12c0-7 0-11 1-14m5 14c0-7 0-11-1-14m6 14c0-6-1-10-3-13"
        fill="none"
        stroke="#44474b"
        strokeWidth="1.2"
      />
      <path
        d="M9 27l-2 4m7-4-1 4m7-4v4m6-4 1 4m4-4 2 4m3-8 4-4"
        stroke="#44474b"
        strokeWidth="1.4"
      />
      <circle cx="32" cy="22.5" r="1.1" fill={INK} />
    </>
  ),
  millipede: (
    <>
      <path
        d="M4 27c8 4 12-2 15-8s9-7 16-4"
        fill="none"
        stroke="#6b5a44"
        strokeWidth="9"
        strokeDasharray="0.9 1.3"
      />
      <path
        d="M4 27c8 4 12-2 15-8s9-7 16-4"
        fill="none"
        stroke="#2e2622"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M36 14l3-4m-4 5 5-1" stroke="#2e2622" strokeWidth="1.2" />
    </>
  ),
  springtails: (
    <>
      <path
        d="M3 34c10-26 26-26 33-9"
        fill="none"
        stroke="#b8a988"
        strokeWidth="1"
        strokeDasharray="2 2.5"
      />
      <g fill="#7b6d8a">
        <path d="M14 13c4-5 11-5 14-1 0 5-9 7-14 1z" />
        <circle cx="29" cy="11" r="2.8" />
        <path d="M2 34c2-3 6-4 9-2 1 3-6 5-9 2z" />
      </g>
      <path d="M31 9l4-3M16 15l-6 5m9-3 0 4m5-5 2 4" stroke="#55496a" strokeWidth="1.2" />
      <circle cx="30" cy="10.5" r="0.8" fill={INK} />
    </>
  ),
};
