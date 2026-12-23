import type { ColonyController, RuleOptions } from '@application/controllers/ColonyController';
import type { DirectivesViewModel } from '@application/presenters/DirectivesPresenter';
import type { ColonyRule, RuleData } from '@domain/colonyRules/ColonyRules';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ColonyPanel.module.css';

/** The colony's rules as sentences (M10-11): pick, order, switch off or drop them. */
export function RulesSection({
  model,
  controller,
}: {
  readonly model: DirectivesViewModel;
  readonly controller: ColonyController;
}) {
  const { rules, ruleSlots } = model;
  const options = controller.ruleOptions;
  const set = (next: readonly ColonyRule[]) => controller.setRules(next);
  return (
    <div data-testid="colony-rules">
      <h2 className={styles.heading} title={t('rules.hint')}>
        {t('rules.heading')}
      </h2>
      <p className={styles.crew}>
        {t('rules.slots', {
          used: formatInteger(rules.length),
          all: formatInteger(ruleSlots),
        })}
      </p>
      {rules.map((rule, k) => (
        <RuleRow
          // biome-ignore lint/suspicious/noArrayIndexKey: a rule is its place in the list.
          key={k}
          rule={rule}
          options={options}
          first={k === 0}
          onChange={(next) => set(rules.with(k, { ...rule, ...next }))}
          onUp={() => set(rules.with(k - 1, rule).with(k, rules[k - 1] ?? rule))}
          onRemove={() => set(rules.toSpliced(k, 1))}
        />
      ))}
      <button
        type="button"
        className={styles.link}
        disabled={rules.length >= ruleSlots}
        data-testid="rule-add"
        onClick={() => set([...rules, options.fresh])}
      >
        {t('rules.add')}
      </button>
    </div>
  );
}

interface RuleRowProps {
  readonly rule: RuleData;
  readonly options: RuleOptions;
  readonly first: boolean;
  readonly onChange: (change: Partial<ColonyRule>) => void;
  readonly onUp: () => void;
  readonly onRemove: () => void;
}

function RuleRow({ rule, options, first, onChange, onUp, onRemove }: RuleRowProps) {
  const sendsAnts = options.works.includes(rule.act);
  return (
    <p className={styles.choice} data-testid="rule-row" data-active={rule.active || undefined}>
      <input
        type="checkbox"
        checked={rule.on}
        aria-label={t('rules.on')}
        onChange={(event) => onChange({ on: event.target.checked })}
      />{' '}
      {t('rules.if')}{' '}
      <select
        value={rule.when}
        aria-label={t('rules.condition')}
        data-testid="rule-when"
        onChange={(event) => onChange({ when: event.target.value as ColonyRule['when'] })}
      >
        {options.conditions.map((when) => (
          <option key={when} value={when}>
            {t(`rules.when.${when}`)}
          </option>
        ))}
      </select>
      , {t('rules.so')}{' '}
      {sendsAnts && (
        <select
          value={rule.count}
          aria-label={t('rules.count')}
          data-testid="rule-count"
          onChange={(event) => onChange({ count: Number(event.target.value) })}
        >
          {options.counts.map((count) => (
            <option key={count} value={count}>
              {t('rules.ants', { count: formatInteger(count) })}
            </option>
          ))}
        </select>
      )}{' '}
      <select
        value={rule.act}
        aria-label={t('rules.action')}
        data-testid="rule-act"
        onChange={(event) => onChange({ act: event.target.value as ColonyRule['act'] })}
      >
        {options.actions.map((act) => (
          <option key={act} value={act}>
            {t(`rules.act.${act}`)}
          </option>
        ))}
      </select>
      {rule.active && <strong> {t('rules.active')}</strong>}{' '}
      {!first && (
        <button type="button" className={styles.link} onClick={onUp}>
          {t('rules.up')}
        </button>
      )}
      <button type="button" className={styles.link} onClick={onRemove}>
        {t('rules.remove')}
      </button>
    </p>
  );
}
