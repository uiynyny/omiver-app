import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  Dumbbell,
  FlaskConical,
  Lightbulb,
  Utensils,
} from 'lucide-react';
import type { BiomarkerDeltaItem, BiomarkerReportResponse } from '../api/user';
import './BiomarkerDeltaReportView.css';

interface Props {
  report: BiomarkerReportResponse;
  downloading: boolean;
  onDownloadPdf: () => void;
  onOpenSchedule?: () => void;
}

const INITIAL_DELTA_LIMIT = 8;

const toneClass = (tone: BiomarkerDeltaItem['tone']): string => {
  if (tone === 'spike') return 'delta-badge delta-badge--spike';
  if (tone === 'up') return 'delta-badge delta-badge--up';
  if (tone === 'down') return 'delta-badge delta-badge--down';
  return 'delta-badge delta-badge--neutral';
};

const BiomarkerDeltaReportView: React.FC<Props> = ({
  report,
  downloading,
  onDownloadPdf,
  onOpenSchedule,
}) => {
  const parsed = report.parsed_report;
  const [toneFilter, setToneFilter] = useState<'all' | 'spike' | 'up' | 'down'>('all');
  const [showAllDeltas, setShowAllDeltas] = useState(false);
  const [openPlans, setOpenPlans] = useState<Record<number, boolean>>({});

  const hasStructured = Boolean(
    parsed &&
      (parsed.timeline.length > 0 ||
        parsed.deltas.length > 0 ||
        parsed.insights.length > 0 ||
        parsed.plan_sections.length > 0 ||
        parsed.summary_paragraphs.length > 0),
  );

  const filteredDeltas = useMemo(() => {
    const items = parsed?.deltas ?? [];
    if (toneFilter === 'all') return items;
    return items.filter((d) => d.tone === toneFilter);
  }, [parsed?.deltas, toneFilter]);

  const visibleDeltas = useMemo(() => {
    if (showAllDeltas || filteredDeltas.length <= INITIAL_DELTA_LIMIT) {
      return filteredDeltas;
    }
    return filteredDeltas.slice(0, INITIAL_DELTA_LIMIT);
  }, [filteredDeltas, showAllDeltas]);

  const toneCounts = useMemo(() => {
    const items = parsed?.deltas ?? [];
    return {
      all: items.length,
      spike: items.filter((d) => d.tone === 'spike').length,
      up: items.filter((d) => d.tone === 'up').length,
      down: items.filter((d) => d.tone === 'down').length,
    };
  }, [parsed?.deltas]);

  if (!hasStructured || !parsed) {
    return (
      <div className="delta-report stack-sm">
        <div className="report-frame">
          <iframe
            srcDoc={report.report}
            title={`Biomarker Report ${report.primary_id}`}
            className="report-iframe"
            sandbox=""
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        </div>
        <button
          type="button"
          className="btn btn--secondary btn--block"
          onClick={onDownloadPdf}
          disabled={downloading}
          aria-busy={downloading}
        >
          <Download size={16} aria-hidden="true" />
          {downloading ? 'Preparing PDF...' : 'Download PDF Report'}
        </button>
      </div>
    );
  }

  return (
    <div className="delta-report stack">
      {/* 1. Testing Timeline */}
      {parsed.timeline.length > 0 && (
        <section className="delta-block delta-timeline">
          <div className="delta-block__head">
            <CalendarClock size={15} aria-hidden="true" />
            <span>Testing Timeline</span>
          </div>
          <ul className="delta-timeline__list">
            {parsed.timeline.map((item, idx) => (
              <li key={idx} className="delta-timeline__item">
                {item.label && <strong className="delta-timeline__label">{item.label}</strong>}
                <span className="delta-timeline__detail">{item.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 2. Biomarker Delta Analysis */}
      {parsed.deltas.length > 0 && (
        <section className="delta-block stack-sm">
          <div className="delta-block__head delta-block__head--between">
            <span className="row" style={{ gap: '6px' }}>
              <FlaskConical size={15} aria-hidden="true" />
              <span>Biomarker Deltas</span>
            </span>
            <span className="delta-count tabular">{parsed.deltas.length} tracked</span>
          </div>

          {parsed.deltas.length > INITIAL_DELTA_LIMIT && (
            <div className="delta-filters" role="group" aria-label="Filter biomarker trends">
              {(
                [
                  ['all', `All (${toneCounts.all})`],
                  ['spike', `Spike (${toneCounts.spike})`],
                  ['up', `Up (${toneCounts.up})`],
                  ['down', `Down (${toneCounts.down})`],
                ] as const
              )
                .filter(([key]) => key === 'all' || toneCounts[key] > 0)
                .map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`delta-filter${toneFilter === key ? ' delta-filter--active' : ''}`}
                    onClick={() => {
                      setToneFilter(key);
                      setShowAllDeltas(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
            </div>
          )}

          <div className="delta-cards">
            {visibleDeltas.map((delta, idx) => (
              <article key={`${delta.name}-${idx}`} className={`delta-card delta-card--${delta.tone}`}>
                <div className="delta-card__top">
                  <div className="delta-card__titles">
                    <h3 className="delta-card__name">{delta.name}</h3>
                    {delta.subtitle && <p className="delta-card__sub">{delta.subtitle}</p>}
                  </div>
                  {delta.trajectory && (
                    <span className={toneClass(delta.tone)}>{delta.trajectory}</span>
                  )}
                </div>

                {delta.readings.length > 0 && (
                  <div className="delta-readings tabular">
                    {delta.readings.map((r, rIdx) => (
                      <div key={rIdx} className="delta-reading">
                        <span className="delta-reading__label">{r.label}</span>
                        <span className="delta-reading__val">{r.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {delta.significance && (
                  <p className="delta-card__sig">{delta.significance}</p>
                )}
              </article>
            ))}
          </div>

          {filteredDeltas.length > INITIAL_DELTA_LIMIT && (
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--block"
              onClick={() => setShowAllDeltas((v) => !v)}
            >
              {showAllDeltas
                ? 'Show fewer biomarkers'
                : `Show all ${filteredDeltas.length} biomarkers`}
            </button>
          )}
        </section>
      )}

      {/* 3. Metabolomics Research Insights */}
      {(parsed.insights_intro.length > 0 || parsed.insights.length > 0) && (
        <section className="delta-block delta-insights stack-sm">
          <div className="delta-block__head">
            <Lightbulb size={15} aria-hidden="true" />
            <span>{parsed.insights_title || 'Metabolomics Insights'}</span>
          </div>
          {parsed.insights_intro.map((intro, idx) => (
            <p key={idx} className="delta-insights__intro">{intro}</p>
          ))}
          {parsed.insights.length > 0 && (
            <ul className="delta-insights__list">
              {parsed.insights.map((item, idx) => (
                <li key={idx} className="delta-insights__item">
                  {item.label && <strong>{item.label}: </strong>}
                  <span>{item.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 4. Collapsible Weekly Diet & Exercise Plans */}
      {parsed.plan_sections.map((section, sIdx) => {
        const isOpen = !!openPlans[sIdx];
        const Icon = section.kind === 'diet' ? Utensils : section.kind === 'exercise' ? Dumbbell : FlaskConical;
        return (
          <section key={sIdx} className="delta-plan">
            <button
              type="button"
              className="delta-plan__toggle"
              onClick={() => setOpenPlans((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))}
              aria-expanded={isOpen}
            >
              <span className="row" style={{ gap: '8px', minWidth: 0 }}>
                <Icon size={15} aria-hidden="true" />
                <span className="delta-plan__title">{section.title}</span>
              </span>
              <span className="row" style={{ gap: '6px', flexShrink: 0 }}>
                <span className="delta-plan__count">{section.rows.length} days</span>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </span>
            </button>

            {isOpen && (
              <div className="delta-plan__body stack-sm">
                {section.rationale && (
                  <p className="delta-plan__rationale">{section.rationale}</p>
                )}
                {section.rows.map((row, rIdx) => (
                  <div key={rIdx} className="delta-day-card">
                    <div className="delta-day-card__day">{row.day}</div>
                    <dl className="delta-day-card__fields">
                      {row.fields.map((f, fIdx) => (
                        <div key={fIdx} className="delta-day-card__row">
                          <dt>{f.label}</dt>
                          <dd>{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
                {onOpenSchedule && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm btn--block"
                    onClick={onOpenSchedule}
                  >
                    Open interactive Weekly Schedule
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}

      {/* 5. Plain summary fallback paragraphs */}
      {parsed.summary_paragraphs.length > 0 && (
        <section className="delta-block stack-sm">
          {parsed.summary_paragraphs.map((para, idx) => (
            <p key={idx} className="delta-card__sig">{para}</p>
          ))}
        </section>
      )}

      {/* Prominent Download PDF Action */}
      <div className="delta-actions">
        <button
          type="button"
          className="btn btn--primary btn--block"
          onClick={onDownloadPdf}
          disabled={downloading}
          aria-busy={downloading}
        >
          <Download size={16} aria-hidden="true" />
          {downloading ? 'Preparing PDF...' : 'Download Biomarker Delta PDF'}
        </button>
      </div>
    </div>
  );
};

export default BiomarkerDeltaReportView;
