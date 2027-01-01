import { SRSEngine, MasteryState, samplePlacementWords, scorePlacementLevel, getLessonsForLevel, getLessonProgress, evaluateLessonResult, selectCumulativeReviewWords, confusableWordIds, getBengaliExplanation, pickDistractorWords, pickEasyDistractorWords, getQuizDifficulty, orderPracticeWords, FREE_PRACTICE_SESSION_SIZE } from './srs.js';
import { offlineStorage } from './storage.js';
import { getGeminiApiKey, saveGeminiApiKey, getGroqApiKey, saveGroqApiKey, fetchTutorExplanationChain } from './tutor.js';

// App version label shown in Settings → Advanced Settings (keep in sync with
// android/app/build.gradle versionName).
export const APP_VERSION = '1.5.2';

// Premium gate for the Advanced Settings features (app-icon changer, text
// size, TTS voice & speed, theme). These features are FREE and fully unlocked
// right now. At Play Store release time the owner plans to move them into the
// paid premium version — when that day comes, set this ONE constant to true
// and the whole Advanced Settings section will lock behind the future premium
// unlock (no payment flow exists yet).
// প্রিমিয়াম গেট: এখন false মানেই সব অ্যাডভান্স ফিচার ফ্রি ও খোলা। Play Store-এ
// প্রিমিয়াম সংস্করণ চালুর সময় শুধু এই মানটি true করে দিলেই অ্যাডভান্স
// সেটিংস বিভাগটি লক হয়ে যাবে।
export const PREMIUM_FEATURES_LOCKED = false;

// Launcher icon choices for the Advanced Settings icon picker. 'default' is
// the original icon; alt1..alt32 map to the .IconAlt1..32 activity-aliases in
// AndroidManifest.xml. Alternate icons ship as base64 TEXT files (each .b64
// file holds a 192x192 PNG) so the project stays text-only: the picker
// fetches icons/icon-altN.b64 and shows it via a data: URL, while the
// Android build decodes android/app/icon-src/altN.b64 into the real
// launcher-icon resources (see decodeLauncherIcons in android/app/build.gradle).
export const APP_ICON_CHOICES = [
  { id: 'default', nameBn: 'ডিফল্ট', preview: 'icon.svg' },
  { id: 'alt1', nameBn: 'সবুজ-সোনালি', previewB64: 'icons/icon-alt1.b64' },
  { id: 'alt2', nameBn: 'নেভি আধুনিক', previewB64: 'icons/icon-alt2.b64' },
  { id: 'alt3', nameBn: 'অর্ধচন্দ্র', previewB64: 'icons/icon-alt3.b64' },
  { id: 'alt4', nameBn: 'জ্যামিতিক তারা', previewB64: 'icons/icon-alt4.b64' },
  { id: 'alt5', nameBn: 'নামসহ সবুজ', previewB64: 'icons/icon-alt5.b64' },
  { id: 'alt6', nameBn: 'নামসহ নেভি', previewB64: 'icons/icon-alt6.b64' },
  { id: 'alt7', nameBn: 'ইকরা ক্যালিগ্রাফি', previewB64: 'icons/icon-alt7.b64' },
  { id: 'alt8', nameBn: 'Q মনোগ্রাম', previewB64: 'icons/icon-alt8.b64' },
  { id: 'alt9', nameBn: 'ক্যালিগ্রাফি নামসহ', previewB64: 'icons/icon-alt9.b64' },
  { id: 'alt10', nameBn: 'গম্বুজ নামসহ', previewB64: 'icons/icon-alt10.b64' },
  { id: 'alt11', nameBn: 'সোনালি ক্বাফ', previewB64: 'icons/icon-alt11.b64' },
  { id: 'alt12', nameBn: 'ত্রিমাত্রিক বই', previewB64: 'icons/icon-alt12.b64' },
  { id: 'alt13', nameBn: 'ক্যালিগ্রাফি বই', previewB64: 'icons/icon-alt13.b64' },
  { id: 'alt14', nameBn: 'পালক-কলম বই', previewB64: 'icons/icon-alt14.b64' },
  { id: 'alt15', nameBn: 'ফ্ল্যাশকার্ড', previewB64: 'icons/icon-alt15.b64' },
  { id: 'alt16', nameBn: 'রিভিশন তীর', previewB64: 'icons/icon-alt16.b64' },
  { id: 'alt17', nameBn: 'Q বই', previewB64: 'icons/icon-alt17.b64' },
  { id: 'alt18', nameBn: 'চারা ও চাঁদ', previewB64: 'icons/icon-alt18.b64' },
  { id: 'alt19', nameBn: 'আলোকিত বই', previewB64: 'icons/icon-alt19.b64' },
  { id: 'alt20', nameBn: 'সোনালি মেডেলিয়ন', previewB64: 'icons/icon-alt20.b64' },
  { id: 'alt21', nameBn: 'জ্যামিতিক ফুল', previewB64: 'icons/icon-alt21.b64' },
  { id: 'alt22', nameBn: 'Q ও চারাগাছ', previewB64: 'icons/icon-alt22.b64' },
  { id: 'alt23', nameBn: 'আলো ছড়ানো বই', previewB64: 'icons/icon-alt23.b64' },
  { id: 'alt24', nameBn: 'কালোতে Q বই', previewB64: 'icons/icon-alt24.b64' },
  { id: 'alt25', nameBn: 'ঝলমলে সোনালি বই', previewB64: 'icons/icon-alt25.b64' },
  { id: 'alt26', nameBn: 'সবুজ মেডেলিয়ন', previewB64: 'icons/icon-alt26.b64' },
  { id: 'alt27', nameBn: 'রেহালে চাঁদ', previewB64: 'icons/icon-alt27.b64' },
  { id: 'alt28', nameBn: 'সোনালি ফুল নকশা', previewB64: 'icons/icon-alt28.b64' },
  { id: 'alt29', nameBn: 'উজ্জ্বল বই', previewB64: 'icons/icon-alt29.b64' },
  { id: 'alt30', nameBn: 'Q চারা (নতুন)', previewB64: 'icons/icon-alt30.b64' },
  { id: 'alt31', nameBn: 'Q লোগো কালো', previewB64: 'icons/icon-alt31.b64' },
  { id: 'alt32', nameBn: 'বুকমার্ক বই', previewB64: 'icons/icon-alt32.b64' }
];

// Cache of decoded icon-preview data URLs, keyed by the .b64 file URL, so
// re-opening Settings never re-fetches or re-decodes a preview.
const APP_ICON_PREVIEW_CACHE = new Map();

export const VOCAB_CATEGORIES = [
  { id: 'all', nameBn: 'সকল বিষয় / ক্যাটাগরি', sub: '১০০% সমগ্র কুরআনিক শব্দকোষ (২০০০ শব্দ)', icon: '🏷️', count: 2000 },
  { id: 'Grammar / function words', nameBn: 'অব্যয় ও সর্বনাম', sub: 'কুরআনের মূল কাঠামো শব্দ', icon: '🧩', count: 101 },
  { id: 'Actions', nameBn: 'ক্রিয়া ও কর্ম (Verbs)', sub: 'কুরআনে ব্যবহৃত সকল মৌলিক ফেল বা ক্রিয়া', icon: '⚡', count: 379 },
  { id: 'People', nameBn: 'মানুষ ও সৃষ্টি', sub: 'মানবজাতি, প্রকৃতি ও সৃষ্টিজগতের নাম', icon: '👥', count: 1041 },
  { id: 'Morality', nameBn: 'চরিত্র ও নৈতিকতা', sub: 'সদাচরণ, ইনসাফ, ধৈর্য ও আত্মশুদ্ধি', icon: '💎', count: 192 },
  { id: 'Allah / Divine Attributes', nameBn: 'আল্লাহ ও তাঁর সিফাত', sub: 'রব্ব, আসমাউল হুসনা ও কুদরত', icon: '🕌', count: 32 },
  { id: 'Guidance', nameBn: 'হেদায়েত ও পথনির্দেশ', sub: 'কিতাব, নুর, সত্য ও সঠিক পথ', icon: '🧭', count: 27 },
  { id: 'Hell', nameBn: 'জাহান্নাম ও শাস্তি', sub: 'আজাব, জাহান্নাম ও সতর্কবাণী', icon: '🔥', count: 22 },
  { id: 'Faith', nameBn: 'ঈমান ও বিশ্বাস', sub: 'তাওহীদ, তাকওয়া ও আনুগত্য', icon: '🤍', count: 17 },
  { id: 'Prophets', nameBn: 'নবী-রাসূল ও বাণী', sub: 'আম্বিয়া কিরাম ও তাঁদের রিসালাত', icon: '📜', count: 16 },
  { id: 'Paradise', nameBn: 'জান্নাত ও নিয়ামত', sub: 'জান্নাত, শান্তি ও জান্নাতী জীবন', icon: '🌿', count: 14 },
  { id: 'Disbelief', nameBn: 'কুফর ও অস্বীকৃতি', sub: 'শিরক, নিফাক ও অবাধ্যতা', icon: '⚠️', count: 13 },
  { id: 'Judgment', nameBn: 'আখিরাত ও বিচার দিবস', sub: 'কেয়ামত, পুনরুত্থান ও হিসাব', icon: '⚖️', count: 12 },
  { id: 'Numbers / quantities', nameBn: 'সংখ্যা ও পরিমাপ', sub: 'গণনা, সংখ্যা ও পরিমাপবাচক শব্দ', icon: '🔢', count: 12 },
  { id: 'Worship', nameBn: 'ইবাদত ও সালাত', sub: 'নামাজ, তাসবীহ ও আত্মনিবেদন', icon: '🤲', count: 7 }
];

export const VOCAB_LEVELS = [
  { id: 'all', nameBn: 'সকল লেভেল (১-২০)', sub: 'সমগ্র ২০টি লেভেলের ২,০০০ শব্দ', icon: '🏆', range: '১ - ২০০০' },
  { id: '1', nameBn: 'লেভেল ১', sub: 'পর্ব ১: প্রাথমিক ভিত্তি', icon: '🌱', range: 'শব্দ ১ - ১০০' },
  { id: '2', nameBn: 'লেভেল ২', sub: 'পর্ব ১: প্রাথমিক ভিত্তি', icon: '🌱', range: 'শব্দ ১০১ - ২০০' },
  { id: '3', nameBn: 'লেভেল ৩', sub: 'পর্ব ১: প্রাথমিক ভিত্তি', icon: '🌱', range: 'শব্দ ২০১ - ৩০০' },
  { id: '4', nameBn: 'লেভেল ৪', sub: 'পর্ব ১: প্রাথমিক ভিত্তি', icon: '🌱', range: 'শব্দ ৩০১ - ৪০০' },
  { id: '5', nameBn: 'লেভেল ৫', sub: 'পর্ব ২: শব্দভাণ্ডার বিকাশ', icon: '🌿', range: 'শব্দ ৪০১ - ৫০০' },
  { id: '6', nameBn: 'লেভেল ৬', sub: 'পর্ব ২: শব্দভাণ্ডার বিকাশ', icon: '🌿', range: 'শব্দ ৫০১ - ৬০০' },
  { id: '7', nameBn: 'লেভেল ৭', sub: 'পর্ব ২: শব্দভাণ্ডার বিকাশ', icon: '🌿', range: 'শব্দ ৬০১ - ৭০০' },
  { id: '8', nameBn: 'লেভেল ৮', sub: 'পর্ব ২: শব্দভাণ্ডার বিকাশ', icon: '🌿', range: 'শব্দ ৭০১ - ৮০০' },
  { id: '9', nameBn: 'লেভেল ৯', sub: 'পর্ব ৩: মধ্যম সাবলীলতা', icon: '⚡', range: 'শব্দ ৮০১ - ৯০০' },
  { id: '10', nameBn: 'লেভেল ১০', sub: 'পর্ব ৩: মধ্যম সাবলীলতা', icon: '⚡', range: 'শব্দ ৯০১ - ১০০০' },
  { id: '11', nameBn: 'লেভেল ১১', sub: 'পর্ব ৩: মধ্যম সাবলীলতা', icon: '⚡', range: 'শব্দ ১০০১ - ১১০০' },
  { id: '12', nameBn: 'লেভেল ১২', sub: 'পর্ব ৩: মধ্যম সাবলীলতা', icon: '⚡', range: 'শব্দ ১১০১ - ১২০০' },
  { id: '13', nameBn: 'লেভেল ১৩', sub: 'পর্ব ৪: অগ্রসর কুরআনিক অর্থ', icon: '📖', range: 'শব্দ ১২০১ - ১৩০০' },
  { id: '14', nameBn: 'লেভেল ১৪', sub: 'পর্ব ৪: অগ্রসর কুরআনিক অর্থ', icon: '📖', range: 'শব্দ ১৩০১ - ১৪০০' },
  { id: '15', nameBn: 'লেভেল ১৫', sub: 'পর্ব ৪: অগ্রসর কুরআনিক অর্থ', icon: '📖', range: 'শব্দ ১৪০১ - ১৫০০' },
  { id: '16', nameBn: 'লেভেল ১৬', sub: 'পর্ব ৪: অগ্রসর কুরআনিক অর্থ', icon: '📖', range: 'শব্দ ১৫০১ - ১৬০০' },
  { id: '17', nameBn: 'লেভেল ১৭', sub: 'পর্ব ৫: সর্বোচ্চ শব্দ দক্ষতা', icon: '👑', range: 'শব্দ ১৬০১ - ১৭০০' },
  { id: '18', nameBn: 'লেভেল ১৮', sub: 'পর্ব ৫: সর্বোচ্চ শব্দ দক্ষতা', icon: '👑', range: 'শব্দ ১৭০১ - ১৮০০' },
  { id: '19', nameBn: 'লেভেল ১৯', sub: 'পর্ব ৫: সর্বোচ্চ শব্দ দক্ষতা', icon: '👑', range: 'শব্দ ১৮০১ - ১৯০০' },
  { id: '20', nameBn: 'লেভেল ২০', sub: 'পর্ব ৫: সম্পূর্ণ কুরআন সমাপ্তি', icon: '✨', range: 'শব্দ ১৯০১ - ২০০০' }
];

class QuranApp {
  constructor() {
    this.srs = new SRSEngine();
    this.vocab = [];
    this.quranVerses = {};
    this.wordFrequency = null; // word id -> full-Quran occurrence count (data/word-frequency.json)
    this._buildState = null; // letter-tile "build the word" practice state
    this.curriculum = null;
    this.grammar = null;
    this.vocabMap = new Map(); // id -> item
    this.lemmaMap = new Map(); // clean lemma -> item
    this.rootMap = new Map();  // root -> array of items

    // UI state
    this.currentScreen = 'home';
    this.progressSubTab = 'stats';
    this.reviewFilter = 'due';
    this.currentReviewIndex = 0;
    this.reviewDeck = [];
    this.vocabFilterCat = 'all';
    this.vocabFilterSearch = '';
    this.vocabPage = 1;
    this.vocabPageSize = 30;
    this.activeWordId = null;

    // Vocab Screen state
    this.vocabStatusFilter = 'all'; // 'all', 'learned', 'unlearned'
    this.vscreenPage = 1;
    this.vscreenPageSize = 100; // 100 words per level

    // Memorize Drill state
    this.memorizeQueue = [];
    this.memorizeIndex = 0;
    this.isMemorizeRevealed = false;
    this.memorizeStats = { remembered: 0, repeat: 0 };

    // Placement Test state (null when no test is running)
    this.placement = null;
    this._placementTimer = null;

    // Guided Daily Session state
    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };
    this.sessionType = 'daily_mission'; // 'daily_mission', 'review', 'flashcard', 'practice', 'single_word', 'skip_exam', 'lesson', 'free_practice'
    // Free Practice (পুরনো শব্দের প্র্যাকটিস, v1.5.0): while _freePractice is
    // true, answer handlers must NOT call srs.rateWord or re-queue retries —
    // practice is pure rehearsal and never touches FSRS scheduling. Missed
    // words are collected in _practiceMissed for the session-end recap.
    this._freePractice = false;
    this._practiceMissed = new Map(); // wordId -> word (free practice only)
    this._lessonContext = null; // { level, lesson } while a lesson session runs
    this.isSessionCardRevealed = false;
    this.isSkipExam = false;
    this._sessionAutoAdvanceTimer = null;

    // Word Inspector & AI Tutor state
    this.currentSelectedToken = null;
    this.quranWords = null;
    this.quranWordsDict = {};
    this.activeTutorContext = null;

    // Mobile navigation & hardware back button handling
    this.screenHistory = ['home'];
    this._isClosingModalFromUI = false;
    this._lastExitPromptTime = 0;
    this._exitToast = null;
    this._exitToastTimeout = null;
    this._confirmAcceptCb = null;
    this._confirmCancelCb = null;
    this._verseAudioCounter = 0;
    this._shownNoArabicVoiceHint = false;

    this.init();
  }

  async fetchJsonData(candidates, idbKey = null, validator = null) {
    const candidateList = Array.isArray(candidates) ? candidates : [candidates];
    const cacheKey = idbKey || ('data_cache_' + candidateList[0].split('/').pop());
    let lastError = null;

    // 1. Try network / Service Worker cache first
    for (const path of candidateList) {
      const cleanPath = path.replace(/^\/+/, '');
      const urlsToTry = [
        path,
        `./${cleanPath}`,
        `/${cleanPath}`,
        `/quran-vocab/${cleanPath}`
      ];
      const uniqueUrls = [...new Set(urlsToTry)];

      for (const url of uniqueUrls) {
        try {
          const res = await fetch(url, {
            headers: { 'Accept': 'application/json' }
          });
          if (!res.ok) continue;
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('text/html')) continue;
          const text = await res.text();
          const trimmed = text.trim();
          if (trimmed.startsWith('<')) continue;
          const parsed = JSON.parse(trimmed);

          // Validate payload schema before accepting
          if (typeof validator === 'function') {
            const isValid = validator(parsed);
            if (!isValid) {
              console.warn(`[Data Validator] Candidate ${url} rejected by schema validator.`);
              continue;
            }
          }

          // Persist in IndexedDB permanently for 100% offline access
          if (cacheKey === 'data_cache_vocabulary.json' && Array.isArray(parsed) && parsed.length < 500) {
            // Protect full 2000-word cache from being overwritten by 100-word fallback
            offlineStorage.get(cacheKey).then(existing => {
              if (!existing || (Array.isArray(existing) && existing.length < parsed.length)) {
                offlineStorage.set(cacheKey, parsed).catch(() => {});
              }
            }).catch(() => {});
          } else {
            offlineStorage.set(cacheKey, parsed).catch(() => {});
          }
          return parsed;
        } catch (e) {
          lastError = e;
        }
      }
    }

    // 2. If network/SW fetch failed, try offline IndexedDB fallback!
    try {
      const cached = await offlineStorage.get(cacheKey);
      if (cached) {
        if (typeof validator === 'function') {
          if (validator(cached)) {
            console.log(`[Storage] Loaded verified ${cacheKey} from persistent IndexedDB.`);
            return cached;
          } else {
            console.warn(`[Storage] Cached ${cacheKey} in IndexedDB failed validation.`);
          }
        } else if (Array.isArray(cached) ? cached.length > 0 : Object.keys(cached).length > 0) {
          console.log(`[Storage] Loaded ${cacheKey} from persistent IndexedDB.`);
          return cached;
        }
      }
    } catch (e) {
      console.warn(`[Storage] IndexedDB fallback failed for ${cacheKey}:`, e);
    }

    throw lastError || new Error(`Failed to load valid JSON data for: ${candidateList.join(', ')}`);
  }

  cleanArabic(str, normalizeLetters = true, daggerAsAlif = false) {
    if (!str) return '';
    let s = str;
    if (daggerAsAlif) {
      s = s.replace(/[وى]\u0670/g, 'ا').replace(/\u0670/g, 'ا');
    }
    s = s
      .replace(/\s+/g, '')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0610-\u061A\u08D4-\u08E1\u08E3-\u08FF\u0640]/g, '')
      .trim();
    if (normalizeLetters) {
      s = s
        .replace(/[إأآٱءؤئ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/ي+/g, 'ي');
    }
    return s;
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  displayTransliteration(word) {
    if (!word) return '';
    return word.pronunciation_bn
      ? `${word.pronunciation_bn} (${word.transliteration})`
      : (word.transliteration || '');
  }

  showToast(message, type = 'success', duration = 3200) {
    const stack = document.getElementById('app-toast-stack');
    if (!stack) return;
    const toast = document.createElement('div');
    toast.className = `app-toast ${type === 'error' ? 'toast-error' : ''}`;
    const icon = type === 'error' ? '⚠️' : '✓';
    toast.innerHTML = `<span style="font-size:15px; flex-shrink:0;">${icon}</span><span>${this.escapeHtml(message)}</span>`;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, 220);
    }, duration);
  }

  openConfirmModal(options = {}) {
    const {
      title = 'নিশ্চিত করুন',
      desc = '',
      stayText = 'চালিয়ে যান',
      leaveText = 'হোমে ফিরে যান',
      danger = false,
      progress = null,
      onAccept = null,
      onCancel = null
    } = options;

    this._confirmAcceptCb = onAccept;
    this._confirmCancelCb = onCancel;

    const titleEl = document.getElementById('confirm-modal-title');
    const descEl = document.getElementById('confirm-modal-desc');
    const stayBtn = document.getElementById('confirm-stay-btn');
    const leaveBtn = document.getElementById('confirm-leave-btn');
    const iconWrap = document.getElementById('confirm-modal-icon-wrap');
    const progBox = document.getElementById('confirm-progress-box');
    const progLbl = document.getElementById('confirm-progress-label');
    const progPct = document.getElementById('confirm-progress-pct');
    const progBar = document.getElementById('confirm-progress-bar');
    const savedNote = document.getElementById('confirm-saved-note');

    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    if (stayBtn) stayBtn.textContent = stayText;
    if (leaveBtn) {
      leaveBtn.textContent = leaveText;
      leaveBtn.classList.toggle('danger-btn', !!danger);
    }
    if (iconWrap) {
      iconWrap.classList.toggle('danger-mode', !!danger);
      iconWrap.innerHTML = danger
        ? `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`
        : `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>`;
    }

    if (progBox) {
      if (progress && typeof progress.pct === 'number') {
        progBox.style.display = 'block';
        if (progLbl) progLbl.textContent = progress.label || 'চলমান অগ্রগতি';
        if (progPct) progPct.textContent = `${progress.pct}%`;
        if (progBar) progBar.style.width = `${progress.pct}%`;
        if (savedNote) {
          savedNote.style.display = progress.savedText ? 'flex' : 'none';
          if (progress.savedText) savedNote.textContent = progress.savedText;
        }
      } else {
        progBox.style.display = 'none';
      }
    }

    this.openModal('app-confirm-modal');
  }

  handleConfirmAccept() {
    const cb = this._confirmAcceptCb;
    this._confirmAcceptCb = null;
    this._confirmCancelCb = null;
    this.closeModal('app-confirm-modal');
    if (typeof cb === 'function') cb();
  }

  handleConfirmCancel(fromPopState = false) {
    const cb = this._confirmCancelCb;
    this._confirmAcceptCb = null;
    this._confirmCancelCb = null;
    if (!fromPopState) {
      this.closeModal('app-confirm-modal');
    } else {
      const el = document.getElementById('app-confirm-modal');
      if (el) el.style.display = 'none';
    }
    if (typeof cb === 'function') cb();
  }

  async init() {
    this.initHistory();
    this.setupEventListeners();
    this.applyTheme(this.srs.settings.darkMode);
    this.applyArabicFontSize(this.srs.settings.arabicFontSize || 'large');
    this.applyTextSize(this.srs.settings.textSize || 'normal');
    // Voices often load asynchronously — keep the Advanced Settings
    // voice picker up to date when the device voice list arrives.
    if ('speechSynthesis' in window && !this._ttsVoicesListenerBound) {
      this._ttsVoicesListenerBound = true;
      try {
        window.speechSynthesis.addEventListener('voiceschanged', () => this.populateTTSVoiceOptions());
      } catch (e) {}
    }

    // 1. Await SRS Storage initialization so IndexedDB backups are merged BEFORE rendering
    try {
      await this.srs.initStorage();
      this.applyTheme(this.srs.settings.darkMode);
      this.applyArabicFontSize(this.srs.settings.arabicFontSize || 'large');
      this.applyTextSize(this.srs.settings.textSize || 'normal');
    } catch (e) {
      console.warn('[App Init] SRS storage init warning:', e);
    }

    // 2. Request persistent storage from browser so OS never clears data
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then(persistent => {
        console.log('[Storage] Persistent storage granted:', persistent);
        const persistBadge = document.getElementById('storage-persist-status');
        if (persistBadge) {
          persistBadge.textContent = persistent ? 'স্থায়ী মোড সক্রিয় ✅' : 'স্ট্যান্ডার্ড মোড';
        }
      }).catch(() => {});
    }

    try {
      // Validator ensuring vocabulary is an array of valid word objects, NEVER a validation report object
      const isVocabularyArray = (data) => {
        if (!Array.isArray(data)) return false;
        if (data.length === 0) return false;
        // Verify first and middle elements have lemma_ar and meanings
        const sample = data[0];
        return !!(sample && sample.lemma_ar && (sample.primary_meaning_bn || sample.primary_meaning_en));
      };

      const [rawVocab, quranVerses, curriculum, grammar] = await Promise.all([
        this.fetchJsonData(['data/vocabulary.json', 'data/vocabulary-fallback.json'], 'data_cache_vocabulary.json', isVocabularyArray),
        this.fetchJsonData(['data/quran-context-verses.json', 'data/quran.json'], 'data_cache_quran-context-verses.json', (d) => typeof d === 'object' && d !== null),
        this.fetchJsonData(['data/curriculum.json'], 'data_cache_curriculum.json', (d) => typeof d === 'object' && d !== null),
        this.fetchJsonData(['data/grammar.json'], 'data_cache_grammar.json', (d) => typeof d === 'object' && d !== null)
      ]);

      // Normalize vocabulary to genuine array
      let normalizedVocab = [];
      if (Array.isArray(rawVocab)) {
        normalizedVocab = rawVocab;
      } else if (rawVocab && Array.isArray(rawVocab.vocabulary)) {
        normalizedVocab = rawVocab.vocabulary;
      } else if (rawVocab && Array.isArray(rawVocab.words)) {
        normalizedVocab = rawVocab.words;
      } else {
        throw new Error('Vocabulary data format invalid: expected array of words');
      }

      // Validate records and unique IDs
      const seenIds = new Set();
      this.vocab = [];
      normalizedVocab.forEach((w, idx) => {
        if (!w || !w.lemma_ar) return; // skip malformed entries
        const cleanId = w.id || `QCV-${String(idx + 1).padStart(4, '0')}`;
        if (seenIds.has(cleanId)) {
          w.id = `${cleanId}_${idx + 1}`;
        } else {
          w.id = cleanId;
          seenIds.add(cleanId);
        }
        this.vocab.push(w);
      });

      this.isFallbackMode = (this.vocab.length < 500);
      if (this.isFallbackMode) {
        console.warn(`[App Init] Running in Fallback Mode: Loaded ${this.vocab.length} core vocabulary words.`);
      }

      this.quranVerses = quranVerses || {};
      this.curriculum = curriculum || null;
      this.grammar = grammar || null;

      // Index vocabulary thoroughly with normalized lemmas and roots
      this.vocab.forEach(w => {
        this.vocabMap.set(w.id, w);
        w.lemma_clean = this.cleanArabic(w.lemma_ar);
        if (w.lemma_clean) {
          this.lemmaMap.set(w.lemma_clean, w);
          if (w.lemma_clean.startsWith('ال')) {
            const wo = w.lemma_clean.slice(2);
            if (!this.lemmaMap.has(wo)) this.lemmaMap.set(wo, w);
          }
        }
        if (w.root && w.root.trim()) {
          const r = this.cleanArabic(w.root);
          if (r) {
            if (!this.rootMap.has(r)) this.rootMap.set(r, []);
            this.rootMap.get(r).push(w);
          }
        }
      });

      // Load pre-computed word-by-word database in background (with offline IndexedDB cache)
      this.quranWordsPromise = this.fetchJsonData(['data/quran-words.json'], 'data_cache_quran_words.json').then(data => {
        if (data && data.verses) {
          this.quranWords = data.verses;
          this.quranWordsDict = data.dict || {};
          console.log('[QuranWords] Word-by-word database loaded successfully.');
        }
      }).catch(err => {
        console.warn('[QuranWords] Background load non-fatal:', err);
      });

      // Load the static word-frequency map (word id -> occurrence count) for
      // the home "কুরআনের কত % বুঝি" coverage meter. Non-fatal if missing:
      // the meter simply stays hidden.
      this.fetchJsonData(['data/word-frequency.json'], 'data_cache_word-frequency.json', (d) => typeof d === 'object' && d !== null && !Array.isArray(d)).then(data => {
        if (data) {
          this.wordFrequency = data;
          this.renderCoverageMeter();
        }
      }).catch(err => {
        console.warn('[WordFrequency] Background load non-fatal:', err);
      });

      this.renderHome();
      this.renderLevelsGridChips();
      this.populateSurahSelector();
      this.renderVocabScreen();
      this.updateStorageStatusUI();
      this.maybeAutoBackup();

      // Dismiss Native Play Store Splash smoothly
      const splash = document.getElementById('app-splash-screen');
      if (splash) {
        setTimeout(() => {
          splash.classList.add('fade-out');
          setTimeout(() => {
            splash.style.display = 'none';
          }, 400);
        }, 850);
      }

      // Check onboarding
      if (!this.srs.settings.onboardingComplete) {
        this.openModal('onboarding-modal');
      }
    } catch (err) {
      console.error('Data initialization error:', err);
      const splash = document.getElementById('app-splash-screen');
      if (splash) {
        splash.classList.add('fade-out');
        setTimeout(() => { splash.style.display = 'none'; }, 400);
      }
      const homeContainer = document.querySelector('.home-cards-container');
      if (homeContainer) {
        homeContainer.insertAdjacentHTML('afterbegin', `
          <div class="screenshot-card" style="border:1px solid #f87171; background:#fef2f2; padding:16px; margin-bottom:14px; text-align:center;">
            <div style="font-weight:700; color:#dc2626; margin-bottom:6px;">⚠️ ডেটা লোড হতে সাময়িক বিলম্ব হচ্ছে</div>
            <div style="font-size:13px; color:#4b5563; margin-bottom:12px;">অনুগ্রহ করে পেজটি একবার রিলোড দিন অথবা ব্যাকআপ পুনরুদ্ধার করুন।</div>
            <div style="display:flex; gap:8px; justify-content:center;">
              <button class="pill-btn" style="background:#dc2626; color:white; border:none; padding:8px 16px;" onclick="window.location.reload()">রিলোড দিন</button>
              <button class="pill-btn" style="background:var(--primary); color:white; border:none; padding:8px 16px;" onclick="app.restoreFromAnyBackupUI()">ব্যাকআপ উদ্ধার</button>
            </div>
          </div>
        `);
      }
    }
  }

  setupEventListeners() {
    // Close modals on overlay backdrop click
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          if (modal.id === 'app-confirm-modal') {
            this.handleConfirmCancel(false);
          } else {
            this.closeModal(modal.id);
          }
        }
      });
    });

    // Mobile Bottom Sheet: Swipe down to dismiss gesture
    this.setupModalSwipeToDismiss();

    // Global keyboard shortcuts (Space to reveal, 1-4 for SRS)
    window.addEventListener('keydown', (e) => {
      if (this.currentScreen === 'session' && this.sessionQueue.length > 0) {
        const currentItem = this.sessionQueue[this.sessionStepIndex];
        if (currentItem && (currentItem.type === 'review' || currentItem.type === 'flashcard')) {
          if (e.code === 'Space') {
            e.preventDefault();
            if (currentItem.type === 'flashcard') this.revealFlashcardCard();
            else this.revealSessionCard();
          } else if (this.isSessionCardRevealed) {
            if (e.key === '1') {
              if (currentItem.type === 'flashcard') this.submitFlashcardRating(0);
              else this.submitSessionRating(0);
            }
            if (e.key === '2') {
              if (currentItem.type === 'flashcard') this.submitFlashcardRating(2);
              else this.submitSessionRating(1);
            }
            if (e.key === '3') this.submitSessionRating(2);
            if (e.key === '4') this.submitSessionRating(3);
          }
        }
      }
    });
  }

  setupModalSwipeToDismiss() {
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      const sheet = modal.querySelector('.modal-sheet');
      if (!sheet) return;

      // Ensure visual drag handle bar exists
      if (!sheet.querySelector('.sheet-drag-handle-bar')) {
        const handle = document.createElement('div');
        handle.className = 'sheet-drag-handle-bar';
        handle.setAttribute('aria-hidden', 'true');
        sheet.insertBefore(handle, sheet.firstChild);
      }

      let startY = 0;
      let currentY = 0;
      let isDragging = false;
      let canDrag = false;

      sheet.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        startY = e.touches[0].clientY;
        currentY = startY;
        // Allowed to drag if scroll position is at the very top
        canDrag = (sheet.scrollTop <= 0);
        isDragging = false;
        sheet.style.transition = 'none';
      }, { passive: true });

      sheet.addEventListener('touchmove', (e) => {
        if (!canDrag || e.touches.length !== 1) return;
        const touchY = e.touches[0].clientY;
        const deltaY = touchY - startY;

        // Pulling downward when at top
        if (deltaY > 6 && sheet.scrollTop <= 0) {
          isDragging = true;
          currentY = touchY;
          const translate = Math.max(0, deltaY);
          sheet.style.transform = `translateY(${translate}px)`;
          if (e.cancelable) e.preventDefault();
        } else if (deltaY < 0) {
          isDragging = false;
          sheet.style.transform = '';
        }
      }, { passive: false });

      const handleTouchEnd = () => {
        if (!isDragging) {
          sheet.style.transition = '';
          sheet.style.transform = '';
          return;
        }

        const deltaY = currentY - startY;
        isDragging = false;
        canDrag = false;

        if (deltaY > 80) {
          // Dismiss sheet with downward slide animation
          sheet.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1)';
          sheet.style.transform = 'translateY(100%)';
          setTimeout(() => {
            this.closeModal(modal.id);
            sheet.style.transition = '';
            sheet.style.transform = '';
          }, 220);
        } else {
          // Snap back to top
          sheet.style.transition = 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)';
          sheet.style.transform = 'translateY(0)';
          setTimeout(() => {
            sheet.style.transition = '';
            sheet.style.transform = '';
          }, 200);
        }
      };

      sheet.addEventListener('touchend', handleTouchEnd, { passive: true });
      sheet.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    });
  }

  applyTheme(isDark) {
    if (isDark) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }

  toggleTheme() {
    const isDark = !this.srs.settings.darkMode;
    this.srs.settings.darkMode = isDark;
    this.srs.saveState();
    this.applyTheme(isDark);
  }

  applyArabicFontSize(size) {
    document.body.classList.remove('font-medium', 'font-large', 'font-xlarge');
    document.body.classList.add(`font-${size}`);
    document.querySelectorAll('.font-opt-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.size === size);
    });
  }

  setArabicFontSize(size) {
    this.srs.settings.arabicFontSize = size;
    this.srs.saveState();
    this.applyArabicFontSize(size);
  }

  setDailyTime(minutes) {
    this.srs.settings.dailyTimeMinutes = minutes;
    this.srs.saveState();
    document.querySelectorAll('.time-opt-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.time, 10) === minutes);
    });
    this.renderHome();
  }

  toggleTransliteration() {
    this.srs.settings.transliteration = !this.srs.settings.transliteration;
    this.srs.saveState();
    const btn = document.getElementById('translit-toggle-btn');
    if (btn) {
      btn.textContent = this.srs.settings.transliteration ? 'সক্রিয়' : 'নিষ্ক্রিয়';
      btn.classList.toggle('active', this.srs.settings.transliteration);
    }
  }

  // ============================================================
  // ADVANCED SETTINGS (v1.4.0) — app icon, text size, TTS voice
  // & speed, theme. Free & unlocked while PREMIUM_FEATURES_LOCKED
  // is false (see the constant at the top of this file).
  // ============================================================

  /** True when the Android WebView bridge is available (inside the APK). */
  hasAndroidBridge() {
    return typeof window !== 'undefined' && !!window.AndroidBridge;
  }

  /** Refresh the whole Advanced Settings UI from saved settings. */
  refreshAdvancedSettingsUI() {
    const lockedBox = document.getElementById('advanced-settings-locked');
    const contentBox = document.getElementById('advanced-settings-content');
    if (lockedBox) lockedBox.style.display = PREMIUM_FEATURES_LOCKED ? 'block' : 'none';
    if (contentBox) contentBox.style.display = PREMIUM_FEATURES_LOCKED ? 'none' : 'block';
    const versionLabel = document.getElementById('app-version-label');
    if (versionLabel) versionLabel.textContent = APP_VERSION;
    if (PREMIUM_FEATURES_LOCKED) return;

    // Text size buttons
    const textSize = this.srs.settings.textSize || 'normal';
    document.querySelectorAll('.text-size-opt-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.size === textSize);
    });
    // TTS speed buttons
    const rate = parseFloat(this.srs.settings.ttsRate) || 1.0;
    document.querySelectorAll('.tts-rate-opt-btn').forEach(btn => {
      btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.rate) - rate) < 0.001);
    });
    // Theme buttons
    document.querySelectorAll('.theme-opt-btn').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.theme === 'dark') === !!this.srs.settings.darkMode);
    });
    this.renderAppIconOptions();
    this.populateTTSVoiceOptions();
    // The icon changer only works inside the Android app
    const webNote = document.getElementById('app-icon-web-note');
    if (webNote) {
      const bridgeReady = this.hasAndroidBridge() && typeof window.AndroidBridge.setAppIcon === 'function';
      webNote.style.display = bridgeReady ? 'none' : 'block';
    }
  }

  // ---- App icon changer ----

  /** Current icon id: the native bridge is the source of truth in the APK. */
  getSelectedAppIcon() {
    if (this.hasAndroidBridge() && typeof window.AndroidBridge.getAppIcon === 'function') {
      try {
        const nativeId = window.AndroidBridge.getAppIcon();
        if (nativeId) return nativeId;
      } catch (e) {}
    }
    return this.srs.settings.appIcon || 'default';
  }

  renderAppIconOptions() {
    const grid = document.getElementById('app-icon-options');
    if (!grid) return;
    const selected = this.getSelectedAppIcon();
    grid.innerHTML = APP_ICON_CHOICES.map(choice => `
      <button type="button" class="icon-option${choice.id === selected ? ' selected' : ''}" onclick="app.setAppIcon('${choice.id}')" aria-label="${choice.nameBn}">
        ${choice.previewB64
          ? `<img data-icon-b64="${choice.previewB64}" src="icon.svg" alt="${choice.nameBn}" referrerpolicy="no-referrer">`
          : `<img src="${choice.preview}" alt="${choice.nameBn}" referrerpolicy="no-referrer">`}
        <span>${choice.nameBn}</span>
      </button>
    `).join('');
    this.hydrateAppIconPreviews(grid);
  }

  /**
   * Icon previews ship as base64 text files; fetch each one and swap the
   * placeholder image for a data: URL once loaded. Results are cached, and a
   * failed fetch simply leaves the placeholder in place.
   */
  hydrateAppIconPreviews(root) {
    root.querySelectorAll('img[data-icon-b64]').forEach(img => {
      const url = img.getAttribute('data-icon-b64');
      if (!url) return;
      if (APP_ICON_PREVIEW_CACHE.has(url)) {
        img.src = APP_ICON_PREVIEW_CACHE.get(url);
        return;
      }
      fetch(url)
        .then(res => res.text())
        .then(text => {
          const dataUrl = 'data:image/png;base64,' + text.replace(/\s+/g, '');
          APP_ICON_PREVIEW_CACHE.set(url, dataUrl);
          img.src = dataUrl;
        })
        .catch(() => {});
    });
  }

  setAppIcon(id) {
    if (PREMIUM_FEATURES_LOCKED) return;
    if (!APP_ICON_CHOICES.some(c => c.id === id)) id = 'default';
    this.srs.settings.appIcon = id;
    this.srs.saveState();
    if (this.hasAndroidBridge() && typeof window.AndroidBridge.setAppIcon === 'function') {
      try { window.AndroidBridge.setAppIcon(id); } catch (e) {}
      this.showToast('অ্যাপ আইকন বদলে দেওয়া হয়েছে — হোম স্ক্রিনে দেখুন। আইকন বদলাতে কয়েক সেকেন্ড লাগতে পারে।', 'success', 4200);
    } else {
      this.showToast('আইকনের পছন্দ সংরক্ষিত হয়েছে — এটি Android অ্যাপে প্রযোজ্য হবে।', 'success', 3600);
    }
    this.renderAppIconOptions();
  }

  // ---- App-wide text size ----

  applyTextSize(size) {
    const zoomBySize = { normal: 100, large: 115, xlarge: 130 };
    const zoom = zoomBySize[size] || 100;
    // In the Android app, WebView text zoom scales every text on every
    // screen (including modals) without touching the layout.
    if (this.hasAndroidBridge() && typeof window.AndroidBridge.setTextZoom === 'function') {
      document.documentElement.classList.remove('text-scale-large', 'text-scale-xlarge');
      try { window.AndroidBridge.setTextZoom(zoom); } catch (e) {}
      return;
    }
    // Web fallback: CSS zoom on the app viewport (see css/app.css).
    document.documentElement.classList.remove('text-scale-large', 'text-scale-xlarge');
    if (size === 'large') document.documentElement.classList.add('text-scale-large');
    if (size === 'xlarge') document.documentElement.classList.add('text-scale-xlarge');
  }

  setTextSize(size) {
    if (PREMIUM_FEATURES_LOCKED) return;
    if (!['normal', 'large', 'xlarge'].includes(size)) size = 'normal';
    this.srs.settings.textSize = size;
    this.srs.saveState();
    this.applyTextSize(size);
    document.querySelectorAll('.text-size-opt-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.size === size);
    });
  }

  // ---- Pronunciation (TTS) voice & speed ----

  /** All voices usable for Arabic first, then the rest of the device voices. */
  getTTSVoiceList() {
    if (!('speechSynthesis' in window)) return [];
    let voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
    const isArabic = v => (v.lang && v.lang.toLowerCase().startsWith('ar')) ||
      (v.name && v.name.toLowerCase().includes('arabic'));
    const arabic = voices.filter(isArabic);
    const others = voices.filter(v => !isArabic(v));
    return [...arabic, ...others];
  }

  populateTTSVoiceOptions() {
    const select = document.getElementById('tts-voice-select');
    if (!select) return;
    const voices = this.getTTSVoiceList();
    const saved = this.srs.settings.ttsVoiceURI || '';
    const current = select.value;
    select.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = 'স্বয়ংক্রিয় (আরবি ভয়েস)';
    select.appendChild(autoOpt);
    voices.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})`;
      select.appendChild(opt);
    });
    select.value = [...select.options].some(o => o.value === saved) ? saved : (current || '');
    const hint = document.getElementById('tts-voice-hint');
    if (hint) {
      const hasArabic = voices.some(v => v.lang && v.lang.toLowerCase().startsWith('ar'));
      hint.textContent = voices.length === 0
        ? 'ভয়েসের তালিকা এখনো লোড হয়নি — একটু পরে আবার খুলুন। তালিকা খালি থাকলে ডিভাইসের ডিফল্ট ভয়েস ব্যবহৃত হবে।'
        : (hasArabic
          ? 'তালিকার প্রথমে আরবি ভয়েসগুলো দেখানো হয়েছে।'
          : 'এই ডিভাইসে আরবি ভয়েস পাওয়া যায়নি — ডিফল্ট ভয়েসে উচ্চারণ শোনানো হবে।');
    }
  }

  setTTSVoice(voiceURI) {
    if (PREMIUM_FEATURES_LOCKED) return;
    this.srs.settings.ttsVoiceURI = voiceURI || '';
    this.srs.saveState();
  }

  setTTSRate(rate) {
    if (PREMIUM_FEATURES_LOCKED) return;
    const allowed = [0.8, 1.0, 1.15];
    const parsed = parseFloat(rate);
    this.srs.settings.ttsRate = allowed.includes(parsed) ? parsed : 1.0;
    this.srs.saveState();
    document.querySelectorAll('.tts-rate-opt-btn').forEach(btn => {
      btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.rate) - this.srs.settings.ttsRate) < 0.001);
    });
  }

  /** Test-play a short Arabic phrase with the chosen voice & speed. */
  testTTSVoice() {
    this.playPronunciation('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
  }

  // ---- Theme (reuses the existing darkMode setting & CSS variables) ----

  setThemeMode(isDark) {
    if (PREMIUM_FEATURES_LOCKED) return;
    this.srs.settings.darkMode = !!isDark;
    this.srs.saveState();
    this.applyTheme(!!isDark);
    document.querySelectorAll('.theme-opt-btn').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.theme === 'dark') === !!isDark);
    });
  }

  switchScreen(screenName, skipHistory = false) {
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    document.querySelectorAll('.loading, .playing').forEach(el => el.classList.remove('loading', 'playing'));
    // Close any open modals on screen switch
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      modal.style.display = 'none';
    });

    // History tracking for mobile hardware back button
    if (!skipHistory) {
      if (screenName === 'home') {
        this.screenHistory = ['home'];
      } else {
        if (this.currentScreen && this.screenHistory[this.screenHistory.length - 1] !== this.currentScreen) {
          this.screenHistory.push(this.currentScreen);
        }
        if (this.screenHistory[this.screenHistory.length - 1] !== screenName) {
          this.screenHistory.push(screenName);
        }
      }
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ appScreen: screenName }, '');
      }
    }

    this.currentScreen = screenName;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(`${screenName}-screen`);
    if (target) {
      target.classList.add('active');
      const scroller = target.querySelector('.scroll-content');
      if (scroller && screenName !== 'quran') {
        scroller.scrollTop = 0;
      }
    }

    if (typeof window !== 'undefined' && window.scrollTo) {
      window.scrollTo(0, 0);
    }

    // Update bottom nav active state and visibility
    const bottomNav = document.querySelector('.bottom-nav');
    if (bottomNav) {
      const fullScreenViews = ['session', 'memorize', 'placement'];
      if (fullScreenViews.includes(screenName)) {
        bottomNav.style.display = 'none';
      } else {
        bottomNav.style.display = 'flex';
      }
      document.querySelectorAll('.bottom-nav .nav-tab').forEach(t => {
        const isMatched = t.dataset.screen === screenName || (screenName === 'vocab' && t.dataset.screen === 'progress');
        t.classList.toggle('active', isMatched);
      });
    }

    // Screen-specific renderers safely invoked
    try {
      if (screenName === 'home') this.renderHome();
      else if (screenName === 'vocab') this.renderVocabScreen();
      else if (screenName === 'learn') this.renderLearnScreen();
      else if (screenName === 'review') this.renderReviewScreen();
      else if (screenName === 'quran') this.renderQuranReader();
      else if (screenName === 'progress') this.renderProgressScreen();
    } catch (err) {
      console.error(`Error rendering screen ${screenName}:`, err);
    }
  }

  openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) {
      const sheet = el.querySelector('.modal-sheet');
      if (sheet) {
        sheet.style.transform = '';
        sheet.style.transition = '';
      }
      el.style.display = 'flex';
      if (modalId === 'settings-modal') {
        this.refreshAdvancedSettingsUI();
        this.refreshGeminiKeyField();
        this.refreshGroqKeyField();
      }
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ modalId: modalId, appScreen: this.currentScreen }, '');
      }
    }
  }

  closeModal(modalId, fromPopState = false) {
    const el = document.getElementById(modalId);
    if (el) {
      el.style.display = 'none';
      const sheet = el.querySelector('.modal-sheet');
      if (sheet) {
        sheet.style.transform = '';
        sheet.style.transition = '';
      }
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (!fromPopState && typeof window !== 'undefined' && window.history) {
      if (window.history.state && window.history.state.modalId === modalId) {
        this._isClosingModalFromUI = true;
        window.history.back();
      }
    }
  }

  // ================= MOBILE NAVIGATION & HARDWARE BACK BUTTON =================
  initHistory() {
    if (typeof window === 'undefined' || !window.history) return;

    // Set base state
    window.history.replaceState({ appScreen: 'home', isRoot: true }, '');
    // Push guard state so the first back tap is intercepted on mobile PWA
    window.history.pushState({ appScreen: 'home', isGuard: true }, '');

    window.addEventListener('popstate', (e) => {
      this.handlePopState(e);
    });
  }

  handlePopState(e) {
    if (this._isClosingModalFromUI) {
      this._isClosingModalFromUI = false;
      return;
    }

    // 1. If any modal is open, close the top-most modal
    const openModals = Array.from(document.querySelectorAll('.modal-overlay')).filter(m => {
      return m.style.display === 'flex' || m.style.display === 'block';
    });
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      if (topModal.id === 'app-confirm-modal') {
        this.handleConfirmCancel(true);
      } else {
        this.closeModal(topModal.id, true);
      }
      // Re-push state so history remains guarded for future back clicks
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ appScreen: this.currentScreen }, '');
      }
      return;
    }

    // 2. If in session screen
    if (this.currentScreen === 'session') {
      this.confirmExitSession(true);
      return;
    }

    // 3. If in memorize screen
    if (this.currentScreen === 'memorize') {
      this.confirmExitMemorize(true);
      return;
    }

    // 3b. If in placement test screen
    if (this.currentScreen === 'placement') {
      this.confirmExitPlacement(true);
      return;
    }

    // 4. If in a sub-screen (vocab, learn, review, quran, progress)
    if (this.currentScreen && this.currentScreen !== 'home') {
      let prevScreen = 'home';
      if (this.screenHistory.length > 1) {
        this.screenHistory.pop(); // remove current screen
        prevScreen = this.screenHistory[this.screenHistory.length - 1] || 'home';
      } else {
        this.screenHistory = ['home'];
      }
      this.switchScreen(prevScreen, true);
      // Guard current screen
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ appScreen: prevScreen }, '');
      }
      return;
    }

    // 5. On Home screen (no modal, no active subscreen):
    // Standard mobile PWA pattern: Double-tap back within 2 seconds to exit app
    const now = Date.now();
    if (now - this._lastExitPromptTime < 2000) {
      if (this._exitToast) {
        this._exitToast.remove();
        this._exitToast = null;
      }
      // Allow browser to exit / close
      window.history.back();
    } else {
      this._lastExitPromptTime = now;
      this.showExitToast();
      // Re-push guard state so app does not close immediately
      if (typeof window !== 'undefined' && window.history) {
        window.history.pushState({ appScreen: 'home', isGuard: true }, '');
      }
    }
  }

  handleBackAction() {
    // 1. If any modal is open, close it
    const openModals = Array.from(document.querySelectorAll('.modal-overlay')).filter(m => {
      return m.style.display === 'flex' || m.style.display === 'block';
    });
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      this.closeModal(topModal.id);
      return;
    }

    // 2. If in session
    if (this.currentScreen === 'session') {
      this.confirmExitSession(false);
      return;
    }

    // 3. If in memorize
    if (this.currentScreen === 'memorize') {
      this.confirmExitMemorize(false);
      return;
    }

    // 3b. If in placement test
    if (this.currentScreen === 'placement') {
      this.confirmExitPlacement(false);
      return;
    }

    // 4. If on sub-screen -> go back to previous screen or home
    if (this.currentScreen && this.currentScreen !== 'home') {
      let prevScreen = 'home';
      if (this.screenHistory.length > 1) {
        this.screenHistory.pop();
        prevScreen = this.screenHistory[this.screenHistory.length - 1] || 'home';
      } else {
        this.screenHistory = ['home'];
      }
      this.switchScreen(prevScreen, false);
      return;
    }
  }

  showExitToast() {
    if (this._exitToast) {
      this._exitToast.remove();
    }
    const toast = document.createElement('div');
    this._exitToast = toast;
    toast.className = 'exit-confirm-toast';
    toast.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
        <polyline points="15 18 9 12 15 6"></polyline>
      </svg>
      <span>অ্যাপ থেকে বের হতে আর একবার ব্যাক বাটন চাপুন</span>
    `;
    document.body.appendChild(toast);
    if (this._exitToastTimeout) clearTimeout(this._exitToastTimeout);
    this._exitToastTimeout = setTimeout(() => {
      if (toast.parentNode) {
        toast.classList.add('toast-fade-out');
        setTimeout(() => { toast.remove(); }, 250);
      }
      this._exitToast = null;
    }, 2000);
  }

  // ================= 1. HOME SCREEN =================
  renderHome() {
    const learnedWords = this.srs.getActiveLearnedWords(this.vocab);
    const dueWords = this.srs.getDueWords(this.vocab);
    const totalWords = this.vocab.length || 2000;

    // Action cards counts
    const elemVocabSub = document.getElementById('home-vocab-count-sub');
    const elemLearnedSub = document.getElementById('home-learned-count-sub');
    const elemDueSub = document.getElementById('home-due-count-sub');

    if (elemVocabSub) {
      elemVocabSub.textContent = this.isFallbackMode
        ? `${totalWords} মৌলিক শব্দ (অফলাইন মোড)`
        : `${totalWords} শব্দ (২০টি লেভেল)`;
    }
    if (elemLearnedSub) elemLearnedSub.textContent = `${learnedWords.length} টি শেখা`;
    if (elemDueSub) elemDueSub.textContent = `${dueWords.length} টি বাকি`;

    // Render Today's Mission Dynamic Card on Home
    const missionSlot = document.getElementById('home-daily-mission-slot');
    if (missionSlot) {
      const mission = this.srs.getDailyMission(this.vocab);
      const isCompleted = this.srs.isDayCompleted(mission.day);

      const fallbackBanner = this.isFallbackMode ? `
        <div class="fallback-warning-banner" style="background:#fffbeb; border:1px solid #fcd34d; border-radius:12px; padding:12px 14px; margin-bottom:12px; display:flex; align-items:center; gap:10px; font-size:12px; color:#92400e;">
          <span style="font-size:18px;">⚠️</span>
          <span><strong>মৌলিক অফলাইন মোড সক্রিয় (${this.vocab.length} শব্দ):</strong> সম্পূর্ণ ২০০০ শব্দভাণ্ডার লোড করতে ইন্টারনেট সংযোগ পরীক্ষা করুন। আপনার পূর্বের রেকর্ড সংরক্ষিত রয়েছে।</span>
        </div>
      ` : '';

      if (isCompleted) {
        missionSlot.innerHTML = fallbackBanner + `
          <div class="screenshot-card" style="padding:16px; border:1px solid #86efac; background:linear-gradient(135deg, rgba(240,253,244,0.9) 0%, rgba(220,252,231,0.6) 100%);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="day-tracker-pill" style="margin:0;">
                <span class="day-num">দিন ${mission.day} / ৯০</span>
                <span class="day-phase-tag" style="background:#15803d; color:white;">✓ সম্পন্ন</span>
              </span>
              <span style="font-size:12px; font-weight:700; color:#15803d;">আলহামদুলিল্লাহ!</span>
            </div>
            <div style="font-size:15px; font-weight:800; color:var(--text-primary); margin-bottom:4px;">
              আজকের শিখন মিশন সম্পন্ন হয়েছে
            </div>
            <p style="font-size:12px; color:var(--text-secondary); margin-bottom:12px;">
              আপনি চাইলে আজই পরবর্তী দিন শুরু করতে পারেন অথবা দিন ${mission.day}-এর শব্দগুলো পুনরায় অনুশীলন করতে পারেন।
            </p>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <button class="btn-primary" style="padding:10px 8px; font-size:12px; background:linear-gradient(135deg, #065f46 0%, #0f766e 100%);" onclick="app.startNextSessionImmediately()">
                🚀 পরবর্তী দিন (${Math.min(90, mission.day + 1)})
              </button>
              <button class="pill-btn" style="border:1px solid var(--border); padding:10px 8px; font-size:12px; background:var(--surface);" onclick="app.openCompletedDayModal(${mission.day})">
                🔄 আজকের দিন রিভিশন
              </button>
            </div>
          </div>
        `;
      } else {
        missionSlot.innerHTML = fallbackBanner + `
          <div class="screenshot-card" style="padding:16px; border:1px solid var(--border-light);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <span class="day-tracker-pill" style="margin:0;">
                <span class="day-num">দিন ${mission.day} / ৯০</span>
                <span class="day-phase-tag">${mission.phase.split(' ')[0]}</span>
              </span>
              <span style="font-size:12px; font-weight:700; color:var(--gold);">🎯 আজকের লক্ষ্য</span>
            </div>
            <div style="font-size:16px; font-weight:800; color:var(--text-primary); margin-bottom:4px;">
              ${mission.newWordsDoneToday ? 'আজকের নতুন শব্দ শেষ ✓ — এখন শুধু রিভিউ' : 'আজকের শিখন মিশন শুরু করুন'}
            </div>
            <p style="font-size:12px; color:var(--text-secondary); margin-bottom:12px;">
              ${mission.newWordsDoneToday
                ? 'আজকের নতুন শব্দের লক্ষ্য পূরণ হয়েছে। বকেয়া শব্দগুলো রিভিউ করে স্মৃতি মজবুত করুন — নতুন শব্দ আগামীকাল আবার আসবে।'
                : (mission.lessonWhy || 'কুরআনের সর্বাধিক ব্যবহৃত মৌলিক শব্দ, কুইজ ও সরাসরি আয়াত অনুশীলন।')}
            </p>
            <div style="display:flex; gap:8px;">
              <button class="btn-primary" style="flex:1; padding:11px 16px; font-size:13px;" onclick="app.startGuidedDailySession()">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="vertical-align:middle; margin-right:4px;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
                ${mission.newWordsDoneToday ? 'রিভিউ সেশন শুরু করুন' : 'আজকের সেশন শুরু করুন'}
              </button>
              <button class="pill-btn" style="border:1px solid var(--border); padding:10px 14px; font-size:12px;" onclick="app.switchScreen('learn')">
                🗺️ রোডম্যাপ
              </button>
            </div>
          </div>
        `;
      }
    }

    this.renderLevelsGridChips();
    this.renderCoverageMeter();
    this.updateStorageStatusUI();
  }

  /**
   * "কুরআনের কত % শব্দ তুমি বুঝো" meter: weights every vocabulary word by how
   * often it actually occurs in the Quran (data/word-frequency.json), so the
   * percentage reflects real reading coverage, not just word counts. A word
   * counts as known once it reaches FAMILIAR or beyond (STRONG / MASTERED).
   * The card hides itself gracefully when the frequency data is unavailable.
   */
  renderCoverageMeter() {
    const slot = document.getElementById('home-coverage-slot');
    if (!slot) return;
    if (!this.wordFrequency || !Array.isArray(this.vocab) || this.vocab.length === 0) {
      slot.innerHTML = '';
      return;
    }

    let totalOccurrences = 0;
    let knownOccurrences = 0;
    let knownWords = 0;
    this.vocab.forEach(w => {
      const count = this.wordFrequency[w.id] || 0;
      totalOccurrences += count;
      const r = this.srs.records[w.id];
      if (r && (r.state === MasteryState.FAMILIAR || r.state === MasteryState.STRONG || r.state === MasteryState.MASTERED)) {
        knownOccurrences += count;
        knownWords += 1;
      }
    });

    if (totalOccurrences <= 0) {
      slot.innerHTML = '';
      return;
    }

    const pct = (knownOccurrences / totalOccurrences) * 100;
    const pctText = pct.toFixed(1);

    slot.innerHTML = `
      <div class="screenshot-card" style="padding:16px; border:1px solid rgba(15,118,110,0.30); background:linear-gradient(135deg, rgba(240,253,250,0.85) 0%, rgba(204,251,241,0.45) 100%);">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:6px;">
          <div>
            <div style="font-size:15px; font-weight:800; color:var(--text-primary);">📖 কুরআনের কত % শব্দ তুমি বুঝো</div>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">
              ${knownWords}টি জানা শব্দ • কুরআনে মোট ${totalOccurrences.toLocaleString('en-US')} বার আসা শব্দের মধ্যে ${knownOccurrences.toLocaleString('en-US')} বার তুমি চেনো
            </div>
          </div>
          <div style="font-size:26px; font-weight:900; color:#0f766e; white-space:nowrap;">${pctText}%</div>
        </div>
        <div class="progress-bar-wrap" style="height:10px; border-radius:999px;">
          <div class="progress-bar-fill" style="width:${Math.min(100, pct).toFixed(1)}%;"></div>
        </div>
        <div style="font-size:11.5px; color:var(--text-muted); margin-top:8px;">
          ঘন ঘন আসা শব্দ আগে শিখলে এই হার দ্রুত বাড়ে — প্রতিটি শব্দ তার প্রকৃত ব্যবহারের হার অনুযায়ী হিসাব করা হয়েছে।
        </div>
      </div>
    `;
  }

  toggleLevelsFold() {
    const grid = document.getElementById('home-levels-grid-container');
    const ind = document.getElementById('levels-fold-indicator');
    if (!grid) return;
    const isHidden = grid.style.display === 'none';
    grid.style.display = isHidden ? 'block' : 'none';
    if (ind) ind.textContent = isHidden ? 'ফোল্ড করুন ▾' : 'দেখুন ▸';
  }

  renderLevelsGridChips() {
    const container = document.getElementById('home-levels-grid-chips');
    if (!container) return;

    let html = '';
    for (let l = 1; l <= 20; l++) {
      const wordsInLevel = this.vocab.filter(w => w.level === l);
      const masteredInLevel = wordsInLevel.filter(w => {
        const r = this.srs.records[w.id];
        return r && (r.state === MasteryState.STRONG || r.state === MasteryState.MASTERED);
      });
      const pct = wordsInLevel.length > 0 ? Math.round((masteredInLevel.length / wordsInLevel.length) * 100) : 0;

      html += `
        <div class="level-chip-card" onclick="app.openLevelPractice(${l})">
          <div class="level-chip-num">L${l}</div>
          <div class="level-chip-pct">${pct}%</div>
        </div>
      `;
    }
    container.innerHTML = html;
  }

  // ================= 2. LEARN SCREEN (DUOLINGO STYLE MAP) =================
  renderLearnScreen() {
    const mission = this.srs.getDailyMission(this.vocab);
    const dueWords = this.srs.getDueWords(this.vocab);
    const isCompleted = this.srs.isDayCompleted(mission.day);

    // Update Upper Stats Banner (numbers requested by user)
    const elemDayBadge = document.getElementById('learn-day-badge');
    const elemPhaseBadge = document.getElementById('learn-phase-badge');
    const elemWhy = document.getElementById('learn-lesson-why');
    const elemNewVal = document.getElementById('learn-mission-new-val');
    const elemDueVal = document.getElementById('learn-mission-due-val');
    const elemAyahVal = document.getElementById('learn-mission-ayah-val');
    const elemGrammarVal = document.getElementById('learn-mission-grammar-val');

    if (elemDayBadge) elemDayBadge.textContent = `দিন ${mission.day} / ৯০`;
    if (elemPhaseBadge) {
      elemPhaseBadge.textContent = isCompleted ? '✓ সম্পন্ন' : (mission.phase.split(' ')[0] + ' ' + (mission.phase.split(' ')[1] || ''));
      elemPhaseBadge.style.background = isCompleted ? '#15803d' : '';
      elemPhaseBadge.style.color = isCompleted ? '#ffffff' : '';
    }
    if (elemWhy) elemWhy.textContent = mission.lessonWhy;
    if (elemNewVal) elemNewVal.textContent = mission.newWords.length;
    if (elemDueVal) elemDueVal.textContent = dueWords.length;
    if (elemAyahVal) elemAyahVal.textContent = mission.quranPracticeCount || 5;
    if (elemGrammarVal) elemGrammarVal.textContent = mission.grammarFocus ? '১' : '০';

    // Update Learn Screen action buttons depending on completion state
    const actionsRow = document.getElementById('learn-mission-actions-row');
    if (actionsRow) {
      if (isCompleted) {
        actionsRow.innerHTML = `
          <button class="btn-primary session-start-btn" style="padding:12px 8px; font-size:13px; background:linear-gradient(135deg, #065f46 0%, #0f766e 100%); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;" onclick="app.startNextSessionImmediately()">
            <div style="display:flex; align-items:center; gap:6px; font-weight:800; font-size:14px;">
              🚀 পরবর্তী দিন শুরু করুন
            </div>
            <span style="font-size:10px; font-weight:400; opacity:0.9;">দিন ${Math.min(90, mission.day + 1)} আনলক করুন</span>
          </button>
          <button class="pill-btn" style="padding:12px 8px; font-size:13px; border:1px solid var(--border); background:var(--surface); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;" onclick="app.openCompletedDayModal(${mission.day})">
            <div style="display:flex; align-items:center; gap:6px; font-weight:800; font-size:14px;">
              🔄 আজকের দিন রিভিশন
            </div>
            <span style="font-size:10px; font-weight:400; opacity:0.85;">আজকের শব্দ পুনরায় ঝালাই</span>
          </button>
        `;
      } else {
        actionsRow.innerHTML = `
          <button class="btn-primary session-start-btn" style="padding:12px 8px; font-size:13px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;" onclick="app.startGuidedDailySession()">
            <div style="display:flex; align-items:center; gap:6px; font-weight:800; font-size:14px;">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              আজকের সেশন
            </div>
            <span style="font-size:10px; font-weight:400; opacity:0.9;">কুইজ ও আয়াত অনুশীলন</span>
          </button>
          <button class="btn-primary session-start-btn memorize-drill-btn" style="padding:12px 8px; font-size:13px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px;" onclick="app.startMemorizeDrillSession()">
            <div style="display:flex; align-items:center; gap:6px; font-weight:800; font-size:14px;">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"></path>
              </svg>
              মেমোরাইজ ড্রিল
            </div>
            <span style="font-size:10px; font-weight:400; opacity:0.9;">অনলি মুখস্থ ও ঝালাই</span>
          </button>
        `;
      }
    }

    // Render 90 Days Duolingo Map
    const mapContainer = document.getElementById('duolingo-map-container');
    if (mapContainer) {
      this.renderDuolingoMap(mapContainer, mission.day);
    }

    // Render 20 Levels Accordion content
    this.renderLearnLevelsList();
  }

  toggleLearnLevelsList() {
    const el = document.getElementById('curriculum-levels-list');
    const badge = document.getElementById('learn-levels-toggle-badge');
    if (!el) return;
    const isHidden = el.style.display === 'none';
    el.style.display = isHidden ? 'block' : 'none';
    if (badge) badge.textContent = isHidden ? 'ফোল্ড করুন ▾' : 'দেখুন ▸';
  }

  renderDuolingoMap(container, currentDay) {
    let html = '';

    // 3 Major Units
    const units = [
      { unit: 1, startDay: 1, endDay: 30, title: 'পর্ব ১: মৌলিক ভিত্তি', desc: 'অব্যয়, সর্বনাম ও সর্বাধিক ক্রিয়া' },
      { unit: 2, startDay: 31, endDay: 60, title: 'পর্ব ২: রূপতত্ত্ব ও ধাতু', desc: 'ধাতুরূপ, বাব ও বাক্যগঠন' },
      { unit: 3, startDay: 61, endDay: 90, title: 'পর্ব ৩: গভীর ভাবার্থ', desc: 'আয়াত উপলব্ধি ও কুরআনিক প্রয়োগ' }
    ];

    // Checkpoint exam days corresponding to the 20 levels
    const checkpointDays = new Map();
    for (let l = 1; l <= 20; l++) {
      const examDay = Math.min(90, Math.round(l * 4.5));
      checkpointDays.set(examDay, l);
    }

    // Winding offset pattern (Duolingo style S-curve)
    const offsets = [0, 52, 0, -52];

    units.forEach(unit => {
      html += `
        <div class="duo-unit-section">
          <div class="duo-unit-banner">
            <div>
              <div class="duo-unit-title">${unit.title}</div>
              <div class="duo-unit-desc">${unit.desc}</div>
            </div>
            <div class="duo-unit-days">দিন ${unit.startDay} - ${unit.endDay}</div>
          </div>
      `;

      for (let d = unit.startDay; d <= unit.endDay; d++) {
        const xOffset = offsets[(d - 1) % 4];
        const isCurrent = (d === currentDay);
        const isCompleted = this.srs.isDayCompleted(d);
        const targetLevel = Math.min(20, Math.ceil(d / 4.5));
        const lvlData = this.curriculum?.levels?.find(lvl => lvl.level === targetLevel);
        const dayTheme = lvlData ? lvlData.theme : 'শব্দ অনুশীলন';

        let nodeClass = 'duo-node';
        let iconContent = '';
        let clickHandler = '';
        let bubbleContent = '';

        if (isCurrent && isCompleted) {
          nodeClass += ' active completed';
          iconContent = `
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          `;
          clickHandler = `app.openCompletedDayModal(${d})`;
          bubbleContent = `<div class="duo-node-bubble" style="background:#15803d; border-color:#86efac; color:white;">আজকের দিন সম্পন্ন! ✓</div>`;
        } else if (isCurrent) {
          nodeClass += ' active';
          iconContent = `
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4"></polygon>
            </svg>
          `;
          clickHandler = `app.startGuidedDailySession()`;
          bubbleContent = `<div class="duo-node-bubble">আজকের সেশন • শুরু করুন! 🎯</div>`;
        } else if (isCompleted) {
          nodeClass += ' completed';
          iconContent = `
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          `;
          clickHandler = `app.openCompletedDayModal(${d})`;
        } else if (d < currentDay) {
          nodeClass += ' skipped';
          iconContent = `
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          `;
          clickHandler = `app.openCompletedDayModal(${d})`;
        } else {
          nodeClass += ' locked';
          iconContent = `
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          `;
          clickHandler = `app.openDaySkipModal(${d})`;
        }

        html += `
          <div class="duo-node-row">
            <div class="duo-node-wrap" id="duo-day-node-${d}" style="transform: translateX(${xOffset}px);" onclick="${clickHandler}">
              ${bubbleContent}
              <button class="${nodeClass}" title="দিন ${d}: ${dayTheme}">
                ${iconContent}
              </button>
              <div class="duo-node-title">
                ${isCurrent ? '⚡ ' : ''}দিন ${d}
              </div>
              <div class="duo-node-sub">${dayTheme}</div>
            </div>
          </div>
        `;

        // Check if there is a level milestone checkpoint at this day
        if (checkpointDays.has(d)) {
          const cpLevel = checkpointDays.get(d);
          const cpPassed = currentDay > d;
          const cpActive = (currentDay <= d && currentDay > (d - 4.5));
          const cpLocked = currentDay < (d - 4.5);

          html += `
            <div class="duo-node-row" style="margin: 18px 0;">
              <div class="duo-node-wrap" onclick="app.openDaySkipModal(${d})">
                <button class="duo-node checkpoint ${cpLocked ? 'locked' : ''}" title="লেভেল ${cpLevel} সমাপ্তি পরীক্ষা">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="${cpPassed ? '#ffffff' : (cpActive ? '#ffffff' : 'currentColor')}" stroke="currentColor" stroke-width="1.5">
                    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path>
                    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path>
                    <path d="M4 22h16"></path>
                    <path d="M10 14.66V17c0 .55-.45 1-1 1H7v4h10v-4h-2c-.55 0-1-.45-1-1v-2.34"></path>
                    <path d="M18 2H6v7a6 6 0 0 0 12 0V2z"></path>
                  </svg>
                </button>
                <div class="duo-node-title" style="color:var(--primary); font-weight:800;">
                  🏆 লেভেল ${cpLevel} পরীক্ষা
                </div>
                <div class="duo-node-sub">${cpPassed ? '✓ উত্তীর্ণ' : (cpActive ? '⚡ টেস্ট দিন' : '🔒 লক')}</div>
              </div>
            </div>
          `;
        } else if (d < unit.endDay) {
          html += `
            <div class="duo-track-line ${isCompleted ? 'completed' : ''}" style="transform: translateX(${xOffset / 2}px);"></div>
          `;
        }
      }

      html += `</div>`;
    });

    container.innerHTML = html;
  }

  openCompletedDayModal(day) {
    const dayWords = this.vocab.filter(w => w.day === day || w.target_day === day);
    const targetWords = (dayWords && dayWords.length > 0)
      ? dayWords
      : this.vocab.slice(Math.max(0, (day - 1) * 12), day * 12);
    this.buildCustomSession(targetWords, `দিন ${day} রিভিশন ড্রিল`, true);
  }

  renderLearnLevelsList() {
    const container = document.getElementById('curriculum-levels-list');
    if (!container) return;

    const levels = this.curriculum?.levels || [];
    let html = '';

    levels.forEach(lvl => {
      const wordsInLevel = this.vocab.filter(w => w.level === lvl.level);
      const masteredCount = wordsInLevel.filter(w => {
        const r = this.srs.records[w.id];
        return r && (r.state === MasteryState.STRONG || r.state === MasteryState.MASTERED);
      }).length;
      const pct = wordsInLevel.length > 0 ? Math.round((masteredCount / wordsInLevel.length) * 100) : 0;

      const isLevelAvailable = wordsInLevel.length > 0;
      const countLabel = isLevelAvailable ? `${masteredCount}/100 শব্দ` : 'অফলাইন মোডে অনুপলব্ধ';

      html += `
        <div class="screenshot-card" style="padding: 14px; margin-bottom: 10px; ${!isLevelAvailable ? 'opacity:0.75;' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px;">
            <div>
              <span class="mission-badge" style="font-size:11px; margin-bottom:3px; display:inline-block;">লেভেল ${lvl.level}</span>
              <div style="font-size:15px; font-weight:700; color:var(--text-primary);">${lvl.theme}</div>
            </div>
            <div style="text-align:right;">
              <span style="font-size:14px; font-weight:800; color:var(--primary); font-family:'Plus Jakarta Sans';">${pct}%</span>
              <div style="font-size:11px; color:var(--text-muted);">${countLabel}</div>
            </div>
          </div>
          <p style="font-size:12px; color:var(--text-secondary); line-height:1.4; margin-bottom:10px;">${lvl.focus}</p>
          <div class="progress-bar-wrap" style="height:6px; margin-bottom:10px;">
            <div class="progress-bar-fill" style="width: ${pct}%;"></div>
          </div>
          <div style="display:flex; gap:8px;">
            ${isLevelAvailable ? `
              <button class="pill-btn" style="flex:1; border:1px solid var(--border);" onclick="app.showLevelWords(${lvl.level})">শব্দগুলো দেখুন</button>
              <button class="pill-btn active" style="flex:1;" onclick="app.openLevelPractice(${lvl.level})">অনুশীলন</button>
              <button class="pill-btn" style="flex:1; border:1px solid var(--gold); color:var(--gold); font-weight:700;" onclick="app.openLevelLessons(${lvl.level})">📚 লেসনসমূহ</button>
            ` : `
              <button class="pill-btn" style="flex:1; opacity:0.6; border:1px solid var(--border);" disabled title="সম্পূর্ণ ২০০০ শব্দের ডাটা প্রয়োজন">অফলাইনে অনুপলব্ধ</button>
            `}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  showLevelWords(levelNum) {
    this.switchScreen('vocab');
    this.setVocabStatusFilter('all');
    const lvlSelect = document.getElementById('vscreen-level-select');
    if (lvlSelect) {
      lvlSelect.value = levelNum.toString();
    }
    const catSelect = document.getElementById('vscreen-cat-select');
    if (catSelect) catSelect.value = 'all';
    const searchInput = document.getElementById('vscreen-search-input');
    if (searchInput) searchInput.value = '';
    this.filterVocabScreen();
  }

  openLevelPractice(levelNum) {
    const levelWords = this.vocab.filter(w => w.level === levelNum);
    this.buildCustomSession(levelWords, `লেভেল ${levelNum} অনুশীলন`);
  }

  // ---- Small lessons (v1.5.0): a level's 100 words as 10 lessons of 10 ----
  // Lessons are only a presentation grouping over the existing word order;
  // progress is derived live from SRS records (getLessonProgress), so words
  // known via Placement Test / library tick / FSRS reviews count instantly.

  openLevelLessons(levelNum) {
    const title = document.getElementById('level-lessons-title');
    const list = document.getElementById('level-lessons-list');
    if (!list) return;
    const lvlData = this.curriculum?.levels?.find(lvl => lvl.level === levelNum);
    if (title) title.textContent = `লেভেল ${this._bnNum(levelNum)} — ছোট লেসন${lvlData ? `: ${lvlData.theme}` : ''}`;

    const levelWords = this.vocab.filter(w => w.level === levelNum);
    const lessons = getLessonsForLevel(levelWords);

    if (lessons.length === 0) {
      list.innerHTML = `<div style="font-size:13px; color:var(--text-muted); padding:10px 2px;">এই লেভেলের শব্দ এখনো লোড হয়নি।</div>`;
    } else {
      list.innerHTML = lessons.map((lessonWords, idx) => {
        const p = getLessonProgress(lessonWords, this.srs.records, this.srs.completedLessons, levelNum, idx + 1);
        const first = lessonWords[0];
        const last = lessonWords[lessonWords.length - 1];
        return `
          <div class="practice-choice-card" onclick="app.startLessonSession(${levelNum}, ${idx})">
            <div class="practice-choice-icon" style="background:${p.complete ? '#dcfce7' : '#fef3c7'}; color:${p.complete ? '#15803d' : '#b45309'};">${p.complete ? '✓' : this._bnNum(idx + 1)}</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">লেসন ${this._bnNum(idx + 1)}${p.complete ? ' — ✓ সম্পন্ন' : ''}</div>
              <div class="practice-choice-desc">${this._bnNum(p.learned)}/${this._bnNum(p.total)} শেখা • শব্দ ${this.escapeHtml(first ? first.lemma_ar : '')} থেকে ${this.escapeHtml(last ? last.lemma_ar : '')} পর্যন্ত</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>
        `;
      }).join('');
    }
    this.openModal('level-lessons-modal');
  }

  startLessonSession(levelNum, lessonIndex) {
    const levelWords = this.vocab.filter(w => w.level === levelNum);
    const lessons = getLessonsForLevel(levelWords);
    const lessonWords = lessons[lessonIndex];
    if (!lessonWords || lessonWords.length === 0) return;

    this.closeModal('level-lessons-modal');
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }

    this.sessionType = 'lesson';
    this._freePractice = false;
    this._lessonContext = { level: levelNum, lesson: lessonIndex + 1 };
    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    const isKnown = (w) => {
      const r = this.srs.records[w.id];
      return !!r && r.state !== MasteryState.NEW;
    };
    const newWords = lessonWords.filter(w => !isKnown(w));
    const knownWords = lessonWords.filter(isKnown);

    // 1) Cumulative review first: up to 5 already-learned words from outside
    //    this lesson (due/weak first). Known words keep being practised so
    //    they are not forgotten, in mixed directions incl. listening.
    const cumulative = selectCumulativeReviewWords(
      this.vocab, this.srs.records, lessonWords.map(w => w.id), 5);
    const cumulativeTypes = ['bn_to_ar', 'listening', 'ar_to_bn', 'listening_ar', 'bn_to_ar'];
    cumulative.forEach((w, idx) => {
      const qType = cumulativeTypes[idx % cumulativeTypes.length];
      this.sessionQueue.push({
        type: 'active_recall',
        word: w,
        qType,
        cumulativeReview: true,
        stageLabel: `লেসন ${lessonIndex + 1} • পুরনো শব্দের ঝালাই`,
        ...this.generateQuizOptions(w, qType, 'hard')
      });
    });

    // 2) Learn cards ONLY for genuinely new words. Already-known lesson
    //    words get no card again — they are practised in the check below.
    newWords.forEach(w => {
      this.sessionQueue.push({ type: 'new_word', word: w, stageLabel: `লেসন ${lessonIndex + 1} • নতুন শব্দ` });
    });

    // 3) Lesson check: one first-attempt question per lesson word. New words
    //    start ar→bn; known words practise bn→ar / listening / in-ayah (harder, and
    //    confusable neighbours are forced into the options). This check is
    //    what the honest >=8/10 pass rule is scored on.
    let knownIdx = 0;
    lessonWords.forEach(w => {
      const known = isKnown(w);
      // Known words rotate through the harder directions: bn→ar,
      // listening, and recognising the word inside a real ayah
      // (context_ayah, when a verse is available for that word).
      let qType = 'ar_to_bn';
      let verseFields = {};
      if (known) {
        const slot = knownIdx++ % 3;
        qType = slot === 0 ? 'bn_to_ar' : (slot === 1 ? 'listening' : 'context_ayah');
        if (qType === 'context_ayah') {
          const ref = (w.example_references || [])[0];
          const verse = ref ? this.quranVerses[`${ref.surah}:${ref.ayah}`] : null;
          if (verse) {
            verseFields = { ref, verseKey: `${ref.surah}:${ref.ayah}`, verse };
          } else {
            qType = 'bn_to_ar'; // no verse loaded for this word — fall back
          }
        }
      }
      this.sessionQueue.push({
        type: 'active_recall',
        word: w,
        qType,
        ...verseFields,
        lessonCheck: true,
        knownPractice: known,
        stageLabel: `লেসন ${lessonIndex + 1} • ${known ? 'জানা শব্দের প্র্যাকটিস' : 'যাচাই'}`,
        ...this.generateQuizOptions(w, qType, known ? 'hard' : undefined)
      });
    });

    // 4) Reinforcement for new words in the other directions (not scored
    //    toward the 8/10 check): bn→ar and listening.
    newWords.slice(0, 3).forEach(w => {
      this.sessionQueue.push({
        type: 'active_recall', word: w, qType: 'bn_to_ar', reinforcement: true,
        stageLabel: `লেসন ${lessonIndex + 1} • অর্থ থেকে আরবি`,
        ...this.generateQuizOptions(w, 'bn_to_ar')
      });
    });
    newWords.slice(3, 5).forEach(w => {
      this.sessionQueue.push({
        type: 'active_recall', word: w, qType: 'listening', reinforcement: true,
        stageLabel: `লেসন ${lessonIndex + 1} • শুনে চেনা`,
        ...this.generateQuizOptions(w, 'listening')
      });
    });

    this.sessionQueue.push({
      type: 'summary',
      customTitle: `লেভেল ${levelNum} • লেসন ${lessonIndex + 1} শেষ`,
      lessonSummary: true
    });
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  // ================= 3. REVIEW SCREEN =================
  setReviewFilter(filterType) {
    this.reviewFilter = filterType;
    document.querySelectorAll('.review-filter-pill').forEach(p => {
      const isActive = (p.dataset.filter === filterType);
      p.classList.toggle('active', isActive);
      if (isActive && typeof p.scrollIntoView === 'function') {
        p.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
    this.renderReviewScreen();
  }

  renderReviewScreen() {
    const container = document.getElementById('review-screen-body');
    const badge = document.getElementById('review-badge-count');
    if (!container) return;

    let targetWords = [];
    if (this.reviewFilter === 'due') {
      targetWords = this.srs.getDueWords(this.vocab);
    } else if (this.reviewFilter === 'weak') {
      targetWords = this.srs.getWeakWords(this.vocab);
    } else {
      targetWords = this.srs.getActiveLearnedWords(this.vocab);
    }

    if (badge) badge.textContent = `${targetWords.length} বাকি`;

    if (targetWords.length === 0) {
      container.innerHTML = `
        <div style="padding: 30px 16px 10px 16px;">
          <div style="font-size: 46px; margin-bottom: 10px;">🎉✨</div>
          <div style="font-size: 18px; font-weight: 700; color: var(--primary); margin-bottom: 6px;">সব শব্দ রিভিশন শেষ!</div>
          <p style="font-size: 13px; color: var(--text-secondary); max-width: 320px; margin: 0 auto 16px auto; line-height: 1.5;">
            এই মুহূর্তে কোনো শব্দ রিভিউয়ের জন্য বকেয়া নেই। নতুন শব্দ শিখতে আজকের মিশনে যোগ দিন অথবা নিচে থেকে যেকোনো মোডে সরাসরি অনুশীলন করুন।
          </p>
          <button class="btn-primary" style="max-width: 260px; margin: 0 auto 16px auto;" onclick="app.setReviewFilter('all_active')">সকল সক্রিয় শব্দ ঝালাই করুন</button>
        </div>
        ${this.renderPracticeCardsHtml()}
      `;
      return;
    }

    const estMinutes = Math.max(3, Math.round(targetWords.length * 0.5));

    container.innerHTML = `
      <div class="screenshot-card" style="padding: 26px 18px; text-align: center; margin-top: 10px;">
        <div style="font-size: 40px; margin-bottom: 10px;">🔄</div>
        <div style="font-size: 20px; font-weight: 800; color: var(--text-primary); margin-bottom: 4px;">
          ${this.reviewFilter === 'due' ? 'আজকের স্মৃতি পুনরাবৃত্তি' : this.reviewFilter === 'weak' ? 'দুর্বল শব্দ ড্রিল' : 'সকল সক্রিয় শব্দ চর্চা'}
        </div>
        <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 20px;">
          মোট <strong>${targetWords.length}</strong> টি শব্দ | আনুমানিক সময়: <strong>${estMinutes} মিনিট</strong>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px; max-width:320px; margin:0 auto;">
          <button class="btn-primary" style="padding: 14px 24px; font-size: 16px;" onclick="app.startReviewDeckSession()">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
            রিভিউ সেশন শুরু করুন
          </button>
        </div>
      </div>
      ${this.renderPracticeCardsHtml()}
    `;
  }

  renderPracticeCardsHtml() {
    return `
      <div style="margin-top: 24px; text-align: left;">
        <div style="font-size: 15px; font-weight: 800; color: var(--text-primary); margin-bottom: 3px;">
          কী ধরণের অনুশীলন করতে চান?
        </div>
        <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">
          আপনার লক্ষ্য অনুযায়ী পৃথক অনুশীলন মোড নির্বাচন করুন:
        </div>

        <div class="practice-options-grid">
          <!-- Option -1: Free Practice Hub (learned words only, no FSRS effect) -->
          <div class="practice-choice-card" onclick="app.openLearnedPracticeModal()" style="border:1px solid var(--gold);">
            <div class="practice-choice-icon" style="background:#fef3c7; color:#b45309;">🎯</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">পুরনো শব্দের প্র্যাকটিস (Learned Words Practice)</div>
              <div class="practice-choice-desc">ইতিমধ্যে শেখা শব্দগুলো মিশ্র প্রশ্নে (অর্থ, ফ্ল্যাশকার্ড, শব্দ বানানো) মুক্তভাবে ঝালাই করুন — এতে আপনার রিভিউ সময়সূচি বদলাবে না।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 0: Flashcard Practice (Only learned words) -->
          <div class="practice-choice-card" onclick="app.startFlashcardSession()">
            <div class="practice-choice-icon" style="background:#fef3c7; color:#b45309;">🗂️</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">ফ্ল্যাশকার্ড ড্রিল (Flashcard Practice)</div>
              <div class="practice-choice-desc">ইতিমধ্যে শেখা সম্পূর্ণ শব্দগুলো ফ্ল্যাশকার্ডে উল্টেপাল্টে মুখস্থ ঝালাই করুন।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 1: Vocabulary Recall -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('vocab_recall')">
            <div class="practice-choice-icon" style="background:#ecfdf5; color:#059669;">📖</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">শব্দার্থ স্মরণ (Vocabulary Recall)</div>
              <div class="practice-choice-desc">আরবি শব্দ দেখে সঠিক বাংলা ও ইংরেজি অর্থ নির্বাচন।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 2: Meaning to Arabic -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('meaning_recall')">
            <div class="practice-choice-icon" style="background:#eff6ff; color:#2563eb;">✍️</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">অর্থ থেকে শব্দ (Meaning to Arabic)</div>
              <div class="practice-choice-desc">অর্থ দেখে সংশ্লিষ্ট সঠিক মূল আরবি শব্দটি চিহ্নিতকরণ।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 3: Listening Practice -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('listening')">
            <div class="practice-choice-icon" style="background:#fef3c7; color:#d97706;">🔊</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">শ্রবণ অনুশীলন (Listening Practice)</div>
              <div class="practice-choice-desc">বিশুদ্ধ আরবি উচ্চারণ শুনে সঠিক শব্দ ও অর্থ মেলান।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 4: Root & Word Family Practice -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('roots')">
            <div class="practice-choice-icon" style="background:#fdf2f8; color:#db2777;">🌱</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">মূলধাতু ও পরিবার (Root Practice)</div>
              <div class="practice-choice-desc">কুরআনিক শব্দের মূলধাতু (Root) ও একই গোত্রের শব্দ শনাক্তকরণ।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 5: Quran Context Practice -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('quran_context')">
            <div class="practice-choice-icon" style="background:#f0fdf4; color:#15803d;">🕌</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">কুরআন প্রেক্ষাপট (Quran Context)</div>
              <div class="practice-choice-desc">কুরআনের পূর্ণ আয়াতে শব্দের প্রয়োগ ও সঠিক অর্থ পরখ।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>

          <!-- Option 6: Build the Word (Production Practice) -->
          <div class="practice-choice-card" onclick="app.startSpecificPractice('build')">
            <div class="practice-choice-icon" style="background:#eef2ff; color:#4f46e5;">🧩</div>
            <div class="practice-choice-info">
              <div class="practice-choice-title">নিজে বানিয়ে লেখা (Build the Word)</div>
              <div class="practice-choice-desc">বাংলা অর্থ দেখে এলোমেলো অক্ষর টাইল সাজিয়ে সঠিক আরবি শব্দটি নিজে বানান।</div>
            </div>
            <span style="color:var(--text-muted); font-size:16px;">▸</span>
          </div>
        </div>
      </div>
    `;
  }

  startReviewDeckSession() {
    let targetWords = [];
    if (this.reviewFilter === 'due') {
      targetWords = this.srs.getDueWords(this.vocab);
    } else if (this.reviewFilter === 'weak') {
      targetWords = this.srs.getWeakWords(this.vocab);
    } else {
      targetWords = this.srs.getActiveLearnedWords(this.vocab);
    }

    if (targetWords.length === 0) return;
    this.buildCustomSession(targetWords.slice(0, 20), 'রিভিউ সেশন', true);
  }

  // ================= 4. GUIDED DAILY SESSION FLOW =================
  startGuidedDailySession() {
    this.sessionType = 'daily_mission';
    this._freePractice = false;
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }
    const mission = this.srs.getDailyMission(this.vocab);
    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    // Session order (v1.5.1): due reviews FIRST, then the day's new words.
    // Reviews are never capped by the daily new-word budget — the budget
    // (applied inside getDailyMission) only limits mission.newWords, so
    // when today's new words are done this session is reviews only.
    // Review sections are de-duplicated against each other: a word already
    // queued by an earlier bucket is not asked twice in one session.
    const queuedReviewIds = new Set();
    const pushReview = (w, qType, stageLabel) => {
      if (!w || queuedReviewIds.has(w.id)) return;
      queuedReviewIds.add(w.id);
      this.sessionQueue.push({
        type: 'active_recall',
        word: w,
        qType,
        stageLabel,
        ...this.generateQuizOptions(w, qType)
      });
    };

    // 1. বকেয়া রিভিউ (FSRS-due words, most overdue first)
    if (mission.dueWords && mission.dueWords.length > 0) {
      mission.dueWords.forEach((w, idx) => {
        pushReview(w, (idx % 2 === 0) ? 'ar_to_bn' : 'bn_to_ar', 'বকেয়া রিভিউ');
      });
    }

    // 2. কালকের (গতকালের) শব্দ প্র্যাকটিস
    if (mission.yesterdayWords && mission.yesterdayWords.length > 0) {
      mission.yesterdayWords.forEach(w => {
        pushReview(w, 'ar_to_bn', 'কালকের শব্দের প্র্যাকটিস');
      });
    }

    // 3. ৭ দিন আগের শব্দ প্র্যাকটিস
    if (mission.day7AgoWords && mission.day7AgoWords.length > 0) {
      mission.day7AgoWords.forEach(w => {
        pushReview(w, 'bn_to_ar', '৭ দিন আগের শব্দ প্র্যাকটিস');
      });
    }

    // 4. ৩০ দিন আগের শব্দ প্র্যাকটিস
    if (mission.day30AgoWords && mission.day30AgoWords.length > 0) {
      mission.day30AgoWords.forEach(w => {
        pushReview(w, 'ar_to_bn', '৩০ দিন আগের শব্দের প্র্যাকটিস');
      });
    }

    // 5. ওভারঅল দুর্বল শব্দের প্র্যাকটিস
    if (mission.overallWords && mission.overallWords.length > 0) {
      mission.overallWords.forEach(w => {
        pushReview(w, w.root ? 'root_id' : 'ar_to_bn', 'ওভারঅল পুনরাবৃত্তি');
      });
    }

    // 6. আজকের নতুন শব্দ শিখন (Study cards) — দৈনিক বাজেট অনুযায়ী সীমিত
    mission.newWords.forEach(w => {
      this.sessionQueue.push({ type: 'new_word', word: w, stageLabel: 'আজকের নতুন শব্দ' });
    });

    // 7. আজকের নতুন শব্দের প্রাথমিক কুইজ
    mission.newWords.forEach((w, idx) => {
      const qType = (idx % 2 === 0) ? 'ar_to_bn' : 'bn_to_ar';
      this.sessionQueue.push({
        type: 'active_recall',
        word: w,
        qType,
        stageLabel: 'আজকের নতুন শব্দের কুইজ',
        ...this.generateQuizOptions(w, qType)
      });
    });

    // 8. কুরআন আয়াত প্রেক্ষাপট অনুশীলন (সক্রিয় পাঠ ও কুইজ)
    const contextWords = mission.newWords
      .filter(w => w.example_references && w.example_references.length > 0 && this.quranVerses[`${w.example_references[0].surah}:${w.example_references[0].ayah}`])
      .slice(0, 3);

    contextWords.slice(0, 2).forEach(w => {
      const ref = w.example_references[0];
      const verseKey = `${ref.surah}:${ref.ayah}`;
      const verse = this.quranVerses[verseKey];
      if (verse) {
        this.sessionQueue.push({
          type: 'quran_context',
          word: w,
          ref,
          verseKey,
          verse,
          stageLabel: 'আয়াতে শব্দ অনুধাবন'
        });
      }
    });

    contextWords.forEach(w => {
      const ref = w.example_references[0];
      const verseKey = `${ref.surah}:${ref.ayah}`;
      const verse = this.quranVerses[verseKey];
      if (verse) {
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType: 'context_ayah',
          ref,
          verseKey,
          verse,
          stageLabel: 'কুরআন আয়াত প্রেক্ষাপট',
          ...this.generateQuizOptions(w, 'context_ayah')
        });
      }
    });

    // 9. সংক্ষিপ্ত ব্যাকরণ ধারণা
    const dailyGrammar = this.getDailyGrammarSnippet(mission.day);
    if (dailyGrammar) {
      this.sessionQueue.push({
        type: 'mini_grammar',
        concept: dailyGrammar
      });
    }

    // 10. সেশন সমাপ্তি
    this.sessionQueue.push({ type: 'summary' });

    // Switch to session screen
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  startFlashcardSession() {
    this.sessionType = 'flashcard';
    this._freePractice = false;
    this.closeModal('practice-options-modal');

    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }

    // Flashcards only pull from already learned words
    let pool = this.srs.getActiveLearnedWords(this.vocab);
    if (pool.length === 0) {
      // If user hasn't completed lessons yet, use Day 1 words as starting set
      pool = this.vocab.slice(0, 12);
    }

    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    const selectedWords = this.shuffleArray([...pool]).slice(0, 25);
    selectedWords.forEach(w => {
      this.sessionQueue.push({ type: 'flashcard', word: w });
    });

    this.sessionQueue.push({ type: 'summary', customTitle: 'ফ্ল্যাশকার্ড প্র্যাকটিস সমাপ্ত' });
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  buildCustomSession(wordsList, title = 'অনুশীলন', isReviewOnly = false) {
    this.sessionType = isReviewOnly ? 'review' : 'practice';
    this._freePractice = false;
    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    wordsList.slice(0, 15).forEach(w => {
      this.sessionQueue.push({ type: 'review', word: w });
    });

    if (!isReviewOnly && wordsList.length > 3) {
      wordsList.slice(0, 5).forEach((w, idx) => {
        const qType = idx % 2 === 0 ? 'ar_to_bn' : 'bn_to_ar';
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType,
          ...this.generateQuizOptions(w, qType)
        });
      });
    }

    this.sessionQueue.push({ type: 'summary', customTitle: title });
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  // ---- Free Practice hub: পুরনো শব্দের প্র্যাকটিস (v1.5.0) ----
  // Serves ONLY already-learned words (any SRS record beyond NEW). Practice
  // is pure rehearsal: _freePractice makes every answer handler skip
  // srs.rateWord and retry re-queues, so FSRS scheduling is never touched.

  openLearnedPracticeModal() {
    const countEl = document.getElementById('learned-practice-count');
    if (countEl) {
      const learnedCount = this.srs.getActiveLearnedWords(this.vocab).length;
      countEl.textContent = learnedCount > 0
        ? `আপনার শেখা শব্দ: ${this._bnNum(learnedCount)}টি — এখান থেকে ১৫টি প্রশ্ন আসবে।`
        : 'এখনো কোনো শব্দ শেখা হয়নি — আগে কিছু শব্দ শিখে নিন, তারপর এখানে প্র্যাকটিস করতে পারবেন।';
    }
    this.openModal('learned-practice-modal');
  }

  buildPracticeQueue(words) {
    // Mixed question types, cycling: flashcard self-check → build-the-word
    // (where the word is buildable) → meaning MCQ (alternating direction).
    const queue = [];
    words.forEach((w, i) => {
      const slot = i % 3;
      if (slot === 0) {
        queue.push({ type: 'flashcard', word: w, stageLabel: 'প্র্যাকটিস • ফ্ল্যাশকার্ড' });
      } else if (slot === 1) {
        const letters = this.getBuildLetters(w);
        if (letters.length >= 2 && letters.length <= 10) {
          queue.push({ type: 'build_word', word: w, stageLabel: 'প্র্যাকটিস • শব্দ বানান' });
        } else {
          queue.push({ type: 'active_recall', word: w, qType: 'ar_to_bn', stageLabel: 'প্র্যাকটিস • অর্থ', ...this.generateQuizOptions(w, 'ar_to_bn') });
        }
      } else {
        const qType = (i % 2 === 0) ? 'ar_to_bn' : 'bn_to_ar';
        queue.push({ type: 'active_recall', word: w, qType, stageLabel: 'প্র্যাকটিস • অর্থ', ...this.generateQuizOptions(w, qType) });
      }
    });
    return queue;
  }

  beginPracticeSession(words, title) {
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }
    this.sessionType = 'free_practice';
    this._freePractice = true;
    this._practiceMissed = new Map();
    this.sessionQueue = this.buildPracticeQueue(words);
    this.sessionQueue.push({ type: 'summary', customTitle: title, practiceSummary: true });
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  startLearnedPractice(mode) {
    this.closeModal('learned-practice-modal');
    this.closeModal('practice-options-modal');
    const pool = this.srs.getActiveLearnedWords(this.vocab);
    if (pool.length === 0) {
      this.showToast('এখনো কোনো শব্দ শেখা হয়নি — আগে কিছু শব্দ শিখুন।', 'error');
      return;
    }
    const ordered = orderPracticeWords(pool, this.srs.records, mode === 'weak' ? 'weak' : 'random');
    const picked = ordered.slice(0, FREE_PRACTICE_SESSION_SIZE);
    this.beginPracticeSession(picked, mode === 'weak' ? 'পুরনো শব্দের প্র্যাকটিস — দুর্বল শব্দ আগে' : 'পুরনো শব্দের প্র্যাকটিস');
  }

  startMissedPractice() {
    const missed = [...this._practiceMissed.values()];
    if (missed.length === 0) return;
    this.beginPracticeSession(missed, 'ভুল শব্দগুলোর আবার প্র্যাকটিস');
  }

  renderSessionCurrentStep() {
    const container = document.getElementById('session-body-container');
    const stepTitle = document.getElementById('session-step-title');
    const stepCounter = document.getElementById('session-step-counter');
    const progressBar = document.getElementById('session-progress-bar-fill');

    if (!container) return;

    const totalSteps = this.sessionQueue.length;
    const currentStep = this.sessionStepIndex + 1;
    const item = this.sessionQueue[this.sessionStepIndex];

    if (stepCounter) stepCounter.textContent = `${currentStep} / ${totalSteps}`;
    if (progressBar) {
      const pct = Math.round((currentStep / totalSteps) * 100);
      progressBar.style.width = `${pct}%`;
    }

    this.isSessionCardRevealed = false;

    // STEP DISPATCH
    if (item.type === 'review') {
      if (stepTitle) stepTitle.textContent = 'পুনরাবৃত্তি (Active Recall)';
      this.renderSessionReviewCard(item.word);
    } else if (item.type === 'flashcard') {
      if (stepTitle) stepTitle.textContent = 'ফ্ল্যাশকার্ড ড্রিল (Flashcard Practice)';
      this.renderSessionFlashcardCard(item.word);
    } else if (item.type === 'new_word') {
      if (stepTitle) stepTitle.textContent = 'নতুন শব্দ শিখন (See & Understand)';
      this.renderSessionNewWordCard(item.word);
    } else if (item.type === 'active_recall') {
      if (stepTitle) stepTitle.textContent = 'মূল্যায়ন ও স্মরণ পরীক্ষা';
      this.renderSessionQuizCard(item);
    } else if (item.type === 'quran_context') {
      if (stepTitle) stepTitle.textContent = 'কুরআন প্রেক্ষাপট অনুশীলন';
      this.renderSessionQuranContextCard(item);
    } else if (item.type === 'build_word') {
      if (stepTitle) stepTitle.textContent = 'নিজে বানিয়ে লেখা (Build the Word)';
      this.renderSessionBuildCard(item.word);
    } else if (item.type === 'mini_grammar') {
      if (stepTitle) stepTitle.textContent = 'দৈনিক ব্যাকরণ ধারণা';
      this.renderSessionMiniGrammarCard(item.concept);
    } else if (item.type === 'summary') {
      if (stepTitle) stepTitle.textContent = 'সেশন সমাপ্তি';
      this.renderSessionSummaryCard(item);
    }
      container.scrollTop = 0;
    if (typeof window !== 'undefined' && window.scrollTo) { window.scrollTo(0, 0); }
    }

  // Step 1: Review Card (Active Recall + Reveal + Again/Hard/Good/Easy)
  renderSessionReviewCard(word) {
    const container = document.getElementById('session-body-container');
    const r = this.srs.getRecord(word.id);

    container.innerHTML = `
      <div class="session-step-card">
        <span class="session-step-label">স্মৃতি যাচাই (পূর্ববর্তী পড়া শব্দ)</span>
        <div class="flashcard-ar">${word.lemma_ar}</div>
        ${this.srs.settings.transliteration ? `<div class="flashcard-translit">${this.displayTransliteration(word)}</div>` : ''}

        <div id="session-reveal-box" style="display:none; margin-top:16px; border-top:1px solid var(--border); padding-top:16px;">
          <div class="fc-meaning-bn">${word.primary_meaning_bn}</div>
          <div class="fc-meaning-en">${word.primary_meaning_en}</div>
          ${word.root ? `<div style="font-size:12px; color:var(--gold); margin-top:6px;">মূলধাতু: ${word.root} (${word.word_type || word.pos})</div>` : ''}

          ${this.renderAyahContextBlock(word)}
          ${this.renderMemoryCueBox(word)}

          <div class="srs-buttons-row">
            <button class="srs-btn again" onclick="app.submitSessionRating(0)">
              <span class="srs-btn-label">আবার</span>
              <span class="srs-btn-sub">ভুল হয়েছে</span>
            </button>
            <button class="srs-btn hard" onclick="app.submitSessionRating(1)">
              <span class="srs-btn-label">কঠিন</span>
              <span class="srs-btn-sub">দেরিতে মনে এল</span>
            </button>
            <button class="srs-btn good" onclick="app.submitSessionRating(2)">
              <span class="srs-btn-label">ভালো</span>
              <span class="srs-btn-sub">স্বাভাবিক</span>
            </button>
            <button class="srs-btn easy" onclick="app.submitSessionRating(3)">
              <span class="srs-btn-label">সহজ</span>
              <span class="srs-btn-sub">ঝটপট মনে এল</span>
            </button>
          </div>
        </div>

        <button id="session-reveal-btn" class="btn-primary" style="margin-top:20px;" onclick="app.revealSessionCard()">
          👁️ অর্থ দেখুন (Reveal Answer)
        </button>
      </div>
    `;
  }

  revealSessionCard() {
    this.isSessionCardRevealed = true;
    const box = document.getElementById('session-reveal-box');
    const btn = document.getElementById('session-reveal-btn');
    if (box) box.style.display = 'block';
    if (btn) btn.style.display = 'none';
  }

  submitSessionRating(rating) {
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) {
      if (this._freePractice) {
        // Free practice never touches FSRS scheduling — just track misses.
        if (rating === 0) this._practiceMissed.set(item.word.id, item.word);
        this.sessionStats.reviewCount += 1;
      } else {
        this.srs.rateWord(item.word.id, rating);
        this.sessionStats.reviewCount += 1;
      }
    }
    this.nextSessionStep();
  }

  getSurahNameBn(sNum) {
    const names = {
      1: 'আল-ফাতিহা', 2: 'আল-বাক্বারাহ', 3: 'আলে ইমরান', 4: 'আন-নিসা', 5: 'আল-মায়িদাহ',
      6: 'আল-আনআম', 7: 'আল-আরাফ', 8: 'আল-আনফাল', 9: 'আত-তাওবাহ', 10: 'ইউনুস',
      11: 'হুদ', 12: 'ইউসুফ', 13: 'আর-রাদ', 14: 'ইবরাহীম', 15: 'আল-হিজর',
      16: 'আন-নাহল', 17: 'বনী ইসরাঈল', 18: 'আল-কাহফ', 19: 'মারইয়াম', 20: 'ত্ব-হা',
      21: 'আল-আম্বিয়া', 22: 'আল-হজ্জ', 23: 'আল-মুমিনূন', 24: 'আন-নূর', 25: 'আল-ফুরকান',
      26: 'আশ-শুআরা', 27: 'আন-নামল', 28: 'আল-কাসাস', 29: 'আল-আনকাবূত', 30: 'আর-রূম',
      31: 'লুকমান', 32: 'আস-সাজদাহ', 33: 'আল-আহযাব', 34: 'সাবা', 35: 'ফাতির',
      36: 'ইয়াসীন', 37: 'আস-সাফফাত', 38: 'সোয়াদ', 39: 'আয-যুমার', 40: 'গাফির',
      41: 'ফুসসিলাত', 42: 'আশ-শূরা', 43: 'আয-যুখরুফ', 44: 'আদ-দুখান', 45: 'আল-জাসিয়াহ',
      46: 'আল-আহকাফ', 47: 'মুহাম্মদ', 48: 'আল-ফাতহ', 49: 'আল-হুজুরাত', 50: 'ক্বাফ',
      51: 'আয-যারিয়াত', 52: 'আত-তূর', 53: 'আন-নাজম', 54: 'আল-কামার', 55: 'আর-রহমান',
      56: 'আল-ওয়াকিয়াহ', 57: 'আল-হাদীদ', 58: 'আল-মুজাদালাহ', 59: 'আল-হাশর', 60: 'আল-মুমতাহিনাহ',
      61: 'আস-সফ', 62: 'আল-জুমুআহ', 63: 'আল-মুনাফিকূন', 64: 'আত-তাগাবুন', 65: 'আত-তালাক',
      66: 'আত-তাহরীম', 67: 'আল-মুলক', 68: 'আল-কলম', 69: 'আল-হাক্কাহ', 70: 'আল-মাআরিজ',
      71: 'নূহ', 72: 'আল-জ্বিন', 73: 'আল-মুযযাম্মিল', 74: 'আল-মুদ্দাসসির', 75: 'আল-কিয়ামাহ',
      76: 'আদ-দাহর', 77: 'আল-মুরসালাত', 78: 'আন-নাবা', 79: 'আন-নাযিআত', 80: 'আবাসা',
      81: 'আত-তাকভীর', 82: 'আল-ইনফিতার', 83: 'আল-মুতাফফিফীন', 84: 'আল-ইনশিকাক', 85: 'আল-বুরূজ',
      86: 'আত-তারিক', 87: 'আল-আলা', 88: 'আল-গাশিয়াহ', 89: 'আল-ফাজর', 90: 'আল-বালাদ',
      91: 'আশ-শামস', 92: 'আল-লাইল', 93: 'আদ-দুহা', 94: 'আল-ইনশিরাহ', 95: 'আত-তীন',
      96: 'আল-আলাক', 97: 'আল-কদর', 98: 'আল-বাইয়্যিনাহ', 99: 'আয-যিলযাল', 100: 'আল-আদিয়াত',
      101: 'আল-কারিয়াহ', 102: 'আত-তাকাসুর', 103: 'আল-আসর', 104: 'আল-হুমাযাহ', 105: 'আল-ফীল',
      106: 'কুরাইশ', 107: 'আল-মাউন', 108: 'আল-কাউসার', 109: 'আল-কাফিরূন', 110: 'আন-নাসর',
      111: 'আল-লাহাব', 112: 'আল-ইখলাস', 113: 'আল-ফালাক', 114: 'আন-নাস'
    };
    return names[sNum] || `সূরা ${sNum}`;
  }

  isTokenTargetMatch(tok, tokIdx, word, ref) {
    if (ref && Array.isArray(ref.token_indices) && ref.token_indices.length > 0) {
      return ref.token_indices.includes(tokIdx);
    }
    const cleanTarget = this.cleanArabic(word.lemma_ar, true, false);
    const cleanTargetDag = this.cleanArabic(word.lemma_ar, true, true);
    const cleanTok = this.cleanArabic(tok, true, false);
    const cleanTokDag = this.cleanArabic(tok, true, true);
    if (!cleanTarget || !cleanTok) return false;
    const stripPref = (s) => (/^[وفبلكس]/.test(s) && s.length > 2) ? s.slice(1) : s;
    const tStripped = stripPref(cleanTok);
    const tDagStripped = stripPref(cleanTokDag);
    return (
      cleanTok === cleanTarget ||
      cleanTokDag === cleanTarget ||
      cleanTok === cleanTargetDag ||
      tStripped === cleanTarget ||
      tDagStripped === cleanTarget ||
      (cleanTarget.length >= 2 && (cleanTok.includes(cleanTarget) || cleanTokDag.includes(cleanTarget)))
    );
  }

  getHighlightedVerseTokensHtml(verse, word, ref = null) {
    const tokens = (verse.text_ar || '').split(/\s+/);
    return tokens.map((tok, tokIdx) => {
      const isTarget = this.isTokenTargetMatch(tok, tokIdx, word, ref);
      const safeTok = tok.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return `<span class="ayah-word-token ${isTarget ? 'session-ayah-highlight' : ''}" onclick="app.inspectToken('${safeTok}', ${verse.surah}, ${verse.ayah}, ${tokIdx})">${tok}</span>`;
    }).join(' ');
  }

  playVerseAudio(textAr, btnEl = null) {
    if (!textAr) return;
    if (btnEl && btnEl.classList.contains('playing')) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      btnEl.classList.remove('playing');
      const lbl = btnEl.querySelector('span');
      if (lbl) lbl.textContent = 'আয়াত শুনুন';
      return;
    }

    document.querySelectorAll('.ayah-audio-btn.playing').forEach(b => {
      b.classList.remove('playing');
      const l = b.querySelector('span');
      if (l) l.textContent = 'আয়াত শুনুন';
    });

    if (btnEl) {
      btnEl.classList.add('playing');
      const lbl = btnEl.querySelector('span');
      if (lbl) lbl.textContent = 'থামান';
    }

    const resetBtn = () => {
      if (btnEl) {
        btnEl.classList.remove('playing');
        const lbl = btnEl.querySelector('span');
        if (lbl) lbl.textContent = 'আয়াত শুনুন';
      }
    };

    // Strip Quranic pause marks for smoother TTS recitation
    const cleanText = textAr.replace(/[\u06D6-\u06ED]/g, '').trim();
    this.playPronunciation(cleanText, resetBtn, () => {
      resetBtn();
      this.showToast('এই ডিভাইসে আরবি অডিও উচ্চারণ সমর্থিত নয়।', 'error');
    });
  }

  toggleVerseTranslation(boxId, btnEl) {
    const box = document.getElementById(boxId);
    if (!box) return;
    const isHidden = box.classList.toggle('is-hidden');
    if (btnEl) {
      btnEl.innerHTML = isHidden
        ? '👁️ অনুবাদ দেখুন (নিজে অর্থ মিলিয়ে নিন)'
        : '🙈 অনুবাদ লুকান (আবার চেষ্টা করুন)';
    }
  }

  renderMemoryCueBox(word) {
    if (!word) return '';
    const rootKey = word.root ? this.cleanArabic(word.root) : '';
    const siblings = (rootKey && this.rootMap.has(rootKey))
      ? this.rootMap.get(rootKey).filter(s => s.id !== word.id).slice(0, 8)
      : [];
    const commonForms = (word.morphology && Array.isArray(word.morphology.common_forms))
      ? word.morphology.common_forms.slice(0, 5)
      : [];

    if (!word.root && siblings.length === 0 && commonForms.length === 0 && !getBengaliExplanation(word)) {
      return '';
    }

    return `
      <div class="memory-cue-card">
        <div class="memory-cue-header">
          <span>🧠 মনে রাখার কৌশল ও শব্দরূপ</span>
        </div>
        ${word.root ? `<div class="memory-cue-row"><strong>মূলধাতু (Root):</strong> <span style="font-family:'Amiri',serif; font-size:17px; color:var(--gold); font-weight:700;">${word.root}</span> — একই মূলধাতু দিয়ে কুরআনে সংশ্লিষ্ট আরও অর্থ তৈরি হয়।</div>` : ''}
        ${commonForms.length > 0 ? `<div class="memory-cue-row"><strong>কুরআনে প্রচলিত রূপ:</strong> <span style="font-family:'Amiri',serif; font-size:16px; color:var(--primary);">${commonForms.join(' ، ')}</span></div>` : ''}
        ${getBengaliExplanation(word) ? `<div class="memory-cue-row" style="font-size:12px; opacity:0.9;"><strong>বাংলায় ব্যাখ্যা:</strong> ${this.escapeHtml(getBengaliExplanation(word))}</div>` : ''}
        ${siblings.length > 0 ? `
          <div style="font-size:11.5px; color:var(--text-muted); margin-top:8px; font-weight:700;">একই পরিবারের শব্দ (যেকোনোটিতে ট্যাপ করলে বিস্তারিত খুলবে):</div>
          <div class="memory-siblings-row">
            ${siblings.map(s => `<span class="memory-sibling-chip" style="cursor:pointer;" onclick="app.openWordDetail('${s.id}')" title="${this.escapeHtml(s.primary_meaning_en || '')}"><span class="memory-sibling-ar">${s.lemma_ar}</span><span>${this.escapeHtml(s.primary_meaning_bn)}</span></span>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  renderWordVerseCard(word, options = {}) {
    const {
      hideTranslationInitially = false,
      hideMeaningForRecall = false,
      marginStyle = 'margin: 14px 0 10px 0;',
      showEnglish = false
    } = options;

    const ref = (word && word.example_references && word.example_references[0]) ? word.example_references[0] : null;
    const verseKey = ref ? `${ref.surah}:${ref.ayah}` : '';
    const v = verseKey ? this.quranVerses[verseKey] : null;

    if (!ref || !v) {
      return '';
    }

    const tokensHtml = this.getHighlightedVerseTokensHtml(v, word, ref);
    const surahName = this.getSurahNameBn(v.surah);
    const isRootFamily = ref.match_type === 'root_family';
    const matchTagText = isRootFamily
      ? `মূলধাতু থেকে প্রয়োগ (${ref.matched_root || word.root || 'মূল'})`
      : 'কুরআনের আয়াত থেকে সরাসরি প্রেক্ষাপট';

    const uid = `vtrans-${++this._verseAudioCounter}`;
    const safeVerseAr = (v.text_ar || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    const spotlightHtml = (!hideMeaningForRecall && ref.matched_form_ar) ? `
      <div class="ayah-spotlight-bar">
        <span>আয়াতে ব্যবহৃত রূপ: <strong class="ayah-spotlight-ar">${ref.matched_form_ar}</strong></span>
        <span style="font-weight:700; color:var(--primary);">অর্থ: ${this.escapeHtml(word.primary_meaning_bn)}</span>
      </div>
    ` : '';

    const translationInner = `
      <div class="ayah-bn-translation" style="direction:ltr; text-align:left; font-size:13.5px;">${v.text_bn}</div>
      ${showEnglish && v.text_en ? `<div class="ayah-en-translation" style="direction:ltr; text-align:left;">${v.text_en}</div>` : ''}
    `;

    const translationSection = hideTranslationInitially ? `
      <div class="ayah-recall-wrap">
        <button type="button" class="ayah-recall-toggle-btn" onclick="app.toggleVerseTranslation('${uid}', this)">
          👁️ অনুবাদ দেখুন (নিজে অর্থ মিলিয়ে নিন)
        </button>
        <div id="${uid}" class="ayah-translation-box is-hidden">
          ${translationInner}
        </div>
      </div>
    ` : `<div class="ayah-translation-box">${translationInner}</div>`;

    return `
      <div class="ayah-card" style="${marginStyle} text-align:right;">
        <div class="ayah-meta" style="direction:ltr; text-align:left; gap:8px; flex-wrap:wrap;">
          <span class="ayah-match-tag">🕌 ${matchTagText}</span>
          <div style="display:flex; align-items:center; gap:8px;">
            <span>সূরা ${surahName} (${v.surah}:${v.ayah})</span>
            <button type="button" class="ayah-audio-btn" onclick="app.playVerseAudio('${safeVerseAr}', this)">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
              <span>আয়াত শুনুন</span>
            </button>
          </div>
        </div>
        ${spotlightHtml}
        <div class="ayah-arabic-text" style="font-size:21px; line-height:2.05;">${tokensHtml}</div>
        ${translationSection}
      </div>
    `;
  }

  /**
   * "আয়াতে ব্যবহার" context block: the word inside a real Quranic verse —
   * Arabic text with the target word highlighted, the Bengali translation,
   * and the সূরা/আয়াত reference label. Returns '' when the word has no
   * usable example verse, so cards never render an empty block.
   */
  renderAyahContextBlock(word) {
    const inner = this.renderWordVerseCard(word, { hideTranslationInitially: false, marginStyle: 'margin: 0;' });
    if (!inner) return '';
    return `
      <div style="margin-top:14px;">
        <div style="font-size:13px; font-weight:800; color:var(--text-primary); margin-bottom:8px; text-align:left;">📖 আয়াতে ব্যবহার</div>
        ${inner}
      </div>
    `;
  }

  // Step 1B: Flashcard Card (Only already learned words)
  renderSessionFlashcardCard(word) {
    const container = document.getElementById('session-body-container');
    const verseHtml = this.renderAyahContextBlock(word);
    const memoryHtml = this.renderMemoryCueBox(word);

    container.innerHTML = `
      <div class="session-step-card" style="text-align:center;">
        <span class="session-step-label">🗂️ ফ্ল্যাশকার্ড • সক্রিয় স্মৃতি ঝালাই</span>

        <div style="display:flex; justify-content:center; align-items:center; gap:8px; margin: 12px 0 6px 0;">
          <div class="flashcard-ar" style="font-size:52px;">${word.lemma_ar}</div>
          <button class="icon-btn" onclick="app.playPronunciation('${word.lemma_ar}')" title="উচ্চারণ শুনুন">
            <svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
          </button>
        </div>

        ${this.srs.settings.transliteration ? `<div class="flashcard-translit" style="font-size:16px; margin-bottom:8px;">${this.displayTransliteration(word)}</div>` : ''}

        <div style="display:flex; justify-content:center; gap:8px; margin-bottom:12px;">
          <span class="word-badge">${word.pos} (${word.word_type || 'শব্দ'})</span>
          ${word.root ? `<span class="word-badge" style="color:var(--gold);">মূলধাতু: ${word.root}</span>` : ''}
        </div>

        <div id="flashcard-reveal-box" style="display:none; margin-top:14px; border-top:1px solid var(--border); padding-top:16px;">
          <div class="fc-meaning-bn" style="font-size:24px; color:var(--primary); font-weight:700;">${word.primary_meaning_bn}</div>
          <div class="fc-meaning-en" style="font-size:14px; color:var(--text-secondary); margin-top:4px;">${word.primary_meaning_en}</div>

          ${verseHtml}
          ${memoryHtml}

          <div style="font-size:12px; color:var(--text-muted); margin: 16px 0 10px 0;">
            আপনি কি এই শব্দটির সঠিক অর্থ মনে করতে পেরেছেন?
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            <button class="pill-btn" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:12px 8px; font-weight:700; font-size:14px; border-radius:14px; cursor:pointer;" onclick="app.submitFlashcardRating(0)">
              ✕ পারি না / ভুল হয়েছে
              <div style="font-size:10px; font-weight:400; opacity:0.85; margin-top:2px;">(বারবার আসবে ও চর্চা হবে)</div>
            </button>
            <button class="pill-btn" style="background:#dcfce7; color:#15803d; border:1px solid #86efac; padding:12px 8px; font-weight:700; font-size:14px; border-radius:14px; cursor:pointer;" onclick="app.submitFlashcardRating(2)">
              ✓ পারি / মনে আছে
              <div style="font-size:10px; font-weight:400; opacity:0.85; margin-top:2px;">(আয়ত্তে রয়েছে)</div>
            </button>
          </div>
        </div>

        <button id="flashcard-reveal-btn" class="btn-primary" style="margin-top:16px;" onclick="app.revealFlashcardCard()">
          👁️ অর্থ দেখুন (Reveal Answer)
        </button>
      </div>
    `;
  }

  revealFlashcardCard() {
    this.isSessionCardRevealed = true;
    const box = document.getElementById('flashcard-reveal-box');
    const btn = document.getElementById('flashcard-reveal-btn');
    if (box) box.style.display = 'block';
    if (btn) btn.style.display = 'none';
  }

  submitFlashcardRating(rating) {
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) {
      if (this._freePractice) {
        // Free practice: no FSRS rating, no re-queue — only the missed list.
        if (rating === 0) this._practiceMissed.set(item.word.id, item.word);
        this.sessionStats.reviewCount += 1;
        try { if (navigator.vibrate) navigator.vibrate(rating === 0 ? 45 : 25); } catch (e) {}
        this.nextSessionStep();
        return;
      }
      this.srs.rateWord(item.word.id, rating);
      this.sessionStats.reviewCount += 1;

      // If user rating is 0 (পারি না), this is a signal that more practice is needed!
      // Add the word again to the session queue so it appears again in the same flashcard session!
      if (rating === 0) {
        // Insert 3 steps later or before summary
        const summaryIdx = this.sessionQueue.findIndex(it => it.type === 'summary');
        const insertIdx = summaryIdx !== -1
          ? Math.min(summaryIdx, this.sessionStepIndex + 3)
          : this.sessionQueue.length;
        this.sessionQueue.splice(insertIdx, 0, { type: 'flashcard', word: item.word, isRetry: true });

        // Light haptic feedback
        try { if (navigator.vibrate) navigator.vibrate(45); } catch(e){}
      } else {
        try { if (navigator.vibrate) navigator.vibrate(25); } catch(e){}
      }
    }
    this.nextSessionStep();
  }

  /**
   * Split a word into the base letters used by the tile-building practice:
   * the cleaned lemma (tashkeel/diacritics and spaces stripped by
   * cleanArabic) split into code points. Tiles therefore use the same
   * normalized letter forms the learner sees in the word lists.
   */
  getBuildLetters(word) {
    if (!word || !word.lemma_ar) return [];
    const cleaned = this.cleanArabic(word.lemma_ar);
    return [...cleaned].filter(ch => ch.trim().length > 0);
  }

  // Step: Build the Word (production practice with letter tiles)
  renderSessionBuildCard(word) {
    const container = document.getElementById('session-body-container');
    if (!container || !word) return;
    const letters = this.getBuildLetters(word);

    // (Re)initialise the tile state when a new build item becomes current.
    if (!this._buildState || this._buildState.wordId !== word.id || this._buildState.stepIndex !== this.sessionStepIndex) {
      const tiles = letters.map((ch, i) => ({ ch, key: i }));
      let shuffled = this.shuffleArray([...tiles]);
      if (letters.length > 1 && shuffled.map(t => t.ch).join('') === letters.join('')) {
        shuffled = this.shuffleArray([...tiles]);
      }
      this._buildState = {
        wordId: word.id,
        stepIndex: this.sessionStepIndex,
        tiles: shuffled,
        built: [], // tile keys, in build order
        attempts: 0,
        done: false,
        wasCorrect: false,
        gaveUp: false,
        lastWrong: false
      };
    }
    const st = this._buildState;
    const usedKeys = new Set(st.built);
    const builtTiles = st.built.map(k => st.tiles.find(t => t.key === k)).filter(Boolean);
    const freeTiles = st.tiles.filter(t => !usedKeys.has(t.key));

    const builtHtml = st.done
      ? `<div class="build-area ${st.wasCorrect ? 'build-area-correct' : 'build-area-wrong'}" dir="rtl">${letters.map(ch => `<span class="build-letter locked">${ch}</span>`).join('')}</div>`
      : `<div class="build-area" dir="rtl">${builtTiles.length > 0
          ? builtTiles.map((t, pos) => `<span class="build-letter" onclick="app.buildRemoveAt(${pos})" title="সরাতে ট্যাপ করুন">${t.ch}</span>`).join('')
          : '<span class="build-area-hint">নিচের টাইল ট্যাপ করে এখানে শব্দ বানান</span>'}</div>`;

    const tilesHtml = st.done ? '' : `
      <div class="build-tiles-row" dir="rtl">
        ${freeTiles.map(t => `<button type="button" class="build-tile" onclick="app.buildTapTile(${t.key})">${t.ch}</button>`).join('')}
      </div>
    `;

    let feedbackHtml = '';
    if (st.done && st.wasCorrect) {
      feedbackHtml = `<div class="build-feedback build-feedback-ok">✅ সঠিক হয়েছে! শব্দটি: <span style="font-family:'Amiri',serif; font-size:20px;">${word.lemma_ar}</span> — ${this.escapeHtml(word.primary_meaning_bn)}</div>`;
    } else if (st.done && st.gaveUp) {
      feedbackHtml = `<div class="build-feedback build-feedback-bad">সঠিক শব্দটি ছিল: <span style="font-family:'Amiri',serif; font-size:20px;">${word.lemma_ar}</span> — ${this.escapeHtml(word.primary_meaning_bn)}</div>`;
    } else if (st.lastWrong) {
      feedbackHtml = `<div class="build-feedback build-feedback-bad">❌ মেলেনি — অক্ষরগুলো আবার সাজিয়ে চেষ্টা করুন (চেষ্টা: ${st.attempts})</div>`;
    }

    const actionsHtml = st.done ? `
      <button class="btn-primary" style="margin-top:14px;" onclick="app.nextSessionStep()">পরবর্তী ➜</button>
    ` : `
      <div style="display:flex; gap:8px; margin-top:14px; flex-wrap:wrap;">
        <button class="btn-primary" style="flex:1;" onclick="app.buildCheck()">✓ যাচাই করুন</button>
        <button class="pill-btn" style="border:1px solid var(--border); padding:10px 14px;" onclick="app.buildClear()">🗑️ মুছুন</button>
        <button class="pill-btn" style="border:1px solid var(--border); padding:10px 14px;" onclick="app.buildGiveUp()">সঠিক শব্দটি দেখুন</button>
      </div>
    `;

    container.innerHTML = `
      <div class="session-step-card" style="text-align:center;">
        <span class="session-step-label">🧩 নিজে বানিয়ে লেখা • অর্থ দেখে আরবি শব্দ বানান</span>

        <div class="fc-meaning-bn" style="font-size:24px; margin-top:14px;">${word.primary_meaning_bn}</div>
        <div class="fc-meaning-en" style="font-size:14px; color:var(--text-secondary); margin-top:2px;">${word.primary_meaning_en}</div>
        <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <span class="word-badge">${word.pos} (${word.word_type || 'শব্দ'})</span>
          ${this.srs.settings.transliteration && word.transliteration ? `<span class="word-badge">উচ্চারণ: ${this.displayTransliteration(word)}</span>` : ''}
          <span class="word-badge">অক্ষর সংখ্যা: ${letters.length}</span>
        </div>

        ${builtHtml}
        ${tilesHtml}
        ${feedbackHtml}
        ${actionsHtml}

        <div style="font-size:11.5px; color:var(--text-muted); margin-top:12px;">
          টাইল ট্যাপ করলে অক্ষর উপরে বসবে; বসানো অক্ষরে ট্যাপ করলে তা ফিরে যাবে। সেশন ছাড়তে উপরের ‹ বোতাম চাপুন।
        </div>
      </div>
    `;
  }

  buildTapTile(key) {
    const st = this._buildState;
    if (!st || st.done) return;
    if (!st.built.includes(key)) st.built.push(key);
    st.lastWrong = false;
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) this.renderSessionBuildCard(item.word);
  }

  buildRemoveAt(pos) {
    const st = this._buildState;
    if (!st || st.done) return;
    if (pos >= 0 && pos < st.built.length) st.built.splice(pos, 1);
    st.lastWrong = false;
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) this.renderSessionBuildCard(item.word);
  }

  buildClear() {
    const st = this._buildState;
    if (!st || st.done) return;
    st.built = [];
    st.lastWrong = false;
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) this.renderSessionBuildCard(item.word);
  }

  buildCheck() {
    const st = this._buildState;
    const item = this.sessionQueue[this.sessionStepIndex];
    if (!st || st.done || !item || !item.word) return;
    const word = item.word;
    const target = this.getBuildLetters(word).join('');
    const builtStr = st.built.map(k => {
      const t = st.tiles.find(tile => tile.key === k);
      return t ? t.ch : '';
    }).join('');

    st.attempts += 1;
    if (builtStr === target) {
      st.done = true;
      st.wasCorrect = true;
      st.lastWrong = false;
      // First-try success counts as Easy, a retry success as Good.
      // Free practice skips the rating entirely (no FSRS mutation).
      if (!this._freePractice) {
        this.srs.rateWord(word.id, st.attempts === 1 ? 3 : 2);
      }
      this.sessionStats.quizCorrect += 1;
      this.sessionStats.quizTotal += 1;
      this.sessionStats.reviewCount += 1;
      try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
    } else {
      st.lastWrong = true;
      try { if (navigator.vibrate) navigator.vibrate(45); } catch (e) {}
    }
    this.renderSessionBuildCard(word);
  }

  buildGiveUp() {
    const st = this._buildState;
    const item = this.sessionQueue[this.sessionStepIndex];
    if (!st || st.done || !item || !item.word) return;
    const word = item.word;
    st.done = true;
    st.gaveUp = true;
    st.wasCorrect = false;
    st.lastWrong = false;
    if (this._freePractice) {
      this._practiceMissed.set(word.id, word);
    } else {
      this.srs.rateWord(word.id, 0);
    }
    this.sessionStats.quizTotal += 1;
    this.sessionStats.reviewCount += 1;
    try { if (navigator.vibrate) navigator.vibrate(45); } catch (e) {}
    this.renderSessionBuildCard(word);
  }

  // Step 2: New Word (See & Understand)
  renderSessionNewWordCard(word) {
    const container = document.getElementById('session-body-container');
    const verseHtml = this.renderAyahContextBlock(word);
    const memoryHtml = this.renderMemoryCueBox(word);

    container.innerHTML = `
      <div class="session-step-card" style="text-align:center;">
        <span class="session-step-label">নতুন শব্দ আত্মস্থ করুন</span>

        <div style="display:flex; justify-content:center; align-items:center; gap:8px;">
          <div class="arabic-lemma" style="font-size:52px;">${word.lemma_ar}</div>
          <button class="icon-btn" onclick="app.playPronunciation('${word.lemma_ar}')" title="উচ্চারণ শুনুন">
            <svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
          </button>
        </div>

        ${this.srs.settings.transliteration ? `<div class="ar-translit" style="font-size:16px; margin-bottom:10px;">${this.displayTransliteration(word)}</div>` : ''}

        <div style="background:var(--surface-alt); border-radius:var(--radius-lg); padding:16px; margin:12px 0;">
          <div class="word-bn-title" style="font-size:22px; margin-bottom:4px;">${word.primary_meaning_bn}</div>
          <div class="word-en-sub" style="font-size:14px;">${word.primary_meaning_en}</div>
          <div style="margin-top:8px; display:flex; justify-content:center; flex-wrap:wrap; gap:8px;">
            <span class="word-badge">${word.pos} (${word.word_type || 'শব্দ'})</span>
            ${word.root ? `<span class="word-badge" style="color:var(--gold);">মূলধাতু: ${word.root}</span>` : ''}
          </div>
        </div>

        ${verseHtml}
        ${memoryHtml}

        <button class="btn-primary" style="margin-top:14px;" onclick="app.confirmLearnedNewWord()">
          ✓ বুঝেছি / মনে রাখব (পরবর্তী ধাপ)
        </button>
        <button class="pill-btn" style="margin-top:10px; width:100%; border:1px dashed var(--border); padding:12px;" onclick="app.skipKnownNewWord()">
          আগে থেকেই জানি — কার্ড বাদ দিয়ে কুইজে যাচাই করুন
        </button>
        <div style="font-size:11px; color:var(--text-muted); margin-top:8px;">কার্ড দেখলেই শেখা ধরা হবে না; কুইজে ঠিক উত্তরেই অগ্রগতি গোনা হবে।</div>
      </div>
    `;
  }

  confirmLearnedNewWord() {
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) {
      // Honest progress: merely viewing a card does NOT mark the word
      // learned. The FSRS record is created by the quiz answer that
      // follows (correct -> Good, wrong -> Again + retry).
      this.sessionStats.newCount += 1;
    }
    this.nextSessionStep();
  }

  // "আগে থেকেই জানি": skip the teaching card, but the word is still
  // verified in the quiz — a wrong answer sends it to retry like any other.
  skipKnownNewWord() {
    const item = this.sessionQueue[this.sessionStepIndex];
    if (item && item.word) {
      item.skippedAsKnown = true;
      const check = this.sessionQueue.find(it => it.lessonCheck && it.word && it.word.id === item.word.id);
      if (check) check.knownPractice = true;
    }
    this.nextSessionStep();
  }

  // Step 3: Active Recall Quiz
  renderSessionQuizCard(item) {
    const container = document.getElementById('session-body-container');
    const word = item.word;

    let questionHeader = '';
    let questionPrompt = '';

    if (item.qType === 'ar_to_bn') {
      questionHeader = 'আরবি শব্দের অর্থ কোনটি?';
      questionPrompt = `
        <div style="display:flex; align-items:center; justify-content:center; gap:8px;">
          <div class="flashcard-ar" style="font-size:48px; margin: 8px 0;">${word.lemma_ar}</div>
          <button class="icon-btn" onclick="app.playPronunciation('${word.lemma_ar}')" title="উচ্চারণ শুনুন">
            <svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
          </button>
        </div>
      `;
    } else if (item.qType === 'bn_to_ar') {
      questionHeader = 'এই অর্থটির আরবি শব্দ কোনটি?';
      questionPrompt = `<div class="word-bn-title" style="font-size:24px; color:var(--primary); margin: 14px 0;">${word.primary_meaning_bn}</div>`;
    } else if (item.qType === 'listening') {
      questionHeader = 'উচ্চারণ শুনে সঠিক অর্থ চিহ্নিত করুন:';
      questionPrompt = `
        <div style="margin: 16px 0;">
          <button class="word-detail-audio-btn" style="font-size:16px; padding:10px 20px;" onclick="app.playPronunciation('${word.lemma_ar}')">
            🔊 আরবি উচ্চারণ শুনুন
          </button>
          <div style="font-size:11px; color:var(--text-muted); margin-top:8px;">(বোতামে চাপ দিয়ে আবার শুনুন)</div>
        </div>
      `;
    } else if (item.qType === 'listening_ar') {
      questionHeader = 'উচ্চারণ শুনে কোন আরবি শব্দটি বলা হয়েছে তা চিহ্নিত করুন:';
      questionPrompt = `
        <div style="margin: 16px 0;">
          <button class="word-detail-audio-btn" style="font-size:16px; padding:10px 20px;" onclick="app.playPronunciation('${word.lemma_ar}')">
            🔊 আরবি উচ্চারণ শুনুন
          </button>
          <div style="font-size:11px; color:var(--text-muted); margin-top:8px;">(বোতামে চাপ দিয়ে আবার শুনুন)</div>
        </div>
      `;
    } else if (item.qType === 'root_id') {
      questionHeader = 'এই শব্দটির সঠিক মূলধাতু (Root) কোনটি?';
      questionPrompt = `<div class="flashcard-ar" style="font-size:46px; margin: 8px 0;">${word.lemma_ar}</div><div style="font-size:14px; color:var(--text-muted);">${word.primary_meaning_bn}</div>`;
    } else if (item.qType === 'family_id') {
      questionHeader = 'একই মূলধাতুর গোত্রভুক্ত শব্দ কোনটি?';
      questionPrompt = `<div class="flashcard-ar" style="font-size:46px; margin: 8px 0;">${word.lemma_ar}</div><div style="font-size:13px; color:var(--gold);">মূলধাতু: ${word.root || '-'}</div>`;
    } else if (item.qType === 'context_ayah') {
      questionHeader = 'কুরআনিক আয়াত প্রেক্ষাপটে হাইলাইট করা শব্দটির অর্থ চিহ্নিত করুন:';
      let snippet = '';
      if (item.verse) {
        const ref = item.ref || (word.example_references && word.example_references[0]) || null;
        const tokensHtml = this.getHighlightedVerseTokensHtml(item.verse, word, ref);
        const safeVerseAr = (item.verse.text_ar || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const surahName = this.getSurahNameBn(item.verse.surah);
        const matchedForm = (ref && ref.matched_form_ar) ? ref.matched_form_ar : word.lemma_ar;
        const hintId = `ctx-hint-${++this._verseAudioCounter}`;
        const hintText = `${word.root ? `মূলধাতু: ${word.root} • ` : ''}শব্দশ্রেণি: ${word.pos || 'শব্দ'}${ref && ref.match_type === 'root_family' ? ` • একই মূলের রূপ: ${matchedForm}` : ''}`;

        snippet = `
          <div class="ayah-card" style="padding:12px 14px; margin:10px 0 12px 0; text-align:right; background:var(--surface-alt);">
            <div class="ayah-meta" style="direction:ltr; text-align:left; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
              <span>সূরা ${surahName} (${item.verse.surah}:${item.verse.ayah})</span>
              <button type="button" class="ayah-audio-btn" onclick="app.playVerseAudio('${safeVerseAr}', this)">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
                <span>আয়াত শুনুন</span>
              </button>
            </div>
            <div class="ayah-arabic-text" style="font-size:22px; line-height:2.05; margin-bottom:6px;">${tokensHtml}</div>
            <div style="direction:ltr; text-align:left; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:6px;">
              <button type="button" class="pill-btn" style="font-size:11px; padding:5px 10px; border:1px solid var(--border); background:var(--surface);" onclick="const h=document.getElementById('${hintId}'); if(h) h.style.display = h.style.display==='none' ? 'block' : 'none';">
                💡 ইঙ্গিত দেখুন
              </button>
              <span style="font-size:12px; color:var(--text-secondary);">আয়াতে রূপ: <strong style="font-family:'Amiri',serif; font-size:17px; color:var(--primary);">${matchedForm}</strong></span>
            </div>
            <div id="${hintId}" style="display:none; direction:ltr; text-align:left; margin-top:8px; font-size:12px; color:var(--gold); font-weight:600;">
              ${this.escapeHtml(hintText)}
            </div>
          </div>
        `;
      }
      questionPrompt = `
        ${snippet}
        <div style="font-size:13px; color:var(--text-secondary); margin-bottom:6px;">আয়াতে নির্দেশিত <strong class="arabic-lemma" style="font-size:24px; color:var(--primary);">${word.lemma_ar}</strong> শব্দটির অর্থ কোনটি?</div>
      `;
    } else {
      questionHeader = 'সঠিক অর্থ নির্বাচন করুন:';
      questionPrompt = `<div class="flashcard-ar" style="font-size:46px; margin: 10px 0;">${word.lemma_ar}</div>`;
    }

    let optionsHtml = '';
    item.options.forEach((opt, idx) => {
      optionsHtml += `
        <button class="quiz-opt-btn" id="quiz-opt-${idx}" onclick="app.submitQuizAnswer(${idx}, ${item.correctIndex})">
          <span>${opt}</span>
          <span class="quiz-indicator" id="quiz-ind-${idx}"></span>
        </button>
      `;
    });

    container.innerHTML = `
      <div class="session-step-card">
        <span class="session-step-label">সক্রিয় স্মরণ ও কুইজ</span>
        <div style="font-size:15px; font-weight:700; color:var(--text-primary); margin-bottom:8px;">${questionHeader}</div>
        ${questionPrompt}

        <div style="margin-top:16px;" id="quiz-options-group">
          ${optionsHtml}
        </div>

        <div id="quiz-feedback-box" style="display:none; margin-top:14px; text-align:left;">
          <!-- Feedback filled dynamically -->
        </div>

        <button id="quiz-next-btn" class="btn-primary" style="display:none; margin-top:16px;" onclick="app.nextSessionStep()">
          পরবর্তী প্রশ্ন ▸
        </button>
      </div>
    `;

    // Auto play audio for listening question types
    if (item.qType === 'listening' || item.qType === 'listening_ar') {
      setTimeout(() => {
        this.playPronunciation(word.lemma_ar);
      }, 300);
    }
  }

  generateQuizOptions(targetWord, qType, difficulty) {
    // Difficulty ramp (v1.5.1): confusable distractors (v1.5.0 — same root
    // family, then similar written form, then same level / part of speech)
    // are used ONLY for established words (SRS state FAMILIAR or beyond).
    // A word still in first learning (NEW / LEARNING) gets EASY options —
    // clearly dissimilar words — so first encounters teach the word itself
    // instead of tripping the learner on look-alike neighbours. Callers may
    // pass difficulty ('easy' | 'hard') explicitly; otherwise it is derived
    // from the target word's own SRS record, which covers every session
    // type consistently. Both generators guarantee no option can duplicate
    // the correct answer's text. (root_id / family_id questions keep their
    // own root-aware option logic below, untouched.)
    const mode = confusableWordIds(targetWord.id).length > 0
      ? 'hard'
      : ((difficulty === 'easy' || difficulty === 'hard')
        ? difficulty
        : getQuizDifficulty(this.srs ? this.srs.records[targetWord.id] : null));
    const shuffledDistractors = mode === 'hard'
      ? pickDistractorWords(targetWord, this.vocab, 3)
      : pickEasyDistractorWords(targetWord, this.vocab, 3);
    const choices = [targetWord, ...shuffledDistractors];
    const shuffledChoices = this.shuffleArray(choices);

    let options = [];
    let correctIndex = 0;

    if (qType === 'ar_to_bn' || qType === 'listening' || qType === 'context_ayah') {
      options = shuffledChoices.map(c => c.primary_meaning_bn);
      correctIndex = shuffledChoices.findIndex(c => c.id === targetWord.id);
    } else if (qType === 'bn_to_ar' || qType === 'listening_ar') {
      options = shuffledChoices.map(c => c.lemma_ar);
      correctIndex = shuffledChoices.findIndex(c => c.id === targetWord.id);
    } else if (qType === 'root_id') {
      const correctRoot = targetWord.root || 'কুরআনিক মূল';
      // Pick genuine roots from vocabulary
      const validRootsFromVocab = Array.from(new Set(this.vocab.filter(w => w.root && w.root !== correctRoot).map(w => w.root)));
      const altRoots = this.shuffleArray(validRootsFromVocab).slice(0, 3);
      const rootChoices = this.shuffleArray([correctRoot, ...altRoots]);
      options = rootChoices;
      correctIndex = rootChoices.indexOf(correctRoot);
    } else if (qType === 'family_id') {
      // Find a sibling from same root
      let sibling = null;
      if (targetWord.root && this.rootMap.has(targetWord.root)) {
        const sibs = this.rootMap.get(targetWord.root).filter(w => w.id !== targetWord.id);
        if (sibs.length > 0) sibling = this.shuffleArray(sibs)[0];
      }
      const correctWord = sibling || targetWord;
      const otherWords = this.shuffleArray(this.vocab.filter(w => w.root !== targetWord.root)).slice(0, 3);
      const famChoices = this.shuffleArray([correctWord, ...otherWords]);
      options = famChoices.map(c => `${c.lemma_ar} (${c.primary_meaning_bn})`);
      correctIndex = famChoices.findIndex(c => c.id === correctWord.id);
    } else {
      options = shuffledChoices.map(c => `${c.primary_meaning_bn} (${c.pos})`);
      correctIndex = shuffledChoices.findIndex(c => c.id === targetWord.id);
    }

    return { options, correctIndex };
  }

  submitQuizAnswer(selectedIndex, correctIndex) {
    const optButtons = document.querySelectorAll('.quiz-opt-btn');
    optButtons.forEach(btn => btn.style.pointerEvents = 'none');

    const feedbackBox = document.getElementById('quiz-feedback-box');
    const nextBtn = document.getElementById('quiz-next-btn');
    const isCorrect = (selectedIndex === correctIndex);
    const item = this.sessionQueue[this.sessionStepIndex];
    const word = item ? item.word : null;

    // Remember the per-word result so the Skip Exam summary can rate each
    // word by the learner's OWN answer for that word (not a blanket rating).
    if (item) item.userCorrect = isCorrect;

    this.sessionStats.quizTotal += 1;
    if (isCorrect) this.sessionStats.quizCorrect += 1;

    // FSRS rating on CORRECT answers too (previously only wrong answers
    // were rated Again, so correct recall never scheduled a review).
    // Skip Exam rates at its summary instead; free practice never rates.
    // One Good per word per session (context/reinforcement repeats of the
    // same word do not inflate reps); a corrected retry earns Hard.
    if (word && isCorrect && !this._freePractice && !this.isSkipExam && !(item && item.isSkipExam)) {
      if (this._ratedQueue !== this.sessionQueue) {
        this._ratedQueue = this.sessionQueue;
        this._quizRatedWordIds = new Set();
      }
      if (item && item.isRetry) {
        this.srs.rateWord(word.id, 1); // Hard: corrected after a miss
        this._quizRatedWordIds.add(word.id);
      } else if (!this._quizRatedWordIds.has(word.id)) {
        this.srs.rateWord(word.id, 2); // Good
        this._quizRatedWordIds.add(word.id);
      }
      this.sessionStats.reviewCount += 1;
    }

    // Light subtle haptic feedback if supported (safely check navigator.vibrate)
    try {
      if (navigator.vibrate) {
        navigator.vibrate(isCorrect ? 35 : 60);
      }
    } catch (e) {
      // Ignore haptic errors on desktop
    }

    // Highlight selected & correct
    const selectedBtn = document.getElementById(`quiz-opt-${selectedIndex}`);
    const correctBtn = document.getElementById(`quiz-opt-${correctIndex}`);

    if (isCorrect) {
      if (selectedBtn) selectedBtn.classList.add('correct');
      if (feedbackBox) {
        feedbackBox.className = 'subtle-feedback-correct';
        feedbackBox.style.display = 'block';
        feedbackBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:14px; margin-bottom:2px;">
            <span style="font-size:16px;">✓</span> সঠিক উত্তর!
          </div>
          <div style="font-size:12.5px; opacity:0.95;">
            ${word ? `<strong>${word.lemma_ar}</strong> — ${word.primary_meaning_bn} (${word.primary_meaning_en})` : ''}
          </div>
          ${item && item.verse ? `<div style="font-size:11.5px; margin-top:4px; opacity:0.9; line-height:1.45;">আয়াতের অর্থ (${item.verse.surah}:${item.verse.ayah}): "${item.verse.text_bn}"</div>` : ''}
        `;
      }
      if (nextBtn) {
        nextBtn.style.display = 'block';
        nextBtn.textContent = 'পরবর্তী ধাপ ➔';
      }

      // Auto-advance seamlessly (slightly longer on context_ayah so learner can read the verse meaning)
      const advanceDelay = (item && item.qType === 'context_ayah') ? 1600 : 950;
      if (this._sessionAutoAdvanceTimer) clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = setTimeout(() => {
        this.nextSessionStep();
      }, advanceDelay);
    } else {
      if (this._sessionAutoAdvanceTimer) {
        clearTimeout(this._sessionAutoAdvanceTimer);
        this._sessionAutoAdvanceTimer = null;
      }
      if (selectedBtn) selectedBtn.classList.add('wrong');
      if (correctBtn) correctBtn.classList.add('correct');
      if (feedbackBox) {
        feedbackBox.className = 'subtle-feedback-wrong';
        feedbackBox.style.display = 'block';
        const correctText = correctBtn ? (correctBtn.querySelector('span')?.textContent || correctBtn.textContent).trim() : '';
        const explanation = word ? getBengaliExplanation(word) : '';
        feedbackBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:14px; margin-bottom:2px;">
            <span style="font-size:16px;">✕</span> Not quite / ঠিক হয়নি
          </div>
          <div style="font-size:13px; margin: 2px 0;">
            সঠিক উত্তর: <strong>${correctText}</strong>
          </div>
          ${word ? `<div style="font-size:12px; margin-top:2px;">অর্থ: <strong>${word.primary_meaning_bn}</strong> (${word.primary_meaning_en})</div>` : ''}
          ${item && item.verse ? `<div style="font-size:11px; margin-top:3px; color:var(--text-muted);">আয়াত প্রেক্ষাপট (${item.verse.surah}:${item.verse.ayah}): "${item.verse.text_bn}"</div>` : ''}
          ${explanation ? `<div style="font-size:11px; margin-top:4px; opacity:0.85;">ব্যাখ্যা: ${explanation}</div>` : ''}
        `;
      }
      if (nextBtn) {
        nextBtn.style.display = 'block';
        nextBtn.textContent = 'বুঝেছি, পরবর্তী ধাপ ➔';
      }

      // Free practice: a wrong answer only joins the missed-words recap —
      // no FSRS rating and no retry re-queue.
      if (word && this._freePractice) {
        this._practiceMissed.set(word.id, word);
      }

      // Adaptive retry: a missed word returns (max 2 retries) and must be
      // answered correctly — for a lesson check this is part of the pass
      // rule, not optional. Wrong answers rate FSRS Again.
      if (word && !this._freePractice && !this.isSkipExam && !(item && item.isSkipExam)) {
        this.srs.rateWord(word.id, 0);
        if (this._ratedQueue !== this.sessionQueue) {
          this._ratedQueue = this.sessionQueue;
          this._quizRatedWordIds = new Set();
        }
        this._quizRatedWordIds.add(word.id);
        const attempt = (item.retryAttempt || 0) + 1;
        if (attempt <= 2) {
          const repeatItem = {
            type: 'active_recall',
            word: word,
            qType: item.qType || 'ar_to_bn',
            stageLabel: 'পুনঃস্মরণ অনুশীলন (ভুল সংশোধনী)',
            isRetry: true,
            retryAttempt: attempt,
            lessonRetryFor: (item.lessonCheck || item.lessonRetryFor) ? word.id : null,
            ...this.generateQuizOptions(word, item.qType || 'ar_to_bn', 'hard')
          };
          const summaryIdx = this.sessionQueue.findIndex(it => it.type === 'summary');
          if (summaryIdx !== -1) {
            const insertPos = Math.min(summaryIdx, this.sessionStepIndex + 3);
            this.sessionQueue.splice(insertPos, 0, repeatItem);
          } else {
            this.sessionQueue.push(repeatItem);
          }
        }
      }
    }
  }

  // Step 4: Quran Context Practice (Authentic Ayah recognition & active recall)
  renderSessionQuranContextCard(item) {
    const container = document.getElementById('session-body-container');
    const verse = item.verse;
    const word = item.word;
    const ref = item.ref || (word.example_references && word.example_references[0]) || null;

    const tokensHtml = this.getHighlightedVerseTokensHtml(verse, word, ref);
    const surahName = this.getSurahNameBn(verse.surah);
    const safeVerseAr = (verse.text_ar || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const uid = `ctx-trans-${++this._verseAudioCounter}`;
    const matchedForm = (ref && ref.matched_form_ar) ? ref.matched_form_ar : word.lemma_ar;

    container.innerHTML = `
      <div class="session-step-card" style="text-align:right;">
        <span class="session-step-label" style="direction:ltr; text-align:center; display:block;">🕌 কুরআন আয়াত স্মরণ ও প্রেক্ষাপট</span>

        <div class="ayah-meta" style="direction:ltr; text-align:left; gap:8px; flex-wrap:wrap;">
          <span>সূরা ${surahName} (${verse.surah}:${verse.ayah})</span>
          <button type="button" class="ayah-audio-btn" onclick="app.playVerseAudio('${safeVerseAr}', this)">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
            <span>আয়াত শুনুন</span>
          </button>
        </div>

        <div class="ayah-spotlight-bar">
          <span>লক্ষ্য শব্দ: <strong class="ayah-spotlight-ar">${matchedForm}</strong></span>
          <span style="font-weight:700; color:var(--primary);">${word.lemma_ar} = ${this.escapeHtml(word.primary_meaning_bn)}</span>
        </div>

        <div class="ayah-arabic-text" style="font-size:24px; line-height:2.2; margin:12px 0;">
          ${tokensHtml}
        </div>

        <div class="ayah-recall-wrap" style="margin-bottom:14px;">
          <button type="button" class="ayah-recall-toggle-btn" onclick="app.toggleVerseTranslation('${uid}', this)">
            👁️ আয়াতের পূর্ণ বাংলা ও ইংরেজি অর্থ দেখুন
          </button>
          <div id="${uid}" class="ayah-translation-box is-hidden">
            <div class="ayah-bn-translation" style="font-size:14.5px; margin-bottom:4px;">${verse.text_bn}</div>
            ${verse.text_en ? `<div class="ayah-en-translation">${verse.text_en}</div>` : ''}
          </div>
        </div>

        <div style="background:var(--surface-alt); padding:11px 13px; border-radius:var(--radius-md); direction:ltr; text-align:left; font-size:12.5px; color:var(--text-secondary); margin-bottom:14px;">
          💡 <strong>আয়াত মনে রাখার কৌশল:</strong> প্রথমে অডিও শুনে হাইলাইট করা শব্দটির অর্থ দিয়ে পুরো আয়াতটির ভাব অনুমান করুন, তারপর অর্থ মিলিয়ে দেখুন।
        </div>

        <button class="btn-primary" style="direction:ltr;" onclick="app.nextSessionStep()">
          ✓ আয়াতটি আত্মস্থ করেছি (পরবর্তী ধাপ)
        </button>
      </div>
    `;
  }

  // Step 5: Mini Grammar Concept
  renderSessionMiniGrammarCard(concept) {
    const container = document.getElementById('session-body-container');

    container.innerHTML = `
      <div class="session-step-card" style="text-align:left;">
        <span class="session-step-label" style="text-align:center; display:block;">সংক্ষিপ্ত ব্যাকরণ ধারণা</span>

        <div style="font-size:18px; font-weight:800; color:var(--primary); margin-bottom:6px;">${concept.title}</div>
        <p style="font-size:13px; color:var(--text-secondary); line-height:1.5; margin-bottom:14px;">${concept.explanation}</p>

        <div style="background:var(--surface-alt); border-radius:var(--radius-md); padding:14px; border-left:3px solid var(--gold); margin-bottom:18px;">
          <div style="font-size:12px; font-weight:700; color:var(--gold); margin-bottom:4px;">কুরআনিক উদাহরণ:</div>
          <div style="font-family:'Amiri',serif; font-size:20px; color:var(--primary); direction:rtl; text-align:right;">${concept.arabic_example}</div>
          <div style="font-size:13px; color:var(--text-primary); margin-top:4px;">${concept.meaning}</div>
        </div>

        <button class="btn-primary" onclick="app.nextSessionStep()">
          ধাপ সম্পন্ন করেছি ▸
        </button>
      </div>
    `;
  }

  getDailyGrammarSnippet(day) {
    const snippets = [
      {
        title: 'হরফে জর (Prepositions)',
        explanation: 'মৌলিক অব্যয়সমূহ (যেমন: مِنْ, إِلَى, فِي, عَلَى) পরবর্তী ইসমের শেষে কাসরাহ (জের) প্রদান করে এবং দিক বা স্থান প্রকাশ করে।',
        arabic_example: 'مِنَ الْمَسْجِدِ الْحَرَامِ إِلَى الْمَسْجِدِ الْأَقْصَى',
        meaning: 'মসজিদুল হারাম থেকে মসজিদুল আকসা পর্যন্ত।'
      },
      {
        title: 'ইন্না ও তার পরিবার (Inna & Sisters)',
        explanation: 'إِنَّ (নিশ্চয়) বা أَنَّ (যে) বাক্যকে তাগিদ দেয় এবং পরবর্তী ইসমকে মানসুব (যবর) অবস্থায় রাখে।',
        arabic_example: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
        meaning: 'নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।'
      },
      {
        title: 'সর্বনাম (Pronouns / Asma al-Isharah)',
        explanation: 'هَذَا (ইহা) ও ذَلِكَ (উহা) কুরআনে সত্য ও পথের সুস্পষ্ট নির্দেশনায় ব্যবহৃত হয়।',
        arabic_example: 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ',
        meaning: 'সেই কিতাব, যাতে কোনো সন্দেহ নেই।'
      },
      {
        title: 'অতীতকালীন ক্রিয়া (Madi - Form I)',
        explanation: 'فَعَلَ প্যাটার্নটি অতীতের সমাপ্ত কাজকে বোঝায় (যেমন: قَالَ বলল, عَلِمَ জানল, خَلَقَ সৃষ্টি করল)।',
        arabic_example: 'خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ',
        meaning: 'মানুষকে সৃষ্টি করেছেন জমাট রক্ত থেকে।'
      }
    ];
    return snippets[(day - 1) % snippets.length];
  }

  // Step 6: Session Summary
  renderSessionSummaryCard(item) {
    const container = document.getElementById('session-body-container');
    const accuracy = this.sessionStats.quizTotal > 0
      ? Math.round((this.sessionStats.quizCorrect / this.sessionStats.quizTotal) * 100)
      : 100;

    // Trigger celebration confetti
    try {
      if (typeof confetti === 'function') {
        confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } });
      }
    } catch (e) {}

    // A session just finished — silently refresh the Downloads auto-backup
    // if progress changed during it.
    this.maybeAutoBackup();

    // Lesson result (honest pass rule): >=80% first-attempt correct AND
    // every missed word corrected on retry. Anything less is explicitly
    // NOT complete, with the missed words listed and a repeat button.
    if (item.lessonSummary) {
      const checks = this.sessionQueue.filter(it => it.lessonCheck && it.word);
      const retries = this.sessionQueue.filter(it => it.lessonRetryFor && it.word);
      const result = evaluateLessonResult(checks, retries);
      const ctx = this._lessonContext || {};
      if (result.passed && ctx.level && ctx.lesson) {
        this.srs.markLessonPassed(ctx.level, ctx.lesson, result);
      }
      let progressLine = '';
      if (ctx.level && ctx.lesson) {
        const levelWords = this.vocab.filter(w => w.level === ctx.level);
        const lessonWords = getLessonsForLevel(levelWords)[ctx.lesson - 1] || [];
        const p = getLessonProgress(lessonWords, this.srs.records, this.srs.completedLessons, ctx.level, ctx.lesson);
        progressLine = p.complete
          ? `লেসন সম্পন্ন ✓ (${this._bnNum(p.learned)}/${this._bnNum(p.total)} শব্দ শেখা)`
          : `এখনো সম্পন্ন নয় — ${this._bnNum(p.learned)}/${this._bnNum(p.total)} শব্দ শেখা`;
      }
      const missedHtml = result.missed.length === 0
        ? `<div style="font-size:14px; color:#15803d; font-weight:700; margin-bottom:14px;">একটাও ভুল হয়নি! 🎉</div>`
        : `
          <div style="font-size:13px; font-weight:700; color:var(--text-primary); margin-bottom:8px; text-align:left;">যেসব শব্দে ভুল হয়েছে (${this._bnNum(result.missed.length)}টি)${result.uncorrected.length ? ` — ${this._bnNum(result.uncorrected.length)}টি retry-তেও ঠিক হয়নি` : ' — retry-তে সব ঠিক হয়েছে'}:</div>
          <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:16px; text-align:left;">
            ${result.missed.map(w => `
              <div style="display:flex; align-items:center; gap:10px; background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:8px 12px;">
                <span dir="rtl" style="font-family:'Amiri', serif; font-size:20px; font-weight:700;">${this.escapeHtml(w.lemma_ar)}</span>
                <span style="font-size:13px; color:var(--text-primary);">${this.escapeHtml(w.primary_meaning_bn || '')}</span>
                ${result.uncorrected.some(u => u.id === w.id) ? '<span style="font-size:11px; color:#b91c1c; font-weight:700;">আবার পড়ুন</span>' : '<span style="font-size:11px; color:#15803d;">retry ঠিক ✓</span>'}
              </div>
            `).join('')}
          </div>`;
      const nextLevel = ctx.lesson >= 10 ? ctx.level + 1 : ctx.level;
      const nextLesson = ctx.lesson >= 10 ? 1 : ctx.lesson + 1;
      const hasNext = ctx.level && ctx.lesson && nextLevel <= 20;
      container.innerHTML = `
        <div class="session-complete-box">
          <div class="session-complete-icon">${result.passed ? '📚✅' : '📚'}</div>
          <div class="session-complete-title">${result.passed ? 'লেসন পাস!' : 'লেসন শেষ — এখনো পাস হয়নি'} ${this._bnNum(result.total)}টার মধ্যে ${this._bnNum(result.correct)}টা ঠিক</div>
          <div class="session-complete-sub">${this.escapeHtml(item.customTitle || '')}<br>
            পাসের শর্ত: প্রথম চেষ্টায় অন্তত ${this._bnNum(result.required)}/${this._bnNum(result.total)} ঠিক + ভুল শব্দ retry-তে ঠিক।<br>${progressLine}</div>
          ${missedHtml}
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${result.passed && hasNext ? `<button class="btn-primary session-start-btn" onclick="app.startLessonSession(${nextLevel}, ${nextLesson - 1})">পরের লেসন ▸ (লেভেল ${this._bnNum(nextLevel)} • লেসন ${this._bnNum(nextLesson)})</button>` : ''}
            ${!result.passed && ctx.level && ctx.lesson ? `<button class="btn-primary session-start-btn" onclick="app.startLessonSession(${ctx.level}, ${ctx.lesson - 1})">🔁 এই লেসন আবার করুন</button>` : ''}
            ${!result.passed && hasNext ? `<button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.startLessonSession(${nextLevel}, ${nextLesson - 1})">তবু পরের লেসনে যান ▸</button>` : ''}
            <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.completeAndExitSession()">🏠 হোমে ফিরুন</button>
          </div>
        </div>
      `;
      return;
    }

    // Free-practice recap (v1.5.0): missed words with meanings + re-run.
    if (item.practiceSummary) {
      const missed = [...this._practiceMissed.values()];
      const missedHtml = missed.length === 0
        ? `<div style="font-size:14px; color:#15803d; font-weight:700; margin-bottom:16px;">সব ঠিক হয়েছে — একটাও ভুল হয়নি! 🎉</div>`
        : `
          <div style="font-size:13px; font-weight:700; color:var(--text-primary); margin-bottom:8px; text-align:left;">যেসব শব্দে ভুল হয়েছে (${this._bnNum(missed.length)}টি):</div>
          <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:16px; text-align:left;">
            ${missed.map(w => `
              <div style="display:flex; align-items:center; gap:10px; background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:8px 12px;">
                <span dir="rtl" style="font-family:'Amiri', serif; font-size:20px; font-weight:700;">${this.escapeHtml(w.lemma_ar)}</span>
                <span style="font-size:13px; color:var(--text-primary);">${this.escapeHtml(w.primary_meaning_bn || '')}</span>
                <span style="font-size:11px; color:var(--text-muted);">${this.escapeHtml(w.primary_meaning_en || '')}</span>
              </div>
            `).join('')}
          </div>
        `;
      container.innerHTML = `
        <div class="session-complete-box">
          <div class="session-complete-icon">🎯</div>
          <div class="session-complete-title">প্র্যাকটিস শেষ!</div>
          <div class="session-complete-sub">এই প্র্যাকটিসে আপনার রিভিউ সময়সূচি (FSRS) বদলায়নি — এটি ছিল মুক্ত ঝালাই।</div>
          ${missedHtml}
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${missed.length > 0 ? `<button class="btn-primary session-start-btn" onclick="app.startMissedPractice()">🔁 ভুলগুলো আবার দেখি (${this._bnNum(missed.length)}টি)</button>` : ''}
            <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.completeAndExitSession()">🏠 হোমে ফিরুন</button>
          </div>
        </div>
      `;
      return;
    }

    if (this.isSkipExam || item.isSkipExam) {
      const isPassed = accuracy >= 80;
      const targetDay = item.targetExamDay || this.targetExamDay || (this.srs.currentDay + 1);
      const targetLvl = item.targetExamLevel || this.targetExamLevel || Math.min(20, Math.ceil(targetDay / 4.5));

      // Rate EVERY tested word by the learner's own answer for that word:
      // correct → Easy (3), wrong → Again (0). Previously a pass gave every
      // word Easy — including words answered wrong — hiding them from
      // review for months. Passing only unlocks the day jump.
      this.sessionQueue.filter(it => it.type === 'active_recall' && it.word).forEach(it => {
        this.srs.rateWord(it.word.id, it.userCorrect ? 3 : 0);
      });
      if (isPassed) {
        this.srs.jumpToDay(targetDay);
        this.srs.saveState();
      }
      container.innerHTML = `
        <div class="session-complete-box">
          <div class="session-complete-icon">${isPassed ? '⚡🏆' : '📝'}</div>
          <div class="session-complete-title">${isPassed ? `অভিনন্দন! লেভেল ${targetLvl} টেস্টে উত্তীর্ণ` : 'টেস্ট সম্পন্ন হয়েছে'}</div>
          <div class="session-complete-sub">
            ${isPassed
              ? `আপনি সফলভাবে <strong>${accuracy}%</strong> সঠিক উত্তর দিয়ে <strong>দিন ${targetDay} (লেভেল ${targetLvl})</strong> আনলক করেছেন!`
              : `আপনার স্কোর ছিল <strong>${accuracy}%</strong>। পাস করতে ৮০% সঠিক প্রয়োজন। আরও প্রস্তুতি নিয়ে পুনরায় চেষ্টা করতে পারেন।`}
          </div>

          <div class="mission-targets-grid" style="margin-bottom:24px;">
            <div class="target-item">
              <div class="target-val">${this.sessionStats.quizCorrect} / ${this.sessionStats.quizTotal}</div>
              <div class="target-lbl">সঠিক উত্তর</div>
            </div>
            <div class="target-item">
              <div class="target-val">${accuracy}%</div>
              <div class="target-lbl">স্কোর</div>
            </div>
            <div class="target-item">
              <div class="target-val">${isPassed ? 'উত্তীর্ণ ✓' : 'পুনরায় চেষ্টা'}</div>
              <div class="target-lbl">ফলাফল</div>
            </div>
            <div class="target-item">
              <div class="target-val">দিন ${this.srs.currentDay}</div>
              <div class="target-lbl">বর্তমান দিন</div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            ${isPassed ? `
              <button class="btn-primary session-start-btn" onclick="app.completeAndExitToLearn()">
                🗺️ শিখন পথে দিন ${this.srs.currentDay}-এ যান
              </button>
            ` : `
              <button class="btn-primary session-start-btn" onclick="app.startLevelSkipExam(${targetLvl}, ${targetDay})">
                ⚡ পুনরায় পরীক্ষা দিন
              </button>
              <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.completeAndExitToLearn()">
                শিখন পথে ফিরে যান
              </button>
            `}
          </div>
        </div>
      `;
      this.isSkipExam = false;
      return;
    }

    // Handle Daily Mission vs Reviews / Drills
    if (this.sessionType === 'daily_mission') {
      this.srs.markDayCompleted(this.srs.currentDay, this.sessionStats);
      this.srs.saveState();

      container.innerHTML = `
        <div class="session-complete-box">
          <div class="session-complete-icon">🌟🎉</div>
          <div class="session-complete-title">আলহামদুলিল্লাহ! দিন ${this.srs.currentDay}-এর মিশন সম্পন্ন</div>
          <div class="session-complete-sub">
            আপনি আজকের নির্ধারিত নতুন শব্দ ও কুরআন আয়াত অনুশীলন সফলভাবে শেষ করেছেন। আপনি চাইলে সাথে সাথেই পরবর্তী দিন শুরু করতে পারেন অথবা হোম স্ক্রিনে ফিরতে পারেন।
          </div>

          <div class="mission-targets-grid" style="margin-bottom:24px;">
            <div class="target-item">
              <div class="target-val">${this.sessionStats.newCount || (this.srs.settings.wordsPerDay || 22)}</div>
              <div class="target-lbl">নতুন শব্দ</div>
            </div>
            <div class="target-item">
              <div class="target-val">${this.sessionStats.reviewCount}</div>
              <div class="target-lbl">রিভিউ</div>
            </div>
            <div class="target-item">
              <div class="target-val">${accuracy}%</div>
              <div class="target-lbl">কুইজ যথার্থতা</div>
            </div>
            <div class="target-item">
              <div class="target-val">${this.srs.streak} দিন</div>
              <div class="target-lbl">ধারাবাহিকতা</div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn-primary session-start-btn" style="background:linear-gradient(135deg, #065f46 0%, #0f766e 100%);" onclick="app.startNextSessionImmediately()">
              🚀 পরবর্তী দিন শুরু করুন (দিন ${Math.min(90, this.srs.currentDay + 1)})
            </button>
            <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.completeAndExitSession()">
              ✓ মিশন সম্পন্ন করুন ও হোম স্ক্রিনে ফিরুন
            </button>
          </div>
        </div>
      `;
    } else {
      // Review deck, Flashcards, or targeted practice session
      this.srs.recordActivity();
      this.srs.saveState();

      const wordsPracticed = this.sessionStats.reviewCount || this.sessionStats.quizTotal || 1;
      container.innerHTML = `
        <div class="session-complete-box">
          <div class="session-complete-icon">🔄✨</div>
          <div class="session-complete-title">${item.customTitle || 'আলহামদুলিল্লাহ! রিভিশন সম্পন্ন'}</div>
          <div class="session-complete-sub">
            সফলভাবে স্মৃতি ঝালাই সম্পন্ন করেছেন। স্পেসড রিপিটেশন (SM-2) ব্যবধান অনুযায়ী শব্দগুলো যথাসময়ে পুনরায় মনে করিয়ে দেওয়া হবে।
          </div>

          <div class="mission-targets-grid" style="margin-bottom:24px;">
            <div class="target-item">
              <div class="target-val">${wordsPracticed}</div>
              <div class="target-lbl">অনুশীলিত শব্দ</div>
            </div>
            <div class="target-item">
              <div class="target-val">${accuracy}%</div>
              <div class="target-lbl">স্মরণ যথার্থতা</div>
            </div>
            <div class="target-item">
              <div class="target-val">${this.srs.streak} দিন</div>
              <div class="target-lbl">ধারাবাহিকতা</div>
            </div>
            <div class="target-item">
              <div class="target-val">দিন ${this.srs.currentDay}</div>
              <div class="target-lbl">বর্তমান দিন</div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn-primary session-start-btn" onclick="app.completeAndExitSession()">
              ✓ হোমে ফিরুন
            </button>
            <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.completeAndExitToLearn()">
              🗺️ শিখন রোডম্যাপে যান
            </button>
          </div>
        </div>
      `;
    }
  }

  startNextSessionImmediately() {
    this.srs.advanceDay();
    this.srs.saveState();
    this.renderHome();
    this.startGuidedDailySession();
  }

  nextSessionStep() {
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }
    this.sessionStepIndex += 1;
    if (this.sessionStepIndex >= this.sessionQueue.length) {
      this.completeAndExitSession();
    } else {
      this.renderSessionCurrentStep();
    }
  }

  confirmExitSession(isFromBack = false) {
    if (isFromBack && typeof window !== 'undefined' && window.history) {
      window.history.pushState({ appScreen: 'session' }, '');
    }
    const total = this.sessionQueue ? this.sessionQueue.length : 1;
    const step = Math.min(total, (this.sessionStepIndex || 0) + 1);
    const pct = Math.round((step / Math.max(1, total)) * 100);
    const learnedSoFar = (this.sessionStats?.newCount || 0) + (this.sessionStats?.reviewCount || 0);

    this.openConfirmModal({
      title: 'লেসন সেশন থেকে বের হবেন?',
      desc: 'আপনার ইতিমধ্যে শেখা ও অনুশীলন করা শব্দগুলো নিরাপদে সংরক্ষিত হয়েছে। এখন বের হয়ে গেলে বাকি ধাপগুলো পরবর্তীতে আবার শুরু করতে হবে।',
      stayText: 'লেসন চালিয়ে যান',
      leaveText: 'হোমে ফিরে যান',
      progress: {
        label: `চলমান ধাপ: ${step} / ${total}`,
        pct,
        savedText: learnedSoFar > 0
          ? `✓ ইতিমধ্যে ${learnedSoFar}টি শব্দের অগ্রগতি সংরক্ষিত হয়েছে`
          : '✓ আপনার পূর্ববর্তী সকল শিখন রেকর্ড সুরক্ষিত রয়েছে'
      },
      onAccept: () => {
        if (this._sessionAutoAdvanceTimer) {
          clearTimeout(this._sessionAutoAdvanceTimer);
          this._sessionAutoAdvanceTimer = null;
        }
        this.switchScreen('home', false);
      }
    });
  }

  completeAndExitSession() {
    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }
    this._freePractice = false;
    this.srs.recordActivity();
    this.srs.saveState();
    this.switchScreen('home');
    this.renderHome();
  }

  // ================= 5. QURAN AYAH READER =================
  populateSurahSelector() {
    const select = document.getElementById('quran-surah-select');
    if (!select) return;

    const surahsPresent = new Set();
    Object.values(this.quranVerses).forEach(v => {
      if (v.surah) surahsPresent.add(v.surah);
    });

    const surahNames = {
      1: 'আল-ফাতিহা', 2: 'আল-বাক্বারাহ', 3: 'আলে ইমরান', 4: 'আন-নিসা', 5: 'আল-মায়িদাহ',
      6: 'আল-আনআম', 7: 'আল-আরাফ', 8: 'আল-আনফাল', 9: 'আত-তাওবাহ', 10: 'ইউনুস',
      12: 'ইউসুফ', 14: 'ইবরাহীম', 18: 'আল-কাহফ', 19: 'মারইয়াম', 20: 'ত্ব-হা',
      21: 'আল-আম্বিয়া', 24: 'আন-নূর', 25: 'আল-ফুরকান', 36: 'ইয়াসীন', 55: 'আর-রহমান',
      56: 'আল-ওয়াকিয়াহ', 67: 'আল-মুলক', 112: 'আল-ইখলাস', 113: 'আল-ফালাক', 114: 'আন-নাস'
    };

    const sortedSurahs = Array.from(surahsPresent).sort((a, b) => a - b);
    sortedSurahs.forEach(sNum => {
      const opt = document.createElement('option');
      opt.value = sNum.toString();
      opt.textContent = `সূরা ${sNum}: ${surahNames[sNum] || `সূরা ${sNum}`}`;
      select.appendChild(opt);
    });
  }

  filterQuranVerses() {
    this.renderQuranReader();
  }

  renderQuranReader() {
    const container = document.getElementById('quran-verses-container');
    const surahSelect = document.getElementById('quran-surah-select');
    const searchInput = document.getElementById('quran-ayah-search');
    const countText = document.getElementById('quran-verses-count-text');

    if (!container) return;

    const selectedSurah = surahSelect ? surahSelect.value : 'all';
    const searchQuery = (searchInput ? searchInput.value : '').trim().toLowerCase();

    let verses = Object.values(this.quranVerses);

    if (selectedSurah !== 'all') {
      verses = verses.filter(v => v.surah.toString() === selectedSurah);
    }

    if (searchQuery) {
      verses = verses.filter(v =>
        v.text_ar.includes(searchQuery) ||
        v.text_bn.toLowerCase().includes(searchQuery) ||
        v.text_en.toLowerCase().includes(searchQuery)
      );
    }

    // Limit rendered list to first 40 verses for fast DOM performance on mobile
    const displayVerses = verses.slice(0, 40);
    if (countText) countText.textContent = `${displayVerses.length} / ${verses.length} আয়াত`;

    if (displayVerses.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted);">কোনো আয়াত পাওয়া যায়নি</div>`;
      return;
    }

    let html = '';
    displayVerses.forEach(v => {
      const tokens = v.text_ar.split(/\s+/);
      const tokensHtml = tokens.map((tok, tokIdx) => {
        const cleanTok = this.cleanArabic(tok);
        const isKnownLemma = this.hasWordMatch(cleanTok);
        const safeTok = tok.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        return `<span class="ayah-word-token ${isKnownLemma ? 'quran-token-highlighted' : ''}" onclick="app.inspectToken('${safeTok}', ${v.surah}, ${v.ayah}, ${tokIdx})">${tok}</span>`;
      }).join(' ');

      html += `
        <div class="ayah-card">
          <div class="ayah-meta">
            <span>সূরা ${v.surah} : আয়াত ${v.ayah}</span>
          </div>
          <div class="ayah-arabic-text">${tokensHtml}</div>
          <div class="ayah-bn-translation">${v.text_bn}</div>
          <div class="ayah-en-translation">${v.text_en}</div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  hasWordMatch(cleanTok) {
    if (!cleanTok) return false;
    if (this.lemmaMap.has(cleanTok)) return true;
    if (this.quranWordsDict && this.quranWordsDict[cleanTok]) return true;
    if (cleanTok.startsWith('ال') && this.lemmaMap.has(cleanTok.slice(2))) return true;
    return false;
  }

  resolveWord(token, surah = null, ayah = null, wordIndex = null) {
    const cleanTok = this.cleanArabic(token);
    let result = {
      token,
      lemma: token,
      root: '',
      meaningBn: '',
      meaningEn: '',
      pos: 'শব্দ',
      transliteration: '',
      matchedWord: null,
      breakdown: ''
    };

    // 1. Check pre-computed per-verse words if available
    if (this.quranWords && surah !== null && ayah !== null) {
      const vKey = `${surah}:${ayah}`;
      const vWords = this.quranWords[vKey];
      if (vWords && wordIndex !== null && vWords[wordIndex]) {
        const item = vWords[wordIndex];
        result.lemma = item.lem || token;
        result.root = item.root || '';
        result.meaningBn = item.bn || '';
        result.meaningEn = item.en || '';
        result.pos = item.pos || 'শব্দ';
        result.breakdown = item.bk || '';
        if (item.vid && this.vocabMap.has(item.vid)) {
          result.matchedWord = this.vocabMap.get(item.vid);
          result.transliteration = result.matchedWord.transliteration;
        }
        if (result.meaningBn) return result;
      }
    }

    // 2. Check token dictionary
    if (this.quranWordsDict && this.quranWordsDict[cleanTok]) {
      const dictItem = this.quranWordsDict[cleanTok];
      result.lemma = dictItem.lem || token;
      result.root = dictItem.root || '';
      result.meaningBn = dictItem.bn || '';
      result.meaningEn = dictItem.en || '';
      result.pos = dictItem.pos || 'শব্দ';
      result.breakdown = dictItem.bk || '';
      if (dictItem.vid && this.vocabMap.has(dictItem.vid)) {
        result.matchedWord = this.vocabMap.get(dictItem.vid);
        result.transliteration = result.matchedWord.transliteration;
      }
      if (result.meaningBn) return result;
    }

    // 3. Direct match in lemmaMap
    let matched = this.lemmaMap.get(cleanTok);
    if (!matched && cleanTok.startsWith('ال')) {
      matched = this.lemmaMap.get(cleanTok.slice(2));
    }
    if (matched) {
      result.matchedWord = matched;
      result.lemma = matched.lemma_ar;
      result.root = matched.root || '';
      result.meaningBn = matched.primary_meaning_bn;
      result.meaningEn = matched.primary_meaning_en;
      result.pos = `${matched.pos} (${matched.word_type || 'শব্দ'})`;
      result.transliteration = matched.transliteration;
      return result;
    }

    // 4. Morphological decomposition (prefixes and suffixes)
    const prefixes = [
      { ar: 'وَالـ', clean: 'وال', bn: 'এবং নির্দিষ্ট', en: 'and the', strip: 3 },
      { ar: 'فَالـ', clean: 'فال', bn: 'অতঃপর নির্দিষ্ট', en: 'then the', strip: 3 },
      { ar: 'بِالـ', clean: 'بال', bn: 'দ্বারা নির্দিষ্ট', en: 'by the', strip: 3 },
      { ar: 'لِلـ', clean: 'لل', bn: 'জন্য নির্দিষ্ট', en: 'for the', strip: 2 },
      { ar: 'الـ', clean: 'ال', bn: 'নির্দিষ্ট (the)', en: 'the', strip: 2 },
      { ar: 'وَ', clean: 'و', bn: 'এবং / আর', en: 'and', strip: 1 },
      { ar: 'فَـ', clean: 'ف', bn: 'অতঃপর / সুতরাং', en: 'then/so', strip: 1 },
      { ar: 'بِـ', clean: 'ب', bn: 'দ্বারা / সাথে / নামে', en: 'by/with', strip: 1 },
      { ar: 'لِـ', clean: 'ل', bn: 'জন্য / উদ্দেশ্যে', en: 'for', strip: 1 },
      { ar: 'كَـ', clean: 'ك', bn: 'মতো / যেমন', en: 'like/as', strip: 1 },
      { ar: 'سَـ', clean: 'س', bn: 'শীঘ্রই', en: 'will', strip: 1 },
      { ar: 'أَ', clean: 'ا', bn: 'কি? (প্রশ্ন)', en: 'is/are?', strip: 1 }
    ];

    const suffixes = [
      { ar: 'ـهُمَا', clean: 'هما', bn: 'তাদের উভয়ের', en: 'both of them', strip: 3 },
      { ar: 'ـهُمْ', clean: 'هم', bn: 'তাদের / তাদেরকে', en: 'them/their', strip: 2 },
      { ar: 'ـهُنَّ', clean: 'هن', bn: 'তাদের (স্ত্রী)', en: 'them fem', strip: 2 },
      { ar: 'ـكُمْ', clean: 'كم', bn: 'তোমাদের / তোমাদেরকে', en: 'you all/your', strip: 2 },
      { ar: 'ـنَا', clean: 'نا', bn: 'আমাদের / আমাদেরকে', en: 'us/our', strip: 2 },
      { ar: 'ـهَا', clean: 'ها', bn: 'তার / তাকে (স্ত্রী)', en: 'her/its', strip: 2 },
      { ar: 'ـوا', clean: 'وا', bn: 'তারা (ক্রিয়া বহুবচন)', en: 'they', strip: 2 },
      { ar: 'ـونَ', clean: 'ون', bn: 'গণ / রা (বহুবচন)', en: 'plural', strip: 2 },
      { ar: 'ـينَ', clean: 'ين', bn: 'গণ / দের (বহুবচন)', en: 'plural', strip: 2 },
      { ar: 'ـات', clean: 'ات', bn: 'সমূহ (স্ত্রী বহুবচন)', en: 'plural fem', strip: 2 },
      { ar: 'ـهُ', clean: 'ه', bn: 'তার / তাকে', en: 'him/his', strip: 1 },
      { ar: 'ـكَ', clean: 'ك', bn: 'তোমার / তোমাকে', en: 'you/your', strip: 1 },
      { ar: 'ـي', clean: 'ي', bn: 'আমার / আমাকে', en: 'me/my', strip: 1 }
    ];

    for (const p of prefixes) {
      if (cleanTok.startsWith(p.clean) && cleanTok.length > p.strip + 1) {
        const stem = cleanTok.slice(p.strip);
        let m = this.lemmaMap.get(stem);
        if (m) {
          result.matchedWord = m;
          result.lemma = m.lemma_ar;
          result.root = m.root || '';
          result.meaningBn = `${p.bn} : ${m.primary_meaning_bn}`;
          result.meaningEn = `${p.en} : ${m.primary_meaning_en}`;
          result.pos = `${m.pos} (${p.bn} + ${m.word_type || 'শব্দ'})`;
          result.breakdown = `${p.ar} (${p.bn}) + ${m.lemma_ar} (${m.primary_meaning_bn})`;
          result.transliteration = m.transliteration;
          return result;
        }

        for (const s of suffixes) {
          if (stem.endsWith(s.clean) && stem.length > s.strip + 1) {
            const innerStem = stem.slice(0, -s.strip);
            let innerM = this.lemmaMap.get(innerStem);
            if (innerM) {
              result.matchedWord = innerM;
              result.lemma = innerM.lemma_ar;
              result.root = innerM.root || '';
              result.meaningBn = `${innerM.primary_meaning_bn} (${p.bn} + ${s.bn})`;
              result.meaningEn = `${innerM.primary_meaning_en} (${p.en} + ${s.en})`;
              result.pos = `${innerM.pos} (যৌগিক রূপ)`;
              result.breakdown = `${p.ar} (${p.bn}) + ${innerM.lemma_ar} + ${s.ar} (${s.bn})`;
              result.transliteration = innerM.transliteration;
              return result;
            }
          }
        }
      }
    }

    for (const s of suffixes) {
      if (cleanTok.endsWith(s.clean) && cleanTok.length > s.strip + 1) {
        const stem = cleanTok.slice(0, -s.strip);
        let m = this.lemmaMap.get(stem);
        if (m) {
          result.matchedWord = m;
          result.lemma = m.lemma_ar;
          result.root = m.root || '';
          result.meaningBn = `${m.primary_meaning_bn} (${s.bn})`;
          result.meaningEn = `${m.primary_meaning_en} (${s.en})`;
          result.pos = `${m.pos} (${m.word_type || 'শব্দ'} + প্রত্যয়)`;
          result.breakdown = `${m.lemma_ar} (${m.primary_meaning_bn}) + ${s.ar} (${s.bn})`;
          result.transliteration = m.transliteration;
          return result;
        }
      }
    }

    // 5. Root family match
    const cleanRt = cleanTok.length >= 3 ? cleanTok.slice(0, 3) : '';
    if (cleanRt && this.rootMap.has(cleanRt)) {
      const rootWords = this.rootMap.get(cleanRt);
      if (rootWords && rootWords.length > 0) {
        const primaryRootWord = rootWords[0];
        result.matchedWord = primaryRootWord;
        result.root = primaryRootWord.root;
        result.lemma = primaryRootWord.lemma_ar;
        result.meaningBn = `${primaryRootWord.primary_meaning_bn} (মূলধাতু মিলিয়ে অনুমান — নিশ্চিত অর্থ নয়)`;
        result.meaningEn = `${primaryRootWord.primary_meaning_en} (Root family: ${primaryRootWord.root})`;
        result.pos = primaryRootWord.pos || 'শব্দ';
        result.breakdown = `মূলধাতু [ ${primaryRootWord.root} ] ভিত্তিক রূপ`;
        return result;
      }
    }

    // Fallback
    result.meaningBn = 'অর্থ পাওয়া যায়নি';
    result.meaningEn = 'Meaning not found';
    result.pos = 'শব্দ';
    return result;
  }

  async inspectToken(token, surah = null, ayah = null, wordIndex = null) {
    if (!this.quranWords && this.quranWordsPromise) {
      try { await this.quranWordsPromise; } catch (e) { /* fall through to dictionary/lemma lookup */ }
    }
    const cleanTok = this.cleanArabic(token);
    const resolved = this.resolveWord(token, surah, ayah, wordIndex);

    const arElem = document.getElementById('insp-ar-token');
    const translitElem = document.getElementById('insp-translit');
    const bnElem = document.getElementById('insp-meaning-bn');
    const enElem = document.getElementById('insp-meaning-en');
    const rootElem = document.getElementById('insp-root');
    const posElem = document.getElementById('insp-pos');
    const linkBox = document.getElementById('insp-vocab-link-box');
    const verseRefElem = document.getElementById('insp-verse-ref');
    const breakdownBox = document.getElementById('insp-breakdown-box');
    const breakdownText = document.getElementById('insp-breakdown-text');

    if (arElem) arElem.textContent = token;
    if (verseRefElem) {
      if (surah && ayah) {
        verseRefElem.textContent = `সূরা ${surah} : আয়াত ${ayah}`;
        verseRefElem.style.display = 'inline-block';
      } else {
        verseRefElem.style.display = 'none';
      }
    }

    if (translitElem) translitElem.textContent = resolved.transliteration || resolved.lemma || cleanTok;
    if (bnElem) bnElem.textContent = resolved.meaningBn || 'কুরআনিক শব্দরূপ';
    if (enElem) enElem.textContent = resolved.meaningEn || 'Quranic word';
    if (rootElem) rootElem.textContent = resolved.root || '-';
    if (posElem) posElem.textContent = resolved.pos || 'শব্দ';

    if (breakdownBox && breakdownText) {
      if (resolved.breakdown) {
        breakdownText.textContent = resolved.breakdown;
        breakdownBox.style.display = 'block';
      } else {
        breakdownBox.style.display = 'none';
      }
    }

    if (linkBox) {
      const safeToken = token.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeBn = (resolved.meaningBn || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeRoot = (resolved.root || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      if (resolved.matchedWord) {
        linkBox.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button class="btn-primary" onclick="app.closeModal('word-inspector-modal'); app.openWordDetail('${resolved.matchedWord.id}')">
              📖 ২০০০ শব্দকোষে সম্পূর্ণ বিশ্লেষণ ও ফ্ল্যাশকার্ড দেখুন
            </button>
            <button class="pill-btn" style="border:1px solid var(--border); font-size:12px; padding:8px 12px; background:var(--surface-alt); color:var(--text-primary);" onclick="app.askAITutorForWord('${safeToken}', '${safeBn}', '${safeRoot}', ${surah || 'null'}, ${ayah || 'null'})">
              🤖 এই আয়াতে শব্দটির প্রয়োগ নিয়ে এআই শিক্ষককে জিজ্ঞেস করুন
            </button>
          </div>
        `;
      } else {
        linkBox.innerHTML = `
          <button class="btn-primary" onclick="app.askAITutorForWord('${safeToken}', '${safeBn}', '${safeRoot}', ${surah || 'null'}, ${ayah || 'null'})">
            🤖 এআই শিক্ষকের সাথে এই শব্দের গভীর ব্যাকরণ ও তাৎপর্য জানুন
          </button>
        `;
      }
    }

    this.openModal('word-inspector-modal');
  }

  // ================= 6. PROGRESS & VOCABULARY LIBRARY =================
  switchProgressSubTab(subTab) {
    this.progressSubTab = subTab;
    document.querySelectorAll('.progress-subtab-btn').forEach(btn => {
      const isActive = (btn.dataset.sub === subTab);
      btn.classList.toggle('active', isActive);
      if (isActive && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
    this.renderProgressScreen();
  }

  renderProgressScreen() {
    const container = document.getElementById('progress-subtab-content');
    if (!container) return;

    if (this.progressSubTab === 'stats') {
      this.renderProgressStatsView(container);
    } else if (this.progressSubTab === 'library') {
      this.renderVocabLibraryView(container);
    } else if (this.progressSubTab === 'roots') {
      this.renderRootsExplorerView(container);
    } else if (this.progressSubTab === 'grammar') {
      this.renderGrammarGuideView(container);
    }
  }

  renderProgressStatsView(container) {
    const stats = this.srs.getStats(this.vocab);
    const weakWords = this.srs.getWeakWords(this.vocab);
    const masteredWords = this.srs.getMasteredWords(this.vocab);
    const totalWords = this.vocab.length || 2000;
    const masteredPct = Math.round((masteredWords.length / totalWords) * 100);
    const circumference = 351.86;
    const offset = circumference - (circumference * masteredPct) / 100;

    container.innerHTML = `
      <!-- Progress Donut (Sent from Home to Progress Tab) -->
      <div class="screenshot-card progress-summary-card" style="margin-bottom:14px; text-align:center;">
        <div class="progress-donut-container">
          <svg class="progress-donut-svg" width="144" height="144" viewBox="0 0 144 144">
            <circle class="donut-track" cx="72" cy="72" r="56" stroke-width="12" fill="transparent" />
            <circle class="donut-fill" cx="72" cy="72" r="56" stroke-width="12" stroke-linecap="round" stroke-dasharray="351.86" stroke-dashoffset="${offset}" fill="transparent" transform="rotate(-90 72 72)" />
          </svg>
          <div class="donut-center-info">
            <div class="summary-percent">${masteredPct}%</div>
            <div class="summary-sub">অগ্রগতি</div>
          </div>
        </div>
        <div class="summary-footer-count" style="margin-top:10px;">${masteredWords.length} / ${totalWords} শব্দ শেখা হয়েছে</div>
      </div>

      <!-- Overall Metrics -->
      <div class="card-section" style="margin-bottom:14px;">
        <div class="section-title">৯০ দিনের শিখন অগ্রগতি</div>
        <div class="day-tracker-pill" style="margin-bottom:12px;">
          <span class="day-num">দিন ${stats.currentDay} / ৯০</span>
          <span class="day-phase-tag">${stats.phaseName}</span>
        </div>

        <div class="progress-bar-wrap" style="height:10px; margin-bottom:8px;">
          <div class="progress-bar-fill" style="width: ${Math.round((stats.currentDay / 90) * 100)}%;"></div>
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-bottom:14px;">
          বর্তমান পর্বের লক্ষ্য: <em>${stats.phaseFocus}</em>
        </div>

        <div class="mission-metrics">
          <div class="metric-box">
            <div class="metric-num">${stats.reviewedCount} / ${stats.total}</div>
            <div class="metric-label">পড়া শব্দ</div>
          </div>
          <div class="metric-box">
            <div class="metric-num">${stats.accuracy}%</div>
            <div class="metric-label">স্মরণ যথার্থতা</div>
          </div>
          <div class="metric-box">
            <div class="metric-num">${stats.streak} দিন</div>
            <div class="metric-label">ধারাবাহিকতা</div>
          </div>
        </div>

        <!-- Mastery Breakdown Chips -->
        <div class="section-title" style="margin-top:14px; font-size:13px;">দক্ষতার স্তরক্রম (SM-2 Spaced Repetition)</div>
        <div class="mastery-chips">
          <div class="mastery-chip" onclick="app.showStatusWords('NEW')">
            <div class="mastery-chip-num">${stats.counts[MasteryState.NEW]}</div>
            <div class="mastery-chip-lbl">নতুন</div>
          </div>
          <div class="mastery-chip" onclick="app.showStatusWords('LEARNING')">
            <div class="mastery-chip-num">${stats.counts[MasteryState.LEARNING]}</div>
            <div class="mastery-chip-lbl">শিখছি</div>
          </div>
          <div class="mastery-chip" onclick="app.showStatusWords('FAMILIAR')">
            <div class="mastery-chip-num">${stats.counts[MasteryState.FAMILIAR]}</div>
            <div class="mastery-chip-lbl">পরিচিত</div>
          </div>
          <div class="mastery-chip" onclick="app.showStatusWords('STRONG')">
            <div class="mastery-chip-num">${stats.counts[MasteryState.STRONG]}</div>
            <div class="mastery-chip-lbl">দক্ষ</div>
          </div>
          <div class="mastery-chip" onclick="app.showStatusWords('MASTERED')">
            <div class="mastery-chip-num">${stats.counts[MasteryState.MASTERED]}</div>
            <div class="mastery-chip-lbl">আয়ত্তে</div>
          </div>
        </div>
      </div>

      <!-- Weak Words Drill Alert (if any) -->
      ${weakWords.length > 0 ? `
        <div class="card-section" style="border:1px solid #fca5a5; background:#fef2f2; margin-bottom:14px;">
          <div style="font-size:14px; font-weight:700; color:var(--danger); margin-bottom:4px;">⚠️ ${weakWords.length}টি দুর্বল শব্দ জোরদার করুন</div>
          <p style="font-size:12px; color:var(--text-secondary); margin-bottom:12px;">এই শব্দগুলোতে পূর্বে ভুল হয়েছিল। নিয়মিত অনুশীলনে আয়ত্ত করুন।</p>
          <button class="pill-btn" style="background:var(--danger); color:white; border:none;" onclick="app.buildCustomSession(app.srs.getWeakWords(app.vocab), 'দুর্বল শব্দ ড্রিল')">দুর্বল শব্দ ড্রিল শুরু করুন</button>
        </div>
      ` : ''}

      <div class="screenshot-card" style="padding:16px; margin-top:14px; text-align:center;">
        <div style="font-size:13px; font-weight:700; color:var(--text-primary); margin-bottom:4px;">দ্রুত শব্দভাণ্ডার অনুসন্ধান</div>
        <p style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">২,০০০ শব্দের সম্পূর্ণ তালিকা দেখতে লাইব্রেরি ট্যাবে যান।</p>
        <button class="pill-btn active" onclick="app.switchProgressSubTab('library')">শব্দকোষ লাইব্রেরি খুলুন</button>
      </div>
    `;
  }

  renderVocabLibraryView(container) {
    container.innerHTML = `
      <!-- Library Filters -->
      <div style="margin-bottom:10px;">
        <input type="text" class="search-input" id="lib-search-input" placeholder="🔍 আরবি, বাংলা, ইংরেজি বা রুট দিয়ে খুঁজুন..." oninput="app.filterVocabLibrary()">
      </div>

      <div style="display:flex; gap:8px; margin-bottom:10px;">
        <select id="lib-category-select" class="search-input" style="flex:1; padding:8px 12px; font-size:12px;" onchange="app.filterVocabLibrary()">
          <option value="all">সকল ক্যাটাগরি</option>
          <option value="Grammar / function words">অব্যয় ও সর্বনাম</option>
          <option value="Actions">ক্রিয়া (Verbs)</option>
          <option value="Allah / Divine Attributes">আল্লাহ ও সিফাত</option>
          <option value="Worship">ইবাদত</option>
          <option value="Faith">ঈমান ও বিশ্বাস</option>
          <option value="Judgment">আখিরাত</option>
          <option value="People">মানুষ ও সৃষ্টি</option>
        </select>

        <select id="lib-level-select" class="search-input" style="flex:1; padding:8px 12px; font-size:12px;" onchange="app.filterVocabLibrary()">
          <option value="all">সকল লেভেল (১-২০)</option>
          ${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}">লেভেল ${i + 1}</option>`).join('')}
        </select>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:12px; color:var(--text-muted);">
        <span id="lib-result-count">দেখাচ্ছে</span>
      </div>

      <div id="lib-words-container">
        <!-- Rendered by JS -->
      </div>

      <div id="lib-load-more-btn-wrap" style="text-align:center; margin-top:16px;">
        <button class="pill-btn" onclick="app.loadMoreVocab()">আরও শব্দ দেখুন ▾</button>
      </div>
    `;
    this.vocabPage = 1;
    this.filterVocabLibrary();
  }

  filterVocabLibrary() {
    const searchInput = document.getElementById('lib-search-input');
    const catSelect = document.getElementById('lib-category-select');
    const lvlSelect = document.getElementById('lib-level-select');
    const resultCount = document.getElementById('lib-result-count');
    const container = document.getElementById('lib-words-container');
    const loadMoreBtn = document.getElementById('lib-load-more-btn-wrap');

    if (!container) return;

    const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const cat = catSelect ? catSelect.value : 'all';
    const lvl = lvlSelect ? lvlSelect.value : 'all';

    let filtered = this.vocab;

    if (cat !== 'all') {
      filtered = filtered.filter(w => w.semantic_category === cat);
    }
    if (lvl !== 'all') {
      filtered = filtered.filter(w => w.level.toString() === lvl);
    }
    if (q) {
      filtered = filtered.filter(w =>
        w.lemma_ar.includes(q) ||
        (w.lemma_clean && w.lemma_clean.includes(q)) ||
        w.primary_meaning_bn.toLowerCase().includes(q) ||
        w.primary_meaning_en.toLowerCase().includes(q) ||
        (w.transliteration && w.transliteration.toLowerCase().includes(q)) ||
        (w.root && w.root.includes(q))
      );
    }

    if (resultCount) resultCount.textContent = `মোট ${filtered.length} টি শব্দ পাওয়া গেছে`;

    const limit = this.vocabPage * this.vocabPageSize;
    const paged = filtered.slice(0, limit);

    if (loadMoreBtn) {
      loadMoreBtn.style.display = paged.length < filtered.length ? 'block' : 'none';
    }

    if (paged.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">কোনো শব্দ খুঁজে পাওয়া যায়নি</div>`;
      return;
    }

    let html = '';
    paged.forEach(w => {
      const r = this.srs.getRecord(w.id);
      const isMastered = (r.state === MasteryState.MASTERED || r.state === MasteryState.STRONG);
      const stateClass = r.state.toLowerCase();
      html += `
        <div class="word-card-with-check ${stateClass}" data-id="${w.id}" onclick="app.openWordDetail('${w.id}')">
          <div class="word-checkbox-wrap" onclick="event.stopPropagation(); app.toggleWordCheckbox('${w.id}')" title="শিখন স্থিতি পরিবর্তন করুন">
            <div class="word-checkbox ${isMastered ? 'checked' : ''}" data-id="${w.id}">
              ${isMastered ? '✓' : ''}
            </div>
          </div>
          <div class="word-info-side">
            <div class="word-tag-row">
              <span class="word-badge">L${w.level}</span>
              <span class="state-badge state-${stateClass}">${this.getStateBengali(r.state)}</span>
              ${w.root ? `<span class="word-badge" style="color:var(--gold);">${w.root}</span>` : ''}
            </div>
            <div class="word-bn-title">${w.primary_meaning_bn}</div>
            <div class="word-en-sub">${w.primary_meaning_en}</div>
          </div>
          <div class="word-ar-side">
            <div class="arabic-lemma">${w.lemma_ar}</div>
            ${this.srs.settings.transliteration ? `<div class="ar-translit">${w.transliteration}</div>` : ''}
            <div style="font-size:10px; color:var(--text-muted);">${w.frequency_tokens} বার</div>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  toggleWordCheckbox(wordId) {
    const existing = this.srs.records[wordId];
    const isLearned = existing && (existing.state === MasteryState.MASTERED || existing.state === MasteryState.STRONG);
    if (isLearned) {
      // Unticking a learned word wipes its whole learning history — ask
      // first so one accidental tap cannot erase it.
      const word = this.vocab ? this.vocab.find(w => w.id === wordId) : null;
      this.openConfirmModal({
        title: 'শেখা শব্দের টিক তুলে নেবেন?',
        desc: `এই শব্দটি (${word ? word.lemma_ar + ' — ' + word.primary_meaning_bn : wordId}) "শেখা" তালিকা থেকে সরে যাবে এবং এর শিখন ইতিহাস মুছে যাবে। পরে আবার টিক দিতে পারবেন, কিন্তু আগের অগ্রগতি ফিরবে না।`,
        stayText: 'না, থাকুক',
        leaveText: 'হ্যাঁ, টিক তুলে নিন',
        danger: true,
        onAccept: () => this._applyWordToggle(wordId)
      });
      return;
    }
    this._applyWordToggle(wordId);
  }

  _applyWordToggle(wordId) {
    const updatedRecord = this.srs.toggleWordLearned(wordId);
    const isMastered = (updatedRecord.state === MasteryState.MASTERED || updatedRecord.state === MasteryState.STRONG);

    // Update all checkbox instances in DOM
    document.querySelectorAll(`.word-checkbox[data-id="${wordId}"]`).forEach(cb => {
      cb.classList.toggle('checked', isMastered);
      cb.textContent = isMastered ? '✓' : '';
    });

    // Update all card container instances in DOM
    document.querySelectorAll(`.word-card-with-check[data-id="${wordId}"]`).forEach(card => {
      card.classList.remove('new', 'learning', 'familiar', 'strong', 'mastered');
      card.classList.add(updatedRecord.state.toLowerCase());
      const badge = card.querySelector('.state-badge');
      if (badge) {
        badge.className = `state-badge state-${updatedRecord.state.toLowerCase()}`;
        badge.textContent = this.getStateBengali(updatedRecord.state);
      }
    });

    // Update tracked counter badge in vocab screen
    const masteredWords = this.srs.getMasteredWords(this.vocab);
    const trackedCountElem = document.getElementById('vscreen-tracked-count');
    if (trackedCountElem) {
      trackedCountElem.textContent = `${masteredWords.length} টি শেখা`;
    }

    // Recalculate Home Screen Donut & Stats immediately
    this.renderHome();
  }

  // ================= DEDICATED VOCABULARY SCREEN (2000 WORDS) =================
  setVocabStatusFilter(status) {
    this.vocabStatusFilter = status;
    document.querySelectorAll('.vocab-status-filter').forEach(btn => {
      const isActive = (btn.dataset.status === status);
      btn.classList.toggle('active', isActive);
      if (isActive && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
    this.vscreenPage = 1;
    this.filterVocabScreen();
  }

  renderVocabScreen() {
    this.vscreenPage = 1;
    this.filterVocabScreen();
  }

  // ================= THEMED VOCAB FILTER BOTTOM SHEET METHODS =================
  openVocabFilterSheet(tab = 'cat') {
    this.switchVocabFilterTab(tab);
    this.renderVocabFilterOptions();
    this.openModal('vocab-filter-sheet-modal');
  }

  switchVocabFilterTab(tab) {
    const isCat = tab === 'cat';
    const catTabBtn = document.getElementById('vtab-cat-btn');
    const levelTabBtn = document.getElementById('vtab-level-btn');
    const catPanel = document.getElementById('vfilter-cat-panel');
    const levelPanel = document.getElementById('vfilter-level-panel');
    const iconElem = document.getElementById('vfilter-sheet-icon');
    const titleElem = document.getElementById('vfilter-sheet-title');
    const subElem = document.getElementById('vfilter-sheet-subtitle');

    if (catTabBtn) catTabBtn.classList.toggle('active', isCat);
    if (levelTabBtn) levelTabBtn.classList.toggle('active', !isCat);
    if (catPanel) catPanel.style.display = isCat ? 'block' : 'none';
    if (levelPanel) levelPanel.style.display = !isCat ? 'block' : 'none';

    if (iconElem) iconElem.textContent = isCat ? '🏷️' : '⚡';
    if (titleElem) titleElem.textContent = isCat ? 'বিষয় ও ক্যাটাগরি নির্বাচন' : 'কুরআনিক লেভেল নির্বাচন (১-২০)';
    if (subElem) subElem.textContent = isCat ? 'পছন্দের বিষয় নির্বাচন করে শব্দ তালিকা ফিল্টার করুন' : 'নির্দিষ্ট লেভেলের ১০০টি করে শব্দ দেখুন';
  }

  renderVocabFilterOptions() {
    const catSelect = document.getElementById('vscreen-cat-select');
    const lvlSelect = document.getElementById('vscreen-level-select');
    const currentCat = catSelect ? catSelect.value : 'all';
    const currentLvl = lvlSelect ? lvlSelect.value : 'all';

    const catGrid = document.getElementById('vfilter-categories-grid');
    if (catGrid) {
      catGrid.innerHTML = VOCAB_CATEGORIES.map(c => {
        const isSelected = c.id === currentCat;
        return `
          <div class="vfilter-opt-card ${isSelected ? 'selected' : ''}" onclick="app.selectVocabCategory('${c.id}')">
            <div class="vfilter-opt-left">
              <div class="vfilter-opt-icon">${c.icon}</div>
              <div class="vfilter-opt-titles">
                <div class="vfilter-opt-name">${c.nameBn}</div>
                <div class="vfilter-opt-sub">${c.sub}</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
              <span class="vfilter-opt-badge">${c.count} শব্দ</span>
              <span class="vfilter-opt-check">✓</span>
            </div>
          </div>
        `;
      }).join('');
    }

    const lvlGrid = document.getElementById('vfilter-levels-grid');
    if (lvlGrid) {
      lvlGrid.innerHTML = VOCAB_LEVELS.map(l => {
        const isSelected = l.id === currentLvl;
        return `
          <div class="vfilter-opt-card ${isSelected ? 'selected' : ''}" onclick="app.selectVocabLevel('${l.id}')">
            <div class="vfilter-opt-left">
              <div class="vfilter-opt-icon">${l.icon}</div>
              <div class="vfilter-opt-titles">
                <div class="vfilter-opt-name">${l.nameBn}</div>
                <div class="vfilter-opt-sub">${l.sub}</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
              <span class="vfilter-opt-badge">${l.range}</span>
              <span class="vfilter-opt-check">✓</span>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  selectVocabCategory(catId) {
    const catSelect = document.getElementById('vscreen-cat-select');
    if (catSelect) {
      catSelect.value = catId;
    }
    this.closeModal('vocab-filter-sheet-modal');
    this.filterVocabScreen();
    const container = document.getElementById('vscreen-words-container');
    if (container) container.scrollTop = 0;
  }

  selectVocabLevel(lvlId) {
    const lvlSelect = document.getElementById('vscreen-level-select');
    if (lvlSelect) {
      lvlSelect.value = lvlId;
    }
    this.closeModal('vocab-filter-sheet-modal');
    this.filterVocabScreen();
    const container = document.getElementById('vscreen-words-container');
    if (container) container.scrollTop = 0;
  }

  resetAllVocabFilters() {
    const searchInput = document.getElementById('vscreen-search-input');
    const catSelect = document.getElementById('vscreen-cat-select');
    const lvlSelect = document.getElementById('vscreen-level-select');

    if (searchInput) searchInput.value = '';
    if (catSelect) catSelect.value = 'all';
    if (lvlSelect) lvlSelect.value = 'all';

    this.vocabStatusFilter = 'all';
    document.querySelectorAll('.vocab-status-filter').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.status === 'all');
    });

    this.filterVocabScreen();
    const container = document.getElementById('vscreen-words-container');
    if (container) container.scrollTop = 0;
  }

  filterVocabScreen() {
    const searchInput = document.getElementById('vscreen-search-input');
    const catSelect = document.getElementById('vscreen-cat-select');
    const lvlSelect = document.getElementById('vscreen-level-select');
    const resultCount = document.getElementById('vscreen-result-count');
    const container = document.getElementById('vscreen-words-container');
    const headerCount = document.getElementById('vocab-screen-count');
    const trackedCount = document.getElementById('vscreen-tracked-count');

    if (!container) return;

    if (!this.vocab || this.vocab.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:40px; color:var(--text-muted);">
          <div style="font-size:32px; margin-bottom:8px;">⏳</div>
          <div style="font-weight:700; color:var(--primary); margin-bottom:4px;">শব্দভাণ্ডার লোড হচ্ছে...</div>
          <div style="font-size:12px;">২,০০০ কুরআনিক শব্দ প্রস্তুত হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন</div>
        </div>
      `;
      return;
    }

    const masteredWords = this.srs.getMasteredWords(this.vocab);
    if (trackedCount) trackedCount.textContent = `${masteredWords.length} টি শেখা`;

    const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const cat = catSelect ? catSelect.value : 'all';
    const lvl = lvlSelect ? lvlSelect.value : 'all';

    // Synchronize custom trigger buttons UI
    const catBtn = document.getElementById('vscreen-cat-btn');
    const catDisplay = document.getElementById('vscreen-cat-display');
    const lvlBtn = document.getElementById('vscreen-level-btn');
    const lvlDisplay = document.getElementById('vscreen-level-display');
    const resetBtn = document.getElementById('vfilter-reset-btn');

    if (catDisplay) {
      const activeCat = VOCAB_CATEGORIES.find(c => c.id === cat);
      catDisplay.textContent = activeCat ? (cat === 'all' ? 'সকল বিষয়' : activeCat.nameBn) : cat;
      catDisplay.title = activeCat ? activeCat.nameBn : '';
    }
    if (catBtn) {
      catBtn.classList.toggle('active-filter', cat !== 'all');
    }

    if (lvlDisplay) {
      const activeLvl = VOCAB_LEVELS.find(l => l.id === lvl);
      lvlDisplay.textContent = activeLvl ? (lvl === 'all' ? 'সকল লেভেল (১-২০)' : activeLvl.nameBn) : `লেভেল ${lvl}`;
      lvlDisplay.title = activeLvl ? `${activeLvl.nameBn} (${activeLvl.range})` : '';
    }
    if (lvlBtn) {
      lvlBtn.classList.toggle('active-filter', lvl !== 'all');
    }

    const hasActiveFilters = (q !== '') || (cat !== 'all') || (lvl !== 'all') || (this.vocabStatusFilter !== 'all');
    if (resetBtn) {
      resetBtn.style.display = hasActiveFilters ? 'inline-flex' : 'none';
    }

    let filtered = this.vocab;

    if (cat !== 'all') {
      filtered = filtered.filter(w => w.semantic_category === cat);
    }
    if (lvl !== 'all') {
      filtered = filtered.filter(w => w.level.toString() === lvl);
    }
    if (this.vocabStatusFilter === 'learned') {
      filtered = filtered.filter(w => {
        const r = this.srs.records[w.id];
        return r && (r.state === MasteryState.MASTERED || r.state === MasteryState.STRONG || r.state === MasteryState.FAMILIAR);
      });
    } else if (this.vocabStatusFilter === 'unlearned') {
      filtered = filtered.filter(w => {
        const r = this.srs.records[w.id];
        return !r || r.state === MasteryState.NEW;
      });
    }

    if (q) {
      filtered = filtered.filter(w =>
        w.lemma_ar.includes(q) ||
        (w.lemma_clean && w.lemma_clean.includes(q)) ||
        w.primary_meaning_bn.toLowerCase().includes(q) ||
        w.primary_meaning_en.toLowerCase().includes(q) ||
        (w.transliteration && w.transliteration.toLowerCase().includes(q)) ||
        (w.root && w.root.includes(q))
      );
    }

    if (resultCount) resultCount.textContent = `মোট ${filtered.length.toLocaleString('bn-BD')}টি শব্দ প্রদর্শিত`;
    if (headerCount) headerCount.textContent = `${filtered.length} শব্দ`;

    const limit = this.vscreenPage * this.vscreenPageSize;
    const paged = filtered.slice(0, limit);

    if (paged.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:40px; color:var(--text-muted);">
          <div style="font-size:32px; margin-bottom:8px;">🔍</div>
          <div style="font-weight:700; color:var(--text-primary); margin-bottom:4px;">কোনো শব্দ খুঁজে পাওয়া যায়নি</div>
          <p style="font-size:12px; margin-bottom:12px;">অনুসন্ধান শব্দ বা ফিল্টারে পরিবর্তন এনে চেষ্টা করুন।</p>
          <button class="pill-btn" style="border:1px solid var(--border);" onclick="app.resetAllVocabFilters()">সব ফিল্টার রিসেট করুন</button>
        </div>
      `;
      return;
    }

    let html = '';
    let lastRenderedLevel = null;

    paged.forEach(w => {
      // Show Level group divider when crossing level boundaries (in all/unfiltered level view)
      if (lvl === 'all' && w.level && w.level !== lastRenderedLevel) {
        lastRenderedLevel = w.level;
        const lvlInfo = this.curriculum?.levels?.find(l => l.level === w.level);
        const themeText = lvlInfo ? lvlInfo.theme : '';
        html += `
          <div class="level-group-divider">
            <div class="level-divider-badge">
              <span>📖 লেভেল ${w.level}</span>
              ${themeText ? `<span style="font-weight:600; color:var(--text-secondary); font-size:12px;">• ${themeText}</span>` : ''}
            </div>
            <div class="level-divider-info">১০০টি শব্দ (${(w.level - 1) * 100 + 1}-${w.level * 100})</div>
          </div>
        `;
      }

      const r = this.srs.getRecord(w.id);
      const isMastered = (r.state === MasteryState.MASTERED || r.state === MasteryState.STRONG);
      const stateClass = r.state.toLowerCase();
      html += `
        <div class="word-card-with-check ${stateClass}" data-id="${w.id}" onclick="app.openWordDetail('${w.id}')">
          <div class="word-checkbox-wrap" onclick="event.stopPropagation(); app.toggleWordCheckbox('${w.id}')" title="শিখন স্থিতি পরিবর্তন করুন">
            <div class="word-checkbox ${isMastered ? 'checked' : ''}" data-id="${w.id}">
              ${isMastered ? '✓' : ''}
            </div>
          </div>
          <div class="word-info-side">
            <div class="word-tag-row">
              <span class="word-badge">L${w.level}</span>
              <span class="state-badge state-${stateClass}">${this.getStateBengali(r.state)}</span>
              ${w.root ? `<span class="word-badge" style="color:var(--gold); font-weight:600;">মূল: ${w.root}</span>` : ''}
            </div>
            <div class="word-bn-title">${w.primary_meaning_bn}</div>
            <div class="word-en-sub">${w.primary_meaning_en}</div>
          </div>
          <div class="word-ar-side">
            <div class="arabic-lemma">${w.lemma_ar}</div>
            ${this.srs.settings.transliteration ? `<div class="ar-translit">${w.transliteration}</div>` : ''}
            <div style="font-size:10px; color:var(--text-muted);">${w.frequency_tokens} বার</div>
          </div>
        </div>
      `;
    });

    if (paged.length < filtered.length) {
      const remaining = filtered.length - paged.length;
      const nextBatchCount = Math.min(this.vscreenPageSize, remaining);
      const nextLevel = Math.floor(paged.length / this.vscreenPageSize) + 1;
      html += `
        <div class="vocab-load-more-wrap">
          <button class="vocab-load-more-btn" onclick="app.loadMoreVocabScreen()">
            <span>পরবর্তী লেভেলের আরও ${nextBatchCount}টি শব্দ লোড করুন</span>
            <span style="opacity:0.85; font-size:12px;">(${remaining}টি বাকি) ▾</span>
          </button>
        </div>
      `;
    } else if (paged.length >= filtered.length && filtered.length > 50) {
      html += `
        <div class="vocab-all-loaded-banner">
          <div class="check-icon">✓</div>
          <div class="loaded-title">সকল ২০টি লেভেলের ২,০০০টি শব্দ সফলভাবে প্রদর্শিত হয়েছে</div>
          <div class="loaded-sub">যেকোনো শব্দে স্পর্শ করে এর পূর্ণাঙ্গ ব্যাকরণ, রূপতত্ত্ব ও কুরআনিক আয়াত দেখুন</div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  loadMoreVocabScreen() {
    this.vscreenPage += 1;
    this.filterVocabScreen();
  }

  // ================= MEMORIZE DRILL (PURE RETENTION & TIMED BUCKETS) =================
  startMemorizeDrillSession() {
    this.memorizeQueue = this.srs.getMemorizeDeck(this.vocab);
    this.memorizeIndex = 0;
    this.isMemorizeRevealed = false;
    this.memorizeStats = { remembered: 0, repeat: 0 };
    this.switchScreen('memorize');
    this.renderMemorizeCurrentCard();
  }

  renderMemorizeCurrentCard() {
    const container = document.getElementById('memorize-body-container');
    const counter = document.getElementById('memorize-counter');
    const progressBar = document.getElementById('memorize-progress-bar');
    if (!container) return;

    if (this.memorizeIndex >= this.memorizeQueue.length) {
      this.renderMemorizeSummary();
      return;
    }

    const currentItem = this.memorizeQueue[this.memorizeIndex];
    const word = currentItem.word;
    const total = this.memorizeQueue.length;
    const cur = this.memorizeIndex + 1;

    if (counter) counter.textContent = `${cur} / ${total}`;
    if (progressBar) progressBar.style.width = `${Math.round((cur / total) * 100)}%`;

    this.isMemorizeRevealed = false;

    const verseSnippet = this.renderWordVerseCard(word, { hideTranslationInitially: true, marginStyle: 'margin-top:14px;' });
    const memoryCue = this.renderMemoryCueBox(word);

    container.innerHTML = `
      <div class="session-step-card" style="text-align:center;">
        <div style="display:flex; justify-content:center;">
          <span class="retention-bucket-pill">${currentItem.bucketLabel}</span>
        </div>

        <div style="display:flex; align-items:center; justify-content:center; gap:8px; margin: 12px 0;">
          <div class="arabic-lemma" style="font-size:56px;">${word.lemma_ar}</div>
          <button class="icon-btn" onclick="app.playPronunciation('${word.lemma_ar}')" title="উচ্চারণ শুনুন">
            <svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
          </button>
        </div>

        ${this.srs.settings.transliteration ? `<div class="ar-translit" style="font-size:16px; margin-bottom:12px;">${this.displayTransliteration(word)}</div>` : ''}

        <div id="memorize-reveal-area" style="display:none; margin-top:16px; border-top:1px solid var(--border); padding-top:16px; text-align:left;">
          <div style="background:var(--surface-alt); border-radius:var(--radius-lg); padding:14px; text-align:center; margin-bottom:12px;">
            <div class="word-bn-title" style="font-size:22px; margin-bottom:4px;">${word.primary_meaning_bn}</div>
            <div class="word-en-sub" style="font-size:14px;">${word.primary_meaning_en}</div>
            <div style="margin-top:8px; display:flex; justify-content:center; flex-wrap:wrap; gap:8px;">
              <span class="word-badge">${word.pos}</span>
              ${word.root ? `<span class="word-badge" style="color:var(--gold);">মূলধাতু: ${word.root}</span>` : ''}
              <span class="word-badge">${word.frequency_tokens} বার</span>
            </div>
          </div>

          ${verseSnippet}
          ${memoryCue}

          <div class="memorize-action-row">
            <button class="memorize-btn-repeat" onclick="app.submitMemorizeAction(false)">
              ↺ আবার পড়ব
            </button>
            <button class="memorize-btn-remembered" onclick="app.submitMemorizeAction(true)">
              ✓ মনে আছে
            </button>
          </div>
        </div>

        <button id="memorize-reveal-btn" class="btn-primary" style="margin-top:20px;" onclick="app.revealMemorizeCard()">
          👁️ অর্থ ও বিশ্লেষণ দেখুন (Reveal)
        </button>
      </div>
    `;
  }

  revealMemorizeCard() {
    this.isMemorizeRevealed = true;
    const area = document.getElementById('memorize-reveal-area');
    const btn = document.getElementById('memorize-reveal-btn');
    if (area) area.style.display = 'block';
    if (btn) btn.style.display = 'none';
  }

  submitMemorizeAction(isRemembered) {
    const currentItem = this.memorizeQueue[this.memorizeIndex];
    if (isRemembered) {
      this.memorizeStats.remembered += 1;
      this.srs.rateWord(currentItem.word.id, 2); // Good
    } else {
      this.memorizeStats.repeat += 1;
      this.srs.rateWord(currentItem.word.id, 0); // Again
      this.memorizeQueue.push({ ...currentItem, bucketLabel: '↺ পুনরাবৃত্তি শব্দ' });
    }

    this.memorizeIndex += 1;
    this.renderMemorizeCurrentCard();
  }

  renderMemorizeSummary() {
    const container = document.getElementById('memorize-body-container');
    const counter = document.getElementById('memorize-counter');
    if (counter) counter.textContent = 'সম্পন্ন';

    try {
      if (typeof confetti === 'function') {
        confetti({ particleCount: 75, spread: 60, origin: { y: 0.6 } });
      }
    } catch (e) {}

    container.innerHTML = `
      <div class="session-complete-box">
        <div class="session-complete-icon">🧠✨</div>
        <div class="session-complete-title">মেমোরাইজ ড্রিল সম্পন্ন!</div>
        <div class="session-complete-sub">
          নতুন শব্দ, ১ দিন, ৭ দিন, ৩০ দিন ও পুরোনো রিভিশন শব্দসমূহ সফলভাবে ঝালাই করেছেন।
        </div>

        <div class="mission-targets-grid" style="margin-bottom:24px;">
          <div class="target-item">
            <div class="target-val">${this.memorizeStats.remembered}</div>
            <div class="target-lbl">মনে আছে</div>
          </div>
          <div class="target-item">
            <div class="target-val">${this.memorizeStats.repeat}</div>
            <div class="target-lbl">পুনরাবৃত্তি</div>
          </div>
          <div class="target-item">
            <div class="target-val">${this.memorizeQueue.length}</div>
            <div class="target-lbl">মোট ড্রিল শব্দ</div>
          </div>
          <div class="target-item">
            <div class="target-val">দিন ${this.srs.currentDay}</div>
            <div class="target-lbl">বর্তমান দিন</div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <button class="btn-primary" onclick="app.startMemorizeDrillSession()">
            ↺ আবারও মেমোরাইজ ড্রিল করুন
          </button>
          <button class="pill-btn" style="border:1px solid var(--border); padding:12px;" onclick="app.switchScreen('home')">
            হোম স্ক্রিনে ফিরে যান
          </button>
        </div>
      </div>
    `;
  }

  confirmExitMemorize(isFromBack = false) {
    if (isFromBack && typeof window !== 'undefined' && window.history) {
      window.history.pushState({ appScreen: 'memorize' }, '');
    }
    const total = this.memorizeQueue ? this.memorizeQueue.length : 1;
    const cur = Math.min(total, (this.memorizeIndex || 0) + 1);
    const pct = Math.round((cur / Math.max(1, total)) * 100);
    const remembered = this.memorizeStats ? this.memorizeStats.remembered : 0;

    this.openConfirmModal({
      title: 'মেমোরাইজ ড্রিল বন্ধ করবেন?',
      desc: 'আপনি এখন বের হয়ে গেলে বাকি শব্দগুলোর স্মরণ চর্চা অসমাপ্ত থাকবে, তবে ইতিমধ্যে মূল্যায়ন করা শব্দগুলো সংরক্ষিত থাকবে।',
      stayText: 'ড্রিল চালিয়ে যান',
      leaveText: 'হোমে ফিরে যান',
      progress: {
        label: `ড্রিল অগ্রগতি: ${cur} / ${total}`,
        pct,
        savedText: remembered > 0
          ? `✓ ${remembered}টি শব্দের স্মৃতি রেকর্ড সেভ হয়েছে`
          : '✓ আপনার পূর্ববর্তী সকল রেকর্ড সুরক্ষিত রয়েছে'
      },
      onAccept: () => {
        this.switchScreen('home', false);
      }
    });
  }

  // ================= PLACEMENT TEST (আগে থেকে জানা শব্দ যাচাই) =================
  // Walks levels 1→20 in order, samples 10 spread-out words per level and
  // asks their Bengali meaning (4 options + an honest "জানি না" button).
  // 8-10 correct -> the whole level's NEW words are marked FAMILIAR
  //                 (পরিচিত, first review in 7 days — never MASTERED).
  // 3-7 correct  -> only the correctly answered sampled words are marked.
  // 0-2 correct  -> the test stops; higher levels are assumed beyond him.
  // Words earned through real reviews are never downgraded or re-marked.

  _bnNum(n) {
    return String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[parseInt(d, 10)]);
  }

  _placementLevels() {
    const levels = [...new Set((this.vocab || []).map(w => w.level).filter(l => typeof l === 'number'))];
    return levels.sort((a, b) => a - b);
  }

  startPlacementTest() {
    if (!this.vocab || this.vocab.length === 0) {
      this.showToast('শব্দভাণ্ডার এখনো লোড হয়নি, একটু পরে আবার চেষ্টা করুন।', 'error');
      return;
    }
    const levels = this._placementLevels();
    if (levels.length === 0) {
      this.showToast('শব্দের লেভেল তথ্য পাওয়া যায়নি।', 'error');
      return;
    }
    this.placement = {
      levels,
      levelPos: 0,
      questions: [],
      qIndex: 0,
      levelCorrect: 0,
      answered: false,
      totalMarked: 0,
      levelsPassed: 0,
      levelsPartial: 0,
      levelsTested: 0,
      stoppedEarly: false,
      finished: false
    };
    this.switchScreen('placement');
    if (!this._placementBuildLevel()) {
      this._placementFinishTest();
    }
  }

  // Builds the question set for the current level. Returns false when there
  // are no levels left (test should finish).
  _placementBuildLevel() {
    const p = this.placement;
    if (!p || p.levelPos >= p.levels.length) return false;
    const level = p.levels[p.levelPos];
    const levelWords = this.vocab.filter(w => w.level === level);
    const sampled = samplePlacementWords(levelWords);
    if (sampled.length === 0) {
      // Empty level (should not happen) — skip ahead safely.
      p.levelPos += 1;
      return this._placementBuildLevel();
    }
    p.currentLevel = level;
    p.levelWords = levelWords;
    p.questions = this.shuffleArray(sampled.map(w => ({
      word: w,
      userCorrect: false,
      ...this._placementBuildOptions(w, levelWords)
    })));
    p.qIndex = 0;
    p.levelCorrect = 0;
    p.answered = false;
    this.renderPlacementQuestion();
    return true;
  }

  // 4 options: the word's Bengali meaning + 3 distractors from the SAME
  // level (distinct meanings, never the target's own meaning text).
  _placementBuildOptions(word, levelWords) {
    const pool = (levelWords && levelWords.length > 1)
      ? levelWords.filter(w => w.id !== word.id && w.primary_meaning_bn !== word.primary_meaning_bn)
      : this.vocab.filter(w => w.id !== word.id && w.primary_meaning_bn !== word.primary_meaning_bn);
    const seen = new Set([word.primary_meaning_bn]);
    const distractors = [];
    this.shuffleArray([...pool]).forEach(w => {
      if (distractors.length < 3 && !seen.has(w.primary_meaning_bn)) {
        seen.add(w.primary_meaning_bn);
        distractors.push(w);
      }
    });
    const choices = this.shuffleArray([word, ...distractors]);
    return {
      options: choices.map(c => c.primary_meaning_bn),
      correctIndex: choices.findIndex(c => c.id === word.id)
    };
  }

  renderPlacementQuestion() {
    const p = this.placement;
    const container = document.getElementById('placement-body-container');
    const title = document.getElementById('placement-step-title');
    const counter = document.getElementById('placement-step-counter');
    const progressBar = document.getElementById('placement-progress-bar');
    if (!p || !container) return;

    const item = p.questions[p.qIndex];
    if (!item) return;
    const word = item.word;
    const totalLevels = p.levels.length;
    const totalQ = p.questions.length;

    if (title) title.textContent = `জানা শব্দ যাচাই — লেভেল ${this._bnNum(p.currentLevel)}`;
    if (counter) counter.textContent = `লেভেল ${this._bnNum(p.currentLevel)} / ${this._bnNum(totalLevels)} • প্রশ্ন ${this._bnNum(p.qIndex + 1)} / ${this._bnNum(totalQ)}`;
    if (progressBar) {
      const doneLevels = p.levelPos;
      const pct = Math.round(((doneLevels + (p.qIndex / Math.max(1, totalQ))) / Math.max(1, totalLevels)) * 100);
      progressBar.style.width = `${pct}%`;
    }

    let optionsHtml = '';
    item.options.forEach((opt, idx) => {
      optionsHtml += `
        <button class="quiz-opt-btn" id="placement-opt-${idx}" onclick="app.submitPlacementAnswer(${idx})">
          <span>${opt}</span>
          <span class="quiz-indicator" id="placement-ind-${idx}"></span>
        </button>
      `;
    });

    container.innerHTML = `
      <div class="session-step-card">
        <span class="session-step-label">লেভেল যাচাই পরীক্ষা</span>
        <div style="font-size:15px; font-weight:700; color:var(--text-primary); margin-bottom:8px;">এই শব্দটির সঠিক অর্থ কোনটি?</div>
        <div class="flashcard-ar" style="font-size:46px; margin: 10px 0;">${word.lemma_ar}</div>
        ${this.srs.settings.transliteration && word.transliteration ? `<div style="font-size:13px; color:var(--gold); margin-bottom:4px;">${this.displayTransliteration(word)}</div>` : ''}

        <div style="margin-top:16px;" id="placement-options-group">
          ${optionsHtml}
        </div>

        <button class="pill-btn" id="placement-dontknow-btn" style="width:100%; margin-top:10px; border:1px dashed var(--border); padding:12px;" onclick="app.submitPlacementAnswer(-1)">
          🤔 জানি না — আন্দাজ করব না
        </button>

        <div id="placement-feedback-box" style="display:none; margin-top:14px; text-align:left;"></div>

        <button id="placement-next-btn" class="btn-primary" style="display:none; margin-top:16px;" onclick="app.nextPlacementQuestion()">
          পরবর্তী প্রশ্ন ▸
        </button>

        <button class="pill-btn" style="width:100%; margin-top:14px; border:1px solid var(--border); padding:10px;" onclick="app.confirmExitPlacement(false)">
          পরে করব — এখানেই থামুন
        </button>
      </div>
    `;
  }

  // selectedIndex === -1 means the "জানি না" button: never a guess, never correct.
  submitPlacementAnswer(selectedIndex) {
    const p = this.placement;
    if (!p || p.answered) return;
    const item = p.questions[p.qIndex];
    if (!item) return;
    p.answered = true;

    const isCorrect = selectedIndex === item.correctIndex;
    item.userCorrect = isCorrect;
    if (isCorrect) p.levelCorrect += 1;

    try { if (navigator.vibrate) navigator.vibrate(isCorrect ? 35 : 60); } catch (e) {}

    document.querySelectorAll('#placement-options-group .quiz-opt-btn').forEach(btn => btn.style.pointerEvents = 'none');
    const dkBtn = document.getElementById('placement-dontknow-btn');
    if (dkBtn) dkBtn.style.display = 'none';

    const selectedBtn = selectedIndex >= 0 ? document.getElementById(`placement-opt-${selectedIndex}`) : null;
    const correctBtn = document.getElementById(`placement-opt-${item.correctIndex}`);
    if (correctBtn) correctBtn.classList.add('correct');
    if (selectedBtn && !isCorrect) selectedBtn.classList.add('wrong');

    const word = item.word;
    const feedbackBox = document.getElementById('placement-feedback-box');
    if (feedbackBox) {
      feedbackBox.className = isCorrect ? 'subtle-feedback-correct' : 'subtle-feedback-wrong';
      feedbackBox.style.display = 'block';
      feedbackBox.innerHTML = isCorrect
        ? `<div style="font-weight:700; font-size:14px;">✓ সঠিক উত্তর!</div>
           <div style="font-size:12.5px; opacity:0.95;"><strong>${word.lemma_ar}</strong> — ${word.primary_meaning_bn} (${word.primary_meaning_en})</div>`
        : `<div style="font-weight:700; font-size:14px;">${selectedIndex === -1 ? 'সমস্যা নেই — আন্দাজ না করাই সঠিক কাজ।' : '✕ ঠিক হয়নি'}</div>
           <div style="font-size:13px;">সঠিক অর্থ: <strong>${word.primary_meaning_bn}</strong> (${word.primary_meaning_en})</div>
           <div style="font-size:11.5px; margin-top:2px; opacity:0.85;">এই শব্দটি এখনো "জানা" হিসেবে ধরা হবে না — পরে স্বাভাবিকভাবে শিখবেন।</div>`;
    }

    const nextBtn = document.getElementById('placement-next-btn');
    if (isCorrect) {
      // Auto-advance on correct answers, like the daily session quiz
      if (this._placementTimer) clearTimeout(this._placementTimer);
      this._placementTimer = setTimeout(() => { this.nextPlacementQuestion(); }, 1100);
      if (nextBtn) nextBtn.style.display = 'block';
    } else if (nextBtn) {
      nextBtn.style.display = 'block';
      nextBtn.textContent = 'বুঝেছি, পরবর্তী প্রশ্ন ▸';
    }
  }

  nextPlacementQuestion() {
    if (this._placementTimer) { clearTimeout(this._placementTimer); this._placementTimer = null; }
    const p = this.placement;
    if (!p) return;
    p.qIndex += 1;
    p.answered = false;
    if (p.qIndex < p.questions.length) {
      this.renderPlacementQuestion();
    } else {
      this._placementFinishLevel();
    }
  }

  _placementFinishLevel() {
    const p = this.placement;
    if (!p) return;
    const total = p.questions.length;
    const verdict = scorePlacementLevel(p.levelCorrect, total);
    p.levelsTested += 1;

    let markedNow = 0;
    let verdictTitle = '';
    let verdictDesc = '';

    if (verdict === 'passed') {
      // Whole level counts as known — but only words still NEW are marked;
      // already-learned words keep their own records untouched.
      markedNow = this.srs.markWordsKnown(p.levelWords.map(w => w.id));
      p.levelsPassed += 1;
      verdictTitle = `🎉 লেভেল ${this._bnNum(p.currentLevel)} পাস!`;
      verdictDesc = `${this._bnNum(total)}টি প্রশ্নের মধ্যে ${this._bnNum(p.levelCorrect)}টি সঠিক। এই লেভেলের বাকি সব নতুন শব্দ "পরিচিত" হিসেবে চিহ্নিত করা হলো (আয়ত্তে নয়) — ৭ দিন পর এগুলোর প্রথম রিভিউ আসবে, ভুল হলে তখন থেকে স্বাভাবিকভাবে শেখানো হবে। এই লেভেলে নতুন করে ${this._bnNum(markedNow)}টি শব্দ যোগ হলো।`;
    } else if (verdict === 'partial') {
      const correctIds = p.questions.filter(q => q.userCorrect).map(q => q.word.id);
      markedNow = this.srs.markWordsKnown(correctIds);
      p.levelsPartial += 1;
      verdictTitle = `আংশিক জানা — লেভেল ${this._bnNum(p.currentLevel)}`;
      verdictDesc = `${this._bnNum(total)}টি প্রশ্নের মধ্যে ${this._bnNum(p.levelCorrect)}টি সঠিক। শুধু সঠিক উত্তর দেওয়া শব্দগুলো "পরিচিত" হিসেবে চিহ্নিত হলো (${this._bnNum(markedNow)}টি), ৭ দিন পর রিভিউ আসবে। বাকি শব্দগুলো পরে স্বাভাবিকভাবে শিখবেন।`;
    } else {
      // 'stop' (or an unexpected verdict): higher levels assumed beyond him.
      p.stoppedEarly = true;
      verdictTitle = `এখানেই থামছি — লেভেল ${this._bnNum(p.currentLevel)}`;
      verdictDesc = `${this._bnNum(total)}টি প্রশ্নের মধ্যে ${this._bnNum(p.levelCorrect)}টি সঠিক হয়েছে। মনে হচ্ছে এই লেভেল থেকে শব্দগুলো এখনো আপনার শেখা হয়নি — তাই পরের লেভেলগুলো আর যাচাই করা হলো না। এটাই সঠিক পদ্ধতি: জানা শব্দগুলোই শুধু চিহ্নিত হবে।`;
    }

    p.totalMarked += markedNow;
    p.lastVerdict = { verdict, title: verdictTitle, desc: verdictDesc };
    this._placementRenderLevelResult();
  }

  _placementRenderLevelResult() {
    const p = this.placement;
    const container = document.getElementById('placement-body-container');
    const counter = document.getElementById('placement-step-counter');
    const progressBar = document.getElementById('placement-progress-bar');
    if (!p || !container || !p.lastVerdict) return;

    if (counter) counter.textContent = `লেভেল ${this._bnNum(p.currentLevel)} / ${this._bnNum(p.levels.length)} সম্পন্ন`;
    if (progressBar) {
      progressBar.style.width = `${Math.round(((p.levelPos + 1) / Math.max(1, p.levels.length)) * 100)}%`;
    }

    const isLast = p.stoppedEarly || (p.levelPos + 1 >= p.levels.length);
    container.innerHTML = `
      <div class="session-step-card" style="text-align:center;">
        <div style="font-size:20px; font-weight:800; color:var(--text-primary); margin-bottom:10px;">${p.lastVerdict.title}</div>
        <p style="font-size:14px; color:var(--text-secondary); line-height:1.65; margin-bottom:14px;">${p.lastVerdict.desc}</p>
        <div style="font-size:13px; font-weight:700; color:var(--primary); margin-bottom:18px;">
          এখন পর্যন্ত মোট ${this._bnNum(p.totalMarked)}টি শব্দ "পরিচিত" হিসেবে চিহ্নিত হয়েছে
        </div>
        <button class="btn-primary" onclick="app.advancePlacementLevel()">
          ${isLast ? 'ফলাফল দেখুন ▸' : `পরবর্তী লেভেল (${this._bnNum(p.currentLevel + 1)}) শুরু করুন ▸`}
        </button>
        <button class="pill-btn" style="width:100%; margin-top:12px; border:1px solid var(--border); padding:10px;" onclick="app.finishPlacementEarly()">
          এখানেই শেষ করুন — যা চিহ্নিত হয়েছে তা থাকবে
        </button>
      </div>
    `;
  }

  advancePlacementLevel() {
    const p = this.placement;
    if (!p) return;
    if (p.stoppedEarly) { this._placementFinishTest(); return; }
    p.levelPos += 1;
    if (p.levelPos >= p.levels.length) { this._placementFinishTest(); return; }
    if (!this._placementBuildLevel()) this._placementFinishTest();
  }

  // Quit from the level-result card: everything marked so far is already saved.
  finishPlacementEarly() {
    this._placementFinishTest();
  }

  _placementFinishTest() {
    const p = this.placement;
    const container = document.getElementById('placement-body-container');
    const title = document.getElementById('placement-step-title');
    const counter = document.getElementById('placement-step-counter');
    const progressBar = document.getElementById('placement-progress-bar');
    if (!p) { this.switchScreen('home'); return; }
    p.finished = true;

    this.srs.recordActivity();
    this.srs.saveState();
    // Progress changed — let the automatic backup pick it up right away.
    this.maybeAutoBackup();

    const totalLearned = this.srs.getActiveLearnedWords(this.vocab).length;
    if (title) title.textContent = 'জানা শব্দ যাচাই — ফলাফল';
    if (counter) counter.textContent = 'সম্পন্ন ✓';
    if (progressBar) progressBar.style.width = '100%';
    if (container) {
      container.innerHTML = `
        <div class="session-step-card" style="text-align:center;">
          <div style="font-size:34px; margin-bottom:6px;">🎯</div>
          <div style="font-size:20px; font-weight:800; color:var(--text-primary); margin-bottom:10px;">যাচাই সম্পন্ন!</div>
          <p style="font-size:14px; color:var(--text-secondary); line-height:1.7; margin-bottom:16px;">
            পূর্ণ পাস করা লেভেল: <strong>${this._bnNum(p.levelsPassed)}টি</strong><br>
            আংশিক জানা লেভেল: <strong>${this._bnNum(p.levelsPartial)}টি</strong><br>
            এই টেস্টে নতুন করে "পরিচিত" চিহ্নিত হয়েছে: <strong>${this._bnNum(p.totalMarked)}টি শব্দ</strong>
          </p>
          <div style="background:var(--surface-alt); border:1px solid var(--border-light); border-radius:var(--radius-md); padding:12px; margin-bottom:18px;">
            <div style="font-size:12px; color:var(--text-muted); margin-bottom:2px;">আপনার মোট শেখা শব্দ এখন</div>
            <div style="font-size:22px; font-weight:800; color:var(--primary);">${this._bnNum(totalLearned)}টি</div>
          </div>
          <button class="btn-primary" onclick="app.exitPlacementToHome()">হোমে ফিরে যান</button>
        </div>
      `;
    }
    this.placement = null;
  }

  exitPlacementToHome() {
    if (this._placementTimer) { clearTimeout(this._placementTimer); this._placementTimer = null; }
    this.placement = null;
    this.switchScreen('home');
    this.renderHome();
  }

  confirmExitPlacement(isFromBack = false) {
    if (isFromBack && typeof window !== 'undefined' && window.history) {
      window.history.pushState({ appScreen: 'placement' }, '');
    }
    const p = this.placement;
    // Nothing in progress (e.g. summary already shown) — just go home.
    if (!p || p.finished) { this.exitPlacementToHome(); return; }
    const marked = p.totalMarked || 0;
    this.openConfirmModal({
      title: 'যাচাই টেস্ট বন্ধ করবেন?',
      desc: 'এখন পর্যন্ত যেসব শব্দ "জানা" হিসেবে চিহ্নিত হয়েছে, সেগুলো সংরক্ষিত থাকবে। বাকি লেভেলগুলো পরে আবার যেকোনো সময় যাচাই করতে পারবেন।',
      stayText: 'টেস্ট চালিয়ে যান',
      leaveText: 'হোমে ফিরে যান',
      progress: {
        label: `লেভেল ${this._bnNum(p.currentLevel || 1)} / ${this._bnNum(p.levels.length)} চলছে`,
        pct: Math.round(((p.levelPos) / Math.max(1, p.levels.length)) * 100),
        savedText: marked > 0
          ? `✓ ইতিমধ্যে ${this._bnNum(marked)}টি শব্দ "জানা" হিসেবে সংরক্ষিত হয়েছে`
          : '✓ আপনার পূর্ববর্তী সকল শিখন রেকর্ড সুরক্ষিত রয়েছে'
      },
      onAccept: () => {
        if (this._placementTimer) { clearTimeout(this._placementTimer); this._placementTimer = null; }
        this.srs.saveState();
        this.maybeAutoBackup();
        this.placement = null;
        this.switchScreen('home', false);
      }
    });
  }

  // ================= DAY SKIP & LEVEL JUMP (Duolingo Style) =================
  openDaySkipModal(targetDay) {
    const select = document.getElementById('exam-target-day-select');
    const defaultDay = targetDay || Math.min(90, this.srs.currentDay + 1);

    if (select) {
      let opts = '';
      for (let d = 1; d <= 90; d++) {
        const lvl = Math.min(20, Math.ceil(d / 4.5));
        opts += `<option value="${d}" ${d === defaultDay ? 'selected' : ''}>দিন ${d} (লেভেল ${lvl})</option>`;
      }
      select.innerHTML = opts;
    }
    this.updateExamTargetInfo();
    this.openModal('day-skip-modal');
  }

  updateExamTargetInfo() {
    const select = document.getElementById('exam-target-day-select');
    const infoText = document.getElementById('exam-target-info-text');
    if (!select || !infoText) return;
    const targetDay = parseInt(select.value, 10);
    const targetLvl = Math.min(20, Math.ceil(targetDay / 4.5));
    infoText.innerHTML = `
      <strong>দিন ${targetDay} (লেভেল ${targetLvl})</strong> আনলক করতে এই লেভেলের ১০টি প্রশ্নের কুইজ নেওয়া হবে। ৮০% (৮টি সঠিক) পেলে এই দিন পর্যন্ত সমস্ত দিন আনলক হয়ে যাবে!
    `;
  }

  startSelectedLevelExam() {
    const select = document.getElementById('exam-target-day-select');
    const targetDay = select ? parseInt(select.value, 10) : (this.srs.currentDay + 1);
    const targetLvl = Math.min(20, Math.ceil(targetDay / 4.5));

    this.closeModal('day-skip-modal');
    this.startLevelSkipExam(targetLvl, targetDay);
  }

  executeDayJumpFromModal() {
    const select = document.getElementById('exam-target-day-select');
    if (!select) return;
    const targetDay = parseInt(select.value, 10);
    this.srs.jumpToDay(targetDay);
    this.closeModal('day-skip-modal');
    this.switchScreen('learn');
  }

  executeDayJump() {
    this.executeDayJumpFromModal();
  }

  startDaySkipExam() {
    const targetDay = Math.min(90, this.srs.currentDay + 1);
    const targetLvl = Math.min(20, Math.ceil(targetDay / 4.5));
    this.startLevelSkipExam(targetLvl, targetDay);
  }

  startLevelSkipExam(targetLvl, targetDay) {
    this.sessionType = 'skip_exam';
    this._freePractice = false;
    this.closeModal('day-skip-modal');

    // Collect words from this level
    let candidatePool = this.vocab.filter(w => w.level === targetLvl);
    if (!candidatePool || candidatePool.length === 0) {
      const startIndex = Math.max(0, (targetDay - 1) * 22);
      candidatePool = this.vocab.slice(startIndex, startIndex + 30);
    }
    const testWords = this.shuffleArray([...candidatePool]).slice(0, 10);

    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };
    this.isSkipExam = true;
    this.targetExamDay = targetDay;
    this.targetExamLevel = targetLvl;

    testWords.forEach((w, idx) => {
      const qType = idx % 2 === 0 ? 'ar_to_bn' : 'bn_to_ar';
      this.sessionQueue.push({
        type: 'active_recall',
        word: w,
        qType,
        ...this.generateQuizOptions(w, qType)
      });
    });

    this.sessionQueue.push({
      type: 'summary',
      isSkipExam: true,
      targetExamDay: targetDay,
      targetExamLevel: targetLvl
    });
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  completeAndExitToLearn() {
    this.switchScreen('learn');
  }

  loadMoreVocab() {
    this.vocabPage += 1;
    this.filterVocabLibrary();
  }

  renderRootsExplorerView(container) {
    const rootsArray = Array.from(this.rootMap.entries())
      .filter(([root]) => root && root.trim().length > 1)
      .sort((a, b) => b[1].length - a[1].length);

    let html = `
      <div style="margin-bottom:12px; font-size:13px; color:var(--text-secondary); line-height:1.5;">
        কুরআনিক শব্দাবলীর মূলধাতু (Triliteral Roots) জানা থাকলে একই মূল থেকে গঠিত বহু শব্দের অর্থ সহজেই চেনা যায়। যেকোনো মূলধাতুতে স্পর্শ করুন:
      </div>
      <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:8px;">
    `;

    rootsArray.slice(0, 40).forEach(([root, words]) => {
      html += `
        <div class="screenshot-card" style="padding:12px; cursor:pointer;" onclick="app.filterByRoot('${root}')">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-family:'Amiri',serif; font-size:22px; color:var(--primary);">${root}</span>
            <span class="mission-badge" style="font-size:11px;">${words.length} শব্দ</span>
          </div>
          <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">
            যেমন: ${words.slice(0, 2).map(w => w.lemma_ar).join(', ')}
          </div>
        </div>
      `;
    });

    html += `</div>`;
    container.innerHTML = html;
  }

  filterByRoot(root) {
    this.switchProgressSubTab('library');
    const searchInput = document.getElementById('lib-search-input');
    if (searchInput) {
      searchInput.value = root;
      this.filterVocabLibrary();
    }
  }

  renderGrammarGuideView(container) {
    const particles = this.grammar?.particle_classifications || [];
    const verbForms = this.grammar?.verb_forms_table || [];

    let html = `
      <div class="section-title">কুরআনের কার্যকরী ব্যাকরণ নির্দেশিকা</div>
      <p style="font-size:13px; color:var(--text-secondary); line-height:1.5; margin-bottom:16px;">
        এখানে কেবল সেই ব্যাকরণিক নিয়মগুলো সাজানো হয়েছে যা সরাসরি কুরআনিক আয়াত বোঝার জন্য অপরিহার্য।
      </p>
    `;

    particles.forEach(p => {
      html += `
        <div class="screenshot-card" style="padding:14px; margin-bottom:10px;">
          <div style="font-size:15px; font-weight:700; color:var(--primary); margin-bottom:4px;">${p.category}</div>
          <div style="font-size:12px; color:var(--text-secondary); margin-bottom:8px;">${p.function}</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${(p.primary_examples || []).map(ex => `<span class="word-badge" style="font-size:11px; padding:3px 8px;">${ex}</span>`).join('')}
          </div>
        </div>
      `;
    });

    html += `
      <div class="section-title" style="margin-top:20px;">প্রধান ১০টি ক্রিয়ার বাব (Verb Forms I - X)</div>
    `;

    verbForms.forEach(vf => {
      html += `
        <div class="screenshot-card" style="padding:12px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:14px; font-weight:700; color:var(--gold);">Form ${vf.form} (${vf.pattern})</span>
            <span style="font-size:12px; color:var(--text-muted);">${vf.meaning_connotation}</span>
          </div>
          <div style="font-family:'Amiri',serif; font-size:16px; color:var(--primary); margin-top:4px; text-align:right;">
            কুরআনিক উদাহরণ: ${vf.quran_example}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  // ================= 7. WORD DETAIL MODAL & LEARNING DEEP-DIVE =================
  openWordDetail(wordId) {
    const word = this.vocabMap.get(wordId);
    if (!word) return;
    this.activeWordId = wordId;

    const idTag = document.getElementById('m-id-tag');
    const arLemma = document.getElementById('m-ar-lemma');
    const translit = document.getElementById('m-translit');
    const bnMeaning = document.getElementById('m-bn-meaning');
    const enMeaning = document.getElementById('m-en-meaning');
    const posChip = document.getElementById('m-pos-chip');
    const levelChip = document.getElementById('m-level-chip');
    const freqChip = document.getElementById('m-freq-chip');
    const stateChip = document.getElementById('m-state-chip');
    const audioLabel = document.getElementById('m-audio-label');
    const audioBtn = document.getElementById('m-audio-btn');

    if (idTag) idTag.textContent = word.id;
    if (arLemma) arLemma.textContent = word.lemma_ar;
    if (translit) translit.textContent = this.displayTransliteration(word);
    if (bnMeaning) bnMeaning.textContent = word.primary_meaning_bn;
    if (enMeaning) enMeaning.textContent = word.primary_meaning_en;
    if (posChip) posChip.textContent = `${word.pos} (${word.word_type || 'শব্দ'})`;
    if (levelChip) levelChip.textContent = `লেভেল ${word.level || 1} • কাঠিন্য ${word.difficulty || 1}`;
    if (freqChip) freqChip.textContent = `${word.frequency_tokens} বার`;

    const r = this.srs.getRecord(word.id);
    if (stateChip) stateChip.textContent = this.getStateBengali(r ? r.state : 0);

    // Audio button reset
    if (audioBtn) {
      audioBtn.classList.remove('loading');
      audioBtn.disabled = false;
    }
    if (audioLabel) audioLabel.textContent = '🔊 উচ্চারণ শুনুন (Listen)';

    // Section 3: Root Information
    // NOTE: rootMap is keyed by the CLEANED root (see init indexing), so all
    // lookups here must use the cleaned key — the raw root string often has
    // diacritics/spacing that would silently miss the map.
    const rootKey = word.root ? this.cleanArabic(word.root) : '';
    const rootSec = document.getElementById('m-root-section');
    const rootDisplay = document.getElementById('m-root-display');
    const rootCountText = document.getElementById('m-root-count-text');
    if (word.root) {
      if (rootSec) rootSec.style.display = 'block';
      if (rootDisplay) rootDisplay.textContent = word.root.split(/\s+/).join(' - ');
      const siblingsCount = (rootKey && this.rootMap.has(rootKey)) ? this.rootMap.get(rootKey).length : 1;
      if (rootCountText) rootCountText.textContent = `এই মূলের ${siblingsCount}টি শব্দ রয়েছে`;
    } else {
      if (rootSec) rootSec.style.display = 'none';
    }

    // Section 4: Word Family / Related Words
    const familySec = document.getElementById('m-family-section');
    const familyChips = document.getElementById('m-family-chips');
    if (familySec && familyChips) {
      if (word.root && rootKey && this.rootMap.has(rootKey)) {
        const siblings = this.rootMap.get(rootKey).filter(w => w.id !== word.id);
        if (siblings.length > 0) {
          familySec.style.display = 'block';
          familyChips.innerHTML = siblings.slice(0, 8).map(s => `
            <div class="family-word-chip" onclick="app.openWordDetail('${s.id}')" title="${s.primary_meaning_en}">
              <span class="family-chip-ar">${s.lemma_ar}</span>
              <span class="family-chip-bn">${s.primary_meaning_bn}</span>
            </div>
          `).join('');
        } else {
          familySec.style.display = 'none';
        }
      } else {
        familySec.style.display = 'none';
      }
    }

    // Section 5: Grammar & Morphology (Progressive Disclosure)
    const grammarPosShort = document.getElementById('m-grammar-pos-short');
    const grammarPrimaryDesc = document.getElementById('m-grammar-primary-desc');
    const grammarDetailsBox = document.getElementById('m-grammar-details-box');
    const morphDetails = document.getElementById('m-morphology-details');
    const grammarExplanation = document.getElementById('m-grammar-explanation');
    const grammarToggleBtn = document.getElementById('m-grammar-toggle-btn');

    if (grammarPosShort) grammarPosShort.textContent = word.pos || 'শব্দ';
    if (grammarPrimaryDesc) {
      const typeDesc = word.word_type ? `শব্দশ্রেণি: ${word.word_type}। ` : '';
      const semDesc = word.semantic_category ? `বিষয়: ${word.semantic_category}। ` : '';
      grammarPrimaryDesc.textContent = `${typeDesc}${semDesc}কুরআনে ${word.surah_count}টি ভিন্ন ভিন্ন সূরায় এসেছে।`;
    }

    if (grammarDetailsBox) grammarDetailsBox.style.display = 'none';
    if (grammarToggleBtn) grammarToggleBtn.innerHTML = '<span>বিস্তারিত ব্যাকরণ রূপ ▸</span>';

    if (morphDetails) {
      let morphHtml = '';
      if (word.morphology) {
        if (word.morphology.form) {
          morphHtml += `<div><strong>ক্রিয়াপদের বাব / Form:</strong> Form ${word.morphology.form}</div>`;
        }
        if (word.morphology.common_forms && word.morphology.common_forms.length > 0) {
          morphHtml += `<div style="margin-top:4px;"><strong>কুরআনে প্রচলিত বিভিন্ন রূপ:</strong> <span style="font-family:'Amiri',serif; font-size:15px; color:var(--primary);">${word.morphology.common_forms.join(' ، ')}</span></div>`;
        }
      }
      if (word.inclusion_reason) {
        morphHtml += `<div style="margin-top:4px;"><strong>অন্তর্ভুক্তির কারণ:</strong> ${word.inclusion_reason}</div>`;
      }
      morphDetails.innerHTML = morphHtml || '<div>মৌলিক কুরআনিক শব্দরূপ।</div>';
    }

    if (grammarExplanation) {
      grammarExplanation.textContent = getBengaliExplanation(word);
    }

    // Section 6: Quran Context
    const verseBox = document.getElementById('m-verse-box');
    const verseAr = document.getElementById('m-verse-ar');
    const verseBn = document.getElementById('m-verse-bn');
    const verseEn = document.getElementById('m-verse-en');
    const verseRef = document.getElementById('m-verse-ref');
    const verseMatchBadge = document.getElementById('m-verse-match-badge');
    const verseSpotlight = document.getElementById('m-verse-spotlight');
    const verseAudioBtn = document.getElementById('m-verse-audio-btn');

    if (verseAudioBtn) {
      verseAudioBtn.classList.remove('playing');
      const l = verseAudioBtn.querySelector('span');
      if (l) l.textContent = 'শুনুন';
    }

    if (word.example_references && word.example_references.length > 0) {
      const ref = word.example_references[0];
      const vKey = `${ref.surah}:${ref.ayah}`;
      const v = this.quranVerses[vKey];
      if (v) {
        this._activeWordVerseTextAr = v.text_ar || '';
        if (verseBox) verseBox.style.display = 'block';
        if (verseRef) verseRef.textContent = `সূরা ${this.getSurahNameBn(v.surah)} (${v.surah}:${v.ayah})`;
        if (verseMatchBadge) {
          verseMatchBadge.textContent = ref.match_type === 'root_family'
            ? `মূলধাতু প্রয়োগ (${ref.matched_root || word.root || 'মূল'})`
            : 'কুরআনের আয়াত প্রেক্ষাপট';
        }
        if (verseSpotlight) {
          if (ref.matched_form_ar) {
            verseSpotlight.style.display = 'flex';
            verseSpotlight.innerHTML = `<span>আয়াতে রূপ: <strong class="ayah-spotlight-ar">${ref.matched_form_ar}</strong></span><span style="font-weight:700; color:var(--primary);">${this.escapeHtml(word.primary_meaning_bn)}</span>`;
          } else {
            verseSpotlight.style.display = 'none';
          }
        }
        if (verseAr) verseAr.innerHTML = this.getHighlightedVerseTokensHtml(v, word, ref);
        if (verseBn) verseBn.textContent = v.text_bn;
        if (verseEn) verseEn.textContent = v.text_en;
      } else {
        this._activeWordVerseTextAr = '';
        if (verseBox) verseBox.style.display = 'none';
      }
    } else {
      this._activeWordVerseTextAr = '';
      if (verseBox) verseBox.style.display = 'none';
    }

    // Reset scroll position to top
    const scrollContainer = document.getElementById('word-detail-scroll-container');
    if (scrollContainer) scrollContainer.scrollTop = 0;

    this.openModal('word-detail-modal');
  }

  playActiveWordVerseAudio(btnEl) {
    if (!this._activeWordVerseTextAr) return;
    this.playVerseAudio(this._activeWordVerseTextAr, btnEl);
  }

  toggleGrammarDetails() {
    const box = document.getElementById('m-grammar-details-box');
    const btn = document.getElementById('m-grammar-toggle-btn');
    if (!box) return;
    const isHidden = (box.style.display === 'none' || box.style.display === '');
    box.style.display = isHidden ? 'block' : 'none';
    if (btn) {
      btn.innerHTML = isHidden ? '<span>সংক্ষেপ করুন ▴</span>' : '<span>বিস্তারিত ব্যাকরণ রূপ ▸</span>';
    }
  }

  playWordPronunciation() {
    const word = this.vocabMap.get(this.activeWordId);
    if (!word) return;
    const btn = document.getElementById('m-audio-btn');
    const label = document.getElementById('m-audio-label');

    if (btn) btn.classList.add('loading');
    if (label) label.textContent = 'লোড হচ্ছে...';

    this.playPronunciation(word.lemma_ar, () => {
      if (btn) btn.classList.remove('loading');
      if (label) label.textContent = '🔊 উচ্চারণ শুনুন (Listen)';
    }, () => {
      if (btn) btn.classList.remove('loading');
      if (label) label.textContent = 'অডিও অনুপলব্ধ (Audio unavailable)';
      setTimeout(() => {
        if (label) label.textContent = '🔊 উচ্চারণ শুনুন (Listen)';
      }, 2000);
    });
  }

  practiceActiveWord() {
    this.sessionType = 'single_word';
    this._freePractice = false;
    const word = this.vocabMap.get(this.activeWordId);
    if (!word) return;
    this.closeModal('word-detail-modal');

    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }

    // Build targeted practice session for this specific word
    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    // Step 1: Study card
    this.sessionQueue.push({ type: 'new_word', word });

    // Step 2: Meaning Quiz (Ar -> Bn)
    this.sessionQueue.push({
      type: 'active_recall',
      word,
      qType: 'ar_to_bn',
      ...this.generateQuizOptions(word, 'ar_to_bn')
    });

    // Step 3: Listening Quiz
    this.sessionQueue.push({
      type: 'active_recall',
      word,
      qType: 'listening',
      ...this.generateQuizOptions(word, 'listening')
    });

    // Step 4: Root / Word Family Quiz (if root exists)
    if (word.root) {
      this.sessionQueue.push({
        type: 'active_recall',
        word,
        qType: 'root_id',
        ...this.generateQuizOptions(word, 'root_id')
      });
    }

    // Step 5: Ayah context practice if reference exists
    if (word.example_references && word.example_references.length > 0) {
      const ref = word.example_references[0];
      const vKey = `${ref.surah}:${ref.ayah}`;
      const verse = this.quranVerses[vKey];
      if (verse) {
        this.sessionQueue.push({
          type: 'active_recall',
          word,
          qType: 'context_ayah',
          verseKey: vKey,
          verse,
          ...this.generateQuizOptions(word, 'context_ayah')
        });
      }
    }

    // Step 6: Summary
    this.sessionQueue.push({ type: 'summary', customTitle: `${word.lemma_ar} - অনুশীলন সমাপ্ত` });

    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  openPracticeOptionsModal() {
    this.openModal('practice-options-modal');
  }

  startSpecificPractice(mode) {
    this.sessionType = 'practice';
    this._freePractice = false;
    this.closeModal('practice-options-modal');

    if (this._sessionAutoAdvanceTimer) {
      clearTimeout(this._sessionAutoAdvanceTimer);
      this._sessionAutoAdvanceTimer = null;
    }

    // Get active review or learned words pool
    let pool = this.srs.getDueWords(this.vocab);
    if (pool.length === 0) pool = this.srs.getWeakWords(this.vocab);
    if (pool.length === 0) pool = this.srs.getActiveLearnedWords(this.vocab);
    if (pool.length === 0) pool = this.vocab.slice(0, 30);

    this.sessionQueue = [];
    this.sessionStepIndex = 0;
    this.sessionStats = { newCount: 0, reviewCount: 0, quizCorrect: 0, quizTotal: 0 };

    if (mode === 'vocab_recall') {
      const selectedWords = this.shuffleArray([...pool]).slice(0, 8);
      selectedWords.forEach(w => {
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType: 'ar_to_bn',
          ...this.generateQuizOptions(w, 'ar_to_bn')
        });
      });
    } else if (mode === 'meaning_recall') {
      const selectedWords = this.shuffleArray([...pool]).slice(0, 8);
      selectedWords.forEach(w => {
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType: 'bn_to_ar',
          ...this.generateQuizOptions(w, 'bn_to_ar')
        });
      });
    } else if (mode === 'listening') {
      const selectedWords = this.shuffleArray([...pool]).slice(0, 8);
      selectedWords.forEach((w, idx) => {
        const qType = (idx % 2 === 0) ? 'listening' : 'listening_ar';
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType,
          ...this.generateQuizOptions(w, qType)
        });
      });
    } else if (mode === 'roots') {
      // 1. Root ID questions for words with verified roots
      const wordsWithRoots = this.shuffleArray(this.vocab.filter(w => w.root)).slice(0, 4);
      wordsWithRoots.forEach(w => {
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType: 'root_id',
          ...this.generateQuizOptions(w, 'root_id')
        });
      });

      // 2. Family ID questions from words having verified siblings in the vocabulary dataset
      const wordsWithSibs = this.shuffleArray(this.vocab.filter(w => {
        if (!w.root || !this.rootMap.has(w.root)) return false;
        return this.rootMap.get(w.root).some(s => s.id !== w.id);
      })).slice(0, 4);

      wordsWithSibs.forEach(w => {
        this.sessionQueue.push({
          type: 'active_recall',
          word: w,
          qType: 'family_id',
          ...this.generateQuizOptions(w, 'family_id')
        });
      });

      this.sessionQueue = this.shuffleArray(this.sessionQueue);
    } else if (mode === 'build') {
      // Production practice: build the Arabic word from shuffled letter
      // tiles. Prefer words the learner has already seen (the pool above is
      // due -> weak -> learned); top up from the full vocabulary if needed.
      const buildable = (w) => {
        const len = this.getBuildLetters(w).length;
        return len >= 2 && len <= 10;
      };
      let selected = this.shuffleArray(pool.filter(buildable)).slice(0, 8);
      if (selected.length < 8) {
        const extra = this.shuffleArray(this.vocab.filter(w => buildable(w) && !selected.some(s => s.id === w.id)));
        selected = selected.concat(extra.slice(0, 8 - selected.length));
      }
      selected.forEach(w => {
        this.sessionQueue.push({ type: 'build_word', word: w });
      });
    } else if (mode === 'quran_context') {
      const wordsWithAyah = this.shuffleArray(this.vocab.filter(w => w.example_references && w.example_references.length > 0)).slice(0, 6);
      wordsWithAyah.forEach(w => {
        const ref = w.example_references[0];
        const vKey = `${ref.surah}:${ref.ayah}`;
        const verse = this.quranVerses[vKey];
        if (verse) {
          this.sessionQueue.push({
            type: 'active_recall',
            word: w,
            qType: 'context_ayah',
            verseKey: vKey,
            verse,
            ...this.generateQuizOptions(w, 'context_ayah')
          });
        }
      });
    }

    this.sessionQueue.push({ type: 'summary', customTitle: 'অনুশীলন সমাপ্ত' });
    this.switchScreen('session');
    this.renderSessionCurrentStep();
  }

  openAITutor(customQuestion) {
    const word = this.vocabMap.get(this.activeWordId);
    if (!word) return;

    this.activeTutorContext = {
      word,
      token: word.lemma_ar,
      meaningBn: word.primary_meaning_bn,
      meaningEn: word.primary_meaning_en,
      root: word.root || '',
      pos: word.pos,
      wordType: word.word_type || 'শব্দ',
      frequency: word.frequency_tokens,
      surah: null,
      ayah: null,
      verseContext: null
    };

    const titleElem = document.getElementById('ai-tutor-title');
    if (titleElem) titleElem.textContent = `${word.lemma_ar} - শিক্ষকের পরামর্শ`;

    this.openModal('ai-tutor-modal');
    if (customQuestion) {
      this.askAITutor(customQuestion);
    } else {
      this.askAITutor('সহজ ভাষায় বুঝিয়ে বলুন');
    }
  }

  // ---- AI Tutor (v1.5.2): Gemini first (model rotation on 429), Groq backup — learner's own free keys, see js/tutor.js ----
  // The tutor used to post to a dev-server endpoint that can never exist
  // inside the shipped APK, so it never worked on a phone. It now calls
  // Gemini directly (js/tutor.js) with the free API key the learner saves
  // in Settings. It is the app's only online feature; every failure mode
  // degrades to a plain Bengali notice plus the word's offline info below
  // — raw errors are never shown.

  /** The word's offline info block, shown under every tutor notice. */
  renderTutorWordInfo(info = {}) {
    const arabic = this.escapeHtml(info.token || info.lemma_ar || '');
    const translit = this.escapeHtml(info.transliteration || '');
    const meaningBn = this.escapeHtml(info.meaningBn || info.primary_meaning_bn || '');
    const meaningEn = this.escapeHtml(info.meaningEn || info.primary_meaning_en || '');
    const pos = this.escapeHtml(info.pos || '');
    const wordType = this.escapeHtml(info.wordType || 'শব্দ');
    const root = this.escapeHtml(info.root || '');
    const frequency = info.frequency || 0;
    const verseCtx = info.verseContext || null;

    return `
      <div style="line-height:1.7; font-size:13.5px;">
        ${arabic ? `<p style="margin:0 0 6px 0;"><strong>শব্দ:</strong> <span style="font-family:'Amiri',serif; font-size:20px; color:var(--primary);">${arabic}</span>${translit ? ` (${translit})` : ''}</p>` : ''}
        ${meaningBn ? `<p style="margin:0 0 6px 0;"><strong>অর্থ:</strong> ${meaningBn}${meaningEn ? ` <span style="color:var(--text-muted);">(ইংরেজি: ${meaningEn})</span>` : ''}</p>` : ''}
        ${(pos || root) ? `<p style="margin:0 0 6px 0;">${pos ? `<strong>শব্দশ্রেণি:</strong> ${pos} (${wordType})` : ''}${pos && root ? ' | ' : ''}${root ? `<strong>মূলধাতু:</strong> ${root}` : ''}</p>` : ''}
        ${frequency ? `<p style="margin:0 0 6px 0;"><strong>কুরআনে ব্যবহার:</strong> ${frequency} বার এসেছে।</p>` : ''}
        ${verseCtx && verseCtx.text_ar ? `
          <div style="margin-top:10px; padding:10px 12px; background:var(--surface); border:1px solid var(--border); border-radius:10px;">
            <div style="font-size:11px; color:var(--text-muted); margin-bottom:4px;">সূরা ${this.escapeHtml(verseCtx.surah)} : আয়াত ${this.escapeHtml(verseCtx.ayah)}</div>
            <div style="font-family:'Amiri',serif; font-size:18px; direction:rtl; text-align:right; color:var(--primary); margin-bottom:4px;">${this.escapeHtml(verseCtx.text_ar)}</div>
            ${verseCtx.text_bn ? `<div style="font-size:12px; color:var(--text-secondary);">${this.escapeHtml(verseCtx.text_bn)}</div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  /** No key saved yet: explain, and jump straight to the key field. */
  renderTutorNoKeyNotice(info = {}) {
    return `
      <div style="background:rgba(245, 158, 11, 0.12); border:1px solid rgba(217, 119, 6, 0.35); border-radius:12px; padding:12px 14px; margin-bottom:14px;">
        <div style="font-weight:700; color:#b45309; font-size:13px; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
          <span>🔑</span>
          <span>AI Tutor চালু করতে ফ্রি API key লাগবে</span>
        </div>
        <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.6;">
          আগে Advanced Settings-এ ফ্রি API key বসান — Google AI Studio থেকে বিনামূল্যে key পাওয়া যায়। key বসালেই AI Tutor চালু হয়ে যাবে। ততক্ষণ নিচে শব্দটির অফলাইন তথ্য দেখুন:
        </div>
        <button class="btn-primary" style="margin-top:10px; padding:9px 14px; font-size:12.5px;" onclick="app.openTutorKeySettings()">⚙️ সেটিংসে গিয়ে key বসান</button>
      </div>
      ${this.renderTutorWordInfo(info)}
    `;
  }

  /** No internet: the tutor is online-only, everything else still works. */
  renderTutorOfflineNotice(info = {}) {
    return `
      <div style="background:rgba(245, 158, 11, 0.12); border:1px solid rgba(217, 119, 6, 0.35); border-radius:12px; padding:12px 14px; margin-bottom:14px;">
        <div style="font-weight:700; color:#b45309; font-size:13px; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
          <span>📡</span>
          <span>ইন্টারনেট সংযোগ লাগবে</span>
        </div>
        <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.6;">
          AI Tutor চালাতে ইন্টারনেট লাগবে — এখন আপনি offline আছেন। সংযোগ ফিরে এলে আবার চেষ্টা করুন। ততক্ষণ নিচে শব্দটির অফলাইন তথ্য দেখুন:
        </div>
      </div>
      ${this.renderTutorWordInfo(info)}
    `;
  }

  /** API refused (free quota used up, or a problem with the key). */
  renderTutorApiErrorNotice(info = {}) {
    return `
      <div style="background:rgba(245, 158, 11, 0.12); border:1px solid rgba(217, 119, 6, 0.35); border-radius:12px; padding:12px 14px; margin-bottom:14px;">
        <div style="font-weight:700; color:#b45309; font-size:13px; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
          <span>⚠️</span>
          <span>AI Tutor এখন উত্তর দিতে পারছে না</span>
        </div>
        <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.6;">
          আজকের ফ্রি সীমা শেষ হয়ে গেছে, অথবা API key-তে সমস্যা আছে। কিছুক্ষণ পর আবার চেষ্টা করুন, অথবা সেটিংসে key-টি যাচাই করুন। ততক্ষণ নিচে শব্দটির অফলাইন তথ্য দেখুন:
        </div>
        <button class="pill-btn" style="margin-top:10px; border:1px solid var(--border); padding:8px 14px; font-size:12.5px; background:var(--surface);" onclick="app.openTutorKeySettings()">⚙️ সেটিংসে key যাচাই করুন</button>
      </div>
      ${this.renderTutorWordInfo(info)}
    `;
  }

  /** Pick the right Bengali notice for a tutor failure (never raw errors). */
  renderTutorErrorNotice(err, info = {}) {
    if (err && err.kind === 'no_key') return this.renderTutorNoKeyNotice(info);
    if (err && err.kind === 'offline') return this.renderTutorOfflineNotice(info);
    return this.renderTutorApiErrorNotice(info);
  }

  /** Jump from the tutor modal straight to the API key field in Settings. */
  openTutorKeySettings() {
    this.closeModal('ai-tutor-modal');
    this.openModal('settings-modal');
    setTimeout(() => {
      const input = document.getElementById('gemini-api-key-input');
      if (input) {
        if (typeof input.scrollIntoView === 'function') input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        try { input.focus(); } catch (e) {}
      }
    }, 350);
  }

  /** Fill the Settings API-key field from storage and show its status. */
  refreshGeminiKeyField() {
    const input = document.getElementById('gemini-api-key-input');
    const status = document.getElementById('gemini-key-status');
    const key = getGeminiApiKey();
    if (input && (typeof document === 'undefined' || document.activeElement !== input)) {
      input.value = key;
    }
    if (status) {
      status.textContent = key
        ? '✓ API key সংরক্ষিত আছে — AI Tutor চালু আছে।'
        : 'এখনো কোনো key বসানো হয়নি — key না বসালে AI Tutor কাজ করবে না।';
    }
  }

  /** Save the API key typed into the Settings field (on-device only). */
  saveGeminiKey() {
    const input = document.getElementById('gemini-api-key-input');
    const saved = saveGeminiApiKey(input ? input.value : '');
    this.refreshGeminiKeyField();
    this.showToast(saved
      ? '✓ API key সংরক্ষণ করা হয়েছে — AI Tutor এখন চালু!'
      : 'API key মোছা হয়েছে।', saved ? 'success' : 'error');
  }

  /** Remove the saved API key from this device. */
  clearGeminiKey() {
    saveGeminiApiKey('');
    const input = document.getElementById('gemini-api-key-input');
    if (input) input.value = '';
    this.refreshGeminiKeyField();
    this.showToast('API key মোছা হয়েছে।');
  }

  /** Fill the Settings Groq-key field from storage and show its status. */
  refreshGroqKeyField() {
    const input = document.getElementById('groq-api-key-input');
    const status = document.getElementById('groq-key-status');
    const key = getGroqApiKey();
    if (input && (typeof document === 'undefined' || document.activeElement !== input)) {
      input.value = key;
    }
    if (status) {
      status.textContent = key
        ? '✓ Groq key সংরক্ষিত আছে — Gemini-র ফ্রি সীমা শেষ হলে Groq backup উত্তর দেবে।'
        : 'Groq key বসালে Gemini-র সীমা শেষ হলেও Tutor চলবে (backup)।';
    }
  }

  /** Save the Groq key typed into the Settings field (on-device only). */
  saveGroqKey() {
    const input = document.getElementById('groq-api-key-input');
    const saved = saveGroqApiKey(input ? input.value : '');
    this.refreshGroqKeyField();
    this.showToast(saved
      ? '✓ Groq key সংরক্ষণ করা হয়েছে — backup Tutor চালু!'
      : 'Groq key মোছা হয়েছে।', saved ? 'success' : 'error');
  }

  /** Remove the saved Groq key from this device. */
  clearGroqKey() {
    saveGroqApiKey('');
    const input = document.getElementById('groq-api-key-input');
    if (input) input.value = '';
    this.refreshGroqKeyField();
    this.showToast('Groq key মোছা হয়েছে।');
  }

  /** Small line under a tutor answer naming the engine that answered. */
  renderTutorProviderLine(provider) {
    const label = provider === 'groq' ? 'Groq AI (backup)' : 'Gemini AI';
    return `<div style="font-size:11px; color:var(--text-muted); margin-top:10px;">🤖 উত্তর দিয়েছে: ${label}</div>`;
  }

  async fetchTutorExplanation(payload) {
    // v1.5.2: the chain needs at least ONE key — Gemini or Groq.
    if (!getGeminiApiKey() && !getGroqApiKey()) {
      const err = new Error('No tutor API key saved');
      err.kind = 'no_key';
      throw err;
    }
    // Fast offline check so the learner gets the offline notice at once
    // instead of waiting for a doomed network request.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const err = new Error('Device is offline');
      err.kind = 'offline';
      throw err;
    }
    return fetchTutorExplanationChain(payload);
  }

  async askAITutor(question) {
    const word = this.vocabMap.get(this.activeWordId);
    const ctx = this.activeTutorContext;
    if (!word && !ctx) return;

    const info = ctx || {
      word,
      token: word.lemma_ar,
      meaningBn: word.primary_meaning_bn,
      meaningEn: word.primary_meaning_en,
      transliteration: word.transliteration,
      root: word.root || '',
      pos: word.pos,
      wordType: word.word_type || 'শব্দ',
      frequency: word.frequency_tokens,
      verseContext: null
    };
    if (word && (!ctx || (ctx.word && ctx.word.id === word.id))) {
      info.transliteration = word.transliteration;
      info.frequency = word.frequency_tokens;
    }

    const contentElem = document.getElementById('ai-tutor-content');
    if (!contentElem) return;

    const cleanQ = (question || '').trim() || 'সহজ ভাষায় বুঝিয়ে বলুন';
    contentElem.innerHTML = `
      <div style="text-align:center; padding:20px; color:var(--text-muted);">
        <div style="font-size:24px; margin-bottom:8px;">⏳</div>
        কুরআনিক শিক্ষক চিন্তা করছেন...
      </div>
    `;

    try {
      const result = await this.fetchTutorExplanation({
        word_id: info.word ? info.word.id : undefined,
        lemma_ar: info.token,
        root: info.root,
        pos: info.pos,
        word_type: info.wordType,
        meaning_bn: info.meaningBn,
        meaning_en: info.meaningEn,
        verse_context: info.verseContext || undefined,
        user_question: cleanQ
      });
      contentElem.innerHTML = this.renderMarkdown(result.text) + this.renderTutorProviderLine(result.provider);
    } catch (err) {
      contentElem.innerHTML = this.renderTutorErrorNotice(err, info);
    }
  }

  async askAITutorForWord(token, meaningBn = '', root = '', surah = null, ayah = null) {
    this.closeModal('word-inspector-modal');
    const contentElem = document.getElementById('ai-tutor-content');
    const titleElem = document.getElementById('ai-tutor-title');
    if (titleElem) titleElem.textContent = `${token} - কুরআনিক শিক্ষকের বিশ্লেষণ`;
    this.openModal('ai-tutor-modal');

    if (contentElem) {
      contentElem.innerHTML = `
        <div style="text-align:center; padding:20px; color:var(--text-muted);">
          <div style="font-size:24px; margin-bottom:8px;">⏳</div>
          কুরআনিক শিক্ষক চিন্তা করছেন...
        </div>
      `;
    }

    let verseContext = null;
    if (surah && ayah && this.quranVerses[`${surah}:${ayah}`]) {
      const v = this.quranVerses[`${surah}:${ayah}`];
      verseContext = {
        surah,
        ayah,
        text_ar: v.text_ar,
        text_bn: v.text_bn,
        text_en: v.text_en
      };
    }

    const info = {
      word: null,
      token,
      meaningBn,
      root,
      surah,
      ayah,
      verseContext
    };
    this.activeTutorContext = info;

    try {
      const result = await this.fetchTutorExplanation({
        lemma_ar: token,
        meaning_bn: meaningBn,
        root: root,
        verse_context: verseContext,
        user_question: surah && ayah
          ? `সূরা ${surah}, আয়াত ${ayah}-এ "${token}" শব্দের অর্থ ও প্রাসঙ্গিক রূপতত্ত্ব বুঝিয়ে বলুন।`
          : `"${token}" শব্দের কুরআনিক ব্যাকরণ ও অর্থ ব্যাখ্যা করুন।`
      });
      if (contentElem) {
        contentElem.innerHTML = this.renderMarkdown(result.text) + this.renderTutorProviderLine(result.provider);
      }
    } catch (err) {
      if (contentElem) {
        contentElem.innerHTML = this.renderTutorErrorNotice(err, info);
      }
    }
  }

  // ================= 8. STATUS WORDS MODAL =================
  showStatusWords(state = 'learned', subFilter = 'all') {
    let list = [];
    let title = '';
    const learnedWords = this.srs.getActiveLearnedWords(this.vocab);
    const filterChipsContainer = document.getElementById('status-modal-filter-chips');

    if (state === 'learned') {
      title = 'শেখা হয়ে গেছে এমন শব্দ';
      if (subFilter === 'all') {
        list = learnedWords;
      } else {
        list = learnedWords.filter(w => {
          const r = this.srs.records[w.id];
          return r && r.state === subFilter;
        });
      }

      // Render interactive filter chips
      if (filterChipsContainer) {
        filterChipsContainer.style.display = 'flex';
        const counts = {
          all: learnedWords.length,
          LEARNING: learnedWords.filter(w => this.srs.records[w.id]?.state === MasteryState.LEARNING).length,
          FAMILIAR: learnedWords.filter(w => this.srs.records[w.id]?.state === MasteryState.FAMILIAR).length,
          STRONG: learnedWords.filter(w => this.srs.records[w.id]?.state === MasteryState.STRONG).length,
          MASTERED: learnedWords.filter(w => this.srs.records[w.id]?.state === MasteryState.MASTERED).length
        };

        filterChipsContainer.innerHTML = `
          <button class="pill-btn ${subFilter === 'all' ? 'active' : ''}" style="font-size:11px; padding:4px 10px;" onclick="app.showStatusWords('learned', 'all')">সকল (${counts.all})</button>
          <button class="pill-btn ${subFilter === 'LEARNING' ? 'active' : ''}" style="font-size:11px; padding:4px 10px;" onclick="app.showStatusWords('learned', 'LEARNING')">শিখছি (${counts.LEARNING})</button>
          <button class="pill-btn ${subFilter === 'FAMILIAR' ? 'active' : ''}" style="font-size:11px; padding:4px 10px;" onclick="app.showStatusWords('learned', 'FAMILIAR')">পরিচিত (${counts.FAMILIAR})</button>
          <button class="pill-btn ${subFilter === 'STRONG' ? 'active' : ''}" style="font-size:11px; padding:4px 10px;" onclick="app.showStatusWords('learned', 'STRONG')">দক্ষ (${counts.STRONG})</button>
          <button class="pill-btn ${subFilter === 'MASTERED' ? 'active' : ''}" style="font-size:11px; padding:4px 10px;" onclick="app.showStatusWords('learned', 'MASTERED')">আয়ত্তে (${counts.MASTERED})</button>
        `;
      }
    } else {
      if (filterChipsContainer) filterChipsContainer.style.display = 'none';

      if (state === 'mastered') {
        list = this.srs.getMasteredWords(this.vocab);
        title = 'সম্পূর্ণ আয়ত্তে থাকা শব্দ';
      } else if (state === 'due') {
        list = this.srs.getDueWords(this.vocab);
        title = 'আজকের রিভিউ বাকি শব্দ';
      } else {
        list = this.vocab.filter(w => {
          const r = this.srs.records[w.id];
          return r && r.state === state;
        });
        title = `${this.getStateBengali(state)} শব্দসমূহ`;
      }
    }

    const titleElem = document.getElementById('status-modal-title');
    const countElem = document.getElementById('status-modal-count');
    const listElem = document.getElementById('status-modal-words-list');

    if (titleElem) titleElem.textContent = title;
    if (countElem) countElem.textContent = `${list.length}টি শব্দ পাওয়া গেছে`;

    if (list.length === 0) {
      if (listElem) listElem.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">এই ক্যাটাগরিতে কোনো শব্দ নেই</div>`;
      this.openModal('status-words-modal');
      return;
    }

    let html = '';
    list.slice(0, 100).forEach(w => {
      const r = this.srs.records[w.id];
      const stateBadge = r ? this.getStateBengali(r.state) : '';
      html += `
        <div class="word-card" style="margin-bottom:8px;" onclick="app.closeModal('status-words-modal'); app.openWordDetail('${w.id}')">
          <div class="word-info-side">
            <div class="word-bn-title">${w.primary_meaning_bn}</div>
            <div class="word-en-sub">${w.primary_meaning_en}</div>
            ${stateBadge ? `<span class="mission-badge" style="font-size:10px; margin-top:4px; display:inline-block;">${stateBadge}</span>` : ''}
          </div>
          <div class="word-ar-side">
            <div class="arabic-lemma" style="font-size:24px;">${w.lemma_ar}</div>
          </div>
        </div>
      `;
    });

    if (listElem) listElem.innerHTML = html;
    this.openModal('status-words-modal');
  }

  startFilteredPractice() {
    this.closeModal('status-words-modal');
    this.switchScreen('review');
  }

  // ================= 9. SETTINGS, ONBOARDING, UTILITIES =================
  selectOnboardingTime(min) {
    this.srs.settings.dailyTimeMinutes = min;
    document.querySelectorAll('.onboarding-time-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.time, 10) === min);
    });
  }

  finishOnboarding() {
    this.srs.settings.onboardingComplete = true;
    this.srs.saveState();
    this.closeModal('onboarding-modal');
    this.renderHome();
    // Offer the Placement Test once, right after onboarding: it detects the
    // words he already knows so he never has to tick them one by one.
    this.openConfirmModal({
      title: 'আগে থেকে জানা শব্দগুলো যাচাই করবেন?',
      desc: 'ছোট্ট একটি টেস্ট দিন — লেভেল অনুযায়ী কয়েকটি শব্দের অর্থ জিজ্ঞেস করা হবে। যেসব শব্দ আপনি আগে থেকেই জানেন, সেগুলো নিজে থেকেই "জানা" হিসেবে চিহ্নিত হয়ে যাবে — হাতে একটা একটা টিক দিতে হবে না। না জানলে "জানি না" বাটন আছে, আন্দাজ করার দরকার নেই।',
      stayText: 'পরে করব',
      leaveText: 'এখনই টেস্ট দিই',
      onAccept: () => { this.startPlacementTest(); }
    });
  }

  notifyNoArabicVoiceOnce() {
    if (this._shownNoArabicVoiceHint) return;
    this._shownNoArabicVoiceHint = true;
    this.showToast(
      'এই ফোনে আরবি ভয়েস (Arabic TTS) ইনস্টল করা নেই — উচ্চারণ ডিফল্ট ভয়েসে শোনানো হচ্ছে।',
      'error',
      4800
    );
  }

  playPronunciation(text, onEnd, onError) {
    if (!('speechSynthesis' in window)) {
      this.notifyNoArabicVoiceOnce();
      if (typeof onError === 'function') onError();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      // Remove diacritics tatweel/special formatting if necessary for cleaner synthesis
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-SA';
      const findArabicVoice = (voices) => voices.find(
        v => (v.lang && v.lang.toLowerCase().startsWith('ar')) ||
             (v.name && v.name.toLowerCase().includes('arabic'))
      );

      try {
        const voices = window.speechSynthesis.getVoices();
        // Advanced Settings: a manually chosen voice always wins.
        const chosenURI = this.srs.settings.ttsVoiceURI || '';
        const chosenVoice = chosenURI ? voices.find(v => v.voiceURI === chosenURI) : null;
        if (chosenVoice) {
          u.voice = chosenVoice;
          if (chosenVoice.lang) u.lang = chosenVoice.lang;
        } else if (findArabicVoice(voices)) {
          u.voice = findArabicVoice(voices);
        } else if (voices.length > 0) {
          this.notifyNoArabicVoiceOnce();
        } else {
          // Some mobile WebViews load voices asynchronously on first call
          setTimeout(() => {
            try {
              const delayedVoices = window.speechSynthesis.getVoices();
              if (!findArabicVoice(delayedVoices)) {
                this.notifyNoArabicVoiceOnce();
              }
            } catch (e) {}
          }, 700);
        }
      } catch (ve) {}
      // Advanced Settings pronunciation speed (ধীর 0.8 / স্বাভাবিক 1.0 / দ্রুত 1.15)
      const savedRate = parseFloat(this.srs.settings.ttsRate);
      u.rate = [0.8, 1.0, 1.15].includes(savedRate) ? savedRate : 1.0;
      u.onend = () => {
        if (typeof onEnd === 'function') onEnd();
      };
      u.onerror = (e) => {
        console.warn('Speech synthesis playback error:', e);
        if (typeof onError === 'function') onError(e);
      };
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
      if (typeof onError === 'function') onError(e);
    }
  }

  /**
   * Automatic backup (audit 1.5): when progress has changed since the last
   * auto-backup, silently write the export JSON to a FIXED file in Downloads
   * (quran-vocab-auto-backup.json, overwritten each time) via AndroidBridge.
   * Runs on app start and whenever a session summary is shown. No toasts —
   * only the subtle status line in Settings is updated.
   */
  maybeAutoBackup() {
    try {
      if (typeof window === 'undefined' || !window.AndroidBridge || typeof window.AndroidBridge.saveBackupJson !== 'function') return;
      if (this._autoBackupPending) return; // waiting for storage permission grant
      if (!this.srs || !this.srs.records) return;

      let learnedCount = 0;
      let totalReps = 0;
      Object.values(this.srs.records).forEach(r => {
        if (!r) return;
        if (r.state && r.state !== 'NEW') learnedCount += 1;
        totalReps += r.reps || 0;
      });
      if (learnedCount === 0) return;

      const signature = `${learnedCount}:${totalReps}:${this.srs.currentDay}:${Object.keys(this.srs.completedDays || {}).length}`;
      let lastSig = null;
      try { lastSig = localStorage.getItem('quran_auto_backup_signature'); } catch (e) {}
      if (lastSig === signature) return; // nothing changed since last auto-backup

      const savedName = window.AndroidBridge.saveBackupJson('quran-vocab-auto-backup.json', this.srs.exportData());
      if (savedName === '__PENDING_PERMISSION__') {
        this._autoBackupPending = true;
        return;
      }
      if (savedName) {
        try {
          localStorage.setItem('quran_auto_backup_signature', signature);
          localStorage.setItem('quran_auto_backup_at', new Date().toISOString());
        } catch (e) {}
        this.updateStorageStatusUI();
      }
    } catch (err) {
      console.warn('[Auto Backup] Failed silently:', err);
    }
  }

  exportDataFile() {
    const jsonStr = this.srs.exportData();
    const filename = `quran-vocab-backup-${new Date().toISOString().slice(0, 10)}.json`;

    // Inside Android APK WebView: write directly to Downloads folder via AndroidBridge
    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveBackupJson === 'function') {
      try {
        const savedName = window.AndroidBridge.saveBackupJson(filename, jsonStr);
        if (savedName === '__PENDING_PERMISSION__') {
          return;
        }
        if (savedName) {
          this.showToast(`ব্যাকআপ Downloads ফোল্ডারে সেভ হয়েছে: ${savedName}`, 'success', 4200);
          return;
        }
      } catch (err) {
        console.warn('[Backup Export] AndroidBridge error:', err);
      }
      this.showToast('ফোনে ব্যাকআপ ফাইল সেভ করা যায়নি।', 'error');
      return;
    }

    // Standard Web Browser: download via Blob URL (or data URI fallback)
    try {
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const dl = document.createElement('a');
      dl.setAttribute('href', blobUrl);
      dl.setAttribute('download', filename);
      document.body.appendChild(dl);
      dl.click();
      document.body.removeChild(dl);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      this.showToast(`ব্যাকআপ ফাইল ডাউনলোড হয়েছে: ${filename}`, 'success', 3800);
    } catch (e) {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(jsonStr);
      const dl = document.createElement('a');
      dl.setAttribute('href', dataStr);
      dl.setAttribute('download', filename);
      dl.click();
      this.showToast(`ব্যাকআপ ফাইল ডাউনলোড হয়েছে: ${filename}`, 'success', 3800);
    }
  }

  triggerImport() {
    const inp = document.getElementById('import-file-input');
    if (inp) inp.click();
  }

  formatBackupDateBn(isoStr) {
    if (!isoStr) return 'অজানা তারিখ';
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return String(isoStr).slice(0, 16).replace('T', ' ');
    }
  }

  handleFileImport(event) {
    const inputEl = event.target;
    const file = inputEl && inputEl.files ? inputEl.files[0] : null;
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      if (inputEl) inputEl.value = '';
      const rawText = e.target.result;
      let parsed = null;
      try {
        parsed = JSON.parse(rawText);
      } catch (err) {
        this.showToast('ডেটা রিস্টোর ব্যর্থ হয়েছে। সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।', 'error');
        return;
      }

      if (!parsed || typeof parsed !== 'object' || !parsed.records || typeof parsed.records !== 'object') {
        this.showToast('ব্যাকআপ ফাইলের ফরম্যাট সঠিক নয়। অনুগ্রহ করে বৈধ কুরআনিক শব্দকোষ ব্যাকআপ দিন।', 'error');
        return;
      }

      // Validate the backup before offering a restore (audit 1.6): version
      // must be one this app writes, the file must not be empty, and its
      // word IDs must belong to this app's vocabulary.
      if (parsed.version !== undefined) {
        const v = parseInt(parsed.version, 10);
        if (!Number.isFinite(v) || v < 1 || v > 5) {
          this.showToast('এই ব্যাকআপ ফাইলের version এই অ্যাপের সঙ্গে মেলে না।', 'error');
          return;
        }
      }
      const backupRecordIds = Object.keys(parsed.records);
      if (backupRecordIds.length === 0) {
        this.showToast('এই ব্যাকআপ ফাইলটি খালি — এতে কোনো শেখা শব্দ নেই।', 'error');
        return;
      }
      let validIdSet = null;
      if (this.vocab && this.vocab.length > 0) {
        validIdSet = new Set(this.vocab.map(w => w.id));
        const knownCount = backupRecordIds.filter(id => validIdSet.has(id)).length;
        if (knownCount === 0) {
          this.showToast('এই ফাইলটি এই অ্যাপের ব্যাকআপ মনে হচ্ছে না — শব্দের ID মিলছে না।', 'error');
          return;
        }
      }

      const backupRecords = Object.values(parsed.records);
      const backupLearnedCount = backupRecords.filter(r => r && r.state && r.state !== 'NEW').length;
      const backupDay = Math.min(90, Math.max(1, parseInt(parsed.currentDay, 10) || 1));
      const exportDateLabel = this.formatBackupDateBn(parsed.exportedAt);
      const currentLearnedCount = this.srs.getActiveLearnedWords(this.vocab).length;
      const regressionWarning = backupLearnedCount < currentLearnedCount
        ? `\n⚠️ সতর্কতা: এই ব্যাকআপে আপনার বর্তমান অগ্রগতির চেয়ে ${currentLearnedCount - backupLearnedCount}টি শেখা শব্দ কম আছে — রিস্টোর করলে সেই নতুন অগ্রগতি হারিয়ে যাবে।`
        : '';

      this.openConfirmModal({
        title: 'ব্যাকআপ থেকে ডেটা রিস্টোর করবেন?',
        desc: `এই ব্যাকআপ ফাইলটি ইমপোর্ট করলে আপনার বর্তমান অগ্রগতি (${currentLearnedCount}টি শেখা শব্দ) প্রতিস্থাপিত হবে।\nব্যাকআপের তারিখ: ${exportDateLabel} • শেখা শব্দ: ${backupLearnedCount}টি (দিন ${backupDay})।${regressionWarning}`,
        stayText: 'বাতিল করুন',
        leaveText: 'হ্যাঁ, রিস্টোর করুন',
        danger: true,
        progress: {
          label: `ব্যাকআপ: ${backupLearnedCount}টি শেখা শব্দ • দিন ${backupDay}`,
          pct: Math.min(100, Math.round((backupLearnedCount / Math.max(1, this.vocab.length || 2000)) * 100)),
          savedText: `📅 ব্যাকআপ তৈরির সময়: ${exportDateLabel}`
        },
        onAccept: async () => {
          const ok = this.srs.importData(rawText, validIdSet);
          if (ok) {
            await this.srs.flushStorage();
            this.showToast('ডেটা সফলভাবে রিস্টোর হয়েছে! রিলোড হচ্ছে...');
            setTimeout(() => window.location.reload(), 900);
          } else {
            this.showToast('ডেটা রিস্টোর ব্যর্থ হয়েছে। সঠিক ব্যাকআপ ফাইল নির্বাচন করুন।', 'error');
          }
        }
      });
    };
    reader.readAsText(file);
  }

  confirmResetProgress() {
    this.openConfirmModal({
      title: 'সমস্ত অগ্রগতি রিসেট করবেন?',
      desc: 'আপনার সমস্ত শিখন রেকর্ড ও SRS অগ্রগতি স্থায়ীভাবে মুছে প্রথম দিনে ফিরে যাবে। এটি পুনরায় ফিরিয়ে আনা সম্ভব নয়।',
      stayText: 'বাতিল করুন',
      leaveText: 'হ্যাঁ, রিসেট করুন',
      danger: true,
      onAccept: async () => {
        this.srs.resetAll();
        await this.srs.flushStorage();
        this.showToast('শিখন অগ্রগতি রিসেট করা হয়েছে। দিন ১-এ ফিরে যাওয়া হচ্ছে...');
        setTimeout(() => window.location.reload(), 900);
      }
    });
  }

  async restoreFromAnyBackupUI() {
    try {
      const restoredCount = await this.srs.restoreFromAnyBackup();
      if (restoredCount > 0) {
        this.showToast(`সফলভাবে ${restoredCount}টি শব্দের অগ্রগতি অভ্যন্তরীণ ব্যাকআপ থেকে উদ্ধার করা হয়েছে!`);
        this.renderHome();
        this.updateStorageStatusUI();
      } else {
        this.showToast('ডিভাইসের অভ্যন্তরীণ ব্যাকআপে কোনো শিখন রেকর্ড পাওয়া যায়নি। JSON ব্যাকআপ ফাইল থাকলে "রিস্টোর করুন" চাপুন।', 'error', 4200);
      }
    } catch (e) {
      console.error('Backup restoration failed:', e);
      this.showToast('ব্যাকআপ উদ্ধারে সমস্যা হয়েছে: ' + (e.message || 'অজানা ত্রুটি'), 'error');
    }
  }

  updateStorageStatusUI() {
    const countElem = document.getElementById('storage-records-count');
    if (countElem) {
      const activeLearned = this.srs.getActiveLearnedWords(this.vocab).length;
      const totalRecs = Object.keys(this.srs.records).length;
      countElem.textContent = `${activeLearned}টি শেখা শব্দ (${totalRecs}টি সক্রিয় ট্র্যাকিং রেকর্ড), দিন ${this.srs.currentDay}`;
    }
    const autoElem = document.getElementById('auto-backup-status');
    if (autoElem) {
      let at = null;
      try { at = localStorage.getItem('quran_auto_backup_at'); } catch (e) {}
      autoElem.textContent = at
        ? `সর্বশেষ অটো-ব্যাকআপ: ${this.formatBackupDateBn(at)} (Downloads/quran-vocab-auto-backup.json)`
        : 'অটো-ব্যাকআপ চালু আছে: অগ্রগতি বদলালেই Downloads ফোল্ডারে নিজে নিজে সেভ হবে';
    }
  }

  getStateBengali(st) {
    switch (st) {
      case MasteryState.NEW: return 'নতুন';
      case MasteryState.LEARNING: return 'শিখছি';
      case MasteryState.FAMILIAR: return 'পরিচিত';
      case MasteryState.STRONG: return 'দক্ষ';
      case MasteryState.MASTERED: return 'আয়ত্তে';
      default: return 'নতুন';
    }
  }

  shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  renderMarkdown(text) {
    return this.escapeHtml(text)
      .replace(/^###\s+(.+)$/gm, '<strong style="font-size:15px; color:var(--primary); display:block; margin-bottom:6px;">$1</strong>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code style="background:var(--surface); padding:2px 4px; border-radius:4px;">$1</code>')
      .replace(/\n\n/g, '<br><br>')
      .replace(/\n/g, '<br>');
  }
}

// Instantiate and expose globally
const app = new QuranApp();
window.app = app;
