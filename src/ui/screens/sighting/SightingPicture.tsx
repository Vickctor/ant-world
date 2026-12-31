import type { SightingKind } from '@application/controllers/SightingController';
import type { ReactNode } from 'react';
import styles from './SightingMark.module.css';

/** The animal at the screen's edge, small (MV-01, MV-05). */
export function SightingPicture({ kind }: { readonly kind: SightingKind }) {
  return (
    <svg viewBox="0 0 40 40" className={styles.picture} aria-hidden="true" focusable="false">
      {ANIMAL_PICTURES[kind]}
    </svg>
  );
}

/** Drawn in 40 × 40; the journal's page shows them too (MV-06). */
export const ANIMAL_PICTURES: Readonly<Record<SightingKind, ReactNode>> = {
  robin: (
    <>
      <path d="M27 22 38 31l-3 2-12-5z" fill="#54452f" />
      <path d="M8 15c0-6 5-9 10-9 7 0 11 5 13 12 1 6-3 13-11 13C12 31 8 24 8 15z" fill="#7d6a46" />
      <path d="M9 21c2 7 6 10 11 10 4 0 7-2 9-5-6 0-12-2-15-7z" fill="#e9dfca" />
      <path d="M8 15c0-5 4-8 8-8 4 1 5 5 5 9 0 5-3 9-7 10-4-2-6-6-6-11z" fill="#d9652a" />
      <path d="M8 13 2 15l6 2z" fill="#2b211a" />
      <circle cx="13" cy="13" r="1.9" fill="#1a120d" />
      <circle cx="12.4" cy="12.4" r="0.6" fill="#fff" />
      <path d="M17 31v5m5-5v5" stroke="#6e4b33" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  hedgehog: (
    <>
      <path
        d="M9 28 6 25l2-2-3-4 4 0-2-5 5 1 0-5 4 3 2-5 4 4 4-3 1 5 5-1-1 5 4 2-3 3 3 4-3 3z"
        fill="#5a4430"
      />
      <path d="M12 21c-5 1-9 4-10 7 3 2 9 2 14 1z" fill="#b08a5c" />
      <circle cx="2.6" cy="27.8" r="1.6" fill="#1a120d" />
      <circle cx="8.6" cy="24.6" r="1.1" fill="#1a120d" />
      <path d="M13 29v3m13-3v3" stroke="#6e4b33" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15 20l3-4m3 7 3-5m2 6 3-4m-9-5 2-4" stroke="#d9c39a" strokeWidth="1.1" />
    </>
  ),
  squirrel: (
    <>
      <path d="M27 34c9-1 11-9 8-15-2-5-1-8 1-12-9 0-13 7-11 14 1 4 0 7-3 9z" fill="#b4521f" />
      <path d="M13 34c-1-8 1-14 7-16 6 1 8 7 7 16z" fill="#c9642a" />
      <path d="M14 33c0-5 1-9 4-10 2 3 2 7 1 10z" fill="#f1e6d2" />
      <path d="M7 17c1-5 5-8 9-8 4 1 6 4 5 8-2 4-8 5-14 0z" fill="#c9642a" />
      <path d="m15 10 1-6 3 6zm-3 0 0-5 3 4z" fill="#8a3a14" />
      <circle cx="12.6" cy="14" r="1.4" fill="#1a120d" />
      <circle cx="9.5" cy="22" r="2.4" fill="#8c5a2c" />
      <path d="M17 23 11 22" stroke="#8a3a14" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  toad: (
    <>
      <path d="M5 30c-1-9 5-17 16-18 9 0 14 7 14 14 0 5-4 7-14 7S6 33 5 30z" fill="#7a5f3c" />
      <path d="M8 31c-4-3-3-8 2-9m17 11v-5m-13 5 6-4" stroke="#5a4329" strokeWidth="2.4" />
      <circle cx="28" cy="13" r="4" fill="#d9a23a" />
      <path d="M26 13h4.4" stroke="#1a120d" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 24c5 2 9 2 13-1" fill="none" stroke="#3b2b1a" strokeWidth="1.4" />
      <g fill="#a9733f">
        <circle cx="13" cy="19" r="1.4" />
        <circle cx="18" cy="16.5" r="1.2" />
        <circle cx="17" cy="22" r="1.3" />
      </g>
    </>
  ),
  lizard: (
    <>
      <path
        d="M3 33c7 2 12-2 12-8 0-7 6-13 15-17 4-1 7 2 4 5-6 4-10 7-11 13-2 9-13 13-20 7z"
        fill="#6f8f3a"
      />
      <path d="m18 20-7-4m13 8 6 3m-6-12-4-7m8 9 6 3" stroke="#5a4329" strokeWidth="2" />
      <path d="M17 27c1-6 5-11 11-14" stroke="#4a3520" strokeWidth="1.8" strokeDasharray="2 2" />
      <circle cx="31.5" cy="10" r="1.2" fill="#1a120d" />
    </>
  ),
};
