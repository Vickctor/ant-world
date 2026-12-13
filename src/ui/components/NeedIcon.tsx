import type { NeedKind } from '@application/presenters/HudPresenter';

export interface NeedIconProps {
  readonly kind: NeedKind;
}

/**
 * A meter's ink drawing: a drop of honeydew for sugar, a small beetle for protein, a water
 * drop for water, a drop over the soil for humidity. Drawn in the current colour, so the
 * meter's status colours it.
 */
export function NeedIcon({ kind }: NeedIconProps) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {kind === 'sugar' && (
        <path
          d="M8 1.5C6.2 4.6 3.8 7 3.8 9.9a4.2 4.2 0 0 0 8.4 0C12.2 7 9.8 4.6 8 1.5Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
      )}
      {kind === 'protein' && (
        <g fill="currentColor" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round">
          <ellipse cx="8" cy="9.6" rx="3.1" ry="4" stroke="none" />
          <circle cx="8" cy="4.3" r="1.6" stroke="none" />
          <path
            d="M5.2 7.6 2.6 6.2M5 10 2.2 10.4M5.4 12.4 3 14.4M10.8 7.6l2.6-1.4M11 10l2.8.4M10.6 12.4l2.4 2M7.2 3 6 1.2M8.8 3 10 1.2"
            fill="none"
          />
        </g>
      )}
      {kind === 'water' && (
        <g stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
          <path
            d="M8 1.5C6.2 4.6 3.8 7 3.8 9.9a4.2 4.2 0 0 0 8.4 0C12.2 7 9.8 4.6 8 1.5Z"
            fill="none"
          />
          <path d="M6 10.4a2 2 0 0 0 2 2" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'humidity' && (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M8 1.5C6.9 3.4 5.4 4.9 5.4 6.7a2.6 2.6 0 0 0 5.2 0C10.6 4.9 9.1 3.4 8 1.5Z"
            fill="currentColor"
            strokeWidth="0.6"
          />
          <path d="M1.5 11.5h13M3 14h2.5M7 14h2M10.5 14H13" fill="none" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}
