import type { EventSink } from '../core/DomainEvent';
import type { Command } from './Command';
import type { CommandHandler, CommandHandlers } from './CommandHandler';
import type { SimState } from './SimState';

/**
 * The command queue. Commands may arrive at any time; they take effect only at the next
 * tick boundary, in arrival order, so the model always changes between whole steps.
 * A rejected command changes nothing and is reported as a `CommandRejected` event.
 */
export class CommandProcessor {
  readonly #handlers: Readonly<Record<string, CommandHandler<Command>>>;
  readonly #queue: Command[] = [];

  constructor(handlers: CommandHandlers) {
    this.#handlers = handlers;
  }

  enqueue(command: Command): void {
    this.#queue.push(command);
  }

  /** Number of commands waiting for the next tick boundary. */
  get pending(): number {
    return this.#queue.length;
  }

  /** Validates and applies every queued command. Called by the Simulation before each step. */
  applyQueued(state: SimState, events: EventSink): void {
    for (let i = 0; i < this.#queue.length; i++) {
      const command = this.#queue[i];
      if (command !== undefined) {
        this.#applyOne(state, command, events);
      }
    }
    this.#queue.length = 0;
  }

  #applyOne(state: SimState, command: Command, events: EventSink): void {
    // Commands may come from replays or saved logs: never trust the type blindly.
    const type: unknown = command.type;
    const handler =
      typeof type === 'string' && Object.hasOwn(this.#handlers, type)
        ? this.#handlers[type]
        : undefined;
    if (!handler) {
      events.emit({ type: 'CommandRejected', command: String(type), reason: 'unknown-command' });
      return;
    }
    const reason = handler.validate(state, command);
    if (reason !== null) {
      events.emit({ type: 'CommandRejected', command: command.type, reason });
      return;
    }
    handler.apply(state, command, events);
  }
}
