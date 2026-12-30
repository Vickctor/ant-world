import type { ProfilePicture as Picture } from '@application/ports/ProfileStore';
import styles from './ProfilePicture.module.css';
import { PORTRAITS } from './portraits';

/** The player's round picture; what it shows is told in words beside it. */
export function ProfilePicture({ picture, size }: { picture: Picture; size: number }) {
  return (
    <img
      className={styles.picture}
      src={PORTRAITS[picture]}
      width={size}
      height={size}
      alt=""
      data-picture={picture}
    />
  );
}
