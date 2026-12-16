import { type AntAgents, STATE_IDLE, STEP_WANDER, TASK_NEST } from './AntAgents';

/** Ant slot `i` lets go of what it was doing, whatever that was (it was hurt, or caught). */
export function dropWork(agents: AntAgents, i: number): void {
  agents.step[i] = STEP_WANDER;
  agents.state[i] = STATE_IDLE;
  agents.task[i] = TASK_NEST;
  agents.item[i] = -1;
}
