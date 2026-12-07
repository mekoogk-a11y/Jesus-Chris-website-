import type { KnowledgeEntry, SupportedLanguage } from '../../types/knowledge.ts';

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeArabicAndText(input: string): string {
  return input
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s:.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'ما', 'ماذا', 'كيف', 'هل', 'هو', 'هي', 'ان', 'أن', 'كان', 'لا', 'لم', 'لن', 'او', 'أو', 'و', 'بين', 'مع', 'هذا', 'هذه', 'الذي', 'التي',
  'the', 'is', 'are', 'was', 'were', 'of', 'in', 'to', 'for', 'and', 'or', 'what', 'how', 'who', 'did', 'do', 'does', 'about', 'with', 'on', 'a', 'an',
  'le', 'la', 'les', 'de', 'des', 'du', 'et', 'en', 'est', 'que', 'qui', 'sur',
  'el', 'la', 'los', 'las', 'de', 'del', 'y', 'en', 'es', 'que', 'como',
  've', 'ile', 'bir', 'bu', 'ne', 'mi', 'için',
  'اور', 'کی', 'کے', 'کا', 'میں', 'سے', 'ہے', 'کیا',
  'dan', 'yang', 'di', 'ke', 'dari', 'apa', 'bagaimana',
]);

// Cross-lingual synonym expansion so queries in English/French/Turkish/etc. match Arabic knowledge entries too
const CROSS_LINGUAL_SYNONYMS: Record<string, string[]> = {
  jesus: ['عيسى', 'المسيح', 'isa'],
  isa: ['عيسى', 'المسيح', 'jesus'],
  christ: ['المسيح', 'عيسى'],
  mary: ['مريم', 'maryam'],
  maryam: ['مريم', 'mary'],
  cradle: ['المهد', 'كلام', 'مريم'],
  المهد: ['cradle', 'مريم', 'عبد الله'],
  miracles: ['معجزات', 'بإذن الله', 'الطين', 'الأكمه', 'الموتى'],
  معجزات: ['miracles', 'بإذن الله', 'الطين'],
  crucifixion: ['الصلب', 'شبه', 'الرفع', 'crucify'],
  الصلب: ['crucifixion', 'شبه', 'الرفع'],
  ascension: ['الرفع', 'رافعك', 'متوفيك'],
  الرفع: ['ascension', 'رافعك', 'شبه'],
  paul: ['بولس', 'شاؤول', 'طرسوس', 'paul'],
  بولس: ['paul', 'شاؤول', 'طرسوس', 'رسائل', 'أورشليم'],
  disciples: ['الحواريون', 'الحواريين', 'أنصار', 'hawariyyun'],
  الحواريون: ['disciples', 'hawariyyun', 'أنصار الله'],
  nicaea: ['نيقية', 'آريوس', '325', 'nicaea'],
  نيقية: ['nicaea', '325', 'آريوس', 'قسطنطين'],
  descent: ['نزول', 'الساعة', 'دمشق', 'الدجال'],
  نزول: ['descent', 'الساعة', 'دمشق', 'حكما عدلا'],
  monotheism: ['التوحيد', 'توحيد', 'عبادة', 'تثليث', 'tawhid'],
  التوحيد: ['monotheism', 'tawhid', 'إله واحد', 'ربكم'],
  trinity: ['التثليث', 'ثلاثة', 'نيقية', 'القسطنطينية'],
  التثليث: ['trinity', 'ثلاثة', 'نيقية'],
  ebionites: ['الأبيونية', 'أبيونية'],
  arianism: ['الآريوسية', 'آريوس'],
  ahmad: ['أحمد', 'الصف', 'مبشرا'],
  أحمد: ['ahmad', 'الصف', 'مبشرا'],
};

export function tokenizeQuery(query: string): string[] {
  const normalized = normalizeArabicAndText(query);
  const rawTokens = normalized.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const expanded = new Set<string>(rawTokens);
  for (const token of rawTokens) {
    const syns = CROSS_LINGUAL_SYNONYMS[token];
    if (syns) {
      for (const s of syns) {
        expanded.add(normalizeArabicAndText(s));
      }
    }
  }
  return Array.from(expanded);
}

export function detectQueryLanguage(text: string): SupportedLanguage {
  if (/[\u0600-\u06FF]/.test(text)) {
    if (/[ٹڈڑںےھگچپژ]/.test(text)) return 'ur';
    return 'ar';
  }
  const lower = text.toLowerCase();
  if (/[çğıöşü]/.test(lower) || /\b(nedir|hakkında|nasıl|kimdir|isa|meryem)\b/.test(lower)) return 'tr';
  if (/[éèêàùçœ]/.test(lower) || /\b(qu'est|pourquoi|comment|histoire|jésus|évangile)\b/.test(lower)) return 'fr';
  if (/[ñáíóú¿¡]/.test(lower) || /\b(qué|cómo|quién|sobre|jesús|cristianismo)\b/.test(lower)) return 'es';
  if (/\b(siapa|bagaimana|mengapa|tentang|nabi|mukjizat|akhir zaman)\b/.test(lower)) return 'id';
  return 'en';
}

export function isFatwaRequest(query: string): boolean {
  const norm = normalizeArabicAndText(query);
  return /(حكم الشرع|افتي|فتوي|حلال ام حرام|يجوز لي|هل يجب علي|fatwa|is it halal|is it haram|give me a ruling)/i.test(
    norm
  );
}

export function scoreEntry(entry: KnowledgeEntry, tokens: string[]): number {
  if (tokens.length === 0) return 0;

  const titleBag = normalizeArabicAndText(Object.values(entry.title).filter(Boolean).join(' '));
  const summaryBag = normalizeArabicAndText(Object.values(entry.summary).filter(Boolean).join(' '));
  const keywordBag = normalizeArabicAndText(entry.keywords.join(' '));
  const citationBag = normalizeArabicAndText(
    [
      entry.arabicOriginal,
      entry.surahName,
      entry.ayahNumber,
      entry.tafsirBook,
      entry.mufassir,
      entry.hadithCollection,
      entry.hadithNumber,
      entry.historicalAuthor,
      entry.historicalWork,
      entry.historicalOriginalText,
      entry.translations ? Object.values(entry.translations).map((t) => t?.text || '').join(' ') : '',
    ]
      .filter(Boolean)
      .join(' ')
  );

  let score = 0;
  for (const token of tokens) {
    if (keywordBag.includes(token)) score += 6;
    if (titleBag.includes(token)) score += 5;
    if (citationBag.includes(token)) score += 3;
    if (summaryBag.includes(token)) score += 2;
  }
  return score;
}

export function rankEntriesByType(
  entries: KnowledgeEntry[],
  evidenceTypes: KnowledgeEntry['evidenceType'][],
  query: string,
  limit = 4
): KnowledgeEntry[] {
  const tokens = tokenizeQuery(query);
  const filtered = entries.filter((e) => evidenceTypes.includes(e.evidenceType));
  return filtered
    .map((entry) => ({ entry, score: scoreEntry(entry, tokens) }))
    .filter((item) => item.score >= 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.entry);
}
