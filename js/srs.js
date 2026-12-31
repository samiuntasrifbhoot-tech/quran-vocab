/**
 * Quranic Arabic Core Vocabulary Builder - Deterministic SRS Engine
 * 90-Day Curriculum, SM-2 Spaced Repetition, and Mastery Tracking
 */

import { offlineStorage } from './storage.js';

export const MasteryState = {
  NEW: 'NEW',             // নতুন
  LEARNING: 'LEARNING',   // শিখছি
  FAMILIAR: 'FAMILIAR',   // পরিচিত
  STRONG: 'STRONG',       // দক্ষ
  MASTERED: 'MASTERED'    // সম্পূর্ণ আয়ত্তে
};

const SRS_STORAGE_KEY = 'quran_srs_state_v4';
const SETTINGS_STORAGE_KEY = 'quran_settings_v4';
const EMERGENCY_STORAGE_KEY = 'quran_srs_state_emergency';

// Local (device timezone) date string YYYY-MM-DD — streak/daily logic must use
// the learner's local day, not UTC (Bangladesh is UTC+6, so UTC dates roll
// over at 6 AM local and broke streaks for early-morning study).
export function localDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ---- Placement Test helpers (pure functions, unit-testable) ----
// The test walks levels 1→20 in order and samples 10 words spread across
// each level (100 words), so the verdict on the other 90 rests on a wider
// sample than the old 5-question test.
export const PLACEMENT_SAMPLE_INDICES = [2, 12, 22, 32, 42, 52, 62, 72, 82, 92];
export const PLACEMENT_QUESTIONS_PER_LEVEL = 10;
export const PLACEMENT_FIRST_REVIEW_DAYS = 7;

export function samplePlacementWords(levelWords) {
  const words = Array.isArray(levelWords) ? levelWords : [];
  if (words.length <= PLACEMENT_QUESTIONS_PER_LEVEL) return [...words];
  const picked = [];
  const usedIdx = new Set();
  const pushIdx = (i) => {
    if (i >= 0 && i < words.length && !usedIdx.has(i)) {
      usedIdx.add(i);
      picked.push(words[i]);
    }
  };
  PLACEMENT_SAMPLE_INDICES.forEach(pushIdx);
  // Top up with an even spread if clamping/dedup left us short (tiny levels)
  const step = Math.max(1, Math.floor(words.length / PLACEMENT_QUESTIONS_PER_LEVEL));
  for (let i = 0; picked.length < PLACEMENT_QUESTIONS_PER_LEVEL && i < words.length; i += step) {
    pushIdx(i);
  }
  return picked;
}

// Per-level verdict: >=80% correct -> 'passed', <=20% -> 'stop' (higher
// levels assumed beyond the learner), anything between -> 'partial'.
// For the standard 10 questions this is exactly 8-10 / 3-7 / 0-2.
export function scorePlacementLevel(correctCount, totalCount) {
  const total = parseInt(totalCount, 10) || 0;
  const correct = parseInt(correctCount, 10) || 0;
  if (total <= 0) return 'skip';
  if (correct >= Math.ceil(total * 0.8)) return 'passed';
  if (correct <= Math.floor(total * 0.2)) return 'stop';
  return 'partial';
}

// ---- Lesson chunking, confusable distractors & free-practice helpers (v1.5.0) ----
// Pure functions (unit-testable), following the Placement Test helper pattern
// above. Lessons are a PRESENTATION grouping only: a level's 100 words are
// shown as 10 lessons of 10 in their existing order — no stored progress is
// renamed or restructured; lesson progress is derived live from SRS records.

export const LESSON_SIZE = 10;
export const LESSONS_PER_LEVEL = 10;
export const FREE_PRACTICE_SESSION_SIZE = 15;

/** Split a level's words (in their existing order) into lessons of `lessonSize`. */
export function getLessonsForLevel(levelWords, lessonSize = LESSON_SIZE) {
  const words = Array.isArray(levelWords) ? levelWords : [];
  const size = Math.max(1, parseInt(lessonSize, 10) || LESSON_SIZE);
  const lessons = [];
  for (let i = 0; i < words.length; i += size) {
    lessons.push(words.slice(i, i + size));
  }
  return lessons;
}

/** A word counts as learned once it has any SRS record beyond the NEW state
 *  (Placement Test / library tick / any FSRS review all qualify). */
export function isWordLearnedRecord(record) {
  return !!record && !!record.state && record.state !== MasteryState.NEW;
}

export function lessonKey(level, lesson) {
  return `${parseInt(level, 10) || 0}:${parseInt(lesson, 10) || 0}`;
}

/**
 * Derived progress of one lesson. Seeing cards / having every word in a
 * non-NEW state is NOT completion any more: complete is true only after a
 * recorded lesson pass (first-attempt quiz >=80% and every missed word
 * corrected on retry; see evaluateLessonResult). `learned` remains the
 * count of words with an SRS record beyond NEW for display.
 */
export function getLessonProgress(lessonWords, records, completedLessons = null, level = null, lesson = null) {
  const words = Array.isArray(lessonWords) ? lessonWords : [];
  const learned = words.filter(w => isWordLearnedRecord(records ? records[w.id] : null)).length;
  const pass = (completedLessons && level != null && lesson != null)
    ? completedLessons[lessonKey(level, lesson)]
    : null;
  return {
    learned,
    total: words.length,
    complete: !!pass,
    pass: pass || null
  };
}

/**
 * Honest lesson verdict. checks: first-attempt items ({word,userCorrect});
 * retries: retry items ({word,userCorrect,lessonRetryFor}). A lesson passes
 * only with at least 80% first-attempt correct (8/10) AND every missed word
 * answered correctly on a retry. Retry success never inflates the score.
 */
export function evaluateLessonResult(checks, retries = []) {
  const first = Array.isArray(checks) ? checks.filter(it => it && it.word) : [];
  const retryItems = Array.isArray(retries) ? retries.filter(it => it && it.word) : [];
  const total = first.length;
  const correct = first.filter(it => it.userCorrect).length;
  const required = total > 0 ? Math.ceil(total * 0.8) : 0;
  const missed = first.filter(it => !it.userCorrect).map(it => it.word);
  const correctedIds = new Set(retryItems.filter(it => it.userCorrect).map(it => it.word.id));
  const uncorrected = missed.filter(w => !correctedIds.has(w.id));
  return {
    total,
    correct,
    required,
    missed,
    uncorrected,
    scorePassed: total > 0 && correct >= required,
    retriesPassed: uncorrected.length === 0,
    passed: total > 0 && correct >= required && uncorrected.length === 0
  };
}

/**
 * Pick cumulative-review words for a lesson: already-learned words outside
 * the current lesson, due/weak first, then most recently reviewed. Known
 * words stay in practice (so they are not forgotten) without being taught
 * again as new cards.
 */
export function selectCumulativeReviewWords(vocabList, records, excludeIds = [], count = 5, now = Date.now()) {
  const excluded = new Set(excludeIds || []);
  const learned = (Array.isArray(vocabList) ? vocabList : []).filter(w =>
    w && !excluded.has(w.id) && isWordLearnedRecord(records ? records[w.id] : null));
  const score = (w) => {
    const r = records[w.id] || {};
    const due = r.due_at && r.due_at <= now ? 1 : 0;
    const weak = (r.wrong_count || 0) >= 2 && (r.consecutive_correct || 0) < 3 ? 1 : 0;
    return { due, weak, wrong: r.wrong_count || 0, last: r.last_reviewed_at || 0 };
  };
  return learned.sort((a, b) => {
    const x = score(a); const y = score(b);
    return (y.due - x.due) || (y.weak - x.weak) || (y.wrong - x.wrong) || (y.last - x.last);
  }).slice(0, Math.max(0, parseInt(count, 10) || 0));
}

// Words learners routinely confuse. IDs are used (not spellings) so
// shadda/diacritic ordering in the dataset can never break the pairing.
export const CONFUSABLE_GROUPS = [
  ['QCV-0015', 'QCV-0016'],                 // إِلَى / إِلَّا
  ['QCV-0006', 'QCV-0017', 'QCV-0018', 'QCV-0026'], // إِنَّ / إِنْ / أَنْ / أَنَّ
  ['QCV-0008', 'QCV-0025', 'QCV-0062'],     // لَا / لَمْ / لَنْ
  ['QCV-0002', 'QCV-0022'],                 // مِنْ / عَنْ
  ['QCV-0068', 'QCV-0069', 'QCV-0070'],     // هُوَ / هِيَ / هُمْ
  ['QCV-0049', 'QCV-0050'],                 // شَاءَ / شَيْء
  ['QCV-0052', 'QCV-0016'],                 // دُونَ / إِلَّا
  ['QCV-0354', 'QCV-1815'],                 // عَصًا (staff) / عَصَىٰ (disobeyed)
  ['QCV-0382', 'QCV-0469']                  // نَعَم (livestock) / أَنْعَمَ (favoured)
];

export function confusableWordIds(wordId) {
  const out = [];
  for (const group of CONFUSABLE_GROUPS) {
    if (group.includes(wordId)) {
      for (const id of group) if (id !== wordId && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

const POS_BN = {
  N: 'বিশেষ্য', V: 'ক্রিয়া', P: 'অব্যয়', CONJ: 'সংযোজক অব্যয়', PRON: 'সর্বনাম',
  REL: 'সম্বন্ধসূচক শব্দ', DEM: 'নির্দেশক শব্দ', ACC: 'তাগিদসূচক অব্যয়',
  SUB: 'অধীন বাক্যাংশের অব্যয়', RES: 'ব্যতিক্রমসূচক অব্যয়', NEG: 'নিষেধসূচক অব্যয়',
  INTG: 'প্রশ্নসূচক অব্যয়', FUT: 'ভবিষ্যৎসূচক অব্যয়', ADJ: 'বিশেষণ', ADV: 'ক্রিয়া-বিশেষণ'
};

/** Bengali-first explanation for every word; English stays secondary. */
export function getBengaliExplanation(word) {
  if (!word) return '';
  if (word.short_explanation_bn) return word.short_explanation_bn;
  const meaning = word.primary_meaning_bn || 'অর্থটি কার্ডে দেওয়া আছে';
  const pos = (word.lemma_ar || '').includes(' ') ? 'বাক্যাংশ' : (POS_BN[word.pos] || word.word_type || 'শব্দ');
  const root = word.root ? ` মূলধাতু ${word.root} — একই মূলের অন্য শব্দের সঙ্গে মিলিয়ে মনে রাখুন।` : '';
  const freq = word.frequency_tokens
    ? ` কুরআনে প্রায় ${word.frequency_tokens} বার এসেছে।`
    : '';
  return `${word.lemma_ar} একটি ${pos}; মূল অর্থ: ${meaning}।${root}${freq} আয়াতে রূপ বদলাতে পারে, তাই শেষের হরকত নয়, শব্দের গঠন দেখে চিনুন।`;
}

/** All words of `vocabList` that are already learned (practice-hub pool). */
export function getLearnedWords(vocabList, records) {
  return (Array.isArray(vocabList) ? vocabList : [])
    .filter(w => isWordLearnedRecord(records ? records[w.id] : null));
}

function fisherYatesCopy(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Arabic harakat/tashkeel + tatweel — stripped only for written-form length
// comparison in the distractor generator (display strings are never altered).
const ARABIC_MARKS_RE = /[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g;
export function stripArabicMarks(s) {
  return (s || '').replace(ARABIC_MARKS_RE, '');
}

/**
 * Pick `count` confusable distractor words for `targetWord` from `vocabList`.
 * Preference order: same root family → similar written form (cleaned lemma
 * length within 1) → same level → same part of speech → random fallback.
 * A candidate is never the target itself, and never shares the target's
 * Bengali meaning or Arabic lemma (so the correct answer can never appear
 * twice among the displayed options); candidates are also de-duplicated
 * against each other on both fields. Returns word objects (possibly fewer
 * than `count` only when the vocabulary itself is too small).
 */
export function pickDistractorWords(targetWord, vocabList, count = 3, rng = Math.random) {
  if (!targetWord || !Array.isArray(vocabList) || vocabList.length === 0) return [];
  const want = Math.max(0, parseInt(count, 10) || 0);
  if (want === 0) return [];
  const targetMeaning = (targetWord.primary_meaning_bn || '').trim();
  const targetLemma = (targetWord.lemma_ar || '').trim();
  const targetLen = stripArabicMarks(targetWord.lemma_ar || '').length;

  const usedIds = new Set([targetWord.id]);
  const usedMeanings = new Set(targetMeaning ? [targetMeaning] : []);
  const usedLemmas = new Set(targetLemma ? [targetLemma] : []);
  const isFree = (w) => {
    if (!w || usedIds.has(w.id)) return false;
    const m = (w.primary_meaning_bn || '').trim();
    const l = (w.lemma_ar || '').trim();
    if (m && usedMeanings.has(m)) return false;
    if (l && usedLemmas.has(l)) return false;
    return true;
  };

  const out = [];
  const takeFrom = (pool) => {
    if (out.length >= want) return;
    for (const w of fisherYatesCopy(pool, rng)) {
      if (out.length >= want) break;
      if (!isFree(w)) continue;
      usedIds.add(w.id);
      const m = (w.primary_meaning_bn || '').trim();
      if (m) usedMeanings.add(m);
      const l = (w.lemma_ar || '').trim();
      if (l) usedLemmas.add(l);
      out.push(w);
    }
  };

  const confusableIds = new Set(confusableWordIds(targetWord.id));
  if (confusableIds.size > 0) {
    takeFrom(vocabList.filter(w => confusableIds.has(w.id)));
  }
  if (targetWord.root) {
    takeFrom(vocabList.filter(w => w.root && w.root === targetWord.root));
  }
  if (out.length < want && targetLen > 0) {
    takeFrom(vocabList.filter(w => Math.abs(stripArabicMarks(w.lemma_ar || '').length - targetLen) <= 1));
  }
  if (out.length < want) {
    takeFrom(vocabList.filter(w => w.level === targetWord.level));
  }
  if (out.length < want && targetWord.pos) {
    takeFrom(vocabList.filter(w => w.pos === targetWord.pos));
  }
  if (out.length < want) {
    takeFrom(vocabList);
  }
  return out;
}

/**
 * A word counts as "established" once its SRS record reaches FAMILIAR or
 * beyond (STRONG / MASTERED). Only established words are quizzed with the
 * confusable (hard) distractor generator; a word still in first learning
 * (NEW / LEARNING, or no record yet) gets easy, clearly-dissimilar options
 * so the first encounters teach the word instead of tripping the learner
 * on look-alike neighbours (v1.5.1 difficulty ramp).
 */
export function isEstablishedRecord(record) {
  if (!record) return false;
  return record.state === MasteryState.FAMILIAR
    || record.state === MasteryState.STRONG
    || record.state === MasteryState.MASTERED;
}

/** Quiz difficulty for a word, from its SRS record: 'hard' | 'easy'. */
export function getQuizDifficulty(record) {
  return isEstablishedRecord(record) ? 'hard' : 'easy';
}

/**
 * Pick `count` EASY distractor words for a word still in first learning.
 * Candidates must be clearly dissimilar to the target: a different root,
 * preferably a different level, and not a look-alike written form (cleaned
 * lemma length differs by 2+ in the strictest tier). Preference tiers relax
 * step by step so a small vocabulary still yields options. The same
 * no-duplication guarantees as pickDistractorWords apply: a candidate is
 * never the target itself and never shares the target's Bengali meaning or
 * Arabic lemma, and candidates are de-duplicated against each other.
 */
export function pickEasyDistractorWords(targetWord, vocabList, count = 3, rng = Math.random) {
  if (!targetWord || !Array.isArray(vocabList) || vocabList.length === 0) return [];
  const want = Math.max(0, parseInt(count, 10) || 0);
  if (want === 0) return [];
  const targetMeaning = (targetWord.primary_meaning_bn || '').trim();
  const targetLemma = (targetWord.lemma_ar || '').trim();
  const targetLen = stripArabicMarks(targetWord.lemma_ar || '').length;
  const targetRoot = targetWord.root || '';

  const usedIds = new Set([targetWord.id]);
  const usedMeanings = new Set(targetMeaning ? [targetMeaning] : []);
  const usedLemmas = new Set(targetLemma ? [targetLemma] : []);
  const isFree = (w) => {
    if (!w || usedIds.has(w.id)) return false;
    const m = (w.primary_meaning_bn || '').trim();
    const l = (w.lemma_ar || '').trim();
    if (m && usedMeanings.has(m)) return false;
    if (l && usedLemmas.has(l)) return false;
    return true;
  };
  const differentRoot = (w) => !targetRoot || !w.root || w.root !== targetRoot;
  const differentLevel = (w) => w.level !== targetWord.level;
  const dissimilarForm = (w) => targetLen === 0
    || Math.abs(stripArabicMarks(w.lemma_ar || '').length - targetLen) >= 2;

  const out = [];
  const takeFrom = (pool) => {
    if (out.length >= want) return;
    for (const w of fisherYatesCopy(pool, rng)) {
      if (out.length >= want) break;
      if (!isFree(w)) continue;
      usedIds.add(w.id);
      const m = (w.primary_meaning_bn || '').trim();
      if (m) usedMeanings.add(m);
      const l = (w.lemma_ar || '').trim();
      if (l) usedLemmas.add(l);
      out.push(w);
    }
  };

  takeFrom(vocabList.filter(w => differentRoot(w) && differentLevel(w) && dissimilarForm(w)));
  if (out.length < want) {
    takeFrom(vocabList.filter(w => differentRoot(w) && differentLevel(w)));
  }
  if (out.length < want) {
    takeFrom(vocabList.filter(w => differentRoot(w)));
  }
  if (out.length < want) {
    takeFrom(vocabList);
  }
  return out;
}

/**
 * Daily new-word budget (v1.5.1): the guided daily session introduces at
 * most this many brand-new words per calendar day (one lesson of 10).
 * Reviews are NEVER limited by this budget, and other flows (lessons,
 * custom sessions, free practice) are not capped by it either — the budget
 * only limits what the daily session adds on top of what the learner has
 * already started today.
 */
export const DAILY_NEW_WORD_BUDGET = 10;

/**
 * How many words were first introduced on the given local date string
 * (YYYY-MM-DD, see localDateStr). A word is "introduced" the first time it
 * is rated from NEW — rateWord stamps `first_seen_date` at that moment.
 * Words marked known by hand / placement carry no stamp: they were already
 * known, so they are not new-learning load and never consume the budget.
 */
export function countNewWordsIntroducedOn(records, dateStr) {
  if (!records || !dateStr) return 0;
  let n = 0;
  for (const id of Object.keys(records)) {
    const r = records[id];
    if (r && r.first_seen_date === dateStr) n += 1;
  }
  return n;
}

/**
 * Order a free-practice pool WITHOUT mutating anything (records are only
 * read). mode 'weak': most lapses (wrong_count) first, then lowest memory
 * stability (raw `stability`, falling back to the legacy `interval` for
 * pre-FSRS records — read-only, no lazy migration is written back).
 * mode 'random': shuffled copy.
 */
export function orderPracticeWords(words, records, mode = 'random', rng = Math.random) {
  const list = Array.isArray(words) ? [...words] : [];
  if (mode === 'weak') {
    const keyOf = (w) => {
      const r = records ? records[w.id] : null;
      if (!r) return { lapses: 0, stability: Number.POSITIVE_INFINITY };
      const stability = (r.stability > 0) ? r.stability : (r.interval || 0);
      return { lapses: r.wrong_count || 0, stability };
    };
    list.sort((a, b) => {
      const ka = keyOf(a);
      const kb = keyOf(b);
      if (kb.lapses !== ka.lapses) return kb.lapses - ka.lapses;
      return ka.stability - kb.stability;
    });
    return list;
  }
  return fisherYatesCopy(list, rng);
}

// ---- FSRS-5 scheduler (v1.3.0) ----
// The interval math in rateWord() is FSRS-5 (Free Spaced Repetition
// Scheduler, open-spaced-repetition) with the standard default weights.
// Each record now carries `stability` (days the memory is expected to last)
// and `difficulty` (1..10). The legacy `interval` field is DERIVED from
// stability: interval = days until retrievability R falls to the requested
// retention (0.9), i.e. interval = (S / FACTOR) * (R_req^(1/DECAY) - 1) with
// DECAY = -0.5 and FACTOR = 0.9^(1/DECAY) - 1 = 19/81 — so at R_req = 0.9 the
// interval equals the stability. Every existing reader of interval / due_at /
// state therefore keeps working unchanged. `ease` is still maintained as a
// legacy mirror for display/back-compat; FSRS difficulty is authoritative.
export const FSRS_WEIGHTS = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621
];
export const FSRS_REQUEST_RETENTION = 0.9;
export const FSRS_MAX_INTERVAL = 365;
const FSRS_DECAY = -0.5;
const FSRS_FACTOR = Math.pow(0.9, 1 / FSRS_DECAY) - 1; // 19/81 ≈ 0.23457

const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Probability of recall after `elapsedDays` for a memory of given stability. */
export function fsrsRetrievability(elapsedDays, stability) {
  if (!(stability > 0)) return 0;
  return Math.pow(1 + FSRS_FACTOR * (Math.max(0, elapsedDays) / stability), FSRS_DECAY);
}

/** Days until retrievability falls to the requested retention (= stability at 0.9). */
export function fsrsIntervalDays(stability) {
  const days = (stability / FSRS_FACTOR) * (Math.pow(FSRS_REQUEST_RETENTION, 1 / FSRS_DECAY) - 1);
  return clampNum(days, 0, FSRS_MAX_INTERVAL);
}

/** FSRS-5 initial stability for a first review graded 1..4 (Again..Easy). */
export function fsrsInitialStability(grade) {
  return FSRS_WEIGHTS[clampNum(grade, 1, 4) - 1];
}

/** FSRS-5 initial difficulty for a first review graded 1..4. */
export function fsrsInitialDifficulty(grade) {
  const w = FSRS_WEIGHTS;
  const g = clampNum(grade, 1, 4);
  return clampNum(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);
}

function fsrsNextDifficulty(difficulty, grade) {
  const w = FSRS_WEIGHTS;
  const deltaD = -w[6] * (grade - 3);
  const dPrime = difficulty + (deltaD * (10 - difficulty)) / 9;
  // Mean reversion toward the initial difficulty of an Easy (grade 4) card.
  const d0 = fsrsInitialDifficulty(4);
  return clampNum(w[7] * d0 + (1 - w[7]) * dPrime, 1, 10);
}

function fsrsNextStabilitySuccess(stability, difficulty, retrievability, grade) {
  const w = FSRS_WEIGHTS;
  const hardPenalty = grade === 2 ? w[15] : 1;
  const easyBonus = grade === 4 ? w[16] : 1;
  const grow = Math.exp(w[8]) * (11 - difficulty) * Math.pow(stability, -w[9])
    * (Math.exp(w[10] * (1 - retrievability)) - 1) * hardPenalty * easyBonus;
  return stability * (grow + 1);
}

function fsrsNextStabilityLapse(stability, difficulty, retrievability) {
  const w = FSRS_WEIGHTS;
  const formula = w[11] * Math.pow(difficulty, -w[12])
    * (Math.pow(stability + 1, w[13]) - 1) * Math.exp(w[14] * (1 - retrievability));
  const cap = stability / Math.exp(w[17] * w[18]);
  return Math.min(formula, cap);
}

function fsrsShortTermStability(stability, grade) {
  const w = FSRS_WEIGHTS;
  return stability * Math.exp(w[17] * (grade - 3 + w[18]));
}

/**
 * Lazy migration for pre-FSRS records (no stability yet): at retention 0.9
 * the FSRS interval equals stability, so the legacy interval is the best
 * available stability estimate; difficulty is mapped from the legacy ease
 * (1.3..3.2 -> 10..1). Mutates and returns the record.
 */
export function fsrsEnsureState(record) {
  if (!record) return record;
  if (!(record.stability > 0)) {
    record.stability = Math.max(0.1, record.interval || 0.1);
  }
  if (!(record.difficulty >= 1 && record.difficulty <= 10)) {
    const ease = record.ease || 2.5;
    record.difficulty = clampNum(11 - ((ease - 1.3) / (3.2 - 1.3)) * 10, 1, 10);
  }
  return record;
}

export class SRSEngine {
  constructor() {
    this.records = {}; // word_id -> record
    this.history = []; // session history
    this.streak = 0;
    this.lastActiveDate = null;
    this.currentDay = 1;
    this.completedDays = {}; // day_number -> { completedAt, stats }
    this.completedLessons = {}; // 'level:lesson' -> { completedAt, correct, total } (honest quiz pass only)
    this.isInitialized = false;
    this._hasLocalSettings = false;
    this._pendingSavePromise = Promise.resolve();
    this.settings = {
      dailyTimeMinutes: 15,
      wordsPerDay: 22,
      arabicFontSize: 'large', // 'medium', 'large', 'xlarge'
      audioEnabled: true,
      darkMode: false,
      transliteration: true,
      onboardingComplete: false,
      // Advanced Settings (v1.4.0)
      textSize: 'normal', // 'normal', 'large', 'xlarge' — app-wide text size
      ttsVoiceURI: '', // chosen speechSynthesis voiceURI ('' = automatic Arabic voice)
      ttsRate: 1.0, // pronunciation speed: 0.8 slow, 1.0 normal, 1.15 fast
      appIcon: 'default' // launcher icon id: 'default', 'alt1'..'alt8'
    };
    // Synchronous immediate load from LocalStorage
    this.loadFromLocalStorage();
  }

  loadFromLocalStorage() {
    try {
      const keysToTry = [
        SRS_STORAGE_KEY,
        EMERGENCY_STORAGE_KEY,
        'quran_srs_state_v3',
        'quran_srs_state_v2',
        'quran_srs_state',
        'quran_vocab_srs'
      ];
      let bestCandidate = null;
      for (const k of keysToTry) {
        const item = localStorage.getItem(k);
        if (item) {
          try {
            const parsed = JSON.parse(item);
            if (parsed && typeof parsed === 'object') {
              if (!bestCandidate) bestCandidate = item;
              const hasRecords = parsed.records && Object.keys(parsed.records).length > 0;
              const hasDays = parsed.completedDays && Object.keys(parsed.completedDays).length > 0;
              if (hasRecords || hasDays) {
                bestCandidate = item;
                break;
              }
            }
          } catch (e) {}
        }
      }
      const saved = bestCandidate;
      if (saved) {
        const parsed = JSON.parse(saved);
        this.records = parsed.records || {};
        this.history = parsed.history || [];
        this.streak = parsed.streak || 0;
        this.lastActiveDate = parsed.lastActiveDate || null;
        this.currentDay = Math.min(90, Math.max(1, parsed.currentDay || 1));
        this.completedDays = parsed.completedDays || {};
        this.completedLessons = parsed.completedLessons || {};
      }

      const settingsKeysToTry = [
        SETTINGS_STORAGE_KEY,
        'quran_settings_v3',
        'quran_settings_v2',
        'quran_settings'
      ];
      let savedSettings = null;
      for (const sk of settingsKeysToTry) {
        savedSettings = localStorage.getItem(sk);
        if (savedSettings) break;
      }
      if (savedSettings) {
        this.settings = { ...this.settings, ...JSON.parse(savedSettings) };
        this._hasLocalSettings = true;
      }
    } catch (e) {
      console.warn('[SRS] Error loading from localStorage:', e);
    }
  }

  /**
   * Complete multi-tier asynchronous storage initialization.
   * Compares LocalStorage and IndexedDB (quran_srs_state_v4 + backups),
   * loads from IndexedDB when LocalStorage is empty, merges records, and prevents any data loss.
   */
  async initStorage() {
    this.loadFromLocalStorage();

    try {
      // 1. Load IndexedDB states: primary SRS key, backup, stable snapshot, and settings
      const [primaryIdb, backup, stableSnap, idbSettings] = await Promise.all([
        offlineStorage.get(SRS_STORAGE_KEY),
        offlineStorage.get('srs_state_backup'),
        offlineStorage.get('srs_state_backup_stable'),
        offlineStorage.get(SETTINGS_STORAGE_KEY)
      ]);

      const idbCandidates = [primaryIdb, backup, stableSnap].filter(
        obj => obj && typeof obj === 'object'
      );

      const memCount = Object.keys(this.records).length;
      const localWasEmpty = memCount === 0 && Object.keys(this.completedDays).length === 0 && !this.lastActiveDate;

      // Pick the IndexedDB snapshot with the most records or newest savedAt
      let bestIdb = null;
      let bestIdbScore = -1;
      for (const cand of idbCandidates) {
        const recCount = cand.records ? Object.keys(cand.records).length : 0;
        const daysCount = cand.completedDays ? Object.keys(cand.completedDays).length : 0;
        const score = recCount * 1000 + daysCount * 10 + (cand.currentDay || 1);
        if (score > bestIdbScore) {
          bestIdbScore = score;
          bestIdb = cand;
        }
      }

      const idbCount = bestIdb && bestIdb.records ? Object.keys(bestIdb.records).length : 0;
      console.log(`[SRS Storage Init] LocalStorage records: ${memCount}, IndexedDB best records: ${idbCount}`);

      // 2. Restore settings from IndexedDB if LocalStorage was empty
      let restoredFromIdb = false;
      if (!this._hasLocalSettings) {
        const candidateSettings = (idbSettings && typeof idbSettings === 'object')
          ? idbSettings
          : (bestIdb && bestIdb.settings && typeof bestIdb.settings === 'object' ? bestIdb.settings : null);
        if (candidateSettings) {
          this.settings = { ...this.settings, ...candidateSettings };
          restoredFromIdb = true;
        }
      }

      // 3. Merge: Combine records from LocalStorage and all IndexedDB candidates, keeping the most progressed state
      const allRecords = { ...this.records };
      let idbChangedRecords = false;

      for (const cand of idbCandidates) {
        if (!cand.records || typeof cand.records !== 'object') continue;
        for (const [wid, rec] of Object.entries(cand.records)) {
          if (!allRecords[wid]) {
            allRecords[wid] = rec;
            idbChangedRecords = true;
          } else {
            const currentRec = allRecords[wid];
            const recTime = rec.last_reviewed_at || 0;
            const currTime = currentRec.last_reviewed_at || 0;
            // Last change wins. On an exact timestamp tie, only a strictly
            // higher reps count wins — a stale MASTERED copy must never
            // override a newer/equal NEW state (e.g. a word the user just
            // unticked in the library), or unticked words resurrect.
            if (recTime > currTime) {
              allRecords[wid] = rec;
              idbChangedRecords = true;
            } else if (recTime === currTime && (rec.reps || 0) > (currentRec.reps || 0)) {
              allRecords[wid] = rec;
              idbChangedRecords = true;
            }
          }
        }
      }

      if (idbChangedRecords || localWasEmpty) {
        this.records = allRecords;
        for (const cand of idbCandidates) {
          if (cand.history && Array.isArray(cand.history) && cand.history.length > this.history.length) {
            this.history = cand.history;
          }
          if ((cand.streak || 0) > this.streak) {
            this.streak = cand.streak;
          }
          if (cand.lastActiveDate && (!this.lastActiveDate || cand.lastActiveDate > this.lastActiveDate)) {
            this.lastActiveDate = cand.lastActiveDate;
          }
          if ((cand.currentDay || 1) > this.currentDay) {
            this.currentDay = Math.min(90, cand.currentDay);
          }
          if (cand.completedDays && typeof cand.completedDays === 'object') {
            this.completedDays = { ...cand.completedDays, ...this.completedDays };
          }
          if (cand.completedLessons && typeof cand.completedLessons === 'object') {
            this.completedLessons = { ...cand.completedLessons, ...this.completedLessons };
          }
        }
        restoredFromIdb = true;
      }

      const totalMerged = Object.keys(this.records).length;
      const primaryIdbCount = (primaryIdb && primaryIdb.records) ? Object.keys(primaryIdb.records).length : 0;

      if (restoredFromIdb) {
        console.log(`[SRS Storage] Restored & synced ${totalMerged} progress records from IndexedDB.`);
        await this.saveState(false, true);
      } else if (memCount > 0 && (memCount > primaryIdbCount || !primaryIdb)) {
        // LocalStorage had more or IndexedDB primary key wasn't populated yet — mirror to IndexedDB
        await this.saveState(false, true);
      } else if (!idbSettings && this._hasLocalSettings) {
        await offlineStorage.set(SETTINGS_STORAGE_KEY, this.settings);
      }
    } catch (err) {
      console.warn('[SRS Storage Init] IndexedDB sync warning:', err);
    }

    this.checkStreak();
    this.isInitialized = true;
    return true;
  }

  /**
   * Ensures any pending async IndexedDB save finishes (useful before reload).
   */
  async flushStorage() {
    try {
      await this._pendingSavePromise;
    } catch (e) {}
  }

  /**
   * Resilient storage save: saves to LocalStorage, Emergency Key, and IndexedDB (quran_srs_state_v4 + backups).
   * CRITICAL SAFETY: Never overwrites a non-empty IndexedDB backup with an empty state unless forceReset is explicitly true.
   */
  saveState(forceReset = false, silent = false) {
    const memCount = Object.keys(this.records).length;

    const stateObj = {
      records: this.records,
      history: this.history.slice(-100),
      streak: this.streak,
      lastActiveDate: this.lastActiveDate,
      currentDay: this.currentDay,
      completedDays: this.completedDays,
      completedLessons: this.completedLessons,
      settings: this.settings,
      savedAt: new Date().toISOString()
    };

    // 1. LocalStorage primary
    try {
      localStorage.setItem(SRS_STORAGE_KEY, JSON.stringify(stateObj));
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
      if (memCount > 0) {
        localStorage.setItem(EMERGENCY_STORAGE_KEY, JSON.stringify(stateObj));
      } else if (forceReset) {
        localStorage.removeItem(EMERGENCY_STORAGE_KEY);
      }
    } catch (e) {
      console.warn('[SRS] Could not save state to localStorage:', e);
    }

    // 2. IndexedDB permanent storage with empty-state protection
    const saveAsync = async () => {
      try {
        await offlineStorage.set(SETTINGS_STORAGE_KEY, this.settings);

        if (memCount === 0 && !forceReset) {
          // Prevent accidental wipeout! Check if IndexedDB already has records.
          const [existingPrimary, existingBackup] = await Promise.all([
            offlineStorage.get(SRS_STORAGE_KEY),
            offlineStorage.get('srs_state_backup')
          ]);
          const hasPrimaryRecs = existingPrimary && existingPrimary.records && Object.keys(existingPrimary.records).length > 0;
          const hasBackupRecs = existingBackup && existingBackup.records && Object.keys(existingBackup.records).length > 0;
          if (hasPrimaryRecs || hasBackupRecs) {
            if (!silent) console.warn('[SRS Safety Guard] Blocked empty state from overwriting non-empty IndexedDB backup!');
            return;
          }
        }

        // Save primary SRS key and backup in IndexedDB
        await offlineStorage.set(SRS_STORAGE_KEY, stateObj);
        await offlineStorage.set('srs_state_backup', stateObj);

        // Save stable snapshots if user has meaningful progress or explicitly resets
        if (memCount >= 5 || forceReset) {
          await offlineStorage.set('srs_state_backup_stable', stateObj);
          if (memCount >= 5) {
            const today = localDateStr();
            await offlineStorage.set(`srs_state_backup_${today}`, stateObj);
            // Prune daily snapshots: keep only the last 7 days so storage
            // does not grow forever (one full state copy per day).
            try {
              const allKeys = await offlineStorage.keys();
              const snapKeys = allKeys
                .filter(k => typeof k === 'string' && /^srs_state_backup_\d{4}-\d{2}-\d{2}$/.test(k))
                .sort();
              for (const oldKey of snapKeys.slice(0, Math.max(0, snapKeys.length - 7))) {
                await offlineStorage.delete(oldKey);
              }
            } catch (e) {}
          }
        }
      } catch (e) {
        console.warn('[SRS] IndexedDB save warning:', e);
      }
    };

    this._pendingSavePromise = saveAsync();
    return this._pendingSavePromise;
  }

  /**
   * Deep recovery scanner: scans all possible LocalStorage keys, IndexedDB backup keys, and snapshots.
   * Restores the highest-progress state found.
   */
  async restoreFromAnyBackup() {
    let candidateRecords = {};
    let candidateMeta = null;
    let maxCount = 0;

    const testCandidate = (obj, sourceName) => {
      if (!obj || !obj.records) return;
      const cnt = Object.keys(obj.records).length;
      if (cnt > maxCount) {
        maxCount = cnt;
        candidateRecords = obj.records;
        candidateMeta = obj;
        console.log(`[Backup Scanner] Found stronger candidate from ${sourceName}: ${cnt} records`);
      }
    };

    // 1. Scan LocalStorage keys
    const lsKeys = [
      SRS_STORAGE_KEY,
      EMERGENCY_STORAGE_KEY,
      'quran_srs_state_v3',
      'quran_srs_state_v2',
      'quran_srs_state',
      'quran_vocab_srs'
    ];
    for (const k of lsKeys) {
      try {
        const val = localStorage.getItem(k);
        if (val) testCandidate(JSON.parse(val), `localStorage(${k})`);
      } catch (e) {}
    }

    // 2. Scan IndexedDB keys and snapshots
    try {
      const b0 = await offlineStorage.get(SRS_STORAGE_KEY);
      testCandidate(b0, `IndexedDB(${SRS_STORAGE_KEY})`);
      const b1 = await offlineStorage.get('srs_state_backup');
      testCandidate(b1, 'IndexedDB(srs_state_backup)');
      const b2 = await offlineStorage.get('srs_state_backup_stable');
      testCandidate(b2, 'IndexedDB(srs_state_backup_stable)');

      // Scan all daily snapshots
      const allKeys = await offlineStorage.keys();
      for (const k of allKeys) {
        if (typeof k === 'string' && k.startsWith('srs_state_backup_')) {
          const snap = await offlineStorage.get(k);
          testCandidate(snap, `IndexedDB(${k})`);
        }
      }
    } catch (e) {
      console.warn('[Backup Scanner] IndexedDB scan warning:', e);
    }

    if (maxCount > 0) {
      this.records = candidateRecords;
      if (candidateMeta) {
        this.history = candidateMeta.history || this.history;
        this.streak = Math.max(this.streak, candidateMeta.streak || 1);
        this.lastActiveDate = candidateMeta.lastActiveDate || this.lastActiveDate;
        this.currentDay = Math.max(this.currentDay, candidateMeta.currentDay || 1);
        if (candidateMeta.completedDays && typeof candidateMeta.completedDays === 'object') {
          this.completedDays = { ...candidateMeta.completedDays, ...this.completedDays };
        }
        if (candidateMeta.completedLessons && typeof candidateMeta.completedLessons === 'object') {
          this.completedLessons = { ...candidateMeta.completedLessons, ...this.completedLessons };
        }
        if (candidateMeta.settings && typeof candidateMeta.settings === 'object') {
          this.settings = { ...this.settings, ...candidateMeta.settings };
        }
      }
      await this.saveState(true);
      return maxCount;
    }

    return 0;
  }

  checkStreak() {
    if (!this.lastActiveDate) {
      return;
    }
    const today = localDateStr();
    if (this.lastActiveDate === today) return;

    const last = new Date(this.lastActiveDate);
    const curr = new Date(today);
    const diffDays = Math.round((curr - last) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      this.streak = 0;
      this.saveState();
    }
  }

  recordActivity() {
    const today = localDateStr();
    if (!this.lastActiveDate) {
      this.streak = 1;
      this.lastActiveDate = today;
      this.saveState();
      return;
    }
    if (this.lastActiveDate === today) {
      return;
    }
    const last = new Date(this.lastActiveDate);
    const curr = new Date(today);
    const diffDays = Math.round((curr - last) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      this.streak += 1;
    } else {
      this.streak = 1;
    }
    this.lastActiveDate = today;
    this.saveState();
  }

  markDayCompleted(day, stats = {}) {
    const d = parseInt(day, 10);
    this.completedDays[d] = {
      completedAt: Date.now(),
      dateStr: localDateStr(),
      ...stats
    };
    this.recordActivity();
    this.saveState();
  }

  isDayCompleted(day) {
    const d = parseInt(day, 10);
    return !!this.completedDays[d];
  }

  markLessonPassed(level, lesson, result = {}) {
    this.completedLessons[lessonKey(level, lesson)] = {
      completedAt: Date.now(),
      dateStr: localDateStr(),
      correct: result.correct || 0,
      total: result.total || 0
    };
    this.recordActivity();
    this.saveState();
  }

  isLessonPassed(level, lesson) {
    return !!this.completedLessons[lessonKey(level, lesson)];
  }

  getRecord(wordId) {
    if (!this.records[wordId]) {
      this.records[wordId] = {
        word_id: wordId,
        state: MasteryState.NEW,
        reps: 0,
        interval: 0, // in days (FSRS: derived from stability)
        ease: 2.5, // legacy mirror; FSRS difficulty below is authoritative
        stability: 0, // FSRS memory stability in days (0 = not yet scheduled)
        difficulty: 0, // FSRS difficulty 1..10 (0 = not yet scheduled)
        due_at: 0,
        last_reviewed_at: 0,
        last_review_at: 0, // FSRS review timestamp (ms), mirrors last_reviewed_at
        correct_count: 0,
        wrong_count: 0,
        consecutive_correct: 0,
        ratings_history: [],
        first_seen_date: null // local date (YYYY-MM-DD) of the first-ever rating from NEW; stamps the daily new-word budget
      };
    }
    return this.records[wordId];
  }

  /**
   * Rate recall:
   * 0 = Again (আবার - ভুল হয়েছে)
   * 1 = Hard (কঠিন - অনেক কষ্টে মনে পড়েছে)
   * 2 = Good (ভালো - স্বাভাবিকভাবে মনে পড়েছে)
   * 3 = Easy (সহজ - সাথে সাথেই মনে পড়েছে)
   */
  rateWord(wordId, rating) {
    const r = this.getRecord(wordId);
    const now = Date.now();
    // App ratings 0..3 (Again/Hard/Good/Easy) map to FSRS grades 1..4.
    const grade = clampNum((parseInt(rating, 10) || 0) + 1, 1, 4);

    // Daily new-word budget (v1.5.1): the first-ever rating of a NEW word
    // is the moment the word is introduced — stamp the local date so the
    // daily mission can count today's introductions. Later ratings never
    // move the stamp, and words marked known by hand are never stamped.
    if (!r.first_seen_date && r.state === MasteryState.NEW && (r.reps || 0) === 0) {
      r.first_seen_date = localDateStr();
    }

    // --- Answer bookkeeping (semantics unchanged from the pre-FSRS engine) ---
    if (rating === 0) {
      // Again: failure — breaks the correct streak.
      r.wrong_count += 1;
      r.consecutive_correct = 0;
    } else if (rating === 1) {
      // Hard: barely remembered — NOT a wrong answer (the learner did recall
      // it), so wrong_count must not increase; consecutive_correct is left
      // unchanged: Hard neither breaks nor extends a correct streak.
    } else {
      // Good / Easy: successful recall.
      r.correct_count += 1;
      r.consecutive_correct += 1;
    }

    // --- FSRS-5 scheduling ---
    const isFirstReview = !(r.stability > 0) && !(r.interval > 0) && (r.reps || 0) === 0;
    let newStability;
    let newDifficulty;
    if (isFirstReview) {
      newStability = fsrsInitialStability(grade);
      newDifficulty = fsrsInitialDifficulty(grade);
    } else {
      fsrsEnsureState(r); // lazy migration for pre-FSRS records
      const prevStability = r.stability;
      // A migrated record may have last_reviewed_at = 0; assume it was last
      // reviewed on schedule (one interval ago) instead of "epoch ago".
      const elapsedDays = r.last_reviewed_at > 0
        ? Math.max(0, (now - r.last_reviewed_at) / (24 * 60 * 60 * 1000))
        : (r.interval || 0);
      const retrievability = fsrsRetrievability(elapsedDays, prevStability);
      newDifficulty = fsrsNextDifficulty(r.difficulty, grade);
      if (grade === 1) {
        newStability = fsrsNextStabilityLapse(prevStability, newDifficulty, retrievability);
      } else if (elapsedDays < 1) {
        // Same-day review: FSRS short-term stability rule.
        newStability = fsrsShortTermStability(prevStability, grade);
      } else {
        newStability = fsrsNextStabilitySuccess(prevStability, newDifficulty, retrievability, grade);
      }
    }
    r.stability = clampNum(newStability, 0.1, FSRS_MAX_INTERVAL * 10);
    r.difficulty = clampNum(newDifficulty, 1, 10);
    r.interval = clampNum(Math.round(fsrsIntervalDays(r.stability)), 1, FSRS_MAX_INTERVAL);

    // Legacy ease mirror (display/back-compat only).
    if (rating === 0) r.ease = Math.max(1.3, r.ease - 0.2);
    else if (rating === 1) r.ease = Math.max(1.3, r.ease - 0.15);
    else if (rating === 3) r.ease = Math.min(3.2, r.ease + 0.15);

    r.last_reviewed_at = now;
    r.last_review_at = now;
    r.reps += 1;
    r.ratings_history.push(rating);

    if (grade === 1) {
      // Preserve the app's long-standing Again behaviour: the word resurfaces
      // in 12 hours for an in-session retry. The `interval` field still holds
      // the FSRS post-lapse interval (used by state thresholds/statistics).
      r.due_at = now + 12 * 60 * 60 * 1000;
    } else {
      r.due_at = now + r.interval * 24 * 60 * 60 * 1000;
    }

    // Determine state (thresholds unchanged from the pre-FSRS engine)
    if (r.interval >= 60 && r.consecutive_correct >= 5) {
      r.state = MasteryState.MASTERED;
    } else if (r.interval >= 14 && r.consecutive_correct >= 3) {
      r.state = MasteryState.STRONG;
    } else if (r.interval >= 4 && r.consecutive_correct >= 2) {
      r.state = MasteryState.FAMILIAR;
    } else {
      r.state = MasteryState.LEARNING;
    }

    this.saveState();
    return r;
  }

  isDue(wordId) {
    const r = this.records[wordId];
    if (!r || r.state === MasteryState.NEW) return false;
    return Date.now() >= r.due_at;
  }

  getDueWords(vocabList) {
    const now = Date.now();
    return vocabList.filter(w => {
      const r = this.records[w.id];
      return r && r.state !== MasteryState.NEW && r.due_at <= now;
    });
  }

  getWeakWords(vocabList) {
    return vocabList.filter(w => {
      const r = this.records[w.id];
      if (!r || r.state === MasteryState.NEW) return false;
      // A word that has been answered correctly several times in a row again
      // has recovered — it must leave the weak list instead of staying
      // branded "weak" forever because of old mistakes.
      if ((r.consecutive_correct || 0) >= 3) return false;
      return r.wrong_count >= 2 || (r.ratings_history.slice(-3).filter(rate => rate <= 1).length >= 2);
    });
  }

  getActiveLearnedWords(vocabList) {
    return vocabList.filter(w => {
      const r = this.records[w.id];
      return r && r.state !== MasteryState.NEW;
    });
  }

  getMasteredWords(vocabList) {
    return vocabList.filter(w => {
      const r = this.records[w.id];
      return r && r.state === MasteryState.MASTERED;
    });
  }

  getStats(vocabList) {
    const total = vocabList.length || 2000;
    const counts = {
      [MasteryState.NEW]: 0,
      [MasteryState.LEARNING]: 0,
      [MasteryState.FAMILIAR]: 0,
      [MasteryState.STRONG]: 0,
      [MasteryState.MASTERED]: 0
    };

    let totalReps = 0;
    let totalCorrect = 0;
    let totalWrong = 0;

    vocabList.forEach(w => {
      const r = this.records[w.id];
      if (!r || r.state === MasteryState.NEW) {
        counts[MasteryState.NEW]++;
      } else {
        counts[r.state] = (counts[r.state] || 0) + 1;
        totalReps += r.reps || 0;
        totalCorrect += r.correct_count || 0;
        totalWrong += r.wrong_count || 0;
      }
    });

    const reviewedCount = total - counts[MasteryState.NEW];
    const accuracy = (totalCorrect + totalWrong > 0)
      ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
      : 100;

    let phaseName = 'পর্ব ১: মৌলিক ভিত্তি (Foundation)';
    let phaseFocus = 'উচ্চ-মূল্যের অব্যয়, সর্বনাম ও প্রাথমিক ক্রিয়া';
    if (this.currentDay > 60) {
      phaseName = 'পর্ব ৩: কুরআন ভাবার্থ ও পূর্ণাঙ্গ বোধগম্যতা (Comprehension)';
      phaseFocus = 'জটিল আয়াত, পূর্ণাঙ্গ প্রসঙ্গ ও দুর্বল শব্দ পুনরুদ্ধার';
    } else if (this.currentDay > 30) {
      phaseName = 'পর্ব ২: প্রাসঙ্গিক প্রয়োগ ও রূপতত্ত্ব (Context)';
      phaseFocus = 'মূলধাতুর রূপান্তর, ক্রিয়ার বাব ও বাক্যশৈলী';
    }

    return {
      total,
      counts,
      reviewedCount,
      accuracy,
      streak: this.streak,
      currentDay: this.currentDay,
      phaseName,
      phaseFocus,
      progressPct: Math.min(100, Math.round((counts[MasteryState.MASTERED] / total) * 100))
    };
  }

  /**
   * Generates Today's Mission using ONE consistent pace — settings.wordsPerDay
   * (default 22), raised to at least ceil(totalWords / 90) so that 90 days
   * always cover the FULL curriculum (2,000 words → 23/day; 90 × 22 = 1,980
   * would silently strand the last 20 words). Matches the 20 levels × 100
   * words structure. Review buckets are built ONLY from words
   * the learner actually learned (by when they were last reviewed), never by
   * slicing the vocabulary list by day index — so skipping/jumping days can
   * no longer surface never-learned words as "review". The due backlog is
   * reported in full via dueTotal (the session shows the most overdue first;
   * the rest stays due and carries over to the next sessions, not dropped).
   * v1.5.1: newWords is additionally capped by the daily new-word budget
   * (DAILY_NEW_WORD_BUDGET minus today's first_seen_date stamps); the cap
   * never touches any review bucket.
   */
  getDailyMission(vocabList) {
    const timeMin = this.settings.dailyTimeMinutes || 15;
    const currentDay = this.currentDay;
    const wordsPerDay = Math.max(1, parseInt(this.settings.wordsPerDay, 10) || 22);
    const newWordsQuota = Math.max(wordsPerDay, Math.ceil(vocabList.length / 90));

    // Slice for current day (newWordsQuota words per day, in curriculum
    // order — stride and quota must be the same number or pools overlap
    // and the tail of the curriculum is never reached)
    const startIndex = (currentDay - 1) * newWordsQuota;
    const dayPool = vocabList.slice(startIndex, startIndex + newWordsQuota);

    // Pick unlearned new words from the pool first; fallback to any NEW words
    let newWords = dayPool.filter(w => !this.records[w.id] || this.records[w.id].state === MasteryState.NEW);
    if (newWords.length < newWordsQuota) {
      const remainingNew = vocabList.filter(w => (!this.records[w.id] || this.records[w.id].state === MasteryState.NEW) && !newWords.some(x => x.id === w.id));
      newWords = newWords.concat(remainingNew.slice(0, newWordsQuota - newWords.length));
    }
    newWords = newWords.slice(0, newWordsQuota);

    // Daily new-word budget (v1.5.1): the daily session adds at most
    // DAILY_NEW_WORD_BUDGET brand-new words per calendar day, minus the
    // words already introduced today (in ANY flow — rateWord stamps
    // first_seen_date on a word's first-ever rating). Only the new-word
    // list is capped; every review bucket below is computed exactly as
    // before, so reviews are never reduced by this budget.
    const newWordsIntroducedToday = countNewWordsIntroducedOn(this.records, localDateStr());
    const newWordsRemainingToday = Math.max(0, DAILY_NEW_WORD_BUDGET - newWordsIntroducedToday);
    newWords = newWords.slice(0, newWordsRemainingToday);
    const newIds = new Set(newWords.map(w => w.id));

    // Review buckets: only words actually learned, grouped by how long ago
    // they were last reviewed (same idea as the Memorize Drill buckets).
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const learnedWords = vocabList.filter(w => {
      const r = this.records[w.id];
      return r && r.state !== MasteryState.NEW && r.last_reviewed_at > 0 && !newIds.has(w.id);
    });
    const reviewedAgo = (w, minDays, maxDays) => {
      const diffDays = (now - this.records[w.id].last_reviewed_at) / oneDayMs;
      return diffDays >= minDays && diffDays <= maxDays;
    };
    const yesterdayWords = learnedWords.filter(w => reviewedAgo(w, 0.5, 2.5)).slice(0, wordsPerDay);
    const day7AgoWords = learnedWords.filter(w => reviewedAgo(w, 4, 12)).slice(0, wordsPerDay);
    const day30AgoWords = learnedWords.filter(w => reviewedAgo(w, 18, 45)).slice(0, wordsPerDay);

    // Due pool: most overdue first. dueWords is capped for one session, but
    // dueTotal reports the real backlog and unshown words remain due.
    const weak = this.getWeakWords(vocabList);
    const due = this.getDueWords(vocabList)
      .sort((a, b) => (this.records[a.id].due_at || 0) - (this.records[b.id].due_at || 0));
    const overallPool = Array.from(new Set([...weak, ...due])).filter(w => !newIds.has(w.id));

    let phase = 'পর্ব ১: মৌলিক ভিত্তি (Foundation)';
    let lessonWhy = 'কুরআনের সর্বাধিক ব্যবহৃত মৌলিক অব্যয়, ক্রিয়া ও সর্বনাম যা প্রতিটি পাতায় একাধিকবার আসে।';
    if (this.currentDay > 60) {
      phase = 'পর্ব ৩: কুরআন ভাবার্থ (Comprehension)';
      lessonWhy = 'পূর্ববর্তী ৯০ দিনের শব্দসমূহ আয়াতে প্রয়োগ ও সামগ্রিক ভাবার্থ অনুধাবন।';
    } else if (this.currentDay > 30) {
      phase = 'পর্ব ২: প্রাসঙ্গিক প্রয়োগ (Context)';
      lessonWhy = 'শব্দের মূলধাতু (Roots) ও ব্যাকরণিক প্যাটার্ন চিনে সহজে অর্থ উদ্ধার করা।';
    }

    return {
      day: this.currentDay,
      phase,
      lessonWhy,
      newWords,
      newWordsBudget: DAILY_NEW_WORD_BUDGET,
      newWordsIntroducedToday,
      newWordsRemainingToday,
      newWordsDoneToday: newWordsRemainingToday <= 0,
      yesterdayWords,
      day7AgoWords,
      day30AgoWords,
      overallWords: overallPool.slice(0, 8),
      dueWords: due.slice(0, 18),
      dueTotal: due.length,
      weakWords: weak.slice(0, 8),
      quranPracticeCount: 5,
      estimatedMinutes: timeMin
    };
  }

  advanceDay() {
    if (this.currentDay < 90) {
      this.currentDay += 1;
      this.saveState();
    }
    return this.currentDay;
  }

  jumpToDay(dayNumber) {
    this.currentDay = Math.min(90, Math.max(1, parseInt(dayNumber, 10) || 1));
    this.saveState();
    return this.currentDay;
  }

  toggleWordLearned(wordId, targetState = null) {
    const r = this.getRecord(wordId);
    const now = Date.now();

    // EVERY state change must stamp last_reviewed_at — including unticking.
    // Without this, the storage merge (which compares last_reviewed_at) sees
    // a tie after an untick and could restore the old MASTERED copy.
    r.last_reviewed_at = now;
    r.last_review_at = now;

    if (targetState) {
      r.state = targetState;
    } else {
      // Toggle logic: if already MASTERED or STRONG, revert to NEW
      if (r.state === MasteryState.MASTERED || r.state === MasteryState.STRONG) {
        r.state = MasteryState.NEW;
        r.consecutive_correct = 0;
        r.interval = 0;
        r.stability = 0; // FSRS: unscheduled again
        r.difficulty = 0;
        r.due_at = 0;
      } else {
        // Mark as MASTERED directly from library tracker
        r.state = MasteryState.MASTERED;
        r.interval = 60;
        r.stability = 60; // FSRS: known-word stability matches the 60d interval
        r.difficulty = 5;
        r.consecutive_correct = Math.max(3, (r.consecutive_correct || 0) + 1);
        r.correct_count = (r.correct_count || 0) + 1;
        r.last_reviewed_at = now;
        r.last_review_at = now;
        r.due_at = now + 60 * 24 * 60 * 60 * 1000;
      }
    }

    this.saveState();
    return r;
  }

  /**
   * Is this word still untouched (no record, or state NEW)?
   * Reads this.records directly so it never creates a record as a side effect.
   */
  isWordNew(wordId) {
    const r = this.records[wordId];
    return !r || r.state === MasteryState.NEW;
  }

  /**
   * Mark ONE word as placement-known (used by the Placement Test).
   * Placement evidence is weaker than real reviews, so the word is only
   * FAMILIAR (পরিচিত), never MASTERED, and its first review comes in
   * 7 days — not 60 — so a wrongly-assumed word surfaces quickly; failing
   * that review drops it to LEARNING and normal teaching takes over.
   * A record earned through real reviews is never touched. The one
   * exception is an old-style placement/library mark (MASTERED, 60-day
   * interval, zero real reps): re-taking placement converts it to the
   * new familiar/7-day shape. Does NOT save by itself; callers marking
   * many words should use markWordsKnown(). Returns true only if this
   * call newly marked or converted the word.
   */
  markWordKnown(wordId) {
    const existing = this.records[wordId];
    const isNew = !existing || existing.state === MasteryState.NEW;
    const isOldPlacementMark = !!existing
      && existing.state === MasteryState.MASTERED
      && (existing.reps || 0) === 0
      && (existing.interval || 0) >= 60;
    if (!isNew && !isOldPlacementMark) return false;
    const r = this.getRecord(wordId);
    const now = Date.now();
    r.state = MasteryState.FAMILIAR;
    r.interval = PLACEMENT_FIRST_REVIEW_DAYS;
    r.stability = PLACEMENT_FIRST_REVIEW_DAYS;
    r.difficulty = 5;
    r.consecutive_correct = Math.max(2, r.consecutive_correct || 0);
    if (isNew) r.correct_count = (r.correct_count || 0) + 1;
    r.placement_familiar = true;
    r.last_reviewed_at = now;
    r.last_review_at = now;
    r.due_at = now + PLACEMENT_FIRST_REVIEW_DAYS * 24 * 60 * 60 * 1000;
    return true;
  }

  /** Mark many words as known with a single save. Returns the newly-marked count. */
  markWordsKnown(wordIds) {
    let marked = 0;
    (wordIds || []).forEach(id => { if (this.markWordKnown(id)) marked += 1; });
    if (marked > 0) this.saveState();
    return marked;
  }

  /**
   * Generates a focused Memorize Drill deck strictly organized by retention buckets:
   * 1. শুরুতে নতুন শব্দ (New words)
   * 2. আগের দিন প্র্যাকটিস করা শব্দ (Yesterday's words ~ 1 day ago)
   * 3. ৭ দিন আগের প্র্যাকটিস করা শব্দ (7 days ago words ~ 5-9 days ago)
   * 4. ৩০ দিন আগের শব্দ (30 days ago words ~ 20-40 days ago)
   * 5. সর্বশেষ অনেকদিন আগে প্র্যাকটিস হওয়া শব্দ থেকে রেন্ডমলি (Randomly from oldest reviewed words)
   */
  getMemorizeDeck(vocabList) {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const deck = [];

    // Bucket 1: New words (শুরুতে নতুন শব্দ) - 5 words
    const unlearnedWords = vocabList.filter(w => {
      const r = this.records[w.id];
      return !r || r.state === MasteryState.NEW;
    });
    // Pick from current day/level area first (same pace as the daily mission)
    const wordsPerDay = Math.max(1, parseInt(this.settings.wordsPerDay, 10) || 22);
    const startIndex = (this.currentDay - 1) * wordsPerDay;
    const dayPool = vocabList.slice(startIndex, startIndex + wordsPerDay);
    let newWords = dayPool.filter(w => !this.records[w.id] || this.records[w.id].state === MasteryState.NEW);
    if (newWords.length < 5) {
      newWords = newWords.concat(unlearnedWords.filter(w => !newWords.some(x => x.id === w.id)).slice(0, 5 - newWords.length));
    }
    newWords.slice(0, 5).forEach(w => {
      deck.push({ word: w, bucket: 'new', bucketLabel: '✨ ১. নতুন শব্দ' });
    });

    // All reviewed words
    const reviewedWords = vocabList.filter(w => {
      const r = this.records[w.id];
      return r && r.last_reviewed_at > 0;
    });

    // Bucket 2: Yesterday's words (~1 day ago: 12h to 48h) - 4 words
    const yesterdayWords = reviewedWords.filter(w => {
      const diffDays = (now - this.records[w.id].last_reviewed_at) / oneDayMs;
      return diffDays >= 0.5 && diffDays <= 2.5;
    });
    yesterdayWords.slice(0, 4).forEach(w => {
      deck.push({ word: w, bucket: '1day', bucketLabel: '📅 ২. আগের দিনের শব্দ (Yesterday)' });
    });

    // Bucket 3: 7 days ago words (~5 to 10 days ago) - 4 words
    const sevenDayWords = reviewedWords.filter(w => {
      const diffDays = (now - this.records[w.id].last_reviewed_at) / oneDayMs;
      return diffDays >= 4 && diffDays <= 12;
    });
    sevenDayWords.slice(0, 4).forEach(w => {
      deck.push({ word: w, bucket: '7days', bucketLabel: '📆 ৩. ৭ দিন আগের শব্দ (7 Days Ago)' });
    });

    // Bucket 4: 30 days ago words (~20 to 45 days ago) - 3 words
    const thirtyDayWords = reviewedWords.filter(w => {
      const diffDays = (now - this.records[w.id].last_reviewed_at) / oneDayMs;
      return diffDays >= 18 && diffDays <= 45;
    });
    thirtyDayWords.slice(0, 3).forEach(w => {
      deck.push({ word: w, bucket: '30days', bucketLabel: '🗓️ ৪. ৩০ দিন আগের শব্দ (30 Days Ago)' });
    });

    // Bucket 5: Oldest reviewed words (সর্বশেষ অনেকদিন আগে প্র্যাকটিস হওয়া শব্দ থেকে রেন্ডমলি) - 4 words
    const candidateOldest = reviewedWords.filter(w => !deck.some(d => d.word.id === w.id));
    candidateOldest.sort((a, b) => {
      return (this.records[a.id]?.last_reviewed_at || 0) - (this.records[b.id]?.last_reviewed_at || 0);
    });
    // Shuffle the top 20 oldest to select 4 randomly
    const topOldestPool = candidateOldest.slice(0, 20);
    const randomizedOldest = topOldestPool.sort(() => Math.random() - 0.5).slice(0, 4);
    randomizedOldest.forEach(w => {
      deck.push({ word: w, bucket: 'oldest', bucketLabel: '⏳ ৫. অনেকদিন আগের শব্দ (Random Old)' });
    });

    // If total deck has fewer than 15 words (e.g. beginner user), intelligently fill with more new words or earlier words
    if (deck.length < 15) {
      const fallbackPool = unlearnedWords.filter(w => !deck.some(d => d.word.id === w.id));
      fallbackPool.slice(0, 15 - deck.length).forEach(w => {
        deck.push({ word: w, bucket: 'new', bucketLabel: '✨ ১. নতুন শব্দ' });
      });
    }

    return deck;
  }

  exportData() {
    return JSON.stringify({
      version: 5,
      records: this.records,
      history: this.history,
      streak: this.streak,
      lastActiveDate: this.lastActiveDate,
      currentDay: this.currentDay,
      completedDays: this.completedDays,
      completedLessons: this.completedLessons,
      settings: this.settings,
      exportedAt: new Date().toISOString()
    }, null, 2);
  }

  importData(jsonString, validWordIds = null) {
    try {
      const data = JSON.parse(jsonString);
      // Validate before touching current progress: a foreign, corrupt, or
      // empty backup must never wipe what the learner already has.
      if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
      if (data.version !== undefined) {
        const v = parseInt(data.version, 10);
        if (!Number.isFinite(v) || v < 1 || v > 5) return false;
      }
      if (!data.records || typeof data.records !== 'object' || Array.isArray(data.records)) return false;
      const recordIds = Object.keys(data.records);
      if (recordIds.length === 0) return false; // empty backup must not erase progress
      if (validWordIds) {
        const knownCount = recordIds.filter(id => validWordIds.has(id)).length;
        if (knownCount === 0) return false; // none of the IDs belong to this app
      }
      this.records = data.records;
      if (data.history && Array.isArray(data.history)) this.history = data.history;
      if (data.streak !== undefined) this.streak = data.streak;
      if (data.lastActiveDate) this.lastActiveDate = data.lastActiveDate;
      if (data.currentDay !== undefined) this.currentDay = Math.min(90, Math.max(1, data.currentDay));
      if (data.completedDays && typeof data.completedDays === 'object') {
        this.completedDays = { ...this.completedDays, ...data.completedDays };
      }
      if (data.completedLessons && typeof data.completedLessons === 'object') {
        this.completedLessons = { ...this.completedLessons, ...data.completedLessons };
      }
      if (data.settings) this.settings = { ...this.settings, ...data.settings };
      this.saveState();
      return true;
    } catch (e) {
      console.error('Import failed:', e);
      return false;
    }
  }

  resetAll() {
    this.records = {};
    this.history = [];
    this.streak = 1;
    this.currentDay = 1;
    this.completedDays = {};
    this.completedLessons = {};
    this.lastActiveDate = localDateStr();
    this.saveState(true);
  }
}
