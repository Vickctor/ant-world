import { t } from '../../i18n/t';
import styles from './CommandGrid.module.css';
import { COMMAND_ICONS, type CommandIcon } from './commandIcons';

/** One button of the grid. */
export interface Command {
  readonly label: string;
  readonly hint: string;
  readonly icon: CommandIcon;
  readonly testId: string;
  readonly onClick: () => void;
  readonly key?: string;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  /** The bottom row's emergencies, red; `hot` while the colony is in danger. */
  readonly tone?: 'danger' | 'hot';
}

export interface CommandGridProps {
  readonly commands: readonly Command[];
  /** The self-closing entrance's switch beside „Bejárat lezárása”; omitted while locked. */
  readonly auto?: { readonly on: boolean; readonly onToggle: () => void };
}

/**
 * The console's commands (ADR-0105): three by three, the bottom row the three emergencies. The
 * key of a command stands in its corner; the keys themselves are bound where the actions are.
 */
export function CommandGrid({ commands, auto }: CommandGridProps) {
  return (
    <section
      className={styles.grid}
      aria-label={t('layout.console.commands')}
      data-testid="actions"
    >
      {commands.map((command) => (
        <CommandButton key={command.testId} command={command} />
      ))}
      {auto && (
        <label className={styles.auto} title={t('layout.cmd.autoHint')}>
          <input
            type="checkbox"
            checked={auto.on}
            onChange={auto.onToggle}
            data-testid="auto-seal-toggle"
          />
          {t('layout.cmd.auto')}
        </label>
      )}
    </section>
  );
}

function CommandButton({ command }: { command: Command }) {
  const hint = command.key
    ? `${command.hint} (${t('layout.cmd.key', { key: command.key })})`
    : command.hint;
  return (
    <button
      type="button"
      className={styles.button}
      data-tone={command.tone}
      aria-pressed={command.pressed}
      disabled={command.disabled}
      title={hint}
      data-testid={command.testId}
      onClick={command.onClick}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 22 22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={COMMAND_ICONS[command.icon]} />
      </svg>
      <span className={styles.label}>{command.label}</span>
      {command.key && (
        <span className={styles.key} aria-hidden="true">
          {command.key}
        </span>
      )}
    </button>
  );
}
