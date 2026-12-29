import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from 'react';

/** With Shift, or held long enough, a button moves this many at once. */
const BIG_STEP = 10;
/** A finger held this long (ms) starts to repeat, this often. */
const HOLD_MS = 420;
const REPEAT_MS = 130;
/** After this many repeats the steps are bigger: a big colony is counted in tens. */
const SMALL_STEPS = 10;

export interface StepButtonProps {
  readonly label: string;
  readonly testId: string;
  readonly className: string | undefined;
  readonly disabled: boolean;
  readonly onStep: (count: number) => void;
  readonly children: ReactNode;
}

/** A − or a + (M8-16): with the mouse a click is one step, a finger held on it goes on. */
export function StepButton(props: StepButtonProps) {
  const { label, testId, className, disabled, onStep, children } = props;
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef(0);
  const held = useRef(false);
  const stop = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled, stop]);
  const hold = (event: PointerEvent) => {
    held.current = false;
    if (event.pointerType === 'mouse') return;
    let repeats = 0;
    const again = () => {
      held.current = true;
      repeats++;
      step.current(repeats > SMALL_STEPS ? BIG_STEP : 1);
      timer.current = window.setTimeout(again, REPEAT_MS);
    };
    stop();
    timer.current = window.setTimeout(again, HOLD_MS);
  };
  const click = (event: MouseEvent) => {
    stop();
    // The click that ends a hold is not another step.
    if (!held.current) onStep(event.shiftKey ? BIG_STEP : 1);
    held.current = false;
  };
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      disabled={disabled}
      data-testid={testId}
      data-holds="true"
      onPointerDown={hold}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={click}
    >
      {children}
    </button>
  );
}
