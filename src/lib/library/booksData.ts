import type {
  AuthorProfile,
  LibraryBook,
  LibraryCategoryMeta,
} from '../../types/library.ts';

export const LIBRARY_CATEGORIES: LibraryCategoryMeta[] = [
  {
    id: 'A',
    code: 'A',
    title: { ar: 'كتب علماء الإسلام', en: 'Works of Islamic Scholars' },
    description: {
      ar: 'المصنفات التراثية الكبرى لعلماء الإسلام في التوحيد والردود المنهجية على شبهات التحريف والتثليث.',
      en: 'Major classical Islamic treatises on monotheism and scholarly responses to Christian doctrine.',
    },
  },
  {
    id: 'B',
    code: 'B',
    title: { ar: 'كتب مقارنة الأديان', en: 'Comparative Religion Works' },
    description: {
      ar: 'دراسات مقارنة الملل والنحل وفحص الأنساق العقدية والتاريخية بين الأديان السماوية.',
      en: 'Classical and analytical works in comparative religious history and scripture.',
    },
  },
  {
    id: 'C',
    code: 'C',
    title: { ar: 'بحوث العقيدة الإسلامية', en: 'Islamic Creed Studies' },
    description: {
      ar: 'الأبحاث العقدية الموثقة في نبوة عيسى عليه السلام، كلمته، رفعه، ونزوله حكماً مقسطاً.',
      en: 'Theological treatises on the prophethood, Word, ascension, and return of Isa (AS).',
    },
  },
  {
    id: 'D',
    code: 'D',
    title: { ar: 'دراسات الأناجيل والنصوص التاريخية', en: 'Gospel & Historical Textual Studies' },
    description: {
      ar: 'فحص تاريخ تدوين الأناجيل الأربعة واللغات الآرامية واليونانية الكوينيه والقراءات النصية.',
      en: 'Textual criticism of the four Gospels, Aramaic background, and Koine Greek manuscripts.',
    },
  },
  {
    id: 'E',
    code: 'E',
    title: { ar: 'بحوث النبوات والوحي', en: 'Prophethood & Revelation Studies' },
    description: {
      ar: 'وحدة رسالة الأنبياء، البشارات بالنبي الخاتم ﷺ، ومفهوم الوحي والرسالة في الأديان.',
      en: 'Unity of prophetic revelation and textual prophecies concerning the final Messenger.',
    },
  },
  {
    id: 'F',
    code: 'F',
    title: { ar: 'دراسات أكاديمية معاصرة', en: 'Contemporary Academic Studies' },
    description: {
      ar: 'أطروحات محكمة وبحوث جامعية معاصرة حول المجامع المسكونية وبولس الطرسوسي وتاريخ الكنيسة.',
      en: 'Modern peer-reviewed scholarship on Ecumenical Councils, Pauline theology, and early church history.',
    },
  },
  {
    id: 'G',
    code: 'G',
    title: { ar: 'المخطوطات والوثائق', en: 'Manuscripts & Archival Documents' },
    description: {
      ar: 'تحليلات وثائقية للمخطوطة السينائية والفاتيكانية ومخطوطات قمران والوثائق التاريخية.',
      en: 'Documentary surveys of Codex Sinaiticus, Vaticanus, Qumran scrolls, and historical records.',
    },
  },
];

export const AUTHOR_PROFILES: AuthorProfile[] = [
  {
    id: 'auth-ibn-taymiyyah',
    slug: 'ibn-taymiyyah',
    name: {
      ar: 'شيخ الإسلام أحمد بن عبد الحليم بن تيمية الحراني',
      en: 'Ibn Taymiyyah (Taqi al-Din Ahmad ibn Abd al-Halim)',
    },
    eraLabel: { ar: '661هـ – 728هـ / 1263م – 1328م', en: '661–728 AH / 1263–1328 CE' },
    biography: {
      ar: 'إمام محقق ومجدد في العلوم الشرعية ومقارنة الأديان، ألّف موسوعة «الجواب الصحيح لمن بدّل دين المسيح» ردّاً علمياً شاملاً على رسالة بولس الراهب، فجمع فيه بين النقل والعقل وفقه اللغات والمقارنة النصية.',
      en: 'Renowned classical scholar and comparative theologian who authored Al-Jawab al-Sahih, combining scriptural analysis, philosophical rigor, and early church historical knowledge.',
    },
    majorWorks: [
      'الجواب الصحيح لمن بدّل دين المسيح',
      'درء تعارض العقل والنقل',
      'اقتضاء الصراط المستقيم',
    ],
    scholarlyMethod: {
      ar: 'إلزام الخصم بنصوصه أولاً ثم بيان دلالة النبوات وإثبات التوحيد الصرف ونبوة الخاتم ﷺ.',
      en: 'Examines primary scriptures verbatim before presenting linguistic, rational, and prophetic proofs.',
    },
  },
  {
    id: 'auth-ibn-al-qayyim',
    slug: 'ibn-al-qayyim',
    name: {
      ar: 'الإمام شمس الدين محمد بن أبي بكر ابن قيم الجوزية',
      en: 'Ibn Qayyim al-Jawziyyah (Shams al-Din Muhammad)',
    },
    eraLabel: { ar: '691هـ – 751هـ / 1292م – 1350م', en: '691–751 AH / 1292–1350 CE' },
    biography: {
      ar: 'أبرز تلاميذ ابن تيمية ومن أعلام التفسير والعقيدة ومقارنة الأديان. اشتهر بكتابه المحكم «هداية الحيارى في أجوبة اليهود والنصارى» الذي عالج فيه مسائل النبوات والتوحيد بأسلوب واضح ومنظم.',
      en: 'Foremost student of Ibn Taymiyyah and master exegete; authored Hidayat al-Hayara systematically examining Jewish and Christian theological questions.',
    },
    majorWorks: [
      'هداية الحيارى في أجوبة اليهود والنصارى',
      'مدارج السالكين',
      'إعلام الموقعين عن رب العالمين',
    ],
    scholarlyMethod: {
      ar: 'جمع النصوص المتقابلة وتفكيك الدعاوى الكلامية بأسلوب تعليمي واضح وموثق.',
      en: 'Juxtaposes canonical texts and dismantles theological claims with structured pedagogical clarity.',
    },
  },
  {
    id: 'auth-rahmatullah-al-hindi',
    slug: 'rahmatullah-al-hindi',
    name: {
      ar: 'الشيخ رحمة الله بن خليل الرحمن الكيرانوي الهندي',
      en: 'Rahmatullah ibn Khalil al-Rahman al-Kairanawi al-Hindi',
    },
    eraLabel: { ar: '1233هـ – 1308هـ / 1818م – 1891م', en: '1233–1308 AH / 1818–1891 CE' },
    biography: {
      ar: 'عالم هندي رائد في علم مقارنة الأديان والنقد النصي الحديث، ناظر المستشرقين في القرن التاسع عشر وألّف «إظهار الحق» الذي اعتمد فيه على مصادر النقد التوراتي والإنجيلي الأوروبية إلى جانب التراث الإسلامي.',
      en: 'Pioneer 19th-century comparative scholar who authored Izhar al-Haqq, systematically engaging European textual criticism alongside classical Islamic scholarship.',
    },
    majorWorks: ['إظهار الحق', 'إعجاز القرآن'],
    scholarlyMethod: {
      ar: 'التوثيق الإسنادي ومقارنة المخطوطات والترجمات والاعتماد على اعترافات محققي النصوص الغربيين.',
      en: 'Combines isnad analysis, manuscript collation, and critical biblical scholarship.',
    },
  },
  {
    id: 'auth-ibn-hazm',
    slug: 'ibn-hazm',
    name: {
      ar: 'الإمام أبو محمد علي بن أحمد بن حزم الأندلسي',
      en: 'Ibn Hazm al-Andalusi (Abu Muhammad Ali ibn Ahmad)',
    },
    eraLabel: { ar: '384هـ – 456هـ / 994م – 1064م', en: '384–456 AH / 994–1064 CE' },
    biography: {
      ar: 'عالم الأندلس ومؤسس النقد التاريخي المقارن للأديان في التراث الإسلامي عبر كتابه «الفصل في الملل والأهواء والنحل» الذي تناول فيه التوراة والأناجيل بالفحص الزمني والنصي الدقيق.',
      en: 'Andalusian polymath and pioneer of comparative textual criticism through his monumental work Al-Fisal fi al-Milal wa al-Ahwa wa al-Nihal.',
    },
    majorWorks: ['الفصل في الملل والأهواء والنحل', 'الإحكام في أصول الأحكام'],
    scholarlyMethod: {
      ar: 'المقارنة الداخلية بين الأناجيل ورصد الفوارق الزمنية والجغرافية والتاريخية.',
      en: 'Internal cross-gospel comparison analyzing chronological, geographic, and textual divergences.',
    },
  },
  {
    id: 'auth-almasih-board',
    slug: 'almasih-editorial-council',
    name: {
      ar: 'الهيئة العلمية لموسوعة موقع المسيح عليه السلام',
      en: 'Al-Masih (AS) Encyclopedia Editorial & Archival Council',
    },
    eraLabel: { ar: 'العصر الحديث · نشر أكاديمي محكم', en: 'Contemporary · Peer-Reviewed Series' },
    biography: {
      ar: 'مجمع بحثي أكاديمي يعنى برقمنة المخطوطات ودراسات الأناجيل والمجامع المسكونية وبحوث العقيدة الإسلامية وفق ضوابط التوثيق العلمي وفصل درجات المعرفة.',
      en: 'Scholarly editorial council compiling digitized manuscript surveys, early council studies, and Islamic doctrinal syntheses under strict tier verification.',
    },
    majorWorks: [
      'المسيح عيسى بن مريم عليه السلام في ضوء القرآن والسنة',
      'تحليل المخطوطات اليونانية ونشأة الأناجيل الأربعة',
      'تحولات العقيدة المسيحية بين بولس ومجامع القرن الرابع',
    ],
    scholarlyMethod: {
      ar: 'فصل النص الأصلي عن التفسير وعن الدراسة التاريخية مع توثيق الصفحات والمخطوطات.',
      en: 'Separates primary scripture, classical exegesis, and peer-reviewed historical scholarship.',
    },
  },
];

export const CURATED_LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'book-jawab-al-sahih',
    slug: 'al-jawab-al-sahih',
    categoryId: 'A',
    epistemologyTier: 'primary_sources',
    title: {
      ar: 'الجواب الصحيح لمن بدّل دين المسيح',
      en: 'Al-Jawab al-Sahih li-man Baddala Din al-Masih',
    },
    subtitle: {
      ar: 'الموسوعة المنهجية الكبرى في الرد العلمي على تبديل دين المسيح عليه السلام',
      en: 'The Comprehensive Classical Response on the Alteration of the Messiah’s Original Religion',
    },
    authorId: 'auth-ibn-taymiyyah',
    authorName: {
      ar: 'شيخ الإسلام ابن تيمية',
      en: 'Ibn Taymiyyah',
    },
    coverImage: '/src/assets/images/book_cover_jawab_sahih_1796642978030.jpg',
    description: {
      ar: 'أوسع مصنف إسلامي في مقارنة الأديان والرد على أهل الكتاب، صنّفه شيخ الإسلام ابن تيمية نقضاً لرسالة بولس الراهب أسقف صيدا. يناقش فيه عموم رسالة النبي ﷺ، وتاريخ التحريف، ومكانة عيسى ومريم عليهما السلام في القرآن، ومجامع النصارى كنيقية والقسطنطينية.',
      en: 'The largest classical Islamic comparative theology treatise, written in response to Paul of Antioch. Examines universality of revelation, conciliar Christology (Nicaea and Constantinople), and the Quranic honor of Isa and Maryam (AS).',
    },
    compositionDate: { ar: 'نحو 717هـ / 1317م', en: 'c. 717 AH / 1317 CE' },
    editionInfo: { ar: 'الطبعة المحققة (دار العاصمة، الرياض · 7 مجلدات)', en: 'Critical Verified Edition (Dar al-Asimah, Riyadh · 7 Vols.)' },
    editorName: { ar: 'د. علي بن حسن بن ناصر ود. عبد العزيز العسكر', en: 'Dr. Ali ibn Hasan Nasir et al.' },
    publisher: { ar: 'دار العاصمة للنشر والتوزيع', en: 'Dar al-Asimah Publishing' },
    totalPages: 6,
    volumesCount: 7,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'مصنّف تراثي مفتوح الملكية العامة — متاح للقراءة المباشرة والتنزيل البحثي.',
      en: 'Open heritage public-domain work — available for both in-site reading and scholarly download.',
    },
    readCount: 14820,
    featured: true,
    keywords: ['ابن تيمية', 'الجواب الصحيح', 'نيقية', 'التوحيد', 'بولس الراهب', 'عيسى', 'مريم', 'التثليث', 'Jawab al-Sahih', 'Ibn Taymiyyah', 'Nicaea'],
    toc: [
      {
        id: 'ch-1',
        chapterTitle: { ar: 'الباب الأول: في دعوى اختصاص بعثة النبي ﷺ بالعرب والرد عليها', en: 'Chapter I: Refuting the Claim of a Localized Arab Mission' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'ch-2',
        chapterTitle: { ar: 'الباب الثاني: في تعظيم القرآن للمسيح ابن مريم وأمه الصديقة', en: 'Chapter II: Quranic Veneration of Isa ibn Maryam and Maryam' },
        startPage: 3,
        volumeNumber: 2,
      },
      {
        id: 'ch-3',
        chapterTitle: { ar: 'الباب الثالث: في بطلان التثليث والاتحاد ونشأة مجمع نيقية', en: 'Chapter III: Critique of Trinitarian Formulas & the Council of Nicaea' },
        startPage: 5,
        volumeNumber: 3,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'ch-1',
        chapterTitle: { ar: 'الباب الأول: عموم رسالة الإسلام وبشارة الأنبياء', en: 'Chapter I: Universality of Revelation' },
        arabicText:
          'الحمد لله الذي أرسل رسوله بالهدى ودين الحق ليظهره على الدين كله، وكفى بالله شهيداً. أما بعد: فقد وصل كتاب من قبرص يُنسب إلى النصارى، يدّعي فيه أصحابه أن محمداً ﷺ أُرسل إلى العرب خاصة دون أهل الكتاب، ويحتجون بشهادات من القرآن أخرجوها عن سياقها.\n\nوالجواب الصحيح أن الله بعث محمداً ﷺ إلى جميع الثقلين، العرب والعجم، وأهل الكتاب وغيرهم، كما صرّح القرآن الكريم في غير موضع: ﴿قُلْ يَا أَيُّهَا النَّاسُ إِنِّي رَسُولُ اللَّهِ إِلَيْكُمْ جَمِيعًا﴾. وأن الكتب المتقدمة بشّرت به وبانضمام الأمم إلى التوحيد الخالص الذي دعا إليه موسى وعيسى عليهما السلام.',
        englishText:
          'Praise belongs to Allah who sent His Messenger with guidance and the religion of truth. An epistle arrived from Cyprus arguing that the Prophet Muhammad (PBUH) was sent solely to the Arabs rather than to the People of the Book.\n\nThe authentic answer is that revelation explicitly addresses all humanity without ethnic boundary (Quran 7:158), continuing the exact pure monotheism preached by Moses and Jesus (peace be upon them).',
        footnotes: ['سورة الأعراف: الآية 158 · المجلد 1، ص 214 في الطبعة المحققة.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'ch-1',
        chapterTitle: { ar: 'الباب الأول: عموم رسالة الإسلام وبشارة الأنبياء', en: 'Chapter I: Universality of Revelation' },
        arabicText:
          'ومما يبطل دعواهم أن عيسى ابن مريم عليه السلام لم يأمر قط بعبادة غير الله ولا دعا إلى تأليه نفسه ولا إلى تأليه أمه، بل قال لبني إسرائيل كما حكى الله عنه: ﴿إِنَّ اللَّهَ رَبِّي وَرَبُّكُمْ فَاعْبُدُوهُ هَٰذَا صِرَاطٌ مُّسْتَقِيمٌ﴾.\n\nفأصل دين المسيح ودين جميع الأنبياء واحد هو إفراد الله بالعبادة والطاعة، وإنما وقع التبديل بعد رفعه عليه السلام على يد من أدخل اصطلاحات الفلاسفة اليونانيين ومقررات المجامع التي لم ينزل بها سلطان.',
        englishText:
          'Jesus son of Mary never commanded worship of himself or his mother; rather he proclaimed to the Children of Israel: "Indeed Allah is my Lord and your Lord, so worship Him; this is a straight path." (Quran 3:51).\n\nThus the core creed of all prophets is identical, and doctrinal alteration entered after his ascension through Hellenistic philosophical terminology and conciliar decrees.',
        footnotes: ['سورة آل عمران: الآية 51 · المجلد 1، ص 318.'],
      },
      {
        pageNumber: 3,
        volumeNumber: 2,
        chapterId: 'ch-2',
        chapterTitle: { ar: 'الباب الثاني: مكانة المسيح ومريم عليهما السلام', en: 'Chapter II: Veneration of Isa and Maryam' },
        arabicText:
          'وأما احتجاجهم بأن القرآن عظم المسيح وأمه مريم فهذا حق نشهد به، لكن تعظيم القرآن لهما هو تعظيم العبودية والاصطفاء والرسالة، لا تعظيم الربوبية؛ فقد سمّى الله المسيح «كلمة منه» لأنه خُلق بكلمة «كن» من غير أب، وسمّاه «روحاً منه» تشريفاً لروحه الطاهرة كما يضاف بيت الله وناقة الله.\n\nوما من نبي أُثني على أمه وصديقيتها وطهارتها في القرآن الكريم كما أُثني على مريم ابنة عمران عليها السلام: ﴿يَا مَرْيَمُ إِنَّ اللَّهَ اصْطَفَاكِ وَطَهَّرَكِ وَاصْطَفَاكِ عَلَىٰ نِسَاءِ الْعَالَمِينَ﴾.',
        englishText:
          'Their observation that the Quran honors Christ and Mary is entirely true, yet the Quran honors them through chosen servitude and prophethood—not divinity. Calling Jesus "a Word from Him" signifies his miraculous creation by the divine command "Be" (Kun), and "a spirit from Him" is a title of honor akin to "House of Allah."\n\nNo mother of a prophet receives greater Quranic praise for truthfulness and purity than Mary daughter of Imran (Quran 3:42).',
        footnotes: ['المجلد 2، ص 112 · تفسير «كلمة منه» و«روح منه».'],
      },
      {
        pageNumber: 4,
        volumeNumber: 2,
        chapterId: 'ch-2',
        chapterTitle: { ar: 'الباب الثاني: مكانة المسيح ومريم عليهما السلام', en: 'Chapter II: Veneration of Isa and Maryam' },
        arabicText:
          'ولما تكلم عيسى عليه السلام في المهد صبياً لم يقل إني إله أو ابن إله، بل أعلن عبوديته الصريحة في أول جملة نطق بها: ﴿قَالَ إِنِّي عَبْدُ اللَّهِ آتَانِيَ الْكِتَابَ وَجَعَلَنِي نَبِيًّا﴾.\n\nوفي هذا تبرئة صريحة لساحة الصديقة مريم عليها السلام، وإثبات مبكر لوظيفته النبوية، وتكذيب لمن غلا فيه فرفعه فوق مقام العبودية والرسالة.',
        englishText:
          'When Jesus spoke miraculously as an infant in the cradle, his very first words declared servitude rather than deity: "Indeed, I am the servant of Allah. He has given me the Scripture and made me a prophet." (Quran 19:30).\n\nThis immediately vindicated Mary’s honor and firmly established his prophetic office.',
        footnotes: ['سورة مريم: الآية 30 · المجلد 2، ص 245.'],
      },
      {
        pageNumber: 5,
        volumeNumber: 3,
        chapterId: 'ch-3',
        chapterTitle: { ar: 'الباب الثالث: نقد التثليث وتاريخ مجمع نيقية', en: 'Chapter III: Critique of Nicaea' },
        arabicText:
          'ولو تدبر المنصفون في أصل قانون الإيمان النيقاوي الذي اجتمع عليه ثلاثمائة وثمانية عشر أسقفاً بدعوة الملك قسطنطين سنة 325م، لعلموا أن لفظ «الأقانيم الثلاثة» و«الجوهر الواحد» و«مساوي الآب في الجوهر (هوموؤسيوس)» ألفاظ مستحدثة لم ينطق بها المسيح ولا تلاميذه الحواريون.\n\nوقد خالفهم آريوس الأسكندري وكثير من موحدي المشرق محتجين بنصوص الإنجيل الصريحة أن الآب أعظم وأن الله واحد لا شريك له.',
        englishText:
          'Inspecting the Nicene Creed formulated in 325 CE under Emperor Constantine reveals that terms such as "hypostases" and "homoousios" (consubstantial) were philosophical additions unknown to Jesus and his disciples.\n\nArius and eastern unitarian communities challenged these terms by citing explicit gospel statements affirming the supremacy and singularity of God.',
        footnotes: ['المجلد 3، ص 88-96 · توثيق وقائع مجمع نيقية.'],
      },
      {
        pageNumber: 6,
        volumeNumber: 3,
        chapterId: 'ch-3',
        chapterTitle: { ar: 'الباب الثالث: نقد التثليث وتاريخ مجمع نيقية', en: 'Chapter III: Critique of Nicaea' },
        arabicText:
          'فالثابت بالعقل الصريح والنقل الصحيح أن الحق الذي جاء به المسيح هو دين الإسلام العام: إسلام الوجه لله وحده، وتصديق أنبيائه، وإقامة التوحيد والعدل والرحمة. ومن نزل في آخر الزمان من حديث الصحيحين أنه يكسر الصليب ويضع الجزية ويحكم بشريعة محمد ﷺ فذاك تصديق عملي لوحدة دين الأنبياء.',
        englishText:
          'Both sound reason and authentic revelation confirm that the original message of Christ was pure submission to the One God. Authenticated prophetic traditions regarding his end-times descent affirm his living testimony to the unity of prophetic faith.',
        footnotes: ['المجلد 3، ص 410 · موافقة أحاديث النزول لأصل التوحيد.'],
      },
    ],
    createdAt: '2025-01-10',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-hidayat-al-hayara',
    slug: 'hidayat-al-hayara',
    categoryId: 'A',
    epistemologyTier: 'primary_sources',
    title: {
      ar: 'هداية الحيارى في أجوبة اليهود والنصارى',
      en: 'Hidayat al-Hayara fi Ajwibat al-Yahud wa al-Nasara',
    },
    subtitle: {
      ar: 'رسالة علمية محكمة في دلائل النبوات والرد على الشبهات النصية والعقدية',
      en: 'Guidance for the Perplexed in Answering Jewish and Christian Inquiries',
    },
    authorId: 'auth-ibn-al-qayyim',
    authorName: { ar: 'الإمام ابن قيم الجوزية', en: 'Ibn Qayyim al-Jawziyyah' },
    coverImage: '/src/assets/images/book_cover_hidayat_hayara_1796642979237.jpg',
    description: {
      ar: 'من أجمع الكتب التراثية في علم مقارنة الأديان وأسلسها عبارة. يجيب فيه الإمام ابن القيم عن أبرز المسائل التي يطرحها النصارى واليهود، مع عرض مفصل لبشارات الأنبياء ومناقشة فكرة الصلب والفداء والرسالة.',
      en: 'One of the clearest classical compendia in comparative religion. Ibn al-Qayyim addresses major theological questions, prophetical foretellings, atonement doctrines, and scriptural consistency.',
    },
    compositionDate: { ar: 'نحو 745هـ / 1344م', en: 'c. 745 AH / 1344 CE' },
    editionInfo: { ar: 'تحقيق محمد أحمد الحاج · دار القلم، دمشق', en: 'Edited by M. A. al-Hajj · Dar al-Qalam, Damascus' },
    editorName: { ar: 'د. محمد أحمد الحاج', en: 'Dr. Muhammad Ahmad al-Hajj' },
    publisher: { ar: 'دار القلم — دمشق', en: 'Dar al-Qalam — Damascus' },
    totalPages: 4,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'كتاب تراثي مفتوح الملكية العامة — مسموح بالقراءة والتنزيل.',
      en: 'Open heritage edition — available for reading and download.',
    },
    readCount: 11290,
    featured: true,
    keywords: ['ابن القيم', 'هداية الحيارى', 'الصلب', 'الفداء', 'التوحيد', 'البشارات', 'Hidayat al-Hayara', 'Ibn al-Qayyim'],
    toc: [
      {
        id: 'hh-1',
        chapterTitle: { ar: 'الفصل الأول: أقسام الأديان وشبهات المعترضين', en: 'Part I: Typology of Claims & Methodological Framework' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'hh-2',
        chapterTitle: { ar: 'الفصل الثاني: مناقشة قضية الصلب والفداء بالقرآن والعقل', en: 'Part II: Scriptural & Rational Critique of Atonement & Crucifixion' },
        startPage: 3,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'hh-1',
        chapterTitle: { ar: 'الفصل الأول: المنهج المحكم في الحوار والمقارنة', en: 'Part I: Structured Method of Comparative Inquiry' },
        arabicText:
          'فإن الله سبحانه أقام الحجة على خلقه بإرسال الرسل وإنزال الكتب، وجعل دينه قيّماً يهدي إلى الحق وإلى صراط مستقيم. وقد وردت مسائل من بعض أهل الكتاب تستوجب جواباً علمياً رصيناً يكشف وجه الحق من غير تعصب ولا تحيف.\n\nوالقاعدة الكلية أن ما اتفق عليه الأنبياء جميعاً — من توحيد الله، وتنزيهه عن الصاحبة والولد، وإثبات اليوم الآخر — هو الأصل الثابت الذي لا ينسخ أبداً.',
        englishText:
          'Allah established clear proof through His messengers and revelations. Questions raised by the People of the Book merit calm, rigorous scholarly answers free from polemical distortion.\n\nThe foundational rule is that what all prophets unanimously affirmed—strict divine oneness, transcendence above offspring, and accountability—remains unalterable.',
        footnotes: ['هداية الحيارى، طبعة دار القلم، ص 42.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'hh-1',
        chapterTitle: { ar: 'الفصل الأول: نصوص التوحيد في الأناجيل', en: 'Part I: Monotheistic Affirmations in the Gospels' },
        arabicText:
          'وفي الأناجيل الأربعة التي بأيدي النصارى نصوص صريحة في توحيد الله وإقرار عيسى بعبوديته وبشريته، كقوله في إنجيل يوحنا (17: 3): «وهذه هي الحياة الأبدية أن يعرفوك أنت الإله الحقيقي وحدك، ويسوع المسيح الذي أرسلته».\n\nفهذه الشهادة تفرق بين «الإله الحقيقي وحده» وبين «الرسول المرسل»، وهي مطابقة في معناها لقوله تعالى: ﴿إِنْ هُوَ إِلَّا عَبْدٌ أَنْعَمْنَا عَلَيْهِ﴾.',
        englishText:
          'Even within the four Gospels themselves appear explicit declarations of unitarian monotheism, such as John 17:3 distinguishing "You, the only true God" from "Jesus Christ whom You have sent"—matching the Quranic testimony that he was an honored servant and messenger.',
        footnotes: ['هداية الحيارى، ص 189 · شواهد الإنجيل الصريحة في التوحيد.'],
      },
      {
        pageNumber: 3,
        volumeNumber: 1,
        chapterId: 'hh-2',
        chapterTitle: { ar: 'الفصل الثاني: نقد الفداء وتأكيد الرفع', en: 'Part II: Critique of Atonement & Quranic Ascension' },
        arabicText:
          'وأما دعوى الصلب والفداء التي بُني عليها اللاهوت البولسي، فإنها تصادم العدل الإلهي القائل: ﴿وَلَا تَزِرُ وَازِرَةٌ وِزْرَ أُخْرَىٰ﴾، وتناقض الرحمة والمغفرة الإلهية التي لا تحتاج إلى إراقة دم بريء كي يغفر الله للتائبين.\n\nبل الصادق المصدوق في كتاب الله هو قوله تعالى: ﴿وَمَا قَتَلُوهُ وَمَا صَلَبُوهُ وَلَٰكِن شُبِّهَ لَهُمْ ۚ بَل رَّفَعَهُ اللَّهُ إِلَيْهِ﴾، حيث حفظ الله نبيه من كيد أعدائه ورفعه مكرّماً.',
        englishText:
          'The Pauline atonement thesis conflicts with the principle of moral responsibility ("no bearer of burdens shall bear the burden of another") and suggests divine mercy requires innocent bloodshed. Conversely, the Quran states unequivocally: "They did not kill him, nor did they crucify him; rather it was made to appear so to them... Rather, Allah raised him to Himself." (4:157–158).',
        footnotes: ['النساء: 157–158 · هداية الحيارى، ص 267.'],
      },
      {
        pageNumber: 4,
        volumeNumber: 1,
        chapterId: 'hh-2',
        chapterTitle: { ar: 'الفصل الثاني: الخاتمة العلمية', en: 'Part II: Concluding Synthesis' },
        arabicText:
          'فمن جمع بين نصوص القرآن الكريم وما بقي من مواضع النور في الأسفار السابقة، تبيّن له أن دعوة عيسى عليه السلام لم تكن إلا تجديداً للتوحيد، ودعوةً للتواضع والرحمة، وبشارةً بالنبي الخاتم أحمد ﷺ.',
        englishText:
          'Comparing Quranic revelation with preserved monotheistic passages in earlier texts demonstrates that Jesus called purely to the worship of One God, humility, compassion, and the coming of the final Messenger.',
        footnotes: ['هداية الحيارى، ص 312.'],
      },
    ],
    createdAt: '2025-01-12',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-izhar-al-haqq',
    slug: 'izhar-al-haqq',
    categoryId: 'A',
    epistemologyTier: 'primary_sources',
    title: {
      ar: 'إظهار الحق',
      en: 'Izhar al-Haqq (Manifestation of Truth)',
    },
    subtitle: {
      ar: 'الدراسة المرجعية الرائدة في النقد النصي للتوراة والأناجيل وتاريخ الكنيسة',
      en: 'Landmark Reference on Biblical Textual Criticism and Doctrinal History',
    },
    authorId: 'auth-rahmatullah-al-hindi',
    authorName: { ar: 'الشيخ رحمة الله الهندي', en: 'Rahmatullah al-Hindi' },
    coverImage: '/src/assets/images/book_cover_izhar_haqq_1796642979095.jpg',
    description: {
      ar: 'المرجع الحديث الأهم في مقارنة الأديان ونقد الأسفار والأناجيل. صنّفه الشيخ رحمة الله الكيرانوي في القسطنطينية عقب مناظراته الشهيرة سنة 1854م، واستند فيه إلى أمهات كتب اللاهوت الغربي وشروح الكتاب المقدس والمخطوطات اليونانية واللاتينية.',
      en: 'Composed after his famous 1854 debates, this monumental work examines biblical manuscripts, canonical formation, textual variants, and Trinity doctrines using both Islamic and European scholarly sources.',
    },
    compositionDate: { ar: '1280هـ / 1864م', en: '1280 AH / 1864 CE' },
    editionInfo: { ar: 'تحقيق د. محمد أحمد ملكاوي · الرئاسة العامة، الرياض (4 أجزاء)', en: 'Edited by Dr. M. A. Malkawi · Riyadh Critical Edition (4 Vols.)' },
    editorName: { ar: 'د. محمد أحمد ملكاوي', en: 'Dr. Muhammad Ahmad Malkawi' },
    publisher: { ar: 'إدارة البحوث العلمية والإفتاء (طبعة محققة)', en: 'Academic Research Press (Critical Edition)' },
    totalPages: 4,
    volumesCount: 4,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'مصنف تراثي مفتوح — مسموح بالقراءة والتحميل الموثق.',
      en: 'Open heritage treatise — read and download permitted.',
    },
    readCount: 9840,
    featured: true,
    keywords: ['إظهار الحق', 'رحمة الله الهندي', 'النقد النصي', 'السند', 'التوراة', 'الأناجيل', 'السينائية', 'Izhar al-Haqq'],
    toc: [
      {
        id: 'ih-1',
        chapterTitle: { ar: 'الباب الأول: في أسفار العهدين وانقطاع السند المتصل', en: 'Part I: Historical Transmission & Chain of Narratives' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'ih-2',
        chapterTitle: { ar: 'الباب الرابع: في إبطال التثليث بشهادات الكتاب المقدس والعقل', en: 'Part IV: Evaluating Trinity Doctrines via Text & Reason' },
        startPage: 3,
        volumeNumber: 3,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'ih-1',
        chapterTitle: { ar: 'الباب الأول: شروط السند المتصل وتدوين الأناجيل', en: 'Part I: Criteria of Connected Transmission' },
        arabicText:
          'اعلم أن الوثوق بنسبة كتاب إلى نبي معصوم يتوقف على وجود سند متصل من الثقات العارفين بلغة الأصل دون انقطاع زماني أو تصحيف. ولما فحصنا تاريخ تدوين الأناجيل الأربعة في مؤلفات مؤرخي النصارى أنفسهم (مثل يوسابيوس القيصري وهورن ولاردنر)، وجدنا أنها دُونت بعد صعود المسيح بعقود وباليونانية، لا بالآرامية التي تكلم بها عليه السلام.\n\nكما أشارت دراسات النقد النصي إلى فروق وزيادات ملحوظة بين المخطوطات اليونانية القديمة كالسينائية والفاتيكانية وبين الترجمات المتأخرة، مثل نهاية إنجيل مرقس (16: 9-20) وفاصلة يوحنا (رسالة يوحنا الأولى 5: 7).',
        englishText:
          'Establishing authentic attribution requires an unbroken chain of reliable transmission in the original language. Examining early Christian historians reveals the four Gospels were compiled decades after Jesus in Koine Greek rather than Aramaic.\n\nEarly manuscripts such as Codex Sinaiticus and Codex Vaticanus lack passages added in later recensions, including the longer ending of Mark (16:9–20) and the Comma Johanneum (1 John 5:7).',
        footnotes: ['إظهار الحق، ج 1، ص 142–158 · مقارنة المخطوطات اليونانية.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'ih-1',
        chapterTitle: { ar: 'الباب الأول: القراءات المختلفة في المخطوطات', en: 'Part I: Manuscript Variants' },
        arabicText:
          'ولقد أحصى علماء النقد النصي الأوروبيون أنفسهم — مثل غريسباخ وتيشندورف — آلاف الاختلافات النصية بين النسخ الخطية اليونانية والسريانية والقبطية. وهذا يؤكد ما قرره القرآن الكريم من وقوع التحريف اللفظي والمعنوي في بعض المواضع مع بقاء قدر من الحق والتوحيد في نصوص متفرقة.',
        englishText:
          'European textual critics such as Griesbach and Tischendorf documented thousands of variants across Greek, Syriac, and Coptic witnesses—confirming both historical textual divergence and the preservation of isolated monotheistic kernels.',
        footnotes: ['إظهار الحق، ج 2، ص 74.'],
      },
      {
        pageNumber: 3,
        volumeNumber: 3,
        chapterId: 'ih-2',
        chapterTitle: { ar: 'الباب الرابع: إثبات التوحيد المحض وإبطال التثليث', en: 'Part IV: Affirming Pure Monotheism' },
        arabicText:
          'وأما عقيدة التثليث المتبلورة في القرن الرابع الميلادي، فقد عجز واضعوها عن التوفيق بين تعدد الأقانيم ووحدة الذات؛ إذ لو كان كل أقنوم إلهاً تاماً متميزاً عن الآخر لزم التعدد الممتنع عقلاً ونقلاً، ولو لم يتميز كانت التسمية مجازية لا حقيقية.\n\nوقد ورد في سفر التثنية (6: 4) وفي قول عيسى في إنجيل مرقس (12: 29): «اسمع يا إسرائيل، الرب إلهنا رب واحد». وهذه الصيغة الصريحة لا تحتمل القسمة ولا التركيب.',
        englishText:
          'Fourth-century Trinitarian metaphysics faces an inescapable logical dilemma between real plurality and nominal distinction. Meanwhile, Jesus directly quotes the Shema in Mark 12:29: "Hear, O Israel: the Lord our God, the Lord is one."',
        footnotes: ['إظهار الحق، ج 3، ص 210–224 · نص مرقس 12: 29.'],
      },
      {
        pageNumber: 4,
        volumeNumber: 4,
        chapterId: 'ih-2',
        chapterTitle: { ar: 'الباب السادس: البشارات بالنبي محمد ﷺ', en: 'Part VI: Prophecies of the Final Messenger' },
        arabicText:
          'وختاماً، فإن لفظ «باراقليطوس» الوارد في إنجيل يوحنا يبشر بمجيء نبي عالمي يمكث شرعه إلى الأبد، ويشهد للحق، ويوبخ العالم على خطيئة الكفر بالله، وهو ما تحقّق بوضوح في بعثة النبي الخاتم محمد ﷺ.',
        englishText:
          'The Greek Parakletos promise in John points forward to an enduring universal messenger testifying to truth and righteousness—fulfilled historically in the final Prophet Muhammad (PBUH).',
        footnotes: ['إظهار الحق، ج 4، ص 188.'],
      },
    ],
    createdAt: '2025-01-15',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-al-fisal-ibn-hazm',
    slug: 'al-fisal-ibn-hazm',
    categoryId: 'B',
    epistemologyTier: 'commentaries',
    title: {
      ar: 'الفصل في الملل والأهواء والنحل (مختارات مقارنة الأديان)',
      en: 'Al-Fisal fi al-Milal wa al-Ahwa wa al-Nihal (Comparative Selections)',
    },
    subtitle: {
      ar: 'دراسة ابن حزم النقدية لأسفار أهل الكتاب والفرق المسيحية المبكرة',
      en: 'Ibn Hazm’s Critical Survey of Scriptural Accounts & Early Christian Sects',
    },
    authorId: 'auth-ibn-hazm',
    authorName: { ar: 'الإمام ابن حزم الأندلسي', en: 'Ibn Hazm al-Andalusi' },
    coverImage: '/src/assets/images/illuminated_codex_folio_1796624028670.jpg',
    description: {
      ar: 'العمل التأسيسي لعلم مقارنة الأديان في الأندلس في القرن الخامس الهجري، يحلل فيه ابن حزم منهجياً الفوارق بين الأناجيل الأربعة ومواقف الطوائف المسيحية قبل وبعد المجامع.',
      en: 'Foundational 11th-century Andalusian comparative treatise analyzing gospel differences and early Christian Christological debates.',
    },
    compositionDate: { ar: 'نحو 440هـ / 1048م', en: 'c. 440 AH / 1048 CE' },
    editionInfo: { ar: 'تحقيق محمد إبراهيم نصر ود. عبد الرحمن عميرة (5 مجلدات)', en: 'Edited by M. I. Nasr & A. Umayrah (5 Vols.)' },
    editorName: { ar: 'د. عبد الرحمن عميرة', en: 'Dr. Abd al-Rahman Umayrah' },
    publisher: { ar: 'دار الجيل — بيروت', en: 'Dar al-Jeel — Beirut' },
    totalPages: 2,
    volumesCount: 5,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'مصدر تراثي مفتوح — مسموح بالقراءة والتحميل.',
      en: 'Open heritage edition — read and download permitted.',
    },
    readCount: 7410,
    featured: false,
    keywords: ['ابن حزم', 'الفصل', 'مقارنة الأديان', 'الأناجيل الأربعة', 'Ibn Hazm', 'Al-Fisal'],
    toc: [
      {
        id: 'fh-1',
        chapterTitle: { ar: 'نقد الأسانيد والتفاوت بين الأناجيل', en: 'Comparative Analysis of Gospel Texts' },
        startPage: 1,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'fh-1',
        chapterTitle: { ar: 'المقارنة الداخلية بين الروايات', en: 'Internal Cross-Gospel Comparison' },
        arabicText:
          'اعتمد ابن حزم منهج المقارنة النصية المباشرة، فوضع روايات متى ومرقس ولوقا ويوحنا متوازيةً لدراسة سلاسل النسب، وزمن التطهير في الهيكل، وحادثة القبض والمحاكمة. واستنتج أن هذه النصوص تمثل سيراً تاريخية مدونة بأيدٍ بشرية متفاوتة وليست وحياً محفوظاً باللفظ كالقرآن الكريم.',
        englishText:
          'Ibn Hazm placed Matthew, Mark, Luke, and John side-by-side to inspect genealogies, chronology, and narrative details—concluding they reflect human historical redactions rather than verbatim preserved revelation.',
        footnotes: ['الفصل في الملل، ج 2، ص 20–45.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'fh-1',
        chapterTitle: { ar: 'شهادة القرآن بالحق المنزّل', en: 'Affirmation of Original Revelation' },
        arabicText:
          'ومع هذا النقد التاريخي الدقيق، يؤكد ابن حزم تعظيم الإسلام التام للإنجيل الحقيقي الذي أنزله الله على عيسى عليه السلام قبل وقوع التبديل، ولنبوة عيسى وكرامة أمه مريم الصديقة عليها السلام.',
        englishText:
          'Alongside strict textual criticism, Ibn Hazm underscores Islam’s reverence for the original Injil revealed to Jesus and the exalted rank of Maryam (AS).',
        footnotes: ['الفصل في الملل، ج 2، ص 68.'],
      },
    ],
    createdAt: '2025-01-20',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-isa-creed-quran-sunnah',
    slug: 'isa-creed-quran-sunnah',
    categoryId: 'C',
    epistemologyTier: 'primary_sources',
    title: {
      ar: 'المسيح عيسى بن مريم عليه السلام في ضوء القرآن والسنة',
      en: 'The Messiah Isa ibn Maryam (AS) in Light of the Quran & Sunnah',
    },
    subtitle: {
      ar: 'عرض عقدي موثق لسيرة عيسى ومريم عليهما السلام وخصائص نبوته ونزوله',
      en: 'Authenticated Doctrinal Treatise on Isa, Maryam, Prophethood & End-Times Return',
    },
    authorId: 'auth-almasih-board',
    authorName: { ar: 'الهيئة العلمية لموقع المسيح عليه السلام', en: 'Al-Masih Editorial Council' },
    coverImage: '/src/assets/images/hero_emerald_library_1796642978076.jpg',
    description: {
      ar: 'مرجع عقدي معاصر مرخص للقراءة الرقمية الحصرية داخل موقع المسيح عليه السلام. يستعرض الآيات القرآنية وتفاسير الطبري وابن كثير وأحاديث الصحيحين في ولادة عيسى ومعجزاته ورفعه ونزوله.',
      en: 'Contemporary doctrinal synthesis licensed strictly for in-site reading. Compiles Quranic verses, Tabari & Ibn Kathir tafsir, and Sahih Hadith on Isa (AS).',
    },
    compositionDate: { ar: '1446هـ / 2025م', en: '1446 AH / 2025 CE' },
    editionInfo: { ar: 'الإصدار الرقمي الأول (قراءة محمية داخل المنصة)', en: '1st Digital Edition (Protected In-Site Reader)' },
    editorName: { ar: 'لجنة التحقيق العقدي بموقع المسيح عليه السلام', en: 'Al-Masih Creed Editorial Board' },
    publisher: { ar: 'منشورات موقع المسيح عليه السلام', en: 'Al-Masih (AS) Publications' },
    totalPages: 3,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'licensed_read_only',
    downloadAllowed: false,
    copyrightNotice: {
      ar: 'هذا المصنف مرخص للقراءة التفاعلية داخل الموقع فقط؛ يمنع تنزيل الملف أو إعادة نشره خارج المنصة.',
      en: 'Licensed strictly for in-site digital reading; downloading or external redistribution is prohibited.',
    },
    readCount: 16320,
    featured: true,
    keywords: ['العقيدة الإسلامية', 'عيسى', 'مريم', 'المهد', 'الرفع', 'القرآن', 'السنة', 'Quran', 'Maryam', 'Creed'],
    toc: [
      {
        id: 'ic-1',
        chapterTitle: { ar: 'اصطفاء مريم عليها السلام وبشارة جبريل', en: 'Election of Maryam & Annunciation' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'ic-2',
        chapterTitle: { ar: 'دعوة التوحيد والحواريون والرفع إلى السماء', en: 'Call to Monotheism, Hawariyyun & Ascension' },
        startPage: 2,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'ic-1',
        chapterTitle: { ar: 'اصطفاء مريم عليها السلام وبشارة جبريل', en: 'Election of Maryam & Annunciation' },
        arabicText:
          'خصّ الله تعالى السيدة مريم ابنة عمران بسورة كاملة في القرآن الكريم وبأسمى مراتب الصديقية والطهارة، وقرن براءتها بشهادة طفلها الرضيع في المهد.\n\nوقد أرسل الله إليها الروح الأمين جبريل عليه السلام بشيراً بغلام زكي، وجعل ولادتها آيةً للعالمين تدل على كمال قدرة الله الذي يخلق ما يشاء بقوله «كن فيكون».',
        englishText:
          'Allah honored Mary daughter of Imran with an entire chapter in the Quran and the highest rank of truthfulness and purity, vindicated by her infant speaking from the cradle.\n\nArchangel Gabriel announced to her a pure boy, making his virgin birth a sign of divine omnipotence.',
        footnotes: ['آل عمران: 42–47؛ مريم: 16–34.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'ic-2',
        chapterTitle: { ar: 'المعجزات بإذن الله ودعوة الحواريين', en: 'Miracles by Allah’s Permission & the Disciples' },
        arabicText:
          'أجرى الله على يدي عيسى عليه السلام آيات باهرات كإبراء الأكمه والأبرص وإحياء الموتى بإذن الله، مع التقييد الصريح في كل موضع بلفظ «بِإِذْنِي» و«بِإِذْنِ اللَّهِ»، دفعاً لتوهم الألوهية.\n\nواستجاب له أنصاره الحواريون قائلين: ﴿نَحْنُ أَنصَارُ اللَّهِ آمَنَّا بِاللَّهِ وَاشْهَدْ بِأَنَّا مُسْلِمُونَ﴾.',
        englishText:
          'Allah granted Jesus extraordinary miracles—healing the blind and leprous and reviving the dead—explicitly qualified in every verse with "by My permission" / "by Allah’s permission" to safeguard strict monotheism.\n\nHis disciples answered: "We are helpers of Allah; we have believed in Allah and bear witness that we are Muslims (submitted to Him)." (Quran 3:52).',
        footnotes: ['المائدة: 110؛ آل عمران: 52.'],
      },
      {
        pageNumber: 3,
        volumeNumber: 1,
        chapterId: 'ic-2',
        chapterTitle: { ar: 'الرفع ونزول آخر الزمان في الصحيحين', en: 'Ascension & End-Times Descent' },
        arabicText:
          'تضافرت الأحاديث الصحيحة المتواترة عن النبي محمد ﷺ في الصحيحين (البخاري ومسلم) على أن عيسى ابن مريم عليه السلام لم يُقتل ولم يُصلب، بل رفعه الله إليه، وسينزل قبل يوم القيامة حكماً عدلاً يحكم بشريعة الإسلام ويدعو إلى التوحيد الخالص.',
        englishText:
          'Mutawatir authentic traditions in Sahih al-Bukhari and Sahih Muslim confirm that Isa ibn Maryam was neither killed nor crucified, was raised by Allah, and will descend near the Hour as a just ruler.',
        footnotes: ['صحيح البخاري 3448؛ صحيح مسلم 155.'],
      },
    ],
    createdAt: '2025-02-01',
    updatedAt: '2026-03-05',
  },
  {
    id: 'book-gospels-manuscripts-study',
    slug: 'gospels-greek-manuscripts',
    categoryId: 'D',
    epistemologyTier: 'modern_studies',
    title: {
      ar: 'تحليل المخطوطات اليونانية ونشأة الأناجيل الأربعة',
      en: 'Analysis of Greek Manuscripts & Origins of the Four Gospels',
    },
    subtitle: {
      ar: 'دراسة تاريخية لغوية للفارق بين الآرامية واليونانية الكوينيه والقانونية الكنسية',
      en: 'Historical-Linguistic Study of Aramaic Substrates, Koine Greek & Canonization',
    },
    authorId: 'auth-almasih-board',
    authorName: { ar: 'الهيئة العلمية لموقع المسيح عليه السلام', en: 'Al-Masih Editorial Council' },
    coverImage: '/src/assets/images/manuscript_archive_scroll_1796642980413.jpg',
    description: {
      ar: 'دراسة أكاديمية مقسمة بين النصوص الإزائية وإنجيل يوحنا، تستعرض المشكلة الإزائية، وفرضية المصدر Q، وآثار الترجمة من الآرامية الجليلية إلى اليونانية الكوينيه.',
      en: 'Academic inquiry into the Synoptic Problem, Q-source hypothesis, and transition from Galilean Aramaic to Koine Greek.',
    },
    compositionDate: { ar: '2025م', en: '2025 CE' },
    editionInfo: { ar: 'النشرة الأكاديمية الموثقة — القسم التاريخي', en: 'Academic Historical Bulletin Edition' },
    editorName: { ar: 'د. طارق منصور — محرر المخطوطات', en: 'Dr. Tariq Mansour — Manuscript Editor' },
    publisher: { ar: 'مركز الدراسات التاريخية بموقع المسيح عليه السلام', en: 'Al-Masih Center for Historical Studies' },
    totalPages: 2,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'دراسة بحثية مفتوحة الوصول — مسموح بالقراءة والتحميل مع التوثيق.',
      en: 'Open-access academic paper — reading and download permitted with citation.',
    },
    readCount: 6180,
    keywords: ['الأناجيل الإزائية', 'يوحنا', 'اليونانية', 'الآرامية', 'المصدر Q', 'Synoptic', 'John', 'Koine Greek', 'Aramaic'],
    toc: [
      {
        id: 'gm-1',
        chapterTitle: { ar: 'الأناجيل الإزائية مقابل إنجيل يوحنا', en: 'Synoptic Gospels vs. Gospel of John' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'gm-2',
        chapterTitle: { ar: 'أثر الانتقال اللغوي من الآرامية إلى اليونانية', en: 'Linguistic Shift: Aramaic to Koine Greek' },
        startPage: 2,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'gm-1',
        chapterTitle: { ar: 'الأناجيل الإزائية مقابل إنجيل يوحنا', en: 'Synoptic Gospels vs. Gospel of John' },
        arabicText:
          'يتفق جمهور الباحثين في تاريخ الأناجيل على تمييز أناجيل متى ومرقس ولوقا (الأناجيل الإزائية — Synoptic Gospels) عن إنجيل يوحنا المتأخر تدويناً (نحو 90–100م). فبينما تركز الإزائيات على الأمثال والأخلاق ومملكة السماء والدعوة إلى التوبة في الجليل، يغلب على إنجيل يوحنا الخطاب الفلسفي الهلنستي ومصطلح «اللوغوس» المتأثر ببيئة أفسس.',
        englishText:
          'Historical scholars distinguish the Synoptic Gospels (Matthew, Mark, Luke) from the later Gospel of John (c. 90–100 CE). The Synoptics center on parables, ethics, and the Kingdom of Heaven in Galilee, while John develops abstract Logos discourse shaped in Ephesus.',
        footnotes: ['مقدمة في النقد التاريخي للعهد الجديد، ص 31–44.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'gm-2',
        chapterTitle: { ar: 'من الآرامية الجليلية إلى اليونانية الكوينيه', en: 'Galilean Aramaic to Koine Greek' },
        arabicText:
          'تشير تعبيرات مثل «طليثا قومي»، و«إفّثا»، و«إيلي إيلي لما شبقتني» المحفوظة صوتياً في النصوص اليونانية إلى أن اللسان اليومي للمسيح عليه السلام كان الآرامية الغربية. ومن ثم فإن مصطلحات لاهوتية لاحقة مثل «باراقليطوس» و«ابن الإنسان» يلزم فهمها في سياقها السامي الأول لا في إطار الفلسفة اليونانية اللاحقة.',
        englishText:
          'Aramaic phrases transliterated inside the Greek text ("Talitha koum", "Ephphatha") demonstrate that Jesus spoke Galilean Aramaic. Later Greek Christological terms therefore demand Semitic lexical grounding.',
        footnotes: ['دراسات اللغات السامية المبكرة، ص 89.'],
      },
    ],
    createdAt: '2025-02-14',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-prophecies-and-revelation',
    slug: 'prophecies-revelation-unity',
    categoryId: 'E',
    epistemologyTier: 'commentaries',
    title: {
      ar: 'بشارات النبوات في النصوص السابقة برسالة الخاتم ﷺ',
      en: 'Prophetic Foretellings of the Final Messenger in Earlier Scriptures',
    },
    subtitle: {
      ar: 'دراسة مقارنة في التثنية وإشعياء وبشارة عيسى عليه السلام بأحمد ﷺ',
      en: 'Comparative Analysis of Deuteronomy, Isaiah & Quranic Announcement of Ahmad',
    },
    authorId: 'auth-rahmatullah-al-hindi',
    authorName: { ar: 'رحمة الله الهندي وهيئة التحقيق', en: 'Al-Hindi & Editorial Fellows' },
    coverImage: '/src/assets/images/book_cover_izhar_haqq_1796642979095.jpg',
    description: {
      ar: 'بحث متخصص في نصوص البشارات النبوية، يستعرض آية سورة الصف وبشارة نبي مثل موسى في سفر التثنية 18 وإشعياء 42 وصفة المعزي (باراقليطوس) في إنجيل يوحنا.',
      en: 'Specialized examination of prophetic continuity including Quran 61:6, Deuteronomy 18, Isaiah 42, and the Johannine Paraclete.',
    },
    compositionDate: { ar: '2025م', en: '2025 CE' },
    editionInfo: { ar: 'سلسلة بحوث النبوات والوحي — العدد 5', en: 'Prophethood Series — Issue 5' },
    editorName: { ar: 'قسم الدراسات النصية', en: 'Textual Studies Department' },
    publisher: { ar: 'منشورات موقع المسيح عليه السلام', en: 'Al-Masih (AS) Publications' },
    totalPages: 2,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'بحث متاح للقراءة والتحميل المجاني.',
      en: 'Open-access study — free to read and download.',
    },
    readCount: 5340,
    keywords: ['البشارات', 'أحمد', 'باراقليطوس', 'التثنية', 'إشعياء', 'النبوة', 'Paraclete', 'Prophecies'],
    toc: [
      {
        id: 'pr-1',
        chapterTitle: { ar: 'أخوة بني إسماعيل وبشارات سورة الصف', en: 'Quran 61:6 & Prophetic Brotherhood' },
        startPage: 1,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'pr-1',
        chapterTitle: { ar: 'وحدة رسالة الأنبياء وبشارة أحمد ﷺ', en: 'Unity of Prophethood & Foretelling' },
        arabicText:
          'صرّح القرآن الكريم بأن من جملة مهام المسيح عيسى ابن مريم عليه السلام تصديق ما بين يديه من التوراة والبشارة بالرسول الخاتم: ﴿وَمُبَشِّرًا بِرَسُولٍ يَأْتِي مِن بَعْدِي اسْمُهُ أَحْمَدُ﴾.\n\nوقد استعرض العلماء — كابن تيمية وابن القيم والكيرانوي — تطابق أوصاف النبي الموعود في سفر التثنية (18: 18) من إخوة بني إسرائيل (وهم بنو إسماعيل)، وإشعياء (42) عن عبد الله في ديار قيدار، وبشارة يوحنا بباراقليطوس الذي يرشد إلى الحق كله.',
        englishText:
          'The Quran records that Isa (AS) both confirmed prior revelation and announced a messenger to come after him named Ahmad (61:6).\n\nClassical comparative scholars highlight the correspondence with the promised prophet among Israel’s brethren (Deuteronomy 18:18), Isaiah 42 mentioning Kedar, and the Paraclete discourse in John.',
        footnotes: ['سورة الصف: 6 · التثنية 18: 18 · إشعياء 42: 1–11.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'pr-1',
        chapterTitle: { ar: 'الدلالة اللغوية لمصطلح البشارة', en: 'Lexical & Theological Dimensions' },
        arabicText:
          'وتؤكد هذه الدراسة المنهجية التفريق الواضح بين الشواهد القرآنية القطعية الثبوت وبين القراءات التأويلية في التراث الكتابي والترجمات اليونانية.',
        englishText:
          'This study carefully separates definitive Quranic statements from interpretive readings of Greek and Hebrew biblical witnesses.',
        footnotes: ['سلسلة النبوات، ص 52.'],
      },
    ],
    createdAt: '2025-02-20',
    updatedAt: '2026-03-01',
  },
  {
    id: 'book-paul-and-councils-modern',
    slug: 'paul-and-fourth-century-councils',
    categoryId: 'F',
    epistemologyTier: 'modern_studies',
    title: {
      ar: 'تحولات العقيدة المسيحية بين بولس ومجامع القرن الرابع',
      en: 'Doctrinal Shifts in Early Christianity: From Paul to Fourth-Century Councils',
    },
    subtitle: {
      ar: 'قراءة تاريخية معاصرة في أثر بولس الطرسوسي ومجمعي نيقية والقسطنطينية',
      en: 'Contemporary Academic Study on Paul of Tarsus, Nicaea (325) & Constantinople (381)',
    },
    authorId: 'auth-almasih-board',
    authorName: { ar: 'الهيئة العلمية لموقع المسيح عليه السلام', en: 'Al-Masih Editorial Council' },
    coverImage: '/src/assets/images/book_cover_hidayat_hayara_1796642979237.jpg',
    description: {
      ar: 'بحث أكاديمي محكم يستعرض العلاقة المعقدة بين التلاميذ الأوائل في القدس (يعقوب وبطرس والحواريين) وبين بولس الطرسوسي في قضية الشريعة والأمم، ثم تقنين العقيدة في المجامع الإمبراطورية.',
      en: 'Contemporary peer-reviewed monograph analyzing the Jerusalem disciples vs. Pauline mission and the 4th-century imperial synods. Strict copyright protection: internal reading only.',
    },
    compositionDate: { ar: '2026م', en: '2026 CE' },
    editionInfo: { ar: 'الطبعة الجامعية المحكمة — محمية الحقوق', en: 'University Peer-Reviewed Edition — Copyright Restricted' },
    editorName: { ar: 'د. سمير العلي', en: 'Dr. Samir al-Ali' },
    publisher: { ar: 'مطبعة الدراسات المقارنة المعاصرة', en: 'Contemporary Comparative Studies Press' },
    totalPages: 2,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'copyrighted_restricted',
    downloadAllowed: false,
    copyrightNotice: {
      ar: 'كتاب محمي بحقوق النشر الأكاديمية — التصفح عبر القارئ الرقمي الداخلي فقط ويُمنع التحميل.',
      en: 'Academic copyright protected — in-site reader viewing only; downloads strictly disabled.',
    },
    readCount: 8915,
    featured: true,
    keywords: ['بولس', 'الطرسوسي', 'نيقية', 'القسطنطينية', 'الشريعة', 'الحواريون', 'Paul', 'Nicaea', 'Councils'],
    toc: [
      {
        id: 'pc-1',
        chapterTitle: { ar: 'الجدل الأول بين كنيسة القدس وبولس الطرسوسي', en: 'Jerusalem Assembly vs. Pauline Epistles' },
        startPage: 1,
        volumeNumber: 1,
      },
      {
        id: 'pc-2',
        chapterTitle: { ar: 'التسييس الإمبراطوري وصياغة قوانين القرن الرابع', en: 'Imperial Councils of the Fourth Century' },
        startPage: 2,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'pc-1',
        chapterTitle: { ar: 'الجدل الأول: الشريعة ومكانة المسيح', en: 'Early Debate: Mosaic Law & Christology' },
        arabicText:
          'توثق رسائل بولس نفسها (وخاصة غلاطية 2) وسفر أعمال الرسل (15) توتراً تاريخياً حقيقياً بين القيادة الأولى للتلاميذ في القدس المتمسكة بشريعة التوراة وتقليد المسيح العملي، وبين بولس الطرسوسي الذي طرح نموذج الفداء وإسقاط أحكام الشريعة على الداخلين من الأمم غير اليهود.\n\nكما يلاحظ المؤرخون أن رسائل بولس أسبق كتابةً (نحو 50–60م) من الأناجيل القانونية الأربعة، مما منح صياغاته الفلسفية نفوذاً مبكراً واسع النطاق.',
        englishText:
          'Paul’s own epistles (e.g., Galatians 2) and Acts 15 record substantive historical tension between Jerusalem’s Law-observant disciples and Paul’s abolition of Torah observance for Gentile converts.\n\nCrucially, Pauline epistles (c. 50–60 CE) predated the written Gospels, exerting early theological shaping.',
        footnotes: ['دراسات تاريخ الكنيسة المبكرة، ص 105–121.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'pc-2',
        chapterTitle: { ar: 'مجمع نيقية (325م) والقسطنطينية (381م)', en: 'Councils of Nicaea (325) & Constantinople (381)' },
        arabicText:
          'شهد القرن الرابع الميلادي تحولاً جوهرياً بدخول الإمبراطورية الرومانية طرفاً في فرض الصيغ اللاهوتية عبر المجامع؛ ففي نيقية 325م صيغت عقيدة مساواة الابن للآب، وفي القسطنطينية 381م استُكمل القول بألوهية الروح القدس، ثم شهد مجمع خلقيدونية 451م الانقسام التاريخي حول الطبيعتين والمشيئتين.',
        englishText:
          'During the 4th century, imperial councils transformed regional theological disputes into binding state orthodoxy: Nicaea (325 CE), Constantinople (381 CE), and later Chalcedon (451 CE), which formalized enduring Eastern vs. Oriental divides.',
        footnotes: ['تاريخ المجامع المسكونية، ص 214.'],
      },
    ],
    createdAt: '2025-03-01',
    updatedAt: '2026-03-10',
  },
  {
    id: 'book-sinaiticus-qumran-archive',
    slug: 'sinaiticus-and-qumran-documents',
    categoryId: 'G',
    epistemologyTier: 'primary_sources',
    title: {
      ar: 'وثائق المخطوطة السينائية ومخطوطات قمران (البحر الميت)',
      en: 'Archival Survey: Codex Sinaiticus & the Qumran Dead Sea Scrolls',
    },
    subtitle: {
      ar: 'مدخل وثائقي لأقدم الشواهد الخطية اليونانية والسّامية للقرون الأولى',
      en: 'Documentary Guide to the Earliest Greek & Semitic Manuscript Witnesses',
    },
    authorId: 'auth-almasih-board',
    authorName: { ar: 'الهيئة العلمية لموقع المسيح عليه السلام', en: 'Al-Masih Archival Council' },
    coverImage: '/src/assets/images/manuscript_archive_scroll_1796642980413.jpg',
    description: {
      ar: 'فهرس تحقيقي لوصف أقدم المخطوطات الكتابية ومقارنتها التاريخية: مخطوطات قمران (القرن الثاني ق.م – الأول م) والمخطوطة السينائية (القرن الرابع م).',
      en: 'Archival catalog examining the Dead Sea Scrolls (2nd c. BCE – 1st c. CE) and Codex Sinaiticus (4th c. CE).',
    },
    compositionDate: { ar: 'وثائق القرنين الأول والرابع م / تحقيق 2025م', en: '1st–4th c. Witnesses / Cataloged 2025' },
    editionInfo: { ar: 'الأرشيف الوثائقي المفتوح للمخطوطات', en: 'Open Manuscript Documentary Archive' },
    editorName: { ar: 'وحدة المخطوطات والرقمنة', en: 'Manuscript Digitization Unit' },
    publisher: { ar: 'أرشيف موقع المسيح عليه السلام', en: 'Al-Masih (AS) Archive' },
    totalPages: 2,
    volumesCount: 1,
    language: 'ar_en',
    copyrightStatus: 'public_domain_open',
    downloadAllowed: true,
    copyrightNotice: {
      ar: 'ملخص وثائقي مفتوح المصدر متاح للقراءة والتحميل.',
      en: 'Open-access documentary catalog — read and download permitted.',
    },
    readCount: 4920,
    keywords: ['المخطوطة السينائية', 'البحر الميت', 'قمران', 'الرقوق', 'Codex Sinaiticus', 'Dead Sea Scrolls', 'Qumran'],
    toc: [
      {
        id: 'sq-1',
        chapterTitle: { ar: 'مخطوطات البحر الميت والخلفية التاريخية', en: 'Qumran Scrolls & First-Century Context' },
        startPage: 1,
        volumeNumber: 1,
      },
    ],
    pages: [
      {
        pageNumber: 1,
        volumeNumber: 1,
        chapterId: 'sq-1',
        chapterTitle: { ar: 'مخطوطات قمران والمخطوطة السينائية', en: 'Qumran & Codex Sinaiticus' },
        arabicText:
          'تمثل مخطوطات البحر الميت المكتشفة في كهوف قمران (1947م) أقدم شاهد مكتوب على التنوع العقدي اليهودي في زمن المسيح عليه السلام باللغتين العبرية والآرامية، بما في ذلك مفهوم «المسيح المنتظر» والاهتمام بالتطهير والالتزام الصارم بالشريعة.\n\nأما المخطوطة السينائية (القرن الرابع الميلادي) فهي أقدم نسخة يونانية شبه كاملة للعهد الجديد، وتكشف المقارنة معها عن تطور النصوص الكتابية وغياب إضافات لاحقة قبل الطباعة الحديثة.',
        englishText:
          'The Qumran Dead Sea Scrolls (Hebrew & Aramaic) provide our earliest primary evidence of Second Temple Jewish diversity during Jesus’s lifetime.\n\nCodex Sinaiticus (4th century CE) remains the oldest nearly complete Koine Greek witness to the New Testament, offering critical evidence of textual history prior to late medieval recensions.',
        footnotes: ['أرشيف المخطوطات، وثيقة رقم G-01.'],
      },
      {
        pageNumber: 2,
        volumeNumber: 1,
        chapterId: 'sq-1',
        chapterTitle: { ar: 'فوائد التوثيق الباليوغرافي', en: 'Paleographic Significance' },
        arabicText:
          'يساعد فحص نوع الخط (Uncial) وتعديلات النساخ عبر القرون في التمييز العلمي الدقيق بين النص المبكر والتأويل الكنسي المتأخر.',
        englishText:
          'Uncial paleography and scribal correction layers help researchers strictly distinguish early witness readings from later dogmatic glosses.',
        footnotes: ['أرشيف المخطوطات، وثيقة رقم G-02.'],
      },
    ],
    createdAt: '2025-02-28',
    updatedAt: '2026-03-01',
  },
];
