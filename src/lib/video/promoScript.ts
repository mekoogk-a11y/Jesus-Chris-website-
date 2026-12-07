import type { SupportedLanguage } from '../../types/knowledge.ts';

export interface PromoScene {
  id: string;
  indexLabel: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  highlightsAr: string[];
  highlightsEn: string[];
  badgeAr: string;
  badgeEn: string;
  screenshotUrl: string;
  accentHex: string;
  weight: number;
}

export interface PromoSceneTiming {
  scene: PromoScene;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export type PromoVoiceOption = 'Fenrir' | 'Charon' | 'Puck';
export type PromoDialectOption = 'sudanese' | 'standard' | 'en';

export const BANK_OF_KHARTOUM_ACCOUNT = '2813955';
export const BANK_OF_KHARTOUM_AR = 'بنك الخرطوم';
export const BANK_OF_KHARTOUM_EN = 'Bank of Khartoum';

export const PROMO_VIDEO_SCENES: PromoScene[] = [
  {
    id: 'identity',
    indexLabel: '01',
    badgeAr: 'هوية المنصة · موقع المسيح عليه السلام',
    badgeEn: 'Platform Identity · Al-Masih (AS) Website',
    titleAr: 'موقع المسيح عليه السلام',
    titleEn: 'Al-Masih (AS) Website',
    subtitleAr:
      'منصة معرفية إسلامية ذكية وموثّقة تدرس سيرة عيسى ابن مريم عليه السلام وتاريخ المسيحية بمنهجية علمية غير تصويرية.',
    subtitleEn:
      'A grounded Islamic & comparative AI encyclopedia studying the life of Isa ibn Maryam (AS) and Christian history with strict academic rigor.',
    highlightsAr: [
      'توثيق صارم يفصل بين النص الديني والتفسير والرأي التاريخي',
      'دعم 7 لغات عالمية مع وضع نهاري وليلي وتجربة ميسّرة',
      'التزام كامل بعدم تجسيد الأنبياء أو مريم عليها السلام',
    ],
    highlightsEn: [
      'Strict separation between primary scripture, tafsir, and historical opinion',
      'Multilingual support across 7 global languages with Dark & Light themes',
      'Strictly non-figurative architectural scholarly aesthetic',
    ],
    screenshotUrl: '/src/assets/images/hero_islamic_library_1796624028466.jpg',
    accentHex: '#C9A227',
    weight: 0.24,
  },
  {
    id: 'modules',
    indexLabel: '02',
    badgeAr: 'الأقسام الاثنا عشر والمكتبات العلمية',
    badgeEn: 'Twelve Scholarly Modules & Primary Libraries',
    titleAr: 'اثنا عشر قسماً ومكتبات موثّقة',
    titleEn: '12 Modules & Verified Libraries',
    subtitleAr:
      'من البشارة والميلاد وكلامه في المهد والمعجزات بإذن الله، إلى القرآن والتفسير، مكتبة الحديث، بولس الطرسوسي، والمجامع التاريخية.',
    subtitleEn:
      'From the Annunciation, Cradle Speech, and Miracles by Allah’s permission to Quran & Tafsir, Hadith, Paul of Tarsus, and early Church councils.',
    highlightsAr: [
      'الأقسام 1–6: البشارة، مريم، المهد، المعجزات، الدعوة لبني إسرائيل والتوحيد',
      'الأقسام 7–12: الحواريون، الصلب والرفع، بولس، المذاهب، نزول المسيح، والمراجع',
      'خريطة زمنية تفاعلية ودراسات مقارنة موثقة بالمصادر الأصلية',
    ],
    highlightsEn: [
      'Chapters 1–6: Annunciation, Maryam, Cradle Speech, Miracles & Tawhid',
      'Chapters 7–12: Disciples, Ascension, Paul, Sects, Return & Bibliography',
      'Interactive chronological timeline & comparative creed studies',
    ],
    screenshotUrl: '/src/assets/images/hero_islamic_library_1796624028466.jpg',
    accentHex: '#0F294A',
    weight: 0.26,
  },
  {
    id: 'ai-chat',
    indexLabel: '03',
    badgeAr: 'الذكاء الاصطناعي والبحث الحي',
    badgeEn: 'Conversational AI & Live Search Grounding',
    titleAr: 'محادثة معرفية وبحث حي في Google',
    titleEn: 'Streaming AI Chat & Live Grounding',
    subtitleAr:
      'اسأل بالكتابة أو الصوت واستقبل إجابة متدفقة فورية مع القراءة الصوتية وربط المراجع وتقارير بحثية بصيغة Markdown.',
    subtitleEn:
      'Ask via text or voice and receive instant streamed answers with TTS read-aloud, verified citations, and exportable Markdown reports.',
    highlightsAr: [
      'دعم المدخل الصوتي (STT) والاستماع الصوتي للإجابات (TTS)',
      'محرك تقارير بحثية متكامل مع المفضلة وسجل المحادثات',
      'منهجية علمية تحترم الطوائف وتمنع الإفتاء المستقل أو التخمين',
    ],
    highlightsEn: [
      'Voice input transcription (STT) and clear audio narration (TTS)',
      'Structured academic research report builder with saved bookmarks',
      'Objective comparative clarity respecting historical and denominational context',
    ],
    screenshotUrl: '/src/assets/images/hero_islamic_library_1796624028466.jpg',
    accentHex: '#B8860B',
    weight: 0.22,
  },
  {
    id: 'contribute',
    indexLabel: '04',
    badgeAr: 'طريقة المساهمة في تطوير الموقع',
    badgeEn: 'How to Support & Contribute',
    titleAr: `ساهم عبر بنك الخرطوم · ${BANK_OF_KHARTOUM_ACCOUNT}`,
    titleEn: `Support via Bank of Khartoum · ${BANK_OF_KHARTOUM_ACCOUNT}`,
    subtitleAr:
      'يبقى موقع المسيح عليه السلام مجانياً للباحثين والقراء. يمكنك المساهمة طوعياً بالتحويل المباشر وتوثيق إشعار الدعم داخل الموقع.',
    subtitleEn:
      'Al-Masih (AS) Website stays freely accessible to all readers. Support ongoing hosting, archival indexing, and scholarly features voluntarily.',
    highlightsAr: [
      `1. افتح تبويب «ساهم في التطوير» من الصفحة الرئيسية أو القائمة`,
      `2. انسخ رقم حساب بنك الخرطوم المعتمد: ${BANK_OF_KHARTOUM_ACCOUNT}`,
      '3. نفّذ التحويل الطوعي وسجّل اسمك وملاحظة الدعم لتطوير المنصة',
    ],
    highlightsEn: [
      '1. Open the Support tab from the homepage or navigation bar',
      `2. Copy the Bank of Khartoum account number: ${BANK_OF_KHARTOUM_ACCOUNT}`,
      '3. Send your voluntary transfer and submit an optional support note',
    ],
    screenshotUrl: '/src/assets/images/hero_islamic_library_1796624028466.jpg',
    accentHex: '#C9A227',
    weight: 0.28,
  },
];

export const DEFAULT_SUDANESE_PROMO_SCRIPT =
  'يا أهلاً ويا مرحباً بيكم في موقع المسيح عليه السلام! منصة علمية معرفية شاملة وموثقة، بتجمع ليك اثنا عشر قسماً علمياً عن سيرة عيسى ابن مريم عليه السلام، من القرآن والتفسير، للحديث الصحيح، وتاريخ المسيحية وبولس والحواريين، وكمان محادثة ذكية بالصوت والبحث الحي في قوقل! وعشان الخير يستمر والموقع يفضل متاح مجاناً للجميع، تقدر تساهم في تطوير موقع المسيح عليه السلام بكل سهولة: ادخل قسم المساهمة، انسخ رقم حساب بنك الخرطوم 2813955، حوّل مساهمتك الطوعية وسجّل إشعار دعم! موقع المسيح عليه السلام، معرفة موثقة وعلم ينفع الناس!';

export const DEFAULT_STANDARD_ARABIC_SCRIPT =
  'أهلاً بكم في موقع المسيح عليه السلام، المنصة العلمية الموثقة لدراسة سيرة عيسى ابن مريم عليه السلام وتاريخ المسيحية. تصفح اثني عشر قسماً علمياً، ومكتبات القرآن والتفسير والحديث، والمحادثة المعرفية المدعومة بالبحث الحي والصوت. وللمساهمة في استمرار الموقع وتطويره مجاناً للباحثين، تفضّل إلى قسم المساهمة وانسخ رقم حساب بنك الخرطوم 2813955 وسجّل إشعار دعمك الطوعي.';

export const DEFAULT_ENGLISH_PROMO_SCRIPT =
  'Welcome to Al-Masih (AS) Website — your grounded scholarly platform exploring the life of Isa ibn Maryam (AS), Quranic and Hadith sources, Christian history, and comparative studies across twelve structured chapters, complete with live Google Search AI chat and voice tools. To help keep this platform free and growing for researchers worldwide, open the Support section, copy Bank of Khartoum account 2813955, and leave your voluntary support note today!';

export function getDefaultPromoScript(dialect: PromoDialectOption): string {
  if (dialect === 'en') return DEFAULT_ENGLISH_PROMO_SCRIPT;
  if (dialect === 'standard') return DEFAULT_STANDARD_ARABIC_SCRIPT;
  return DEFAULT_SUDANESE_PROMO_SCRIPT;
}

export function getDefaultDialectForLanguage(lang: SupportedLanguage): PromoDialectOption {
  return lang === 'ar' || lang === 'ur' ? 'sudanese' : 'en';
}

export function validatePromoScriptText(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 10) {
    return {
      valid: false,
      cleaned,
      error: 'Script must contain at least 10 characters.',
    };
  }
  if (cleaned.length > 1400) {
    return {
      valid: false,
      cleaned: cleaned.slice(0, 1400),
      error: 'Script exceeds maximum length of 1400 characters.',
    };
  }
  return { valid: true, cleaned };
}

export function buildPromoTimeline(totalDurationSec: number): PromoSceneTiming[] {
  const safeTotal = Math.max(8, Math.min(120, Number.isFinite(totalDurationSec) ? totalDurationSec : 22));
  const weightSum = PROMO_VIDEO_SCENES.reduce((acc, s) => acc + s.weight, 0) || 1;
  let cursor = 0;
  return PROMO_VIDEO_SCENES.map((scene, idx) => {
    const isLast = idx === PROMO_VIDEO_SCENES.length - 1;
    const durationSec = isLast ? Math.max(0.5, safeTotal - cursor) : (scene.weight / weightSum) * safeTotal;
    const timing: PromoSceneTiming = {
      scene,
      startSec: cursor,
      endSec: cursor + durationSec,
      durationSec,
    };
    cursor += durationSec;
    return timing;
  });
}

export function computeActiveSceneAtTime(
  elapsedSec: number,
  timeline: PromoSceneTiming[]
): { index: number; timing: PromoSceneTiming; localProgress: number } {
  if (timeline.length === 0) {
    throw new Error('Timeline must not be empty');
  }
  const clamped = Math.max(0, elapsedSec);
  for (let i = 0; i < timeline.length; i++) {
    const item = timeline[i];
    if (clamped < item.endSec || i === timeline.length - 1) {
      const localProgress = Math.max(
        0,
        Math.min(1, (clamped - item.startSec) / Math.max(0.001, item.durationSec))
      );
      return { index: i, timing: item, localProgress };
    }
  }
  const last = timeline[timeline.length - 1];
  return { index: timeline.length - 1, timing: last, localProgress: 1 };
}
