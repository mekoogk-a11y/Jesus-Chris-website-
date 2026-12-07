import type {
  AgentTraceStep,
  KnowledgeEntry,
  OrchestratorResponse,
  SupportedLanguage,
} from '../../types/knowledge.ts';
import { pickLocalized } from '../i18n/translations.ts';
import { runQuranEngine } from './quranEngine.ts';
import { runTafsirEngine } from './tafsirEngine.ts';
import { runHadithEngine } from './hadithEngine.ts';
import { runHistoryEngine } from './historyEngine.ts';
import { runPaulEngine } from './paulEngine.ts';
import { runComparativeEngine } from './comparativeEngine.ts';
import { detectQueryLanguage, isFatwaRequest } from './searchScoring.ts';

export interface GroundedOrchestrationPacket {
  orchestrated: OrchestratorResponse;
  groundedContextPrompt: string;
}

export function orchestrateKnowledgeQuery(
  entries: KnowledgeEntry[],
  rawQuery: string,
  preferredLang?: SupportedLanguage
): GroundedOrchestrationPacket {
  const query = rawQuery.trim();
  const detectedLanguage = preferredLang || detectQueryLanguage(query);
  const fatwaFlag = isFatwaRequest(query);

  const quran = runQuranEngine(entries, query, 4);
  const tafsir = runTafsirEngine(entries, query, 3);
  const hadith = runHadithEngine(entries, query, 3);
  const history = runHistoryEngine(entries, query, 3);
  const paul = runPaulEngine(entries, query, 3);
  const comparativeTopics = runComparativeEngine(query, detectedLanguage);

  const agentTrace: AgentTraceStep[] = [
    {
      engine: 'QURAN ENGINE',
      matchedCount: quran.length,
      status: 'executed',
      note: quran.length ? 'Matched verified Quranic verses' : 'No direct Quranic match above threshold',
    },
    {
      engine: 'TAFSIR ENGINE',
      matchedCount: tafsir.length,
      status: 'executed',
      note: tafsir.length ? 'Retrieved classical Tafsir citations' : 'No direct Tafsir match',
    },
    {
      engine: 'HADITH ENGINE',
      matchedCount: hadith.length,
      status: 'executed',
      note: hadith.length ? 'Retrieved authenticated Hadith narrations' : 'No direct Hadith match',
    },
    {
      engine: 'PAUL ENGINE',
      matchedCount: paul.length,
      status: 'executed',
      note: paul.length ? 'Retrieved Pauline biography & epistle sources' : 'Not triggered by query scope',
    },
    {
      engine: 'HISTORY ENGINE',
      matchedCount: history.length,
      status: 'executed',
      note: history.length ? 'Retrieved historical council & sect records' : 'Not triggered by query scope',
    },
    {
      engine: 'COMPARATIVE ENGINE',
      matchedCount: comparativeTopics.length,
      status: 'executed',
      note: comparativeTopics.length ? 'Matched comparative creed matrix' : 'No comparative matrix triggered',
    },
    {
      engine: 'ORCHESTRATOR',
      matchedCount: quran.length + tafsir.length + hadith.length + paul.length + history.length,
      status: 'executed',
      note: 'Compiled strictly grounded source packet',
    },
  ];

  const totalMatches = quran.length + tafsir.length + hadith.length + paul.length + history.length;
  const insufficientEvidence = totalMatches === 0 || fatwaFlag;

  const isAr = detectedLanguage === 'ar' || detectedLanguage === 'ur';

  let fallbackAnswer = '';
  if (fatwaFlag) {
    fallbackAnswer = isAr
      ? 'تنبيه منهجي: موقع المسيح عليه السلام منصة معرفية وتوثيقية لا يُصدر فتاوى شرعية مستقلة. يُرجى مراجعة أهل العلم والمجامع الفقهية المعتمدة في المسائل التكليفية الخاصة، بينما يمكنني تزويدك بالآيات والأحاديث والمصادر التاريخية الموثقة حول سيرة عيسى عليه السلام.'
      : 'Methodological Notice: Al-Masih (AS) Website is a scholarly research encyclopedia and does not issue independent religious rulings (fatwas). Please consult qualified scholars for personal legal rulings; I can provide verified Quranic, Hadith, Tafsir, and historical references on Isa (AS) and early Christianity.';
  } else if (insufficientEvidence) {
    fallbackAnswer = isAr
      ? 'لم أجد دليلاً موثوقاً كافياً في قاعدة المعرفة المعتمدة يجيب بدقة عن هذا السؤال. يلتزم المحرك بعدم التخمين أو اختراع آية أو حديث أو مصدر غير موثق. يمكنك إعادة صياغة السؤال حول سيرة عيسى عليه السلام، مريم، المعجزات، الحواريين، الصلب والرفع، بولس، المجامع المسيحية، أو أحاديث النزول.'
      : 'Insufficient verified evidence was found in the curated Knowledge Base to answer this query definitively. The knowledge engine never speculates or invents verses, hadiths, or sources. Please ask about the life of Isa (AS), Maryam, miracles, the Hawariyyun, ascension, Paul of Tarsus, Church Councils, or end-times Hadiths.';
  } else {
    const parts: string[] = [];
    if (quran.length > 0) {
      parts.push(
        (isAr ? 'أولاً — من القرآن الكريم:\n' : '1. Quranic Revelation:\n') +
          quran
            .map(
              (q) =>
                `• ${q.surahName} (${q.ayahNumber}): ${pickLocalized(q.summary, detectedLanguage)}`
            )
            .join('\n')
      );
    }
    if (tafsir.length > 0) {
      parts.push(
        (isAr ? 'ثانياً — من كتب التفسير المعتبرة:\n' : '2. Classical Tafsir:\n') +
          tafsir
            .map((t) => `• ${t.tafsirBook} (${t.mufassir}): ${pickLocalized(t.summary, detectedLanguage)}`)
            .join('\n')
      );
    }
    if (hadith.length > 0) {
      parts.push(
        (isAr ? 'ثالثاً — من الحديث النبوي الصحيح:\n' : '3. Authenticated Hadith:\n') +
          hadith
            .map(
              (h) =>
                `• ${h.hadithCollection} (${h.hadithNumber} · ${h.hadithGrade}): ${pickLocalized(
                  h.summary,
                  detectedLanguage
                )}`
            )
            .join('\n')
      );
    }
    if (paul.length > 0 || history.length > 0) {
      parts.push(
        (isAr ? 'رابعاً — التحليل التاريخي والمصادر المسيحية:\n' : '4. Historical & Christian Sources:\n') +
          [...paul, ...history]
            .map(
              (item) =>
                `• ${pickLocalized(item.title, detectedLanguage)} (${item.historicalAuthor || ''}): ${pickLocalized(
                  item.summary,
                  detectedLanguage
                )}`
            )
            .join('\n')
      );
    }
    if (comparativeTopics.length > 0) {
      parts.push(
        (isAr ? 'خامساً — المقارنة العقدية والتاريخية:\n' : '5. Comparative Analysis:\n') +
          comparativeTopics
            .map(
              (c) =>
                `• ${pickLocalized(c.topic, detectedLanguage)}: ${pickLocalized(
                  c.academicAnalysis,
                  detectedLanguage
                )}`
            )
            .join('\n')
      );
    }
    fallbackAnswer = parts.join('\n\n');
  }

  const groundedContextPrompt = JSON.stringify(
    {
      query,
      responseLanguage: detectedLanguage,
      fatwaRequestDetected: fatwaFlag,
      insufficientEvidence,
      verifiedSources: {
        quran: quran.map((q) => ({
          id: q.id,
          surah: q.surahName,
          ayah: q.ayahNumber,
          arabicOriginal: q.arabicOriginal,
          verifiedTranslation: q.translations?.[detectedLanguage] || q.translations?.en || null,
          summary: pickLocalized(q.summary, detectedLanguage),
        })),
        tafsir: tafsir.map((t) => ({
          id: t.id,
          book: t.tafsirBook,
          mufassir: t.mufassir,
          volume: t.volume,
          page: t.page,
          summary: pickLocalized(t.summary, detectedLanguage),
        })),
        hadith: hadith.map((h) => ({
          id: h.id,
          collection: h.hadithCollection,
          number: h.hadithNumber,
          grade: h.hadithGrade,
          narrator: h.narrator,
          arabicOriginal: h.arabicOriginal,
          verifiedTranslation: h.translations?.[detectedLanguage] || h.translations?.en || null,
          summary: pickLocalized(h.summary, detectedLanguage),
        })),
        paulAndHistory: [...paul, ...history].map((item) => ({
          id: item.id,
          title: pickLocalized(item.title, detectedLanguage),
          author: item.historicalAuthor,
          work: item.historicalWork,
          summary: pickLocalized(item.summary, detectedLanguage),
        })),
        comparative: comparativeTopics.map((c) => ({
          topic: pickLocalized(c.topic, detectedLanguage),
          islamicPosition: pickLocalized(c.islamicPosition, detectedLanguage),
          christianDevelopment: pickLocalized(c.christianDevelopment, detectedLanguage),
          academicAnalysis: pickLocalized(c.academicAnalysis, detectedLanguage),
        })),
      },
    },
    null,
    2
  );

  return {
    orchestrated: {
      query,
      detectedLanguage,
      synthesisMode: 'structured_knowledge_engine',
      insufficientEvidence,
      answer: fallbackAnswer,
      sections: {
        quran,
        tafsir,
        hadith,
        history,
        paul,
        comparative: [],
      },
      agentTrace,
      methodologyNote: isAr
        ? 'تم الفصل المنهجي بين النص القرآني، والحديث الصحيح، والتفسير المعتبر، والتحليل التاريخي.'
        : 'Methodologically separated Quranic revelation, authenticated Hadith, classical Tafsir, and historical scholarship.',
    },
    groundedContextPrompt,
  };
}
