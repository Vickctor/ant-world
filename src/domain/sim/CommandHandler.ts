import type { EventSink } from '../core/DomainEvent';
import type { Command, CommandOf, CommandType, RejectionCode } from './Command';
import type { SimState } from './SimState';

/** Validates and applies one kind of command. */
export interface CommandHandler<C extends Command> {
  /** Returns why the command cannot be applied now, or null. Must not change the state. */
  validate(state: SimState, command: C): RejectionCode | null;
  /** Applies a validated command. */
  apply(state: SimState, command: C, events: EventSink): void;
}

/** One handler for every command type; a missing handler is a compile error. */
export type CommandHandlers = { readonly [K in CommandType]: CommandHandler<CommandOf<K>> };
