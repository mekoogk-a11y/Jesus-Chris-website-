import { useState } from 'react';
import type { KnowledgeEntry, SupportedLanguage, TimelineEvent } from '../types/knowledge.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { EvidenceCard } from './EvidenceCard.tsx';

interface TimelineViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  events: TimelineEvent[];
  entries: KnowledgeEntry[];
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
}

export function TimelineView({
  lang,
  t,
  events,
  entries,
  bookmarkedIds,
  onToggleBookmark,
}: TimelineViewProps) {
  const [eraFilter, setEraFilter] = useState<'all' | TimelineEvent['era']>('all');
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');

  const visibleEvents = events.filter((e) => eraFilter === 'all' || e.era === eraFilter);
  const activeEvent = visibleEvents.find((e) => e.id === selectedEventId) || visibleEvents[0];
  const linkedEntries = activeEvent
    ? entries.filter((entry) => activeEvent.evidenceIds.includes(entry.id))
    : [];

  const eraLabels: Record<'all' | TimelineEvent['era'], string> = {
    all: t.filterAll,
    prophetic: lang === 'ar' ? 'العهد النبوي (الميلاد والرسالة)' : 'Prophetic Era',
    apostolic: lang === 'ar' ? 'القرن الأول وبولس' : 'Apostolic & Paul',
    conciliar: lang === 'ar' ? 'المجامع الكنسية' : 'Ecumenical Councils',
    eschatological: lang === 'ar' ? 'آخر الزمان والنزول' : 'End-Times Descent',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 dark:border-emerald-900/60 pb-5">
        <div>
          <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-50">
            {t.tabTimeline}
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            {lang === 'ar'
              ? 'خريطة زمنية تفاعلية من البشارة والميلاد إلى المجامع التاريخية ونزول عيسى عليه السلام.'
              : 'Interactive chronology from the Annunciation through early councils to the End-Times descent.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#0E1A15] border border-stone-200 dark:border-emerald-950">
          {(['all', 'prophetic', 'apostolic', 'conciliar', 'eschatological'] as const).map((era) => (
            <button
              key={era}
              type="button"
              onClick={() => setEraFilter(era)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                eraFilter === era
                  ? 'bg-white dark:bg-emerald-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {eraLabels[era]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {visibleEvents.map((ev) => {
            const isSelected = activeEvent?.id === ev.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className={`w-full text-start p-4 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#064E3B] text-white border-[#064E3B]'
                    : 'bg-white dark:bg-[#0E1A15] text-stone-900 dark:text-stone-100 border-stone-200 dark:border-emerald-900/60 hover:border-emerald-700'
                }`}
              >
                <p
                  className={`text-xs font-mono-tabular mb-1 ${
                    isSelected ? 'text-amber-200' : 'text-[#8A6320] dark:text-[#D4AF37]'
                  }`}
                >
                  {String(ev.order).padStart(2, '0')} · {pickLocalized(ev.dateLabel, lang)}
                </p>
                <h2 className="text-sm font-semibold leading-snug">
                  {pickLocalized(ev.title, lang)}
                </h2>
                <p
                  className={`mt-1.5 text-xs leading-relaxed ${
                    isSelected ? 'text-emerald-100' : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {pickLocalized(ev.description, lang)}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 space-y-4">
          {activeEvent && (
            <>
              <div className="p-5 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15]">
                <p className="text-xs font-mono-tabular text-[#8A6320] dark:text-[#D4AF37]">
                  {pickLocalized(activeEvent.dateLabel, lang)} · {pickLocalized(activeEvent.sourceNote, lang)}
                </p>
                <h2 className="mt-2 text-xl font-bold text-stone-900 dark:text-stone-100">
                  {pickLocalized(activeEvent.title, lang)}
                </h2>
                <p className="mt-2 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {pickLocalized(activeEvent.description, lang)}
                </p>
              </div>

              <div className="space-y-4">
                {linkedEntries.map((entry) => (
                  <EvidenceCard
                    key={entry.id}
                    entry={entry}
                    lang={lang}
                    t={t}
                    isBookmarked={bookmarkedIds.has(entry.id)}
                    onToggleBookmark={onToggleBookmark}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
