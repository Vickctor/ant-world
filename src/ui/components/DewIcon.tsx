/** A dewdrop (M5-02d): the forecast's mark for an hour with dew on the grass. */
export function DewIcon({ size = 10 }: { readonly size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
      <path
        d="M8 2.2C6.4 5 4.6 7 4.6 9.6a3.4 3.4 0 0 0 6.8 0C11.4 7 9.6 5 8 2.2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={1}
        strokeLinejoin="round"
      />
    </svg>
  );
}
