import type { KnowledgeEntry } from '../../types/knowledge.ts';

/**
 * Verified historical, biblical, linguistic, and denominational knowledge entries
 * complementing the core Quran/Hadith/Tafsir entries for Eissa AI.
 */
export const CHRISTIANITY_CONTEXT_ENTRIES: KnowledgeEntry[] = [
  {
    id: 'bib-canon-overview',
    sectionSlug: 'research-library-and-references',
    evidenceType: 'history',
    title: {
      ar: 'بنية الكتاب المقدس: العهد القديم والعهد الجديد والأسفار القانونية',
      en: 'Structure of the Christian Bible: Old Testament, New Testament & Canons',
    },
    historicalAuthor: 'Bruce M. Metzger',
    historicalWork: 'The Canon of the New Testament (Oxford University Press)',
    historicalOriginalText:
      'Canon formation unfolded across centuries: the 27-book New Testament list first appears in full in Athanasius’s 39th Festal Letter (367 CE) and was ratified regionally at Hippo (393 CE) and Carthage (397 CE).',
    summary: {
      ar: 'يتكون الكتاب المقدس المسيحي من العهد القديم (39 سفراً في التقليد البروتستانتي واليهودي العبري، و46 في الكاثوليكي بضم الأسفار القانونية الثانية، وما يصل إلى 51+ في الأرثوذكسية الشرقية) والعهد الجديد (27 سفراً: الأناجيل الأربعة، أعمال الرسل، رسائل بولس، الرسائل العامة، وسفر الرؤيا). كُتب العهد القديم بالعبرية والآرامية، والعهد الجديد باليونانية الكوينيه (Koine Greek).',
      en: 'The Christian Bible comprises the Old Testament (39 books in the Protestant canon, 46 in the Catholic canon including Deuterocanonical books, and broader lists in Eastern/Oriental Orthodox canons) and 27 New Testament books written in Koine Greek (four Gospels, Acts, Pauline and Catholic Epistles, and Revelation).',
    },
    verificationGrade: 'academic_consensus',
    sourceUrl: 'https://www.britannica.com/topic/biblical-literature',
    updatedAt: '2026-01-15',
    keywords: [
      'الكتاب المقدس', 'العهد القديم', 'العهد الجديد', 'الأناجيل', 'القانون', 'اليونانية', 'العبرية',
      'bible', 'old testament', 'new testament', 'canon', 'deuterocanonical', 'koine greek', 'hebrew',
    ],
  },
  {
    id: 'bib-synoptic-john',
    sectionSlug: 'christian-sects-and-councils',
    evidenceType: 'history',
    title: {
      ar: 'الأناجيل القانونية الأربعة: الإزائية (متى، مرقس، لوقا) وإنجيل يوحنا',
      en: 'The Four Canonical Gospels: Synoptic Gospels & the Gospel of John',
    },
    historicalAuthor: 'Bart D. Ehrman / Raymond E. Brown',
    historicalWork: 'An Introduction to the New Testament',
    historicalOriginalText:
      'Matthew, Mark, and Luke are termed the Synoptic Gospels due to shared narrative sequences and wording (commonly modeled by the Two-Source Hypothesis: Markan priority + Q). John presents a distinct theological and chronological portrait.',
    summary: {
      ar: 'تُصنّف أناجيل متى ومرقس ولوقا بوصفها «الأناجيل الإزائية» لتقاربها البنيوي والسردي في سيرة يسوع الناصري، بينما يتميز إنجيل يوحنا ببنية لاهوتية وتأملية متأخرة نسبياً تبرز مفهوم اللوغوس (الكلمة). تتفق الأوساط الأكاديمية النصية على أن أقدم الأناجيل المكتوبة غالباً هو مرقس (قرابة 65–70م)، تلاه متى ولوقا (قرابة 80–90م)، ثم يوحنا (قرابة 90–100م).',
      en: 'Matthew, Mark, and Luke are grouped as the Synoptic Gospels because they share parallel structure and wording (often explained via Markan priority and a shared sayings source "Q"). The Gospel of John offers a distinct theological framing centered on the Logos and is generally dated c. 90–100 CE.',
    },
    verificationGrade: 'academic_consensus',
    sourceUrl: 'https://www.britannica.com/topic/Synoptic-Gospels',
    updatedAt: '2026-01-15',
    keywords: [
      'متى', 'مرقس', 'لوقا', 'يوحنا', 'الإزائية', 'إنجيل', 'اللوغوس',
      'gospel', 'synoptic', 'matthew', 'mark', 'luke', 'john', 'logos', 'q source',
    ],
  },
  {
    id: 'bib-aramaic-linguistic',
    sectionSlug: 'mission-to-banu-israil',
    evidenceType: 'history',
    title: {
      ar: 'الخلفية اللغوية: الآرامية الجليلية، العبرية، واليونانية الكوينيه',
      en: 'Linguistic Context: Galilean Aramaic, Hebrew, and Koine Greek',
    },
    historicalAuthor: 'Joseph A. Fitzmyer / Maurice Casey',
    historicalWork: 'Aramaic Sources of Mark’s Gospel',
    historicalOriginalText:
      'While the New Testament survives in Koine Greek, Jesus of Nazareth taught primarily in Palestinian/Galilean Aramaic, evidenced by preserved Aramaic phrases in the Gospels such as "Abba", "Talitha koum", and "Eloi, Eloi, lama sabachthani".',
    summary: {
      ar: 'تحدث يسوع في الجليل في القرن الأول الميلادي باللهجة الآرامية الفلسطينية (مع دراية بالعبرية الدينية للمجامع)، بينما دُوّنت أناجيل العهد الجديد ورسائل بولس باليونانية الكوينيه (لغة التواصل العالمية في شرق المتوسط الروماني). وتحتفظ الأناجيل اليونانية بعبارات آرامية أصلية مثل: «أبا»، «طليتا قومي»، و«إلوي إلوي لما شبقتني».',
      en: 'In first-century Galilee, Jesus taught primarily in Galilean Aramaic alongside liturgical Hebrew familiarity, whereas the New Testament writings were composed in Koine Greek—the Mediterranean lingua franca. Greek Gospels still preserve Aramaic substrata such as "Abba" and "Talitha koum".',
    },
    verificationGrade: 'academic_consensus',
    sourceUrl: 'https://www.britannica.com/topic/Aramaic-language',
    updatedAt: '2026-01-15',
    keywords: [
      'الآرامية', 'العبرية', 'اليونانية', 'لغة المسيح', 'لغوي', 'أبا',
      'aramaic', 'hebrew', 'greek', 'koine', 'language', 'galilee', 'linguistic',
    ],
  },
  {
    id: 'bib-denominations-overview',
    sectionSlug: 'christian-sects-and-councils',
    evidenceType: 'comparative',
    title: {
      ar: 'الفروق المنهجية بين الكنائس الكبرى: الكاثوليكية والأرثوذكسية والبروتستانتية',
      en: 'Major Christian Traditions: Catholic, Orthodox & Protestant Distinctions',
    },
    historicalAuthor: 'Diarmaid MacCulloch',
    historicalWork: 'Christianity: The First Three Thousand Years',
    historicalOriginalText:
      'Key historical divergences encompass papal primacy and the Filioque clause (East-West Schism 1054 CE), and Sola Scriptura / Sola Fide (16th-century Protestant Reformation).',
    summary: {
      ar: 'تتشكل المسيحية المعاصرة من ثلاث عائلات رئيسية: (1) الكاثوليكية الرومانية التي تقر بمرجعية الكتاب والتقليد وسلطة البابا في روما؛ (2) الأرثوذكسية الشرقية والمشرقية التي تتمسك بالمجامع السبعة الأولى (أو الثلاثة الأولى عند غير الخلقيدونيين كالقبطية والسريانية والأرمنية) دون رئاسة بابوية عالمية، وتختلف مع الكاثوليك في عبارة «والابن / Filioque»؛ (3) البروتستانتية التي انطلقت في القرن السادس عشر على مبدأ مرجعية الكتاب المقدس وحده (Sola Scriptura) والخلاص بالإيمان.',
      en: 'Modern Christianity encompasses three major streams: Roman Catholicism (Scripture, Tradition, and papal primacy), Eastern & Oriental Orthodoxy (conciliar governance, rejecting the Filioque addition and papal supremacy, with Oriental churches like Coptic and Syriac preserving Miaphysite terminology), and Protestantism (16th-century Reformation emphasizing Sola Scriptura and Sola Fide).',
    },
    verificationGrade: 'academic_consensus',
    sourceUrl: 'https://www.britannica.com/topic/Christianity',
    updatedAt: '2026-01-15',
    keywords: [
      'الكاثوليكية', 'الأرثوذكسية', 'البروتستانتية', 'الطوائف', 'المذاهب', 'القبطية', 'الخلقيدونية',
      'catholic', 'orthodox', 'protestant', 'denominations', 'filioque', 'reformation', 'coptic',
    ],
  },
  {
    id: 'bib-dead-sea-manuscripts',
    sectionSlug: 'research-library-and-references',
    evidenceType: 'history',
    title: {
      ar: 'المخطوطات الكتابية: مخطوطات قمران (البحر الميت) والبرديات اليونانية',
      en: 'Biblical Manuscripts: Dead Sea Scrolls & Early Greek Papyri',
    },
    historicalAuthor: 'Emanuel Tov / Kurt Aland',
    historicalWork: 'Textual Criticism of the Hebrew Bible & The Text of the New Testament',
    historicalOriginalText:
      'The Qumran Dead Sea Scrolls (3rd century BCE–1st century CE) push Hebrew Old Testament witnesses back by roughly a millennium, while New Testament papyri like P52, P46, P66, and P75 date to the 2nd–3rd centuries CE.',
    summary: {
      ar: 'تعتمد دراسة نص الكتاب المقدس على علم النقد النصي (Textual Criticism) من خلال المخطوطات العبرية المكتشفة في كهوف قمران (مخطوطات البحر الميت، القرن 3 ق.م – 1م)، والترجمة السبعينية اليونانية (LXX)، ثم البرديات اليونانية المبكرة للعهد الجديد مثل بردية رايلاندز P52 (القرن الثاني الميلادي) وبرديات تشيستر بيتي وبودمر، والمخطوطات الرقية الكبرى كالسينائية والفاتيكانية (القرن الرابع الميلادي).',
      en: 'Biblical textual criticism relies on the Dead Sea Scrolls (Qumran, 3rd c. BCE–1st c. CE) and the Greek Septuagint (LXX) for the Old Testament, alongside early New Testament papyri (P52, P46, P66, P75 from the 2nd–3rd centuries CE) and fourth-century uncial codices such as Sinaiticus and Vaticanus.',
    },
    verificationGrade: 'academic_consensus',
    sourceUrl: 'https://www.britannica.com/topic/Dead-Sea-Scrolls',
    updatedAt: '2026-01-15',
    keywords: [
      'مخطوطات', 'البحر الميت', 'قمران', 'السينائية', 'الفاتيكانية', 'السبعينية', 'النقد النصي',
      'manuscripts', 'dead sea scrolls', 'qumran', 'sinaiticus', 'vaticanus', 'septuagint', 'p52', 'textual criticism',
    ],
  },
];
