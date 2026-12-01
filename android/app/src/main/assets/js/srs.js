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

export class SRSEngine {
  constructor() {
    this.records = {}; // word_id -> record
    this.history = []; // session history
    this.streak = 0;
    this.lastActiveDate = null;
    this.currentDay = 1;
    this.completedDays = {}; // day_number -> { completedAt, stats }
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
      onboardingComplete: false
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
            if (recTime > currTime) {
              allRecords[wid] = rec;
              idbChangedRecords = true;
            } else if (recTime === currTime) {
              if ((rec.reps || 0) > (currentRec.reps || 0) || (rec.state === MasteryState.MASTERED && currentRec.state !== MasteryState.MASTERED)) {
                allRecords[wid] = rec;
                idbChangedRecords = true;
              }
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
            const today = new Date().toISOString().slice(0, 10);
            await offlineStorage.set(`srs_state_backup_${today}`, stateObj);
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
    const today = new Date().toISOString().slice(0, 10);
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
    const today = new Date().toISOString().slice(0, 10);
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
      dateStr: new Date().toISOString().slice(0, 10),
      ...stats
    };
    this.recordActivity();
    this.saveState();
  }

  isDayCompleted(day) {
    const d = parseInt(day, 10);
    return !!this.completedDays[d];
  }

  getRecord(wordId) {
    if (!this.records[wordId]) {
      this.records[wordId] = {
        word_id: wordId,
        state: MasteryState.NEW,
        reps: 0,
        interval: 0, // in days
        ease: 2.5,
        due_at: 0,
        last_reviewed_at: 0,
        correct_count: 0,
        wrong_count: 0,
        consecutive_correct: 0,
        ratings_history: []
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
    r.last_reviewed_at = now;
    r.reps += 1;
    r.ratings_history.push(rating);

    if (rating === 0) {
      // Again: failure
      r.wrong_count += 1;
      r.consecutive_correct = 0;
      r.interval = 1;
      r.ease = Math.max(1.3, r.ease - 0.2);
      r.state = MasteryState.LEARNING;
      r.due_at = now + 12 * 60 * 60 * 1000; // review in 12 hours
    } else if (rating === 1) {
      // Hard: barely remembered
      r.wrong_count += 1;
      r.consecutive_correct = Math.max(1, r.consecutive_correct);
      r.interval = Math.max(1, Math.round((r.interval || 1) * 1.2));
      r.ease = Math.max(1.3, r.ease - 0.15);
      r.state = r.interval >= 7 ? MasteryState.FAMILIAR : MasteryState.LEARNING;
      r.due_at = now + r.interval * 24 * 60 * 60 * 1000;
    } else if (rating === 2) {
      // Good: normal recall
      r.correct_count += 1;
      r.consecutive_correct += 1;
      if (r.consecutive_correct === 1) {
        r.interval = 1;
      } else if (r.consecutive_correct === 2) {
        r.interval = 3;
      } else {
        r.interval = Math.max(4, Math.round((r.interval || 1) * r.ease));
      }
      r.due_at = now + r.interval * 24 * 60 * 60 * 1000;
    } else if (rating === 3) {
      // Easy: instant recall
      r.correct_count += 1;
      r.consecutive_correct += 1;
      r.ease = Math.min(3.2, r.ease + 0.15);
      if (r.consecutive_correct === 1) {
        r.interval = 3;
      } else if (r.consecutive_correct === 2) {
        r.interval = 6;
      } else {
        r.interval = Math.max(6, Math.round((r.interval || 1) * r.ease * 1.3));
      }
      r.due_at = now + r.interval * 24 * 60 * 60 * 1000;
    }

    // Determine state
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
   * Generates Today's Mission tailored to user's 12-15 words curriculum and spaced intervals:
   * 1. আজকের ১২টি নতুন শব্দ (Today's 12 new words)
   * 2. কালকের ১২টি প্র্যাকটিস (Yesterday / Day - 1 words)
   * 3. ৭ দিন আগের ১২টি প্র্যাকটিস (7 days ago / Day - 7 words)
   * 4. ৩০ দিন আগের প্র্যাকটিস (30 days ago / Day - 30 words)
   * 5. ওভারঅল দুর্বল ও রিভিউ প্র্যাকটিস (Overall review pool)
   */
  getDailyMission(vocabList) {
    const timeMin = this.settings.dailyTimeMinutes || 15;
    const currentDay = this.currentDay;
    const newWordsQuota = 12; // 12 new words per lesson

    // Slice for current day (12 words per day)
    const startIndex = (currentDay - 1) * 12;
    const dayPool = vocabList.slice(startIndex, startIndex + 12);
    
    // Pick unlearned new words from the pool first; fallback to any NEW words
    let newWords = dayPool.filter(w => !this.records[w.id] || this.records[w.id].state === MasteryState.NEW);
    if (newWords.length < newWordsQuota) {
      const remainingNew = vocabList.filter(w => (!this.records[w.id] || this.records[w.id].state === MasteryState.NEW) && !newWords.some(x => x.id === w.id));
      newWords = newWords.concat(remainingNew.slice(0, newWordsQuota - newWords.length));
    }
    newWords = newWords.slice(0, newWordsQuota);

    // Yesterday's words (Day - 1):
    let yesterdayWords = [];
    if (currentDay > 1) {
      const yStart = (currentDay - 2) * 12;
      yesterdayWords = vocabList.slice(yStart, yStart + 12);
    }

    // 7 days ago words (Day - 7):
    let day7AgoWords = [];
    if (currentDay > 7) {
      const d7Start = (currentDay - 8) * 12;
      day7AgoWords = vocabList.slice(d7Start, d7Start + 12);
    }

    // 30 days ago words (Day - 30):
    let day30AgoWords = [];
    if (currentDay > 30) {
      const d30Start = (currentDay - 31) * 12;
      day30AgoWords = vocabList.slice(d30Start, d30Start + 12);
    }

    // Overall practice pool: weak words or due words across the system
    const weak = this.getWeakWords(vocabList);
    const due = this.getDueWords(vocabList);
    const overallPool = Array.from(new Set([...weak, ...due])).filter(w => !newWords.some(x => x.id === w.id));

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
      yesterdayWords,
      day7AgoWords,
      day30AgoWords,
      overallWords: overallPool.slice(0, 8),
      dueWords: due.slice(0, 18),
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

    if (targetState) {
      r.state = targetState;
    } else {
      // Toggle logic: if already MASTERED or STRONG, revert to NEW
      if (r.state === MasteryState.MASTERED || r.state === MasteryState.STRONG) {
        r.state = MasteryState.NEW;
        r.consecutive_correct = 0;
        r.interval = 0;
        r.due_at = 0;
      } else {
        // Mark as MASTERED directly from library tracker
        r.state = MasteryState.MASTERED;
        r.interval = 60;
        r.consecutive_correct = Math.max(3, (r.consecutive_correct || 0) + 1);
        r.correct_count = (r.correct_count || 0) + 1;
        r.last_reviewed_at = now;
        r.due_at = now + 60 * 24 * 60 * 60 * 1000;
      }
    }

    this.saveState();
    return r;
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
    // Pick from current day/level area first
    const wordsPerDay = 22;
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
      settings: this.settings,
      exportedAt: new Date().toISOString()
    }, null, 2);
  }

  importData(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.records) this.records = data.records;
      if (data.history && Array.isArray(data.history)) this.history = data.history;
      if (data.streak !== undefined) this.streak = data.streak;
      if (data.lastActiveDate) this.lastActiveDate = data.lastActiveDate;
      if (data.currentDay !== undefined) this.currentDay = Math.min(90, Math.max(1, data.currentDay));
      if (data.completedDays && typeof data.completedDays === 'object') {
        this.completedDays = { ...this.completedDays, ...data.completedDays };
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
    this.lastActiveDate = new Date().toISOString().slice(0, 10);
    this.saveState(true);
  }
}
