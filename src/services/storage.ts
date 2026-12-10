import { createSeedSrsCards } from "../data/seedPhrases";
import {
  AppState,
  ConversationRecord,
  DailyProgress,
  DailyXpGoal,
  FrequentErrorRecord,
  getDefaultGuestSpeed,
  GuestSpeedId,
  ScenarioId,
  SrsCard,
  SrsRating,
  VocabProgressState,
} from "../types/app";

const DB_NAME = "denada_english_db";
const DB_VERSION = 1;
const STORE_NAME = "app_state";
const STATE_KEY = "primary";
const LS_FALLBACK_KEY = "denada_english_state_v1";
const LS_GUEST_SPEED_KEY = "denada_guest_speed_v1";
const VALID_SPEEDS = new Set<GuestSpeedId>(["very_slow", "slow", "normal", "natural"]);

export function loadGuestSpeed(level: number): GuestSpeedId {
  try {
    const saved = localStorage.getItem(LS_GUEST_SPEED_KEY);
    if (saved && VALID_SPEEDS.has(saved as GuestSpeedId)) {
      return saved as GuestSpeedId;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultGuestSpeed(level);
}

export function saveGuestSpeed(speed: GuestSpeedId): void {
  try {
    localStorage.setItem(LS_GUEST_SPEED_KEY, speed);
  } catch {
    // ignore storage errors
  }
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function createEmptyDaily(dateKey = getTodayDateKey()): DailyProgress {
  return {
    dateKey,
    srsSeconds: 0,
    shadowingSeconds: 0,
    voiceSeconds: 0,
    srsReviewedCount: 0,
    newCardsIntroducedToday: 0,
    shadowingCount: 0,
    voiceCallsCount: 0,
  };
}

function createEmptyVocab(dateKey = getTodayDateKey()): VocabProgressState {
  return {
    dailyXpGoal: 50,
    xpToday: 0,
    xpDateKey: dateKey,
    totalXp: 0,
    completedLessonIds: [],
    unitCrowns: {},
    wordStats: {},
    wrongItemIds: [],
    lessonsCompletedToday: 0,
  };
}

export function createInitialState(): AppState {
  const today = getTodayDateKey();
  return {
    version: 1,
    level: 1,
    dailyNewCardLimit: 10,
    totalMinutesSpoken: 0,
    streakDays: 0,
    lastActiveDate: null,
    daily: createEmptyDaily(today),
    cards: createSeedSrsCards(),
    conversations: [],
    frequentErrors: [],
    practicedScenarios: [],
    vocab: createEmptyVocab(today),
  };
}

function normalizeState(raw: Partial<AppState>): AppState {
  const base = createInitialState();
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  const mergedDaily =
    raw.daily && raw.daily.dateKey === today
      ? { ...createEmptyDaily(today), ...raw.daily }
      : createEmptyDaily(today);

  let streakDays = raw.streakDays ?? 0;
  if (raw.lastActiveDate && raw.lastActiveDate !== today && raw.lastActiveDate !== yesterday) {
    streakDays = 0;
  }

  const freshSeeds = createSeedSrsCards();
  let existingCards =
    Array.isArray(raw.cards) && raw.cards.length > 0 ? raw.cards : freshSeeds;

  // Merge any newly added official Pousada Denada cards into existing saved decks
  // and filter out old unreviewed placeholder cards with outdated breakfast hours (7 to 10 AM).
  if (Array.isArray(raw.cards) && raw.cards.length > 0) {
    const cleaned = raw.cards.filter(
      (c) =>
        !(
          c.source === "seed" &&
          c.lastReviewedAt === undefined &&
          (c.enSentence.includes("7 to 10 AM") ||
            c.enSentence.includes("250 reais") ||
            c.enSentence.includes("450 reais") ||
            c.enSentence.includes("10 PM"))
        )
    );
    const existingSentences = new Set(
      cleaned.map((c) => c.enSentence.trim().toLowerCase())
    );
    const missingOfficial = freshSeeds.filter(
      (s) => !existingSentences.has(s.enSentence.trim().toLowerCase())
    );
    existingCards = [...missingOfficial, ...cleaned];
  }

  const rawVocab = raw.vocab;
  const legacyCompleted = Array.isArray(rawVocab?.completedLessonIds)
    ? [...rawVocab.completedLessonIds]
    : [];

  // Preserve & migrate previously completed word lessons into the new 7-unit Trail structure
  const legacyToTrailWordMap: Array<[string, string]> = [
    ["u1_reception__", "trail-u1-words"],
    ["u2_room__", "trail-u2-words"],
    ["u3_food__", "trail-u3-words"],
    ["u4_pool_beach__", "trail-u4-words"],
    ["u5_tours_bg__", "trail-u6-words"],
    ["u6_verbs__l1", "trail-u5-words"],
    ["u6_verbs__l2", "trail-u7-words"],
  ];
  for (const [legacyPrefix, trailNodeId] of legacyToTrailWordMap) {
    if (
      legacyCompleted.some((id) => id.startsWith(legacyPrefix)) &&
      !legacyCompleted.includes(trailNodeId)
    ) {
      legacyCompleted.push(trailNodeId);
    }
  }

  const rawCrowns =
    rawVocab?.unitCrowns && typeof rawVocab.unitCrowns === "object"
      ? { ...rawVocab.unitCrowns }
      : {};
  const legacyCrownMap: Array<[string, string]> = [
    ["u1_reception", "trail_u1"],
    ["u2_room", "trail_u2"],
    ["u3_food", "trail_u3"],
    ["u4_pool_beach", "trail_u4"],
    ["u5_tours_bg", "trail_u6"],
    ["u6_verbs", "trail_u7"],
  ];
  for (const [oldUnit, newUnit] of legacyCrownMap) {
    if ((rawCrowns[oldUnit] || 0) > (rawCrowns[newUnit] || 0)) {
      rawCrowns[newUnit] = rawCrowns[oldUnit];
    }
  }

  const normalizedVocab: VocabProgressState = rawVocab
    ? {
        dailyXpGoal:
          rawVocab.dailyXpGoal === 20 ||
          rawVocab.dailyXpGoal === 50 ||
          rawVocab.dailyXpGoal === 100
            ? rawVocab.dailyXpGoal
            : 50,
        xpToday: rawVocab.xpDateKey === today ? rawVocab.xpToday || 0 : 0,
        xpDateKey: today,
        totalXp: rawVocab.totalXp || 0,
        completedLessonIds: legacyCompleted,
        unitCrowns: rawCrowns,
        wordStats:
          rawVocab.wordStats && typeof rawVocab.wordStats === "object"
            ? rawVocab.wordStats
            : {},
        wrongItemIds: Array.isArray(rawVocab.wrongItemIds) ? rawVocab.wrongItemIds : [],
        lessonsCompletedToday:
          rawVocab.xpDateKey === today ? rawVocab.lessonsCompletedToday || 0 : 0,
      }
    : createEmptyVocab(today);

  return {
    ...base,
    ...raw,
    streakDays,
    daily: mergedDaily,
    cards: existingCards,
    conversations: Array.isArray(raw.conversations) ? raw.conversations : [],
    frequentErrors: Array.isArray(raw.frequentErrors) ? raw.frequentErrors : [],
    practicedScenarios: Array.isArray(raw.practicedScenarios) ? raw.practicedScenarios : [],
    vocab: normalizedVocab,
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAppState(): Promise<AppState> {
  try {
    const db = await openDb();
    const result = await new Promise<AppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(STATE_KEY);
      getReq.onsuccess = () => resolve(getReq.result as AppState | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    if (result) {
      return normalizeState(result);
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const lsRaw = localStorage.getItem(LS_FALLBACK_KEY);
    if (lsRaw) {
      return normalizeState(JSON.parse(lsRaw) as Partial<AppState>);
    }
  } catch {
    // ignore storage errors
  }

  return createInitialState();
}

export async function saveAppState(state: AppState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(state, STATE_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    // fallback already saved in localStorage
  }
}

export function previewNextIntervalDays(card: SrsCard, rating: SrsRating): number {
  if (rating === "again") return 1;
  if (rating === "hard") {
    if (card.repetitions === 0) return 1;
    return Math.max(2, Math.round(card.intervalDays * 1.2));
  }
  if (rating === "good") {
    if (card.repetitions === 0) return 1;
    if (card.repetitions === 1) return 3;
    if (card.repetitions === 2) return 7;
    return Math.max(7, Math.round(card.intervalDays * card.easeFactor));
  }
  if (card.repetitions === 0) return 3;
  if (card.repetitions === 1) return 7;
  return Math.max(14, Math.round(card.intervalDays * card.easeFactor * 1.35));
}

export function scheduleSrsCard(card: SrsCard, rating: SrsRating): SrsCard {
  const now = Date.now();
  const nextDays = previewNextIntervalDays(card, rating);

  let repetitions = card.repetitions;
  let easeFactor = card.easeFactor;

  if (rating === "again") {
    repetitions = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
  } else if (rating === "hard") {
    repetitions = Math.max(1, repetitions);
    easeFactor = Math.max(1.3, easeFactor - 0.1);
  } else if (rating === "good") {
    repetitions += 1;
  } else {
    repetitions += 1;
    easeFactor = Math.min(3.0, easeFactor + 0.15);
  }

  return {
    ...card,
    repetitions,
    easeFactor: Number(easeFactor.toFixed(2)),
    intervalDays: nextDays,
    lastReviewedAt: now,
    nextReviewAt: now + nextDays * 24 * 60 * 60 * 1000,
  };
}

export function touchDailyActivity(
  state: AppState,
  delta: {
    srsSeconds?: number;
    shadowingSeconds?: number;
    voiceSeconds?: number;
    srsReviewedCount?: number;
    newCardsIntroducedToday?: number;
    shadowingCount?: number;
    voiceCallsCount?: number;
  }
): AppState {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  const baseDaily =
    state.daily.dateKey === today ? state.daily : createEmptyDaily(today);

  let streakDays = state.streakDays;
  if (state.lastActiveDate !== today) {
    if (state.lastActiveDate === yesterday || state.lastActiveDate === null) {
      streakDays = Math.max(1, streakDays + 1);
    } else {
      streakDays = 1;
    }
  }

  const addedSeconds =
    (delta.srsSeconds || 0) + (delta.shadowingSeconds || 0) + (delta.voiceSeconds || 0);

  return {
    ...state,
    streakDays,
    lastActiveDate: today,
    totalMinutesSpoken: Number((state.totalMinutesSpoken + addedSeconds / 60).toFixed(2)),
    daily: {
      ...baseDaily,
      srsSeconds: baseDaily.srsSeconds + (delta.srsSeconds || 0),
      shadowingSeconds: baseDaily.shadowingSeconds + (delta.shadowingSeconds || 0),
      voiceSeconds: baseDaily.voiceSeconds + (delta.voiceSeconds || 0),
      srsReviewedCount: baseDaily.srsReviewedCount + (delta.srsReviewedCount || 0),
      newCardsIntroducedToday:
        baseDaily.newCardsIntroducedToday + (delta.newCardsIntroducedToday || 0),
      shadowingCount: baseDaily.shadowingCount + (delta.shadowingCount || 0),
      voiceCallsCount: baseDaily.voiceCallsCount + (delta.voiceCallsCount || 0),
    },
  };
}

const NEW_CARD_SCENARIO_PRIORITY: Record<ScenarioId, number> = {
  checkin: 1,
  breakfast: 2,
  room_issues: 3,
  welcome_rules: 4,
  maintenance: 5,
  tours: 6,
  tours_barra_grande: 7,
  checkout: 8,
  recommendations: 9,
  payments: 10,
  phone_quote: 11,
  complaint: 12,
  small_talk: 13,
};

export function getTodaySrsQueue(state: AppState, now = Date.now()): {
  dueReviews: SrsCard[];
  newCardsToday: SrsCard[];
  queue: SrsCard[];
  remainingNewAllowance: number;
} {
  // 1. Cards already studied before (lastReviewedAt defined) OR explicitly saved by user (source !== "seed") that are due now
  const dueReviews = state.cards
    .filter(
      (c) => (c.lastReviewedAt !== undefined || c.source !== "seed") && c.nextReviewAt <= now
    )
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  // 2. Remaining daily allowance for unseen seed cards
  const limit = state.dailyNewCardLimit || 10;
  const remainingNewAllowance = Math.max(0, limit - (state.daily.newCardsIntroducedToday || 0));

  const unseenSeedCards = state.cards
    .filter((c) => c.lastReviewedAt === undefined && c.source === "seed")
    .sort((a, b) => {
      const pA = NEW_CARD_SCENARIO_PRIORITY[a.scenario] ?? 99;
      const pB = NEW_CARD_SCENARIO_PRIORITY[b.scenario] ?? 99;
      if (pA !== pB) return pA - pB;
      return a.level - b.level;
    });

  const newCardsToday = unseenSeedCards.slice(0, remainingNewAllowance);

  return {
    dueReviews,
    newCardsToday,
    queue: [...dueReviews, ...newCardsToday],
    remainingNewAllowance,
  };
}

export function countTodaySrsCards(state: AppState): number {
  return getTodaySrsQueue(state).queue.length;
}

export function addCardToSrs(
  state: AppState,
  input: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: SrsCard["source"];
  }
): { state: AppState; added: boolean } {
  const normalizedTarget = input.enSentence.trim().toLowerCase();
  const existingIndex = state.cards.findIndex(
    (c) => c.enSentence.trim().toLowerCase() === normalizedTarget
  );
  if (existingIndex !== -1) {
    const existing = state.cards[existingIndex];
    // Promote existing seed card into active review queue immediately if user explicitly saved it
    if (existing.source === "seed" && existing.lastReviewedAt === undefined) {
      const updated = [...state.cards];
      updated[existingIndex] = {
        ...existing,
        source: input.source,
        nextReviewAt: Date.now(),
      };
      return {
        added: true,
        state: {
          ...state,
          cards: updated,
        },
      };
    }
    return { state, added: false };
  }

  const newCard: SrsCard = {
    id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ptPrompt: input.ptPrompt.trim(),
    enSentence: input.enSentence.trim(),
    scenario: input.scenario,
    level: state.level,
    notesPt: input.notesPt,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: Date.now(),
    createdAt: Date.now(),
    source: input.source,
  };

  return {
    added: true,
    state: {
      ...state,
      cards: [newCard, ...state.cards],
    },
  };
}

export function recordCompletedConversation(
  state: AppState,
  record: ConversationRecord
): { nextState: AppState; leveledUpTo: number | null } {
  const updatedConversations = [record, ...state.conversations].slice(0, 40);

  const errorMap = new Map<string, FrequentErrorRecord>();
  for (const err of state.frequentErrors) {
    errorMap.set(err.corrected.toLowerCase(), err);
  }
  for (const e of record.feedback.errors || []) {
    if (e.possibleAsrGlitch) continue;
    const key = e.corrected.trim().toLowerCase();
    const prev = errorMap.get(key);
    if (prev) {
      errorMap.set(key, {
        ...prev,
        count: prev.count + 1,
        lastSeenAt: Date.now(),
      });
    } else {
      errorMap.set(key, {
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: e.errorCategory || "Expressão",
        userSaid: e.userSaid,
        corrected: e.corrected,
        explanationPt: e.explanationPt,
        count: 1,
        lastSeenAt: Date.now(),
      });
    }
  }

  const practicedScenarios = state.practicedScenarios.includes(record.scenario)
    ? state.practicedScenarios
    : [...state.practicedScenarios, record.scenario];

  let newLevel = state.level;
  const recentAtLevel = updatedConversations.filter((c) => c.level === state.level).slice(0, 3);
  if (recentAtLevel.length >= 2 && state.level < 5) {
    const avg =
      recentAtLevel.reduce((acc, c) => {
        const s =
          (c.feedback.fluencyScore + c.feedback.clarityScore + c.feedback.warmthScore) / 3;
        return acc + s;
      }, 0) / recentAtLevel.length;
    if (avg >= 3.8) {
      newLevel = state.level + 1;
    }
  }

  let nextState = touchDailyActivity(state, {
    voiceSeconds: record.durationSeconds,
    voiceCallsCount: 1,
  });

  nextState = {
    ...nextState,
    level: newLevel,
    conversations: updatedConversations,
    frequentErrors: Array.from(errorMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 25),
    practicedScenarios,
  };

  return {
    nextState,
    leveledUpTo: newLevel > state.level ? newLevel : null,
  };
}

export function updateVocabDailyGoal(state: AppState, goal: DailyXpGoal): AppState {
  const today = getTodayDateKey();
  return {
    ...state,
    vocab: {
      ...state.vocab,
      xpToday: state.vocab.xpDateKey === today ? state.vocab.xpToday : 0,
      xpDateKey: today,
      dailyXpGoal: goal,
    },
  };
}

export function recordVocabLessonCompletion(
  state: AppState,
  input: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    awardCrown?: boolean;
    results: Array<{
      wordId: string;
      en: string;
      pt: string;
      exampleEn: string;
      examplePt: string;
      scenario: ScenarioId;
      correct: boolean;
    }>;
  }
): { nextState: AppState; addedToSrsCount: number } {
  const today = getTodayDateKey();
  const now = Date.now();
  const prevVocab = state.vocab;
  const baseXpToday = prevVocab.xpDateKey === today ? prevVocab.xpToday : 0;
  const baseLessonsToday =
    prevVocab.xpDateKey === today ? prevVocab.lessonsCompletedToday : 0;

  const isWeakPractice = input.lessonId.startsWith("weak-practice");
  const completedLessonIds =
    !isWeakPractice && !prevVocab.completedLessonIds.includes(input.lessonId)
      ? [...prevVocab.completedLessonIds, input.lessonId]
      : prevVocab.completedLessonIds;

  const completedInUnit = completedLessonIds.filter(
    (id) => id.startsWith(`${input.unitId}__`) || id.startsWith(`${input.unitId}-`)
  ).length;
  const prevCrown = prevVocab.unitCrowns[input.unitId] || 0;
  const earnedByCompletion =
    input.awardCrown === true ||
    (!isWeakPractice &&
      input.unitTotalLessons > 0 &&
      completedInUnit >= input.unitTotalLessons);
  const newCrown = earnedByCompletion ? Math.max(prevCrown, 1) : prevCrown;

  const nextWordStats = { ...prevVocab.wordStats };
  const wrongSet = new Set(prevVocab.wrongItemIds || []);

  for (const r of input.results) {
    const existing = nextWordStats[r.wordId];
    nextWordStats[r.wordId] = {
      wordId: r.wordId,
      correctCount: (existing?.correctCount || 0) + (r.correct ? 1 : 0),
      wrongCount: (existing?.wrongCount || 0) + (r.correct ? 0 : 1),
      lastPracticedAt: now,
    };
    if (!r.correct) {
      wrongSet.add(r.wordId);
    } else {
      wrongSet.delete(r.wordId);
    }
  }

  // Sync learned words/phrases automatically into the SRS deck
  let workingCards = [...state.cards];
  let addedToSrsCount = 0;
  const seenWordIds = new Set<string>();

  for (const r of input.results) {
    if (seenWordIds.has(r.wordId)) continue;
    seenWordIds.add(r.wordId);

    const isVocabWord = !r.wordId.startsWith("phrase-") && !r.wordId.startsWith("guest-");
    const cardSentence = isVocabWord ? `${r.en} — ${r.exampleEn}` : r.exampleEn;
    const legacyNormalized = cardSentence.trim().toLowerCase();
    const altNormalized = r.exampleEn.trim().toLowerCase();
    const alreadyExists = workingCards.some(
      (c) =>
        c.id === `vocab-${r.wordId}` ||
        c.enSentence.trim().toLowerCase() === legacyNormalized ||
        c.enSentence.trim().toLowerCase() === altNormalized
    );

    if (!alreadyExists) {
      addedToSrsCount += 1;
      const newCard: SrsCard = {
        id: `vocab-${r.wordId}`,
        ptPrompt: isVocabWord
          ? `Como dizer "${r.pt}" em inglês? (${r.examplePt})`
          : r.pt,
        enSentence: cardSentence,
        scenario: r.scenario,
        level: state.level,
        notesPt: isVocabWord
          ? `Vocabulário (${r.en} = ${r.pt}). Exemplo: "${r.exampleEn}"`
          : `Frase da Trilha (${r.examplePt})`,
        intervalDays: r.correct ? 1 : 0,
        easeFactor: 2.5,
        repetitions: r.correct ? 1 : 0,
        nextReviewAt: r.correct ? now + 24 * 60 * 60 * 1000 : now,
        lastReviewedAt: now,
        createdAt: now,
        source: "vocab",
      };
      workingCards = [newCard, ...workingCards];
    } else if (!r.correct) {
      workingCards = workingCards.map((c) =>
        c.id === `vocab-${r.wordId}` ||
        c.enSentence.trim().toLowerCase() === altNormalized
          ? { ...c, nextReviewAt: now }
          : c
      );
    }
  }

  const withActivity = touchDailyActivity(state, {
    srsSeconds: Math.max(15, Math.round(input.elapsedSeconds)),
  });

  const nextState: AppState = {
    ...withActivity,
    cards: workingCards,
    vocab: {
      ...prevVocab,
      xpToday: baseXpToday + input.xpEarned,
      xpDateKey: today,
      totalXp: prevVocab.totalXp + input.xpEarned,
      completedLessonIds,
      unitCrowns: {
        ...prevVocab.unitCrowns,
        [input.unitId]: newCrown,
      },
      wordStats: nextWordStats,
      wrongItemIds: Array.from(wrongSet),
      lessonsCompletedToday: baseLessonsToday + 1,
    },
  };

  return { nextState, addedToSrsCount };
}

export function exportStateJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedStateJson(jsonStr: string): AppState {
  const parsed = JSON.parse(jsonStr) as Partial<AppState>;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.cards)) {
    throw new Error("Arquivo JSON inválido para backup do Denada English.");
  }
  return normalizeState(parsed);
}
