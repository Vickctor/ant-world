import { CommandGlyph } from './CommandGlyph';
import type { CommandIcon } from './commandIcons';
import styles from './IconWell.module.css';

/**
 * A dark well with an icon, in the portrait's place on a card without one (M5-02j); `lively`
 * glows while a tool waits for a click.
 */
export function IconWell({ icon, lively }: { icon: CommandIcon; lively?: boolean }) {
  return (
    <div className={styles.well} data-lively={lively || undefined} aria-hidden="true">
      <span className={styles.disc}>
        <CommandGlyph icon={icon} size={40} />
      </span>
    </div>
  );
}
