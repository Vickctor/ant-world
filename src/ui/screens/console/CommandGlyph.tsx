import { COMMAND_ICONS, type CommandIcon } from './commandIcons';

/** One of the console's drawn icons, `size` px across, in the text's colour (ADR-0105). */
export function CommandGlyph({ icon, size }: { icon: CommandIcon; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={COMMAND_ICONS[icon]} />
    </svg>
  );
}
