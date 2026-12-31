import { HEDGEHOG_BONE, HEDGEHOG_SHAPE } from './hedgehogShape';
import { blinkAt, layLids, type RoamerMoves } from './moves';

/** One round of its four short legs takes it so far (mm). */
const STRIDE_MM = 68;

/** The hedgehog (MV-05): trots with its nose to the ground, turns the litter over, listens. */
export const HEDGEHOG_MOVES: RoamerMoves = {
  shape: HEDGEHOG_SHAPE,
  lay(rig, { s, deed, pace, goneMm }) {
    const { body, head, nose, leg, lid } = HEDGEHOG_BONE;
    rig.rest();
    const phase = (goneMm / STRIDE_MM) * 2 * Math.PI;
    const { search, sit } = deed;
    // It shoves its nose under the leaves and throws them aside.
    const shove = Math.sin(s * 5.2);
    const sniff = Math.sin(s * 21) * (0.6 + 0.4 * Math.sin(s * 1.9));
    const breath = 0.6 * Math.sin(s * 3.4);
    const bob = 1.6 * pace * Math.sin(phase * 2);
    rig.shift(body, 0, bob + breath - 3 * search, 3 * search * shove);
    rig.turn(
      body,
      0.09 * search - 0.07 * sit,
      0.05 * search * shove,
      0.05 * pace * Math.sin(phase),
    );
    const looks = 0.45 * sit * Math.sin(s * 1.1) + 0.12 * pace * Math.sin(s * 1.7);
    const down = 0.2 * pace + 0.42 * search - 0.3 * sit;
    rig.turn(head, down + 0.13 * search * shove, looks + 0.38 * search * Math.sin(s * 2.6));
    rig.turn(nose, 0.07 * sniff, 0.05 * Math.sin(s * 17));
    layLids(rig, lid, blinkAt(s, 4.1));
    for (let k = 0; k < 4; k++) {
      const [side, hind] = [k % 2, k > 1];
      const step = phase + (side === 0 ? 0 : Math.PI) + (hind ? Math.PI * 0.9 : 0);
      const digs = hind ? 0 : 0.3 * search * Math.sin(s * 9 + side * Math.PI);
      rig.turn(leg + k, -0.42 * pace * Math.sin(step) - digs);
      rig.shift(leg + k, 0, 4 * pace * Math.max(0, Math.cos(step)), 0);
    }
  },
  liftAt: () => 0,
};
