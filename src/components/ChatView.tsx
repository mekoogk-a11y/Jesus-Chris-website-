import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  RefreshCw,
  Scale,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DocumentSnapshot } from 'firebase/firestore';
import type {
  KnowledgeEntry,
  OrchestratorResponse,
  PublicUser,
  SupportedLanguage,
} from '../types/knowledge.ts';
import type {
  ChatMode,
  ConversationMessage,
  ConversationSummary,
  GroundingSource,
  KnowledgeClassification,
} from '../types/eissa.ts';
import type { EpistemologyTier, LibraryRagHit } from '../types/library.ts';
import type { UiDictionary } from '../lib/i18n/translations.ts';
import { getEpistemologyTierLabel } from '../lib/library/labels.ts';
import { auth } from '../lib/firebase.ts';
import {
  appendFirestoreMessage,
  createFirestoreConversation,
  listUserConversationsPaginated,
  loadConversationMessages,
  submitFeedbackToFirestore,
  submitUserContributionToFirestore,
} from '../services/FirebaseService.ts';
import {
  getAvailableVoices,
  speakAnswer,
  startVoiceDictation,
  stopAllVoiceActivity,
} from '../services/SpeechService.ts';
import { EvidenceCard } from './EvidenceCard.tsx';

interface ChatViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  initialQuery?: string;
  onClearInitialQuery?: () => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
  onSaveChat?: (query: string, response: OrchestratorResponse) => Promise<void>;
  user: PublicUser | null;
  isAuthenticated: boolean;
  onOpenComparative?: () => void;
  onOpenResearch?: (topic: string) => void;
  onOpenReader?: (slug: string, page?: number) => void;
  onOpenBook?: (slug: string) => void;
}

const SAMPLE_PROMPTS: Record<'ar' | 'en', string[]> = {
  ar: [
    'ما الفرق بين الأناجيل الإزائية وإنجيل يوحنا من الناحية التاريخية واللاهوتية؟',
    'ما هي لغة المسيح الأصلية (الآرامية) وما دلالات مصطلح باراقليطوس في السياق اللغوي؟',
    'ما الذي تقوله مخطوطات البحر الميت عن الخلفية اليهودية للقرن الأول الميلادي؟',
    'ما موقف القرآن الكريم وتفسير ابن كثير من مسألة الصلب والرفع؟',
    'كيف تطوّر الفكر المسيحي بين الكنيسة الأرثوذكسية والكاثوليكية والبروتستانتية؟',
  ],
  en: [
    'What are the historical and textual differences between the Synoptic Gospels and the Gospel of John?',
    'What was the Aramaic linguistic context of Jesus and early Christian scripture?',
    'What do the Dead Sea Scrolls illuminate about first-century Second Temple Judaism?',
    'How do Islamic scripture and classical Tafsir interpret the crucifixion and ascension?',
    'How do Catholic, Eastern Orthodox, and Protestant traditions differ on scripture and authority?',
  ],
};

function getClassificationLabel(
  c: KnowledgeClassification,
  isAr: boolean
): { label: string; toneClass: string } {
  switch (c) {
    case 'verified':
      return {
        label: isAr ? 'معلومة موثقة' : 'Verified',
        toneClass: 'text-[#064E3B] dark:text-[#6EE7B7]',
      };
    case 'under_review':
      return {
        label: isAr ? 'تحت المراجعة' : 'Under Review',
        toneClass: 'text-[#B68D40] dark:text-[#E5C76B]',
      };
    case 'user_contribution':
      return {
        label: isAr ? 'إضافة من مستخدم' : 'User Contribution',
        toneClass: 'text-[#57534E] dark:text-[#D6D3CD]',
      };
    case 'interpretation':
    default:
      return {
        label: isAr ? 'تفسير أو رأي' : 'Interpretation / Scholarly View',
        toneClass: 'text-[#8C6A2A] dark:text-[#E5C76B]',
      };
  }
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#064E3B] dark:text-[#E5C76B]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#57534E] dark:text-[#D6D3CD]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function parseTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line: string): boolean {
  const cells = parseTableCells(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

type MarkdownBlock =
  | { type: 'h'; text: string }
  | { type: 'li'; text: string }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'p'; text: string };

function renderSafeMarkdown(text: string, isStreamingThis: boolean) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('|') && line.endsWith('|') && line.includes('|', 1)) {
      const tableLines: string[] = [line];
      while (i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        if (nextLine.startsWith('|') && nextLine.includes('|', 1)) {
          tableLines.push(nextLine);
          i++;
        } else {
          break;
        }
      }
      if (tableLines.length >= 2) {
        const headers = parseTableCells(tableLines[0]);
        const bodyStart = isMarkdownTableSeparator(tableLines[1]) ? 2 : 1;
        const rows = tableLines
          .slice(bodyStart)
          .filter((r) => !isMarkdownTableSeparator(r))
          .map(parseTableCells);
        blocks.push({ type: 'table', headers, rows });
        continue;
      }
    }

    if (/^[-*_]{3,}$/.test(line)) {
      blocks.push({ type: 'hr' });
    } else if (/^#{1,4}\s+/.test(line)) {
      blocks.push({ type: 'h', text: line.replace(/^#{1,4}\s+/, '') });
    } else if (/^[-*•]\s+/.test(line)) {
      blocks.push({ type: 'li', text: line.replace(/^[-*•]\s+/, '') });
    } else {
      blocks.push({ type: 'p', text: line });
    }
  }

  return (
    <div className="space-y-2.5 text-sm sm:text-base text-[#1C1917] dark:text-[#F5F2EA] leading-relaxed">
      {blocks.map((b, i) => {
        const isLast = i === blocks.length - 1;
        const caret =
          isLast && isStreamingThis ? (
            <span
              aria-hidden="true"
              className="inline-block w-2 h-4 ms-1 align-middle bg-[#B68D40] animate-pulse"
            />
          ) : null;
        if (b.type === 'hr') {
          return <hr key={i} className="my-2 border-[#E7E4DC] dark:border-emerald-900/60" />;
        }
        if (b.type === 'table') {
          return (
            <div key={i} className="overflow-x-auto rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 my-2">
              <table className="w-full text-start text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F1EFE9] dark:bg-[#0B1914] text-[#064E3B] dark:text-[#E5C76B]">
                    {b.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3 py-2 text-start font-semibold border-b border-[#E7E4DC] dark:border-emerald-900/60"
                      >
                        {renderInlineMarkdown(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E4DC] dark:divide-emerald-950/80 bg-white/80 dark:bg-[#07130F]/70">
                  {b.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 align-top">
                          {renderInlineMarkdown(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === 'h') {
          return (
            <h4
              key={i}
              className="pt-1.5 font-display-editorial text-base sm:text-lg font-bold text-[#064E3B] dark:text-[#E5C76B]"
            >
              {renderInlineMarkdown(b.text)}
              {caret}
            </h4>
          );
        }
        if (b.type === 'li') {
          return (
            <div key={i} className="flex items-start gap-2 ps-1">
              <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rounded-full bg-[#B68D40] shrink-0" />
              <p className="flex-1">
                {renderInlineMarkdown(b.text)}
                {caret}
              </p>
            </div>
          );
        }
        return (
          <p key={i}>
            {renderInlineMarkdown(b.text)}
            {caret}
          </p>
        );
      })}
    </div>
  );
}

export function ChatView({
  lang,
  t,
  initialQuery,
  onClearInitialQuery,
  bookmarkedIds,
  onToggleBookmark,
  onSaveChat,
  user,
  isAuthenticated,
  onOpenComparative,
  onOpenResearch,
  onOpenReader,
  onOpenBook,
}: ChatViewProps) {
  const isAr = lang === 'ar' || lang === 'ur';

  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ChatMode>('smart');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active conversation messages
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [streamingDraftId, setStreamingDraftId] = useState<string | null>(null);

  // History Drawer (Firebase paginated + session)
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [historyCursor, setHistoryCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Voice STT / TTS
  const [listening, setListening] = useState(false);
  const [interimVoice, setInterimVoice] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const stopSttRef = useRef<(() => void) | null>(null);

  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [spokenSegment, setSpokenSegment] = useState<string>('');
  const [ttsProgress, setTtsProgress] = useState<number>(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [ttsRate, setTtsRate] = useState<number>(1);

  // Per-message interactions
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [feedbackSent, setFeedbackSent] = useState<Record<string, 'helpful' | 'needs_review'>>({});
  const [aiNotesByMsgId, setAiNotesByMsgId] = useState<Record<string, string>>({});

  // User Contribution Proposal Modal
  const [showContributeForm, setShowContributeForm] = useState(false);
  const [contribTitle, setContribTitle] = useState('');
  const [contribContent, setContribContent] = useState('');
  const [contribSourceUrl, setContribSourceUrl] = useState('');
  const [contribStatus, setContribStatus] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Refresh available speechSynthesis voices
  useEffect(() => {
    const syncVoices = () => {
      const list = getAvailableVoices(lang);
      setVoices(list);
      if (list.length > 0 && !selectedVoiceURI) {
        setSelectedVoiceURI(list[0].voiceURI);
      }
    };
    syncVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = syncVoices;
    }
    return () => {
      stopAllVoiceActivity();
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Load Firebase paginated conversations when user signs in
  const loadHistoryPage = useCallback(
    async (reset: boolean) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setLoadingHistory(true);
      try {
        const res = await listUserConversationsPaginated({
          userId: uid,
          pageSize: 10,
          cursor: reset ? null : historyCursor,
        });
        setConversations((prev) => (reset ? res.items : [...prev, ...res.items]));
        setHistoryCursor(res.lastDoc);
        setHasMoreHistory(res.hasMore);
      } catch {
        // Ignore offline/rules edge cases gracefully
      } finally {
        setLoadingHistory(false);
      }
    },
    [historyCursor]
  );

  useEffect(() => {
    if (auth.currentUser) {
      void loadHistoryPage(true);
    } else {
      setConversations([]);
      setHistoryCursor(null);
      setHasMoreHistory(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSelectConversation = async (conv: ConversationSummary) => {
    const uid = auth.currentUser?.uid;
    setActiveConversationId(conv.id);
    setSidebarOpen(false);
    if (!uid) return;
    try {
      const loaded = await loadConversationMessages(conv.id, uid);
      setMessages(loaded);
    } catch {
      setError(isAr ? 'تعذر تحميل رسائل المحادثة.' : 'Unable to load conversation messages.');
    }
  };

  const handleNewConversation = () => {
    abortRef.current?.abort();
    stopAllVoiceActivity();
    setSpeakingMsgId(null);
    setStreaming(false);
    setStreamingDraftId(null);
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setStreamingDraftId(null);
  };

  const runStreamingQuery = async (queryText: string, overrideMode?: ChatMode) => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2 || streaming) return;

    const chosenMode = overrideMode || mode;
    setStreaming(true);
    setError(null);
    setVoiceError(null);

    const nowIso = new Date().toISOString();
    const tempConvId = activeConversationId || `local-${Date.now()}`;
    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    const userMessage: ConversationMessage = {
      id: userMsgId,
      conversationId: tempConvId,
      role: 'user',
      content: trimmed,
      classification: 'verified',
      mode: chosenMode,
      sources: [],
      searchUsed: chosenMode === 'google_grounded',
      createdAt: nowIso,
    };

    const draftAssistant: ConversationMessage = {
      id: assistantMsgId,
      conversationId: tempConvId,
      role: 'assistant',
      content: '',
      classification: 'verified',
      mode: chosenMode,
      sources: [],
      kbEntries: [],
      libraryHits: [],
      searchUsed: chosenMode === 'google_grounded',
      createdAt: nowIso,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMessage, draftAssistant]);
    setStreamingDraftId(assistantMsgId);
    setInput('');

    // Persist conversation & user prompt in Firestore if signed in
    let persistedConvId = activeConversationId;
    const fbUid = auth.currentUser?.uid;
    if (fbUid) {
      try {
        if (!persistedConvId || persistedConvId.startsWith('local-')) {
          const created = await createFirestoreConversation({
            userId: fbUid,
            title: trimmed.slice(0, 80),
            language: lang,
            mode: chosenMode,
          });
          persistedConvId = created.id;
          setActiveConversationId(created.id);
          setConversations((prev) => [created, ...prev]);
        }
        await appendFirestoreMessage({
          conversationId: persistedConvId,
          userId: fbUid,
          role: 'user',
          content: trimmed,
          classification: 'verified',
          sourceUrls: [],
          searchUsed: chosenMode === 'google_grounded',
          nextMessageCount: messages.length + 1,
        });
      } catch {
        // Non-blocking: chat continues even if cloud sync hits offline state
      }
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          language: lang,
          mode: chosenMode,
          history: historyPayload,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error((errBody as { error?: string })?.error || 'Request failed.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';
      let finalSources: GroundingSource[] = [];
      let finalKbEntries: KnowledgeEntry[] = [];
      let finalLibraryHits: LibraryRagHit[] = [];
      let finalTierSummary: Partial<Record<EpistemologyTier, number>> | undefined;
      let finalClass: KnowledgeClassification = 'verified';
      let finalModel: string | undefined;
      let finalTtft: number | undefined;
      let finalTotal: number | undefined;
      let finalSearch: number | undefined;
      let finalCached = false;
      let finalAiNote: string | undefined;

      const processBlock = (rawBlock: string) => {
        const lines = rawBlock.split('\n');
        let evtName = 'message';
        let dataRaw = '';
        for (const line of lines) {
          if (line.startsWith('event:')) evtName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
        }
        if (!dataRaw) return;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataRaw) as Record<string, unknown>;
        } catch {
          return;
        }

        if (evtName === 'meta') {
          if (Array.isArray(parsed.kbEntries)) {
            finalKbEntries = parsed.kbEntries as KnowledgeEntry[];
          }
          if (Array.isArray(parsed.libraryHits)) {
            finalLibraryHits = parsed.libraryHits as LibraryRagHit[];
          }
          if (parsed.tierSummary && typeof parsed.tierSummary === 'object') {
            finalTierSummary = parsed.tierSummary as Partial<Record<EpistemologyTier, number>>;
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    kbEntries: finalKbEntries,
                    libraryHits: finalLibraryHits,
                    tierSummary: finalTierSummary,
                  }
                : m
            )
          );
        } else if (evtName === 'chunk') {
          const delta = typeof parsed.text === 'string' ? parsed.text : '';
          if (delta) {
            accumulatedText += delta;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: accumulatedText } : m
              )
            );
          }
        } else if (evtName === 'done') {
          if (typeof parsed.answer === 'string' && parsed.answer.trim()) {
            accumulatedText = parsed.answer;
          }
          if (Array.isArray(parsed.sources)) finalSources = parsed.sources as GroundingSource[];
          if (Array.isArray(parsed.kbEntries)) finalKbEntries = parsed.kbEntries as KnowledgeEntry[];
          if (Array.isArray(parsed.libraryHits)) finalLibraryHits = parsed.libraryHits as LibraryRagHit[];
          if (parsed.tierSummary && typeof parsed.tierSummary === 'object') {
            finalTierSummary = parsed.tierSummary as Partial<Record<EpistemologyTier, number>>;
          }
          if (typeof parsed.classification === 'string') {
            finalClass = parsed.classification as KnowledgeClassification;
          }
          if (typeof parsed.modelUsed === 'string') finalModel = parsed.modelUsed;
          if (typeof parsed.ttftMs === 'number') finalTtft = parsed.ttftMs;
          if (typeof parsed.totalMs === 'number') finalTotal = parsed.totalMs;
          if (typeof parsed.searchMs === 'number') finalSearch = parsed.searchMs;
          if (typeof parsed.cached === 'boolean') finalCached = parsed.cached;
          if (typeof parsed.aiNote === 'string') finalAiNote = parsed.aiNote;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content: accumulatedText,
                    sources: finalSources,
                    kbEntries: finalKbEntries,
                    libraryHits: finalLibraryHits,
                    tierSummary: finalTierSummary,
                    classification: finalClass,
                    modelUsed: finalModel,
                    ttftMs: finalTtft,
                    latencyMs: finalTotal,
                    searchMs: finalSearch,
                    cached: finalCached,
                    searchUsed: chosenMode === 'google_grounded' || (finalSearch ?? 0) > 0,
                  }
                : m
            )
          );
          if (finalAiNote) {
            setAiNotesByMsgId((prev) => ({ ...prev, [assistantMsgId]: finalAiNote! }));
          }
        } else if (evtName === 'error') {
          setError(
            typeof parsed.message === 'string'
              ? parsed.message
              : isAr
              ? 'تعذر توليد الإجابة.'
              : 'Unable to generate response.'
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let sepIdx = buffer.indexOf('\n\n');
        while (sepIdx !== -1) {
          const block = buffer.slice(0, sepIdx).trim();
          buffer = buffer.slice(sepIdx + 2);
          if (block) processBlock(block);
          sepIdx = buffer.indexOf('\n\n');
        }
      }
      if (buffer.trim()) processBlock(buffer.trim());

      // Save assistant reply to Firestore if signed in
      if (fbUid && persistedConvId && !persistedConvId.startsWith('local-') && accumulatedText.trim()) {
        try {
          await appendFirestoreMessage({
            conversationId: persistedConvId,
            userId: fbUid,
            role: 'assistant',
            content: accumulatedText,
            classification: finalClass,
            sourceUrls: finalSources.map((s) => s.url).slice(0, 20),
            searchUsed: chosenMode === 'google_grounded',
            modelUsed: finalModel,
            latencyMs: finalTotal,
            nextMessageCount: messages.length + 2,
          });
        } catch {
          // Non-blocking
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setError(
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر الاتصال بخادم موقع المسيح عليه السلام.'
            : 'Unable to reach Al-Masih (AS) server.'
        );
      }
    } finally {
      setStreaming(false);
      setStreamingDraftId(null);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (initialQuery && initialQuery.trim().length >= 2) {
      void runStreamingQuery(initialQuery);
      onClearInitialQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runStreamingQuery(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void runStreamingQuery(input);
    }
  };

  const handleToggleVoiceInput = () => {
    if (listening) {
      stopSttRef.current?.();
      stopSttRef.current = null;
      setListening(false);
      return;
    }
    setVoiceError(null);
    setInterimVoice('');
    setListening(true);
    stopSttRef.current = startVoiceDictation({
      lang,
      onInterim: (txt) => setInterimVoice(txt),
      onFinal: (txt) => {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${txt}` : txt));
        setInterimVoice('');
      },
      onError: (msg) => setVoiceError(msg),
      onEnd: () => {
        setListening(false);
        setInterimVoice('');
      },
    });
  };

  const handleToggleSpeak = (msg: ConversationMessage) => {
    if (speakingMsgId === msg.id) {
      stopAllVoiceActivity();
      setSpeakingMsgId(null);
      setSpokenSegment('');
      setTtsProgress(0);
      return;
    }
    setSpeakingMsgId(msg.id);
    setTtsProgress(0);
    void speakAnswer({
      text: msg.content,
      lang,
      voiceURI: selectedVoiceURI || undefined,
      rate: ttsRate,
      onSegment: (seg, progress) => {
        setSpokenSegment(seg);
        setTtsProgress(progress);
      },
      onEnd: () => {
        setSpeakingMsgId(null);
        setSpokenSegment('');
        setTtsProgress(0);
      },
      onError: (errMsg) => setVoiceError(errMsg),
    });
  };

  const handleCopyMessage = async (msg: ConversationMessage) => {
    const srcLines = msg.sources.map((s) => `- ${s.title} (${s.url})`);
    const payload = `${msg.content}\n\n${
      srcLines.length > 0 ? `Sources:\n${srcLines.join('\n')}` : ''
    }`.trim();

    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(payload);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = payload;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 2200);
    }
  };

  const handleFeedback = async (msg: ConversationMessage, rating: 'helpful' | 'needs_review') => {
    setFeedbackSent((prev) => ({ ...prev, [msg.id]: rating }));
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: auth.currentUser?.uid || user?.id || 'guest',
          conversationId: activeConversationId || undefined,
          messageId: msg.id,
          rating,
        }),
      });
      if (auth.currentUser) {
        await submitFeedbackToFirestore({
          userId: auth.currentUser.uid,
          conversationId: activeConversationId || undefined,
          messageId: msg.id,
          rating,
        });
      }
    } catch {
      // ignore non-fatal telemetry write errors
    }
  };

  const handleSaveToWorkspace = async (assistantMsg: ConversationMessage, idx: number) => {
    if (!onSaveChat) return;
    const prevUser = messages[idx - 1];
    const queryStr = prevUser?.role === 'user' ? prevUser.content : assistantMsg.content.slice(0, 120);
    const kb = assistantMsg.kbEntries || [];
    const syntheticResp: OrchestratorResponse = {
      query: queryStr,
      detectedLanguage: lang,
      insufficientEvidence: false,
      synthesisMode: 'gemini_grounded',
      methodologyNote: 'Al-Masih (AS) Grounded Conversation',
      answer: assistantMsg.content,
      sections: {
        quran: kb.filter((e) => e.evidenceType === 'quran'),
        tafsir: kb.filter((e) => e.evidenceType === 'tafsir'),
        hadith: kb.filter((e) => e.evidenceType === 'hadith'),
        paul: kb.filter((e) => e.evidenceType === 'paul'),
        history: kb.filter((e) => e.evidenceType === 'history'),
        comparative: kb.filter((e) => e.evidenceType === 'comparative'),
      },
      agentTrace: [],
    };
    await onSaveChat(queryStr, syntheticResp);
    setSavedIds((prev) => new Set(prev).add(assistantMsg.id));
  };

  const handleSubmitContribution = async (e: FormEvent) => {
    e.preventDefault();
    if (!contribTitle.trim() || !contribContent.trim()) return;
    if (!auth.currentUser) {
      setContribStatus(
        isAr
          ? 'يرجى تسجيل الدخول بحساب Google لإرسال مساهمة علمية للمراجعة.'
          : 'Please sign in with Google to submit a knowledge contribution for review.'
      );
      return;
    }
    try {
      await submitUserContributionToFirestore({
        authorId: auth.currentUser.uid,
        titleAr: contribTitle.trim(),
        titleEn: contribTitle.trim(),
        contentAr: contribContent.trim(),
        contentEn: contribContent.trim(),
        category: 'historical',
        sourceUrl: contribSourceUrl.trim() || undefined,
      });
      setContribStatus(
        isAr
          ? 'تم إرسال مساهمتك بنجاح بتصنيف «إضافة من مستخدم» بانتظار مراجعة الإدارة.'
          : 'Contribution submitted as "User Contribution" for admin verification.'
      );
      setContribTitle('');
      setContribContent('');
      setContribSourceUrl('');
    } catch {
      setContribStatus(
        isAr ? 'تعذر إرسال المساهمة حالياً.' : 'Unable to submit contribution right now.'
      );
    }
  };

  const findPrecedingUserPrompt = (idx: number): string => {
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i].content;
    }
    return '';
  };

  const sampleList = isAr ? SAMPLE_PROMPTS.ar : SAMPLE_PROMPTS.en;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Collapsible Conversation History Sidebar */}
      <aside
        className={`lg:col-span-3 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-4 space-y-4 ${
          sidebarOpen ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#064E3B] dark:text-[#F5F2EA]">
            <History className="w-4 h-4 text-[#B68D40] dark:text-[#E5C76B]" />
            <span>{isAr ? 'سجل المحادثات' : 'Conversations'}</span>
          </div>
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>{isAr ? 'جديدة' : 'New'}</span>
          </button>
        </div>

        {conversations.length === 0 ? (
          <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
            {auth.currentUser
              ? isAr
                ? 'ستظهر محادثاتك المحفوظة هنا تلقائياً عند إرسال أول سؤال.'
                : 'Your saved conversations will appear here after your first prompt.'
              : isAr
              ? 'سجّل الدخول بحساب Google لحفظ سجل محادثاتك والرجوع إليها عبر الأجهزة.'
              : 'Sign in with Google to persist and paginate your conversation history.'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
            {conversations.map((conv) => {
              const active = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void handleSelectConversation(conv)}
                  className={`w-full text-start p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-[#B68D40] bg-[#FAF8F3] dark:bg-[#091812] text-[#064E3B] dark:text-white font-medium'
                      : 'border-transparent hover:bg-[#F1EFE9] dark:hover:bg-[#10261D] text-[#57534E] dark:text-[#D6D3CD]'
                  }`}
                >
                  <p className="truncate">{conv.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#78716C] font-mono-tabular">
                    {conv.mode === 'google_grounded' ? 'Google Grounded' : 'Smart AI'} ·{' '}
                    {conv.messageCount}
                  </p>
                </button>
              );
            })}
            {hasMoreHistory && (
              <button
                type="button"
                disabled={loadingHistory}
                onClick={() => void loadHistoryPage(false)}
                className="w-full py-2 text-xs font-medium text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
              >
                {loadingHistory
                  ? isAr
                    ? 'جاري التحميل...'
                    : 'Loading...'
                  : isAr
                  ? 'تحميل المزيد'
                  : 'Load More'}
              </button>
            )}
          </div>
        )}

        {/* Voice Playback Controls */}
        <div className="pt-3 border-t border-[#E7E4DC] dark:border-emerald-900/60 space-y-2.5">
          <p className="text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B]">
            {isAr ? 'إعدادات القراءة الصوتية' : 'Voice Playback Settings'}
          </p>
          {voices.length > 0 && (
            <select
              aria-label={isAr ? 'اختيار الصوت' : 'Select Voice'}
              value={selectedVoiceURI}
              onChange={(e) => setSelectedVoiceURI(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-md border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA]"
            >
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#D6D3CD]">
            <span>{isAr ? 'السرعة:' : 'Speed:'}</span>
            <div className="flex items-center gap-1">
              {[0.9, 1, 1.15].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setTtsRate(r)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    ttsRate === r
                      ? 'bg-[#064E3B] text-white border-[#064E3B]'
                      : 'border-[#E7E4DC] dark:border-emerald-800'
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Contribute Knowledge Proposal Trigger */}
        <div className="pt-3 border-t border-[#E7E4DC] dark:border-emerald-900/60">
          <button
            type="button"
            onClick={() => setShowContributeForm((v) => !v)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#B68D40]/50 text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#FAF8F3] dark:hover:bg-[#10261D] cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{isAr ? 'اقتراح إضافة مصدر للمراجعة' : 'Propose Sourced Note'}</span>
          </button>
        </div>
      </aside>

      {/* Main Conversational Workspace */}
      <div className="lg:col-span-9 space-y-6">
        {/* Header & Mode Switcher */}
        <div className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((v) => !v)}
                  aria-label={isAr ? 'تبديل قائمة السجل' : 'Toggle History Sidebar'}
                  className="lg:hidden p-1.5 rounded-md border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#E5C76B] cursor-pointer"
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="w-4 h-4" />
                  ) : (
                    <PanelLeftOpen className="w-4 h-4" />
                  )}
                </button>
                <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                  {t.chatNoGuessingBadge}
                </p>
              </div>
              <h1 className="font-display-editorial text-2xl sm:text-3xl font-bold text-[#064E3B] dark:text-white">
                {t.chatTitle}
              </h1>
              <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] max-w-3xl">
                {t.chatSubtitle}
              </p>
            </div>

            {/* Mode Selector: Smart Answer vs بحث موثق في Google */}
            <div
              role="group"
              aria-label={isAr ? 'وضع الإجابة' : 'Response Mode'}
              className="inline-flex items-center p-1 rounded-xl bg-[#F1EFE9] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/60"
            >
              <button
                type="button"
                data-testid="mode-smart-btn"
                onClick={() => setMode('smart')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'smart'
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#064E3B]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'إجابة ذكية فورية (RAG)' : 'Smart RAG Answer'}</span>
              </button>
              <button
                type="button"
                data-testid="mode-google-grounded-btn"
                onClick={() => setMode('google_grounded')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'google_grounded'
                    ? 'bg-[#B68D40] text-white shadow-sm'
                    : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#B68D40]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{isAr ? 'بحث موثق في Google' : 'Google Grounded Search'}</span>
              </button>
            </div>
          </div>

          {/* Comfortable Input Bar with Voice STT & Abort */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative rounded-xl border border-[#D8D3C7] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] focus-within:ring-2 focus-within:ring-[#064E3B] dark:focus-within:ring-[#B68D40] p-2">
              <label htmlFor="eissa-chat-textarea" className="sr-only">
                {t.chatPlaceholder}
              </label>
              <textarea
                id="eissa-chat-textarea"
                data-testid="chat-input"
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isAr
                    ? 'اسأل عيسى AI المرتبط بالمكتبة التراثية (مثال: ما هي منهجية ابن تيمية في الجواب الصحيح؟ أو ما موقف التفسير من الرفع؟)'
                    : 'Ask Eissa AI grounded in the Heritage Library (e.g., Ibn Taymiyyah in Al-Jawab Al-Sahih, Ibn al-Qayyim, or the Ascension)...'
                }
                disabled={streaming}
                className="w-full resize-none bg-transparent px-3 py-2 text-sm sm:text-base text-[#1C1917] dark:text-[#F5F2EA] placeholder:text-[#78716C] focus:outline-none"
              />

              {listening && (
                <div className="px-3 pb-2 text-xs text-[#B68D40] dark:text-[#E5C76B] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  <span>
                    {interimVoice
                      ? interimVoice
                      : isAr
                      ? 'جاري الاستماع لصوتك... تحدّث الآن'
                      : 'Listening to your voice... speak now'}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 px-2 border-t border-[#E7E4DC] dark:border-emerald-950/80">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="voice-input-btn"
                    onClick={handleToggleVoiceInput}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      listening
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-[#E7E4DC] dark:border-emerald-800 text-[#1C1917] dark:text-[#F5F2EA] hover:border-[#064E3B]'
                    }`}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>
                      {listening
                        ? isAr
                          ? 'إيقاف الصوت'
                          : 'Stop Mic'
                        : isAr
                        ? 'إدخال صوتي'
                        : 'Voice Input'}
                    </span>
                  </button>

                  <span className="hidden sm:inline text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {mode === 'google_grounded'
                      ? isAr
                        ? 'المكتبة التراثية + بحث Google الحي'
                        : 'Heritage RAG + Live Google Grounding'
                      : isAr
                      ? 'البث الفوري + توثيق الكتب بالصفحة والطبعة'
                      : 'Streaming + Exact Book/Page RAG Citations'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {streaming ? (
                    <button
                      type="button"
                      data-testid="chat-stop-btn"
                      onClick={handleStopStreaming}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-red-700 hover:bg-red-800 text-white cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إيقاف البث' : 'Stop'}</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      data-testid="chat-send-btn"
                      disabled={input.trim().length < 2}
                      className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] disabled:opacity-45 text-white transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>{t.chatSend}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>

          {/* Scholarly Workflow Helper Templates */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void runStreamingQuery(
                  isAr
                    ? 'لخّص لي أبرز حجج كتاب الجواب الصحيح لمن بدل دين المسيح لابن تيمية مع ذكر أرقام الصفحات'
                    : 'Summarize Ibn Taymiyyah’s core textual arguments in Al-Jawab Al-Sahih with exact page citations'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#064E3B]/30 dark:border-emerald-700/60 bg-[#ECFDF5]/60 dark:bg-emerald-950/30 text-[#064E3B] dark:text-[#6EE7B7] hover:border-[#064E3B] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isAr ? 'تلخيص كتاب تراثي' : 'Summarize Classical Book'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void runStreamingQuery(
                  isAr
                    ? 'قارن بين كتاب إظهار الحق للهندي وهداية الحيارى لابن القيم في مناقشة النبوءات والكتب السابقة'
                    : 'Compare Izhar al-Haqq by al-Hindi and Hidayat al-Hayara by Ibn al-Qayyim on prophecies and scriptural transmission'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#B68D40]/40 bg-[#FAF6EA]/80 dark:bg-[#19231B] text-[#8C6A2A] dark:text-[#E5C76B] hover:border-[#B68D40] cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{isAr ? 'مقارنة الآراء والأدلة' : 'Compare Scholarly Views'}</span>
            </button>
            {onOpenResearch && (
              <button
                type="button"
                onClick={() => onOpenResearch(input.trim() || (isAr ? 'مسألة الصلب والرفع في القرآن والسنة' : 'The Ascension of Jesus in Quran and Hadith'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#091812] text-[#1C1917] dark:text-[#F5F2EA] hover:border-[#B68D40] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#064E3B] dark:text-[#6EE7B7]" />
                <span>{isAr ? 'إنشاء تقرير بحثي موثق' : 'Generate Research Report'}</span>
              </button>
            )}
          </div>

          {/* Quick Sample Questions */}
          <div className="flex flex-wrap gap-2">
            {sampleList.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void runStreamingQuery(prompt)}
                className="text-xs text-start px-3 py-1.5 rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#0A1712] text-[#57534E] dark:text-[#D6D3CD] hover:border-[#B68D40] transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {voiceError && (
            <div className="p-3 rounded-lg border border-[#B68D40]/50 bg-[#FAF6EA] dark:bg-[#16271F] text-xs text-[#064E3B] dark:text-[#E5C76B] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#B68D40]" />
              <span>{voiceError}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Optional User Contribution Submission Panel */}
        {showContributeForm && (
          <form
            onSubmit={handleSubmitContribution}
            className="rounded-xl border border-[#B68D40]/40 bg-[#FAF8F3] dark:bg-[#0D1D17] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#064E3B] dark:text-white">
              {isAr ? 'اقتراح معلومة أو مصدر علمي للمراجعة' : 'Propose Verified Source / Note'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={contribTitle}
                onChange={(e) => setContribTitle(e.target.value)}
                placeholder={isAr ? 'عنوان الموضوع...' : 'Topic title...'}
                className="px-3 py-2 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#07130F]"
              />
              <input
                type="url"
                value={contribSourceUrl}
                onChange={(e) => setContribSourceUrl(e.target.value)}
                placeholder={isAr ? 'رابط المرجع (اختياري)...' : 'Reference URL (optional)...'}
                className="px-3 py-2 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#07130F]"
              />
            </div>
            <textarea
              rows={3}
              required
              value={contribContent}
              onChange={(e) => setContribContent(e.target.value)}
              placeholder={isAr ? 'ملخص المعلومة والمصدر الأكاديمي...' : 'Summary and citation...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#07130F]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
              >
                {isAr ? 'إرسال للمراجعة' : 'Submit for Review'}
              </button>
              {contribStatus && (
                <p className="text-xs text-[#064E3B] dark:text-[#E5C76B]">{contribStatus}</p>
              )}
            </div>
          </form>
        )}

        {/* Active TTS Spoken Segment Live Caption Strip */}
        {speakingMsgId && (
          <div
            role="status"
            className="rounded-xl border border-[#B68D40]/45 bg-[#FAF6EA] dark:bg-[#0D1D17] px-4 py-3 flex items-center justify-between gap-4 text-xs"
          >
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[#B68D40] dark:text-[#E5C76B] mb-0.5">
                {isAr ? `قراءة صوتية جارية (${ttsProgress}%)` : `Reading Aloud (${ttsProgress}%)`}
              </p>
              <p className="truncate text-[#1C1917] dark:text-[#F5F2EA]">{spokenSegment}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopAllVoiceActivity();
                setSpeakingMsgId(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#064E3B] text-white shrink-0 cursor-pointer"
            >
              {isAr ? 'إيقاف' : 'Stop'}
            </button>
          </div>
        )}

        {/* Empty State */}
        {messages.length === 0 && !streaming && (
          <div className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr
                ? 'ابدأ حواراً معرفياً متصلاً في موقع المسيح عليه السلام — مرتبط مباشرة بالمكتبة التراثية والبحوث المحكمة.'
                : 'Start a scholarly conversation in Al-Masih (AS) Encyclopedia — directly linked to Heritage Library pages and refereed research.'}
            </p>
            <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
              {isAr
                ? 'تفصل الإجابات بوضوح بين المصادر الأصلية، الشروح، الدراسات الحديثة، الأبحاث غير المحكمة، ومساهمات المستخدمين.'
                : 'Responses clearly separate Primary Sources, Commentaries, Modern Studies, Unrefereed Research, and User Contributions.'}
            </p>
          </div>
        )}

        {/* Messages Thread */}
        <div className="space-y-5" data-testid="chat-messages-list">
          {messages.map((msg, idx) => {
            if (msg.role === 'user') {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl border border-[#064E3B]/20 dark:border-emerald-800 bg-[#064E3B] text-white p-4 sm:p-5 ms-auto max-w-3xl"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#E5C76B] mb-1">
                    <span>{isAr ? 'سؤال المستخدم' : 'Your Inquiry'}</span>
                    <span>
                      {msg.mode === 'google_grounded'
                        ? isAr
                          ? 'بحث موثق في Google'
                          : 'Google Grounded'
                        : isAr
                        ? 'وضع ذكي RAG'
                        : 'Smart RAG'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                    {msg.content}
                  </p>
                </div>
              );
            }

            const isStreamingThis = streaming && streamingDraftId === msg.id;
            const classMeta = getClassificationLabel(msg.classification, isAr);
            const isSpeaking = speakingMsgId === msg.id;
            const precedingQuery = findPrecedingUserPrompt(idx);

            const tierCounts = msg.tierSummary
              ? (Object.entries(msg.tierSummary).filter(([, v]) => (v ?? 0) > 0) as [
                  EpistemologyTier,
                  number,
                ][])
              : [];

            return (
              <article
                key={msg.id}
                data-testid="assistant-message-card"
                className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-5 sm:p-6 space-y-5"
              >
                {/* Unboxed Zero-Pill Metadata Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E4DC] dark:border-emerald-900/60 pb-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-semibold ${classMeta.toneClass}`}>{classMeta.label}</span>
                    {msg.searchUsed && (
                      <>
                        <span aria-hidden="true" className="text-[#78716C]">·</span>
                        <span className="text-[#B68D40] dark:text-[#E5C76B] font-medium">
                          {isAr ? 'مدعوم ببحث Google' : 'Google Grounded'}
                        </span>
                      </>
                    )}
                    {msg.modelUsed && (
                      <>
                        <span aria-hidden="true" className="text-[#78716C]">·</span>
                        <span className="font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                          {msg.modelUsed}
                        </span>
                      </>
                    )}
                    {typeof msg.ttftMs === 'number' && (
                      <>
                        <span aria-hidden="true" className="text-[#78716C]">·</span>
                        <span className="font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                          TTFT {msg.ttftMs}ms
                        </span>
                      </>
                    )}
                    {typeof msg.latencyMs === 'number' && (
                      <>
                        <span aria-hidden="true" className="text-[#78716C]">·</span>
                        <span className="font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                          {msg.latencyMs}ms
                        </span>
                      </>
                    )}
                    {msg.cached && (
                      <>
                        <span aria-hidden="true" className="text-[#78716C]">·</span>
                        <span className="text-[#047857] dark:text-[#6EE7B7] font-medium">
                          {isAr ? 'مخزن مؤقتاً' : 'Cached'}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak(msg)}
                      disabled={!msg.content}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#F5F2EA] hover:border-[#B68D40] disabled:opacity-40 cursor-pointer"
                    >
                      {isSpeaking ? (
                        <VolumeX className="w-3.5 h-3.5 text-red-600" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isSpeaking
                          ? isAr
                            ? 'إيقاف'
                            : 'Stop'
                          : isAr
                          ? 'استماع'
                          : 'Listen'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyMessage(msg)}
                      disabled={!msg.content}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#F5F2EA] hover:border-[#B68D40] disabled:opacity-40 cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === msg.id
                          ? isAr
                            ? 'تم النسخ'
                            : 'Copied'
                          : isAr
                          ? 'نسخ'
                          : 'Copy'}
                      </span>
                    </button>

                    {precedingQuery && !streaming && (
                      <button
                        type="button"
                        onClick={() => void runStreamingQuery(precedingQuery, msg.mode)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#F5F2EA] hover:border-[#B68D40] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إعادة التوليد' : 'Regenerate'}</span>
                      </button>
                    )}

                    {isAuthenticated && onSaveChat && msg.content && (
                      <button
                        type="button"
                        onClick={() => void handleSaveToWorkspace(msg, idx)}
                        disabled={savedIds.has(msg.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#F5F2EA] hover:border-[#B68D40] disabled:opacity-50 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>{savedIds.has(msg.id) ? t.savedBookmark : t.saveBookmark}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Streaming / Final Answer Content */}
                <div className="p-4 sm:p-5 rounded-lg bg-[#FAF8F3] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/50">
                  {msg.content ? (
                    renderSafeMarkdown(msg.content, isStreamingThis)
                  ) : (
                    <p className="text-sm text-[#57534E] dark:text-[#D6D3CD]">
                      {msg.mode === 'google_grounded'
                        ? isAr
                          ? 'جاري البحث المؤسس في المكتبة التراثية وGoogle وتنسيق المصادر...'
                          : 'Running Heritage RAG & Google Search grounding...'
                        : isAr
                        ? 'جاري استرجاع الصفحات التراثية وصياغة الإجابة الموثقة...'
                        : 'Retrieving cited heritage pages and streaming response...'}
                    </p>
                  )}
                </div>

                {aiNotesByMsgId[msg.id] && (
                  <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
                    {aiNotesByMsgId[msg.id]}
                  </p>
                )}

                {/* 5-Tier Epistemological Breakdown */}
                {tierCounts.length > 0 && (
                  <div className="text-xs text-[#57534E] dark:text-[#D6D3CD] flex flex-wrap items-center gap-x-3 gap-y-1 border-s-2 border-[#B68D40] ps-3">
                    <span className="font-semibold text-[#064E3B] dark:text-[#E5C76B]">
                      {isAr ? 'التصنيف المعرفي للمراجع:' : 'Epistemological Source Tiers:'}
                    </span>
                    {tierCounts.map(([tierKey, count]) => {
                      const tierMeta = getEpistemologyTierLabel(tierKey, lang);
                      return (
                        <span key={tierKey} className={tierMeta.badgeTone}>
                          {tierMeta.label} ({count})
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Library RAG Citations with Direct Deep-Link into BookReaderView */}
                {msg.libraryHits && msg.libraryHits.length > 0 && (
                  <div className="space-y-3 pt-1" data-testid="chat-library-citations">
                    <h3 className="text-xs font-bold text-[#064E3B] dark:text-[#E5C76B] flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[#B68D40]" />
                      <span>
                        {isAr
                          ? `الإحالات الموثقة من المكتبة الإسلامية (${msg.libraryHits.length})`
                          : `Library RAG Citations (${msg.libraryHits.length})`}
                      </span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {msg.libraryHits.map((hit) => {
                        const tierMeta = getEpistemologyTierLabel(hit.epistemologyTier, lang);
                        return (
                          <div
                            key={hit.hitId}
                            className="p-3.5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#091812] flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className={`text-[11px] font-semibold ${tierMeta.badgeTone}`}>
                                  {tierMeta.label}
                                </span>
                                <span className="text-[11px] font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                                  {hit.sourceType === 'research_paper'
                                    ? isAr
                                      ? 'بحث أكاديمي محكم'
                                      : 'Peer-Reviewed Paper'
                                    : isAr
                                    ? `المجلد ${hit.volumeNumber} · صفحة ${hit.pageNumber}`
                                    : `Vol. ${hit.volumeNumber} · Page ${hit.pageNumber}`}
                                </span>
                              </div>
                              <p className="text-xs font-bold text-[#064E3B] dark:text-white">
                                {hit.bookTitle}
                              </p>
                              <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                                {hit.author} · {hit.edition}
                              </p>
                              <p className="text-xs text-[#1C1917] dark:text-[#F5F2EA] line-clamp-2 leading-relaxed border-s-2 border-[#B68D40]/60 ps-2">
                                {hit.excerpt}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                              {hit.sourceType === 'book_page' && onOpenReader ? (
                                <button
                                  type="button"
                                  data-testid={`open-source-reader-${hit.bookSlug}-p${hit.pageNumber}`}
                                  onClick={() => onOpenReader(hit.bookSlug, hit.pageNumber)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>{isAr ? 'فتح المصدر الأصلي' : 'Open Source Page'}</span>
                                </button>
                              ) : (
                                onOpenResearch && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenResearch(hit.bookTitle)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>{isAr ? 'فتح في مركز البحوث' : 'Open in Research Center'}</span>
                                  </button>
                                )
                              )}
                              {hit.sourceType === 'book_page' && onOpenBook && (
                                <button
                                  type="button"
                                  onClick={() => onOpenBook(hit.bookSlug)}
                                  className="text-xs font-medium text-[#8C6A2A] dark:text-[#E5C76B] hover:underline cursor-pointer"
                                >
                                  {isAr ? 'بطاقة الكتاب' : 'Book Details'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Grounded Sources Links Panel */}
                {msg.sources.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B]">
                      {isAr
                        ? `المصادر والروابط المستشهد بها (${msg.sources.length})`
                        : `Cited References & Grounded Links (${msg.sources.length})`}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {msg.sources.map((src, sIdx) => {
                        const srcClass = getClassificationLabel(src.classification, isAr);
                        return (
                          <a
                            key={`${src.url}-${sIdx}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-3 rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#091812] hover:border-[#B68D40] transition-colors flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-semibold text-[#064E3B] dark:text-white truncate">
                                {src.title}
                              </p>
                              <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD] truncate">
                                {src.siteName} · <span className={srcClass.toneClass}>{srcClass.label}</span>
                              </p>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[#B68D40] shrink-0 mt-0.5" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Matched Knowledge Base Evidence Cards */}
                {msg.kbEntries && msg.kbEntries.length > 0 && (
                  <details className="pt-2 border-t border-[#E7E4DC] dark:border-emerald-900/60">
                    <summary className="text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B] cursor-pointer select-none py-1">
                      {isAr
                        ? `عرض الشواهد النصية من قاعدة المعرفة (${msg.kbEntries.length})`
                        : `View Curated Knowledge Base Evidences (${msg.kbEntries.length})`}
                    </summary>
                    <div className="mt-3 space-y-3">
                      {msg.kbEntries.map((entry) => (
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
                  </details>
                )}

                {/* Bottom Row: Feedback & Cross-Module Navigation */}
                {!isStreamingThis && msg.content && (
                  <div className="pt-3 border-t border-[#E7E4DC] dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#57534E] dark:text-[#D6D3CD]">
                        {isAr ? 'تقييم الدقة:' : 'Rate Accuracy:'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(msg, 'helpful')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
                          feedbackSent[msg.id] === 'helpful'
                            ? 'border-[#064E3B] bg-[#064E3B] text-white'
                            : 'border-[#E7E4DC] dark:border-emerald-800 text-[#57534E] dark:text-[#D6D3CD]'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{isAr ? 'دقيق ومفيد' : 'Helpful'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(msg, 'needs_review')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer ${
                          feedbackSent[msg.id] === 'needs_review'
                            ? 'border-[#B68D40] bg-[#B68D40] text-white'
                            : 'border-[#E7E4DC] dark:border-emerald-800 text-[#57534E] dark:text-[#D6D3CD]'
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                        <span>{isAr ? 'يحتاج مراجعة' : 'Needs Review'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenComparative && (
                        <button
                          type="button"
                          onClick={onOpenComparative}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#E7E4DC] dark:border-emerald-800 text-[#1C1917] dark:text-[#F5F2EA] hover:border-[#B68D40] cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>{t.tabComparative}</span>
                        </button>
                      )}
                      {onOpenResearch && precedingQuery && (
                        <button
                          type="button"
                          onClick={() => onOpenResearch(precedingQuery)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#E7E4DC] dark:border-emerald-800 text-[#1C1917] dark:text-[#F5F2EA] hover:border-[#B68D40] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تقرير بحثي' : 'Research Report'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </div>
    </div>
  );
}
