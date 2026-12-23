import { SPELL_KINDS, type SpellKind } from '@domain/story/WinterSpell';
import { formatInteger } from '@ui/i18n/format';
import { t } from '@ui/i18n/t';
import { Choice, Group } from './debugParts';

/** One press grows this much mould (mg). */
const DEBUG_MOULD_MG = 2;

/** The winter's events and the mould (M10-03), to try them on demand. */
export function WinterGroup(props: {
  onSpell: (kind: SpellKind) => void;
  onMould: (mg: number) => void;
}) {
  return (
    <Group title={t('debug.winter')}>
      <Choice label={t('debug.winterSpell')}>
        {SPELL_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            data-testid={`debug-spell-${kind}`}
            onClick={() => props.onSpell(kind)}
          >
            {t(`debug.spell.${kind}`)}
          </button>
        ))}
      </Choice>
      <Choice label={t('debug.addMould')}>
        <button
          type="button"
          data-testid="debug-add-mould"
          onClick={() => props.onMould(DEBUG_MOULD_MG)}
        >
          {t('debug.addWasteButton', { mg: formatInteger(DEBUG_MOULD_MG) })}
        </button>
      </Choice>
    </Group>
  );
}
