import type { SupportedLanguage, UserRole } from '../../types/knowledge.ts';
import type {
  CopyrightStatus,
  EpistemologyTier,
  LibraryCategoryId,
  ResearchReviewStatus,
} from '../../types/library.ts';

export function isArabicLocale(lang: SupportedLanguage): boolean {
  return lang === 'ar' || lang === 'ur';
}

export function getEpistemologyTierLabel(
  tier: EpistemologyTier,
  lang: SupportedLanguage
): { label: string; badgeTone: string; description: string } {
  const ar = isArabicLocale(lang);
  switch (tier) {
    case 'primary_sources':
      return {
        label: ar ? '1. المصادر الأصلية' : '1. Primary Sources',
        badgeTone: 'text-[#064E3B] dark:text-[#6EE7B7]',
        description: ar
          ? 'النصوص القرآنية، الحديث الصحيح، وكتب التراث المعتمدة الموثقة.'
          : 'Revealed scripture, authenticated Hadith, and verified classical treatises.',
      };
    case 'commentaries':
      return {
        label: ar ? '2. الشروح والتفاسير' : '2. Classical Commentaries',
        badgeTone: 'text-[#047857] dark:text-[#34D399]',
        description: ar
          ? 'شروح العلماء وتفاسير السلف وتحقيقاتهم النصية.'
          : 'Classical scholarly exegesis and textual commentaries.',
      };
    case 'modern_studies':
      return {
        label: ar ? '3. الدراسات الحديثة المحكمة' : '3. Modern Peer-Reviewed Studies',
        badgeTone: 'text-[#B68D40] dark:text-[#E5C76B]',
        description: ar
          ? 'بحوث أكاديمية معاصرة ومقارنات نصية وتاريخية محكمة.'
          : 'Peer-reviewed academic studies and contemporary textual scholarship.',
      };
    case 'unrefereed_research':
      return {
        label: ar ? '4. الأبحاث غير المحكمة / قيد التحكيم' : '4. Unrefereed Research',
        badgeTone: 'text-amber-700 dark:text-amber-300',
        description: ar
          ? 'دراسات أو مسودات بحثية لم تُستكمل مراجعتها العلمية بعد.'
          : 'Research drafts awaiting or undergoing academic peer review.',
      };
    case 'user_contributions':
    default:
      return {
        label: ar ? '5. مساهمات المستخدمين' : '5. User Contributions',
        badgeTone: 'text-stone-600 dark:text-stone-300',
        description: ar
          ? 'ملحوظات القراء ومقترحاتهم المفصولة عن النصوص الموثقة.'
          : 'Reader-contributed notes strictly separated from verified canonical sources.',
      };
  }
}

export function getCategoryShortCode(id: LibraryCategoryId, lang: SupportedLanguage): string {
  const ar = isArabicLocale(lang);
  const map: Record<LibraryCategoryId, { ar: string; en: string }> = {
    A: { ar: 'أ · كتب علماء الإسلام', en: 'A · Classical Islamic Scholars' },
    B: { ar: 'ب · مقارنة الأديان', en: 'B · Comparative Religion' },
    C: { ar: 'ج · العقيدة الإسلامية', en: 'C · Islamic Creed' },
    D: { ar: 'د · دراسات الأناجيل', en: 'D · Gospel & Textual Studies' },
    E: { ar: 'هـ · النبوات والوحي', en: 'E · Prophethood & Revelation' },
    F: { ar: 'و · دراسات معاصرة', en: 'F · Contemporary Academic' },
    G: { ar: 'ز · المخطوطات والوثائق', en: 'G · Manuscripts & Documents' },
  };
  return ar ? map[id].ar : map[id].en;
}

export function getCopyrightLabel(status: CopyrightStatus, lang: SupportedLanguage): string {
  const ar = isArabicLocale(lang);
  switch (status) {
    case 'public_domain_open':
      return ar
        ? 'نص تراثي مفتوح · مسموح بالقراءة والتحميل'
        : 'Open Heritage Edition · Read & Download Permitted';
    case 'licensed_read_only':
      return ar
        ? 'مرخص للقراءة داخل الموقع فقط · التحميل محظور'
        : 'Licensed for In-Site Reading Only · Download Restricted';
    case 'copyrighted_restricted':
    default:
      return ar
        ? 'محفوظ الحقوق · القراءة عبر القارئ الداخلي فقط'
        : 'Copyright Protected · Internal Reader Only';
  }
}

export function getReviewStatusLabel(
  status: ResearchReviewStatus,
  lang: SupportedLanguage
): { label: string; toneClass: string } {
  const ar = isArabicLocale(lang);
  switch (status) {
    case 'approved':
      return {
        label: ar ? 'معتمد ومنشور' : 'Peer-Reviewed & Approved',
        toneClass: 'text-[#064E3B] dark:text-[#6EE7B7]',
      };
    case 'under_review':
      return {
        label: ar ? 'قيد التحكيم العلمي' : 'Under Peer Review',
        toneClass: 'text-[#B68D40] dark:text-[#E5C76B]',
      };
    case 'rejected':
      return {
        label: ar ? 'مرفوض تحريرياً' : 'Declined',
        toneClass: 'text-red-700 dark:text-red-300',
      };
    case 'pending_review':
    default:
      return {
        label: ar ? 'بانتظار المراجعة' : 'Pending Review',
        toneClass: 'text-amber-700 dark:text-amber-300',
      };
  }
}

export function getRoleDisplayLabel(role: UserRole, lang: SupportedLanguage): string {
  const ar = isArabicLocale(lang);
  switch (role) {
    case 'admin':
      return ar ? 'مدير النظام (Administrator)' : 'Administrator';
    case 'editor':
      return ar ? 'محرر علمي (Editor)' : 'Editor';
    case 'researcher':
      return ar ? 'باحث معتمد (Researcher)' : 'Researcher';
    case 'reader':
    case 'user':
    default:
      return ar ? 'قارئ (Reader)' : 'Reader';
  }
}
