import type { Animation, AnimationChannel, Root } from '@gltf-transform/core';
import { CONTRACT } from './contract.ts';
import type { SourceClip, SourceCreatureItem } from './sourceManifest.ts';

/** The required clips are there, and every clip of the manifest is keyed at 30 fps and loops. */
export function checkClips(root: Root, itemId: string, item: SourceCreatureItem): string[] {
  const problems: string[] = [];
  const animations = new Map(root.listAnimations().map((a) => [a.getName(), a]));
  const wanted = CONTRACT.preyClips[itemId] ?? CONTRACT.requiredClips;
  for (const clip of [...wanted, ...(CONTRACT.ownClips[itemId] ?? [])]) {
    if (!animations.has(clip) || !item.clips[clip]) {
      problems.push(`${itemId}: hiányzik a kötelező '${clip}' klip`);
    }
  }
  for (const [name, clip] of Object.entries(item.clips)) {
    const animation = animations.get(name);
    if (!animation) continue;
    if (clip.fps !== CONTRACT.clipFps) {
      problems.push(`${name}: ${clip.fps} fps, ${CONTRACT.clipFps} kell`);
    }
    const problem = firstChannelProblem(animation, name, clip);
    if (problem !== null) {
      problems.push(problem);
    }
  }
  return problems;
}

/** A clip is reported once: by its first channel that is keyed wrong or does not loop. */
function firstChannelProblem(animation: Animation, name: string, clip: SourceClip): string | null {
  for (const channel of animation.listChannels()) {
    const problem = checkChannel(channel, name, clip);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/** One channel: a key on each of the frames 0..N, and the last key equal to the first. */
function checkChannel(channel: AnimationChannel, name: string, clip: SourceClip): string | null {
  const input = channel.getSampler()?.getInput();
  const output = channel.getSampler()?.getOutput();
  if (!input || !output) {
    return null;
  }
  const keys = input.getCount();
  const duration = input.getMax([])[0] ?? 0;
  if (keys !== clip.frames + 1 || Math.abs(duration - clip.frames / clip.fps) > 1e-3) {
    return `${name}: ${keys} kulcskocka ${duration.toFixed(3)} s alatt, ${clip.frames + 1} kell 0..${clip.frames} képkockán`;
  }
  const first = output.getElement(0, []);
  const last = output.getElement(keys - 1, []);
  const gap = Math.max(...first.map((v, i) => Math.abs(v - (last[i] ?? 0))));
  if (gap > CONTRACT.loopTolerance) {
    const target = channel.getTargetNode()?.getName();
    return `${name}: nem hurkolódik (${target} ${channel.getTargetPath()}: az utolsó kocka ${gap.toExponential(1)}-del eltér)`;
  }
  return null;
}
