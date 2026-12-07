import type { KnowledgeEntry, SupportedLanguage } from '../../types/knowledge.ts';
import { pickLocalized } from '../i18n/translations.ts';
import { runQuranEngine } from './quranEngine.ts';
import { runTafsirEngine } from './tafsirEngine.ts';
import { runHadithEngine } from './hadithEngine.ts';
import { runHistoryEngine } from './historyEngine.ts';
import { runPaulEngine } from './paulEngine.ts';
import { runComparativeEngine } from './comparativeEngine.ts';

export interface ResearchReport {
  topic: string;
  language: SupportedLanguage;
  generatedAt: string;
  insufficientEvidence: boolean;
  sections: {
    quranCount: number;
    tafsirCount: number;
    hadithCount: number;
    historicalCount: number;
    comparativeCount: number;
  };
  markdown: string;
  citations: KnowledgeEntry[];
}

export function runResearchEngine(
  entries: KnowledgeEntry[],
  topic: string,
  language: SupportedLanguage
): ResearchReport {
  const quran = runQuranEngine(entries, topic, 5);
  const tafsir = runTafsirEngine(entries, topic, 4);
  const hadith = runHadithEngine(entries, topic, 4);
  const history = runHistoryEngine(entries, topic, 4);
  const paul = runPaulEngine(entries, topic, 4);
  const comparative = runComparativeEngine(topic, language);

  const allCitations = [...quran, ...tafsir, ...hadith, ...paul, ...history];
  const insufficientEvidence = allCitations.length === 0 && comparative.length === 0;

  const isRtl = language === 'ar' || language === 'ur';
  const lines: string[] = [];

  if (insufficientEvidence) {
    lines.push(
      isRtl
        ? `# تقرير بحثي: ${topic}\n\nلم يتوفر دليل موثوق كافٍ في قاعدة المعرفة حول هذا الموضوع تحديداً. يرجى طرح موضوع مرتبط بسيرة عيسى عليه السلام، أو النصوص القرآنية، أو الأحاديث الصحيحة، أو تاريخ المسيحية المبكرة وبولس.`
        : `# Research Report: ${topic}\n\nInsufficient verified evidence was found in the Knowledge Base for this specific topic. Please query a subject within the biography of Isa (AS), Quran/Tafsir, Hadith, Paul, or early Christian history.`
    );
  } else {
    lines.push(isRtl ? `# تقرير بحثي موثّق: ${topic}` : `# Documented Research Report: ${topic}`);
    lines.push(
      isRtl
        ? `> منهجية التوثيق: يفصل هذا التقرير بين النص القرآني القطعي، والحديث النبوي الصحيح، والتفسير المعتبر، والدراسة التاريخية.`
        : `> Methodology: Strictly distinguishes Quranic revelation, authenticated Hadith, classical Tafsir, and historical scholarship.`
    );

    if (quran.length > 0) {
      lines.push(isRtl ? `\n## أولاً: الشواهد القرآنية` : `\n## 1. Quranic Evidence`);
      for (const q of quran) {
        lines.push(`### ${pickLocalized(q.title, language)} (${q.surahName} ${q.ayahNumber})`);
        if (q.arabicOriginal) lines.push(`> ${q.arabicOriginal}`);
        const tr = q.translations?.[language] || q.translations?.en;
        if (tr) lines.push(`${tr.text} — *(${tr.translator})*`);
        lines.push(pickLocalized(q.summary, language));
      }
    }

    if (tafsir.length > 0) {
      lines.push(isRtl ? `\n## ثانياً: التفسير المعتبر` : `\n## 2. Classical Tafsir`);
      for (const t of tafsir) {
        lines.push(`- **${pickLocalized(t.title, language)}** — ${t.tafsirBook} (${t.mufassir}, ${t.volume || ''} ${t.page || ''})`);
        lines.push(`  ${pickLocalized(t.summary, language)}`);
      }
    }

    if (hadith.length > 0) {
      lines.push(isRtl ? `\n## ثالثاً: الأحاديث النبوية الصحيحة` : `\n## 3. Authenticated Hadith`);
      for (const h of hadith) {
        lines.push(`### ${pickLocalized(h.title, language)} (${h.hadithCollection} #${h.hadithNumber} · ${h.hadithGrade})`);
        if (h.arabicOriginal) lines.push(`> ${h.arabicOriginal}`);
        lines.push(pickLocalized(h.summary, language));
      }
    }

    if (paul.length > 0 || history.length > 0) {
      lines.push(isRtl ? `\n## رابعاً: التحليل التاريخي والمصادر المسيحية` : `\n## 4. Historical Analysis & Christian Sources`);
      for (const item of [...paul, ...history]) {
        lines.push(`- **${pickLocalized(item.title, language)}** (${item.historicalAuthor || ''})`);
        lines.push(`  ${pickLocalized(item.summary, language)}`);
      }
    }

    if (comparative.length > 0) {
      lines.push(isRtl ? `\n## خامساً: المقارنة العقدية والتاريخية` : `\n## 5. Comparative Creed & History`);
      for (const c of comparative) {
        lines.push(`### ${pickLocalized(c.topic, language)}`);
        lines.push(`- **${isRtl ? 'الموقف الإسلامي' : 'Islamic Position'}**: ${pickLocalized(c.islamicPosition, language)} (${c.islamicSources})`);
        lines.push(`- **${isRtl ? 'التطور التاريخي الكنسي' : 'Conciliar Development'}**: ${pickLocalized(c.christianDevelopment, language)} (${c.christianSources})`);
      }
    }

    lines.push(isRtl ? `\n## قائمة المراجع والروابط` : `\n## Bibliography & Source Links`);
    allCitations.forEach((c, idx) => {
      lines.push(`${idx + 1}. ${pickLocalized(c.title, language)} — ${c.sourceUrl} (${c.updatedAt})`);
    });
  }

  return {
    topic,
    language,
    generatedAt: new Date().toISOString(),
    insufficientEvidence,
    sections: {
      quranCount: quran.length,
      tafsirCount: tafsir.length,
      hadithCount: hadith.length,
      historicalCount: history.length + paul.length,
      comparativeCount: comparative.length,
    },
    markdown: lines.join('\n'),
    citations: allCitations,
  };
}
