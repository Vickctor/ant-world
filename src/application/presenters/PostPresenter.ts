import type { HuntOutcome } from '@domain/hunt/HuntBalance';
import type { RejectionCode } from '@domain/sim/Command';
import type { GuardController } from '../controllers/GuardController';
import { fightStrength } from '../huntInfo';
import type { SimulationPort } from '../SimulationPort';
import type { PostInfo, SquadRest } from '../squadsInfo';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** What a post guards: the entrance, a plant's known aphids, or a place. */
export type PostTarget = 'entrance' | 'aphids' | 'place';

/** How a post is: nobody keeps it, its guards are all in squads, fight, rest in the nest, are coming, or are there. */
export type PostState = 'empty' | 'away' | 'fighting' | SquadRest | 'going' | 'weak' | 'strong';

export interface PostCard {
  /** 0: the entrance's, which the player has not marked. */
  readonly slot: number;
  readonly target: PostTarget;
  readonly state: PostState;
  readonly guards: number;
  /** How many of them are soldiers, each worth two (M8-01b). */
  readonly soldiers: number;
  readonly arrived: number;
  /** Its guards the player called into a squad. */
  readonly called: number;
}

/** The latest news of a post: too few to stop the spider, or how they fought it. */
export interface PostNews {
  readonly slot: number;
  readonly kind: 'warned' | 'won' | 'gaveUp' | 'over';
  /** The guards there (warned), or those lost. */
  readonly count: number;
}

export interface PostsViewModel {
  /** False without a colony. */
  readonly available: boolean;
  readonly posts: readonly PostCard[];
  /** As many marked posts as there can be. */
  readonly full: boolean;
  readonly armed: boolean;
  /** From this many guards a post drives the spider off. */
  readonly strong: number;
  readonly news: PostNews | null;
  readonly rejection: RejectionCode | null;
}

const NOTHING: PostsViewModel = {
  available: false,
  posts: [],
  full: false,
  armed: false,
  strong: 0,
  news: null,
  rejection: null,
};

export interface PostPanelRules {
  readonly most: number;
  readonly strong: number;
  /** Aphids this near a post are what it guards (mm). */
  readonly nearMm: number;
  /** The garden's plants, by their index. */
  readonly plants: readonly { readonly x: number; readonly z: number }[];
  /** How long news or a refused order is told (real ms). */
  readonly toldMs: number;
}

/** The guard posts (MS-10, ADR-0071): their cards, the tool that marks one, the news. */
export class PostPresenter extends Presenter<PostsViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: GuardController;
  readonly #rules: PostPanelRules;
  readonly #news: Told<PostNews>;
  readonly #rejected: Told<RejectionCode>;

  constructor(port: SimulationPort, controller: GuardController, rules: PostPanelRules) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#rules = rules;
    this.#news = new Told(port, rules.toldMs);
    this.#rejected = new Told(port, rules.toldMs);
    const tell = (news: PostNews) => this.#news.tell(news);
    this.listen(
      port.on('GuardsWarned', ({ slot, guards }) => tell({ slot, kind: 'warned', count: guards })),
      port.on('GuardsFought', ({ slot, outcome, lost }) =>
        tell({ slot, kind: kindOf(outcome), count: lost }),
      ),
      port.on('CommandRejected', ({ command, reason }) => {
        if (command === 'PlacePost') this.#rejected.tell(reason);
      }),
      controller.onChange(() => {
        if (controller.armed) this.#rejected.clear();
        this.refresh();
      }),
    );
  }

  protected compute(): PostsViewModel {
    const info = this.#port.query({ type: 'Squads' });
    if (!info) return NOTHING;
    const strongAt = info.strongAt > 0 ? info.strongAt : this.#rules.strong;
    const cards = info.posts.map((post) => this.#card(post, strongAt, info.might));
    return {
      available: true,
      posts: cards,
      full: info.posts.filter(({ slot }) => slot > 0).length >= this.#rules.most,
      armed: this.#controller.armed,
      strong: strongAt,
      news: this.#news.current,
      rejection: this.#rejected.current,
    };
  }

  #card(post: PostInfo, strongAt: number, might: number): PostCard {
    const { slot, guards, soldiers, arrived, called } = post;
    return {
      slot,
      target: this.#targetOf(post),
      state: this.#stateOf(post, strongAt, might),
      guards,
      soldiers,
      arrived,
      called,
    };
  }

  #stateOf(post: PostInfo, strongAt: number, might: number): PostState {
    const { guards, soldiers, called, arrived, rest, fighting } = post;
    if (guards === 0) return called > 0 ? 'away' : 'empty';
    if (fighting) return 'fighting';
    if (rest) return rest;
    if (arrived < guards) return 'going';
    return fightStrength(guards, soldiers, might) >= strongAt ? 'strong' : 'weak';
  }

  #targetOf({ slot, x, z }: PostInfo): PostTarget {
    if (slot === 0) return 'entrance';
    for (const { plant, known } of this.#port.query({ type: 'Aphids' })?.colonies ?? []) {
      const at = this.#rules.plants[plant];
      if (known && at && Math.hypot(at.x - x, at.z - z) <= this.#rules.nearMm) return 'aphids';
    }
    return 'place';
  }
}

function kindOf(outcome: HuntOutcome): PostNews['kind'] {
  if (outcome === 'killed' || outcome === 'drivenOff') return 'won';
  return outcome === 'gaveUp' ? 'gaveUp' : 'over';
}
