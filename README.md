# عيسى AI — Eissa AI

منصة ذكاء اصطناعي معرفية متخصصة في الإجابة بموضوعية وتوثيق عن الأسئلة المتعلقة بالمسيحية، الكتاب المقدس، السياق التاريخي واللغوي والديني، والسيرة القرآنية والتاريخية لعيسى ابن مريم عليه السلام.

## المعمارية والخدمات الرئيسية
- **الواجهة الأمامية (React + Vite + Tailwind + PWA)**:
  - تصميم Ivory (`#FBFBF8`) و Royal Dark Blue (`#0F294A`) و Muted Gold (`#B8860B`/`#C9A227`) مع الوضع الليلي (`#0A1322`).
  - دعم كامل لاتجاه RTL للعربية والأوردو و LTR للإنجليزية والفرنسية والإسبانية والتركية والإندونيسية.
  - شريط إعلاني متحرك لطيف (`"تعرّف على المسيح"`) قابل للتحكم من لوحة الإدارة.
  - قسم **"ساهم في تطوير عيسى AI"** (بنك الخرطوم — رقم الحساب `2813955`) مع زر نسخ فوري وإشعار شكر وتنويه بعدم التحقق الآلي.
  - دعم التثبيت كتطبيق ويب تقدمي (PWA) والعمل الجزئي دون اتصال بالإنترنت (`vite-plugin-pwa`).
- **محرك الذكاء الاصطناعي والبحث الموثق (Server-Side Node/Express & Vercel Serverless)**:
  - `src/services/GeminiService.ts`: بث متدفق عبر `@google/genai`، تقليص ذكي للسياق، تخزين مؤقت TTL، معالجة الأخطاء، ودعم `AbortController`.
  - `src/services/GoogleResearchEngine.ts`: وضع **"بحث موثق في Google"** عبر أداة `googleSearch` مع استخلاص الروابط والتحقق منها.
  - `src/services/EissaKnowledgeEngine.ts`: بحث وتصنيف الشواهد بين `معلومة موثقة` و`تحت المراجعة` و`إضافة من مستخدم` و`تفسير أو رأي`.
  - `src/services/SpeechService.ts` + `/api/speech`: إدخال صوتي (STT) وقراءة صوتية مجزأة (TTS).
- **قاعدة البيانات والمصادقة والأمان (Firebase Auth + Firestore)**:
  - تسجيل الدخول عبر Google (`signInWithPopup`) وحساب المدير المهيأ `mekoogk@gmail.com`.
  - قواعد أمان صارمة (`firestore.rules`) مفحوصة عبر `@firebase/eslint-plugin-security-rules`.

## التشغيل المحلي
```bash
npm install
cp .env.example .env
# أضف GEMINI_API_KEY في .env
npm run dev
```

## التحقق والاختبارات
```bash
npm run lint
npm run build
npx eslint firestore.rules firebase/firestore.rules
npx tsx --test src/lib/agents/orchestrator.test.ts tests/unit/*.test.ts tests/integration/*.test.ts tests/security/*.test.ts
```
