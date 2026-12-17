import type { WeatherKind } from '@application/presenters/HudPresenter';

export interface WeatherIconProps {
  readonly kind: WeatherKind;
  readonly size?: number;
}

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** The sun's rays around (8, 8). */
const RAYS =
  'M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.3 1.3M11.7 11.7 13 13M3 13l1.3-1.3M11.7 4.3 13 3';
const CLOUD = 'M4.2 12.4h7.4a2.6 2.6 0 0 0 .2-5.2 3.6 3.6 0 0 0-6.9-.7 2.9 2.9 0 0 0-.7 5.9Z';

/**
 * The weather's ink drawing (M1-09): sun, cloud, rain, a cracked dry sun, a hot sun, and a
 * cloud with snowflakes (M4-01). Drawn in the current colour.
 */
export function WeatherIcon({ kind, size = 16 }: WeatherIconProps) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      {kind === 'clear' && (
        <g {...STROKE}>
          <circle cx="8" cy="8" r="3" />
          <path d={RAYS} />
        </g>
      )}
      {kind === 'overcast' && <path d={CLOUD} {...STROKE} />}
      {kind === 'rain' && (
        <g {...STROKE}>
          <path d="M4.2 9.4h7.4a2.6 2.6 0 0 0 .2-5.2 3.6 3.6 0 0 0-6.9-.7 2.9 2.9 0 0 0-.7 5.9Z" />
          <path d="M5 11.4 4.2 13.6M8 11.4l-.8 2.2M11 11.4l-.8 2.2" />
        </g>
      )}
      {kind === 'drought' && (
        <g {...STROKE}>
          <circle cx="8" cy="6" r="2.6" />
          <path d="M8 1v.8M3 6h.8M12.2 6h.8M4.5 2.5l.6.6M11.5 2.5l-.6.6" />
          <path d="M1.5 12.5h13M5 12.5l1 1.6M9.5 12.5l-.8 1.8M12 12.5l1 1.2" />
        </g>
      )}
      {kind === 'snow' && (
        <g {...STROKE}>
          <path d="M4.2 9.4h7.4a2.6 2.6 0 0 0 .2-5.2 3.6 3.6 0 0 0-6.9-.7 2.9 2.9 0 0 0-.7 5.9Z" />
          <path d="M5 11.4v2.2M3.9 12.5h2.2M11 11.4v2.2M9.9 12.5h2.2M8 13v1.6" />
        </g>
      )}
      {kind === 'heat' && (
        <g {...STROKE}>
          <circle cx="8" cy="8" r="3.4" fill="currentColor" />
          <path d={RAYS} />
        </g>
      )}
    </svg>
  );
}
