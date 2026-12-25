import { BrowserMachine, type MachineWindow } from '@infrastructure/feedback/BrowserMachine';
import { describe, expect, it } from 'vitest';

function fakeWindow() {
  const target = new EventTarget();
  const source = Object.assign(target, {
    innerWidth: 1_366,
    innerHeight: 768,
    devicePixelRatio: 1.25,
    navigator: { userAgent: 'Test/1', hardwareConcurrency: 4 },
  }) as unknown as MachineWindow;
  const fail = (message: string) =>
    target.dispatchEvent(Object.assign(new Event('error'), { message }));
  return { source, fail };
}

describe('BrowserMachine (ADR-0156)', () => {
  it('tells what the browser tells, and what it does not as unknown', () => {
    const machine = new BrowserMachine(fakeWindow().source);
    expect(machine.read()).toMatchObject({
      browser: 'Test/1',
      graphics: null,
      cores: 4,
      memoryGb: null,
      widthPx: 1_366,
      errors: [],
    });
  });

  it('keeps the last five errors, shortened', () => {
    const { source, fail } = fakeWindow();
    const machine = new BrowserMachine(source);
    for (let i = 0; i < 7; i++) fail(`${i}${'x'.repeat(500)}`);
    const { errors } = machine.read();
    expect(errors.map((text) => text[0])).toEqual(['2', '3', '4', '5', '6']);
    expect(errors[0]).toHaveLength(200);
  });
});
