import type { GaugeNote, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import type { NeedMeter } from '@application/presenters/HudPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { AppProps } from './App';
import styles from './App.module.css';
import type { AppUi } from './appUi';
import { useViewModel } from './hooks/useViewModel';
import { t } from './i18n/t';
import { EventColumn } from './screens/actions/EventColumn';
import { BeastSection } from './screens/BeastSection';
import { ChamberSuggestionCard } from './screens/ChamberSuggestionCard';
import { DecisionNoteCard } from './screens/DecisionNoteCard';
import { DepartureNotices } from './screens/DepartureNotices';
import { FeastSection } from './screens/FeastSection';
import { FlightNews } from './screens/FlightNews';
import { ForestNotice } from './screens/ForestNotice';
import { GroundsNews } from './screens/GroundsSection';
import { GrowthNews } from './screens/GrowthCard';
import { SightingNotice } from './screens/journal/sightings/SightingNotice';
import { ReturnDecisions } from './screens/ReturnDecisions';
import { SeasonNotice } from './screens/SeasonNotice';
import { SoftwareDrawingNotice } from './screens/SoftwareDrawingNotice';
import { StampNoticeCard } from './screens/StampNoticeCard';
import { StormSection } from './screens/StormSection';
import { SaveFallbackNotice } from './screens/saves/SaveFallbackNotice';
import { UpdateNotice } from './screens/UpdateNotice';
import { WebSection } from './screens/WebSection';
import { WildsNews } from './screens/WildsSection';

/**
 * The top right corner (ADR-0105): the cloudburst, the feast, the web, the decision note, a meter's
 * worse level,
 * the colony's quiet news, then the events of the alarm, entrance, guards, trails and squads.
 */
export function AppNews(props: {
  app: AppProps;
  ui: AppUi;
  onNewColony: (() => void) | undefined;
}) {
  const { app, ui } = props;
  const { journal } = app;
  return (
    <EventColumn actions={app.squads}>
      {journal?.returns && <ReturnDecisions returns={journal.returns} dig={app.suggestion} />}
      {journal?.storm && <StormSection storm={journal.storm} />}
      {journal?.feast && <FeastSection feast={journal.feast} />}
      {journal?.web && <WebSection web={journal.web} />}
      {journal?.beasts && <BeastSection beasts={journal.beasts} />}
      {journal?.flight && <FlightNews {...journal.flight} />}
      {journal?.growth && <GrowthNews growth={journal.growth} />}
      {journal?.grounds && <GroundsNews grounds={journal.grounds} />}
      {journal?.wilds && <WildsNews wilds={journal.wilds} />}
      {journal?.notes && (
        <DecisionNoteCard
          notes={journal.notes}
          onChoose={(option) => journal.onChooseNote?.(option)}
          onDismiss={() => journal.onDismissNote?.()}
        />
      )}
      {journal && (
        <GaugeNews
          gauges={journal.gauges}
          open={ui.gauge}
          onOpen={(kind) => {
            ui.setGauge(kind);
            journal.gauges.open(kind);
          }}
        />
      )}
      <Notices app={app} ui={ui} onNewColony={props.onNewColony} />
    </EventColumn>
  );
}

/** The quiet news: departures, the forest, a chamber's suggestion, stamps, the season, the save. */
function Notices(props: { app: AppProps; ui: AppUi; onNewColony: (() => void) | undefined }) {
  const { departures, antCard, journal, saves } = props.app;
  if (!departures) return null;
  return (
    <DepartureNotices
      news={departures.presenter}
      onOpen={(antId) => antCard?.selection.select(antId)}
      onDismiss={departures.onDismiss}
      onNewColony={props.onNewColony}
      extra={
        <>
          {props.app.update && <UpdateNotice {...props.app.update} />}
          {props.app.softwareDrawing && <SoftwareDrawingNotice />}
          {props.app.forestNews && <ForestNotice {...props.app.forestNews} />}
          {props.app.suggestion && <ChamberSuggestionCard {...props.app.suggestion} />}
          {journal && (
            <StampNoticeCard
              notice={journal.stampNotice}
              onOpen={() => props.ui.openBook('stamps')}
              onDismiss={journal.onDismissStampNotice}
            />
          )}
          {journal && (
            <SightingNotice
              sightings={journal.sightings}
              onOpen={() => props.ui.openBook('sightings')}
            />
          )}
          {journal?.seasonNews && (
            <SeasonNotice
              news={journal.seasonNews}
              onDismiss={() => journal.onDismissSeasonNews?.()}
            />
          )}
          {saves && <SaveFallbackNotice saves={saves.presenter} />}
        </>
      }
    />
  );
}

/** A meter's new, worse level, once (M2-07e): a click opens its explanation. */
function GaugeNews(props: {
  gauges: ViewModelSource<GaugesViewModel>;
  open: NeedMeter['kind'] | null;
  onOpen: (kind: NeedMeter['kind']) => void;
}) {
  const { news } = useViewModel(props.gauges);
  if (!news || news.kind === props.open) return null;
  return <GaugeLine kind={news.kind} level={news.level} onOpen={() => props.onOpen(news.kind)} />;
}

function GaugeLine(props: {
  kind: NeedMeter['kind'];
  level: GaugeNote['level'];
  onOpen: () => void;
}) {
  const text = t('gauges.news', {
    need: t(`hud.need.${props.kind}`),
    level: t(`gauges.level.${props.level}`).toLowerCase(),
  });
  return (
    <button
      type="button"
      className={styles.gaugeNews}
      onClick={props.onOpen}
      data-testid="gauge-news"
    >
      {text}
    </button>
  );
}
