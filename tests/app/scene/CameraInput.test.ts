import { CameraInput, type DragTool } from '@app/scene/CameraInput';
import type { CameraRig } from '@view3d/scene/CameraRig';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** As much of a canvas as the input needs. */
class FakeCanvas extends EventTarget {
  readonly getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 });
  readonly setPointerCapture = () => {};
  readonly releasePointerCapture = () => {};
  readonly hasPointerCapture = () => false;
}

function setup(tool: DragTool | null = null) {
  const canvas = new FakeCanvas();
  const rig = { orbit: vi.fn(), pan: vi.fn(), zoom: vi.fn() };
  const tap = vi.fn();
  const target = { cameraRig: rig as unknown as CameraRig, root: { viewportHeight: 100 } };
  new CameraInput(canvas as unknown as HTMLCanvasElement, target, tap, tool);
  const send = (type: string, pointerId: number, clientX: number, clientY: number, more = {}) => {
    const init = { pointerId, clientX, clientY, button: 0, shiftKey: false, pointerType: 'touch' };
    canvas.dispatchEvent(Object.assign(new Event(`pointer${type}`), { ...init, ...more }));
  };
  return { rig, tap, send };
}

const armedTool = () => ({
  ...{ begin: vi.fn(() => true), move: vi.fn(), end: vi.fn(), cancel: vi.fn() },
});

describe('the camera’s gestures by finger (M8-16)', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { pointerLockElement: null });
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('takes a finger that rolled a little for a tap, but not the mouse', () => {
    const { tap, send } = setup();
    send('down', 1, 100, 50);
    send('move', 1, 106, 52);
    send('up', 1, 106, 52);
    expect(tap).toHaveBeenCalledExactlyOnceWith(
      expect.closeTo(0.06),
      expect.closeTo(-0.04),
      false,
      true,
    );
    const mouse = { pointerType: 'mouse' };
    send('down', 1, 100, 50, mouse);
    send('move', 1, 106, 52, mouse);
    send('up', 1, 106, 52, mouse);
    expect(tap).toHaveBeenCalledOnce();
  });

  it('zooms with two, picks nothing after, and slides on with the one left', () => {
    const { rig, tap, send } = setup();
    send('down', 1, 80, 50);
    send('down', 2, 120, 50);
    send('move', 2, 140, 50);
    send('move', 2, 160, 50);
    expect(rig.zoom).toHaveBeenCalled();
    expect(rig.pan).not.toHaveBeenCalled();
    send('up', 1, 80, 50);
    send('move', 2, 165, 50);
    expect(rig.pan).toHaveBeenLastCalledWith(5, 0, 100);
    send('up', 2, 165, 50);
    expect(tap).not.toHaveBeenCalled();
  });

  it('puts the drawing away at a second finger, and at a press the browser takes', () => {
    const tool = armedTool();
    const { send } = setup(tool);
    send('down', 1, 80, 50);
    send('down', 2, 120, 50);
    send('up', 2, 120, 50);
    send('up', 1, 80, 50);
    expect(tool.cancel).toHaveBeenCalledOnce();
    send('down', 1, 80, 50);
    send('cancel', 1, 80, 50);
    expect(tool.cancel).toHaveBeenCalledTimes(2);
    expect(tool.end).not.toHaveBeenCalled();
  });
});
