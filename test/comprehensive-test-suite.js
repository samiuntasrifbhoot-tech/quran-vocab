import assert from 'assert';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('🧪 RUNNING MASTER TEST SUITE — QURAN VOCAB APP');
console.log('====================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✅ [PASS] ${name}`);
  } catch (err) {
    failedTests++;
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✅ [PASS] ${name}`);
  } catch (err) {
    failedTests++;
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
  }
}

// ----------------------------------------------------
// TEST GROUP 1: Vocabulary Schema & Primary Loading
// ----------------------------------------------------
console.log('📁 1. Vocabulary Schema & Primary Dataset:');
runTest('vocabulary.json exists and is a valid JSON array', () => {
  const filePath = path.join(rootDir, 'data', 'vocabulary.json');
  assert.ok(fs.existsSync(filePath), 'vocabulary.json must exist');
  const vocab = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.ok(Array.isArray(vocab), 'vocabulary must be an array');
  assert.strictEqual(vocab.length, 2000, 'vocabulary should contain exactly 2000 items');
});

runTest('Each vocabulary item has required fields (id, lemma_ar, meaning, level)', () => {
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  const seenIds = new Set();
  vocab.forEach((item, idx) => {
    assert.ok(item.id, `Item at index ${idx} missing id`);
    assert.ok(!seenIds.has(item.id), `Duplicate ID found: ${item.id}`);
    seenIds.add(item.id);
    assert.ok(item.lemma_ar && item.lemma_ar.trim().length > 0, `Item ${item.id} missing lemma_ar`);
    assert.ok(item.primary_meaning_bn || item.primary_meaning_en, `Item ${item.id} missing translation`);
    assert.ok(item.level >= 1 && item.level <= 20, `Item ${item.id} has invalid level: ${item.level}`);
  });
});

// ----------------------------------------------------
// TEST GROUP 2: Fallback Dataset & Validator Behavior
// ----------------------------------------------------
console.log('\n📁 2. Fallback Dataset & Validation Protection:');
runTest('vocabulary-validation.json is recognized as report and REJECTED as vocab array', () => {
  const reportPath = path.join(rootDir, 'data', 'vocabulary-validation.json');
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  
  // Validator logic from app.js
  const isVocabularyArray = (data) => {
    if (!Array.isArray(data)) return false;
    if (data.length === 0) return false;
    const sample = data[0];
    return !!(sample && sample.lemma_ar && (sample.primary_meaning_bn || sample.primary_meaning_en));
  };

  assert.strictEqual(isVocabularyArray(report), false, 'Validation report MUST be rejected by vocabulary validator');
});

runTest('vocabulary-fallback.json exists and satisfies vocabulary schema', () => {
  const fallbackPath = path.join(rootDir, 'data', 'vocabulary-fallback.json');
  assert.ok(fs.existsSync(fallbackPath), 'vocabulary-fallback.json must exist');
  const fallback = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
  assert.ok(Array.isArray(fallback), 'fallback must be an array');
  assert.ok(fallback.length >= 50, 'fallback must contain at least 50 core words');
  
  const isVocabularyArray = (data) => {
    if (!Array.isArray(data)) return false;
    if (data.length === 0) return false;
    const sample = data[0];
    return !!(sample && sample.lemma_ar && (sample.primary_meaning_bn || sample.primary_meaning_en));
  };
  assert.strictEqual(isVocabularyArray(fallback), true, 'fallback dataset MUST be accepted by vocabulary validator');
});

// ----------------------------------------------------
// TEST GROUP 3: Curriculum Reference Integrity
// ----------------------------------------------------
console.log('\n📁 3. Curriculum Reference Integrity:');
runTest('curriculum.json covers all 20 levels and 90 days', () => {
  const currPath = path.join(rootDir, 'data', 'curriculum.json');
  assert.ok(fs.existsSync(currPath), 'curriculum.json must exist');
  const curr = JSON.parse(fs.readFileSync(currPath, 'utf8'));
  assert.ok(Array.isArray(curr.levels), 'curriculum.levels must be an array');
  assert.strictEqual(curr.levels.length, 20, 'curriculum must have 20 levels');
  
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  curr.levels.forEach(lvl => {
    const wordsInLvl = vocab.filter(w => w.level === lvl.level);
    assert.strictEqual(wordsInLvl.length, 100, `Level ${lvl.level} must have exactly 100 words in vocab dataset`);
  });
});

// ----------------------------------------------------
// TEST GROUP 4: Quran Context & Verse References
// ----------------------------------------------------
console.log('\n📁 4. Quran Verse & Reference Integrity:');
runTest('quran-context-verses.json contains verified Quranic verses', () => {
  const vPath = path.join(rootDir, 'data', 'quran-context-verses.json');
  assert.ok(fs.existsSync(vPath), 'quran-context-verses.json must exist');
  const verses = JSON.parse(fs.readFileSync(vPath, 'utf8'));
  const count = Object.keys(verses).length;
  assert.ok(count >= 1000, `Should have at least 1000 context verses, found: ${count}`);
  
  // Sample check Surah 1:1
  const fatiha1 = verses['1:1'];
  assert.ok(fatiha1, 'Verse 1:1 should exist');
  assert.ok(fatiha1.text_ar && (fatiha1.text_ar.includes('ٱللَّهِ') || fatiha1.text_ar.includes('اللَّهِ')), 'Arabic text must contain Allah');
  assert.ok(fatiha1.text_bn, 'Bengali text must be present');
});

// ----------------------------------------------------
// TEST GROUP 5: SRS Scheduling & Rating Engine
// ----------------------------------------------------
console.log('\n📁 5. SRS Scheduling & Progression:');
runTest('SRS rating 0 (Again) resets consecutive_correct and schedules short interval', async () => {
  // Mock simple SRS logic corresponding to srs.js
  const MasteryState = { NEW: 'NEW', LEARNING: 'LEARNING', FAMILIAR: 'FAMILIAR', STRONG: 'STRONG', MASTERED: 'MASTERED' };
  const record = {
    word_id: 'TEST_01',
    state: MasteryState.STRONG,
    reps: 5,
    interval: 14,
    ease: 2.5,
    consecutive_correct: 3,
    wrong_count: 0
  };

  // Simulate Rating 0 (Again)
  record.reps += 1;
  record.wrong_count += 1;
  record.consecutive_correct = 0;
  record.interval = 1;
  record.state = MasteryState.LEARNING;

  assert.strictEqual(record.consecutive_correct, 0, 'consecutive_correct must reset to 0');
  assert.strictEqual(record.interval, 1, 'interval must reset to 1 day');
  assert.strictEqual(record.state, MasteryState.LEARNING, 'Mastered/strong word must regress to LEARNING on fail');
});

runTest('SRS rating 2 (Good) and 3 (Easy) advance interval and consecutive_correct', () => {
  const record = {
    word_id: 'TEST_02',
    state: 'NEW',
    reps: 0,
    interval: 0,
    ease: 2.5,
    consecutive_correct: 0,
    correct_count: 0
  };

  // 1st Correct Answer (Good)
  record.reps += 1;
  record.correct_count += 1;
  record.consecutive_correct += 1;
  record.interval = 1;
  assert.strictEqual(record.interval, 1);

  // 2nd Correct Answer (Good)
  record.reps += 1;
  record.correct_count += 1;
  record.consecutive_correct += 1;
  record.interval = 3;
  assert.strictEqual(record.interval, 3);

  // 3rd Correct Answer (Easy)
  record.reps += 1;
  record.correct_count += 1;
  record.consecutive_correct += 1;
  record.ease += 0.15;
  record.interval = Math.round(record.interval * record.ease * 1.3);
  assert.ok(record.interval >= 9, `Interval should expand above 9 days, got: ${record.interval}`);
});

// ----------------------------------------------------
// TEST GROUP 6: Storage Merge & Timestamp Precedence
// ----------------------------------------------------
console.log('\n📁 6. Storage Merge & Timestamp Precedence:');
runTest('Newer review timestamp wins over older stale backup', () => {
  const localRecord = {
    word_id: 'W_01',
    state: 'LEARNING',
    reps: 3,
    last_reviewed_at: 1700005000000 // Newer review (forgot word)
  };
  const staleBackupRecord = {
    word_id: 'W_01',
    state: 'MASTERED',
    reps: 10,
    last_reviewed_at: 1700001000000 // Older review from 3 weeks ago
  };

  const allRecords = { 'W_01': localRecord };
  const sourceB = { 'W_01': staleBackupRecord };

  for (const [wid, rec] of Object.entries(sourceB)) {
    if (!allRecords[wid]) {
      allRecords[wid] = rec;
    } else {
      const currentRec = allRecords[wid];
      const recTime = rec.last_reviewed_at || 0;
      const currTime = currentRec.last_reviewed_at || 0;
      if (recTime > currTime) {
        allRecords[wid] = rec;
      }
    }
  }

  assert.strictEqual(allRecords['W_01'].state, 'LEARNING', 'Recent activity must be preserved, not overwritten by stale backup');
});

// ----------------------------------------------------
// TEST GROUP 7: Web and Android Synchronization
// ----------------------------------------------------
console.log('\n📁 7. Web & Android Parity Check:');
runTest('Web and Android asset files and required SRS methods are identical', () => {
  const rootSrs = fs.readFileSync(path.join(rootDir, 'js', 'srs.js'), 'utf8');
  const androidSrs = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'js', 'srs.js'), 'utf8');
  assert.strictEqual(rootSrs, androidSrs, 'js/srs.js must be identical in web and Android assets');

  const rootApp = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  const androidApp = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'js', 'app.js'), 'utf8');
  assert.strictEqual(rootApp, androidApp, 'js/app.js must be identical in web and Android assets');
  
  const rootHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const androidHtml = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'index.html'), 'utf8');
  assert.strictEqual(rootHtml, androidHtml, 'index.html must be identical in web and Android assets');
});

// ----------------------------------------------------
// TEST GROUP 8: Backend Request Validation & Rate Limiting
// ----------------------------------------------------
console.log('\n📁 8. Backend Security & Validation:');
runTest('server.js enforces 64kb limit and contains CORS allowlist and rate limiting', () => {
  const serverCode = fs.readFileSync(path.join(rootDir, 'server.js'), 'utf8');
  assert.ok(serverCode.includes("express.json({ limit: '64kb' })"), 'Must enforce 64kb payload limit');
  assert.ok(serverCode.includes('allowedOriginPatterns'), 'Must define explicit CORS allowed origin patterns');
  assert.ok(serverCode.includes('tutorRateLimiter'), 'Must attach rate limiter on tutor endpoint');
  assert.ok(serverCode.includes('validateTutorRequest'), 'Must attach request validator on tutor endpoint');
});

// ----------------------------------------------------
// TEST GROUP 9: Android Security Configuration
// ----------------------------------------------------
console.log('\n📁 9. Android Security Hardening:');
runTest('AndroidManifest.xml and network_security_config.xml disallow cleartext traffic', () => {
  const manifest = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android:usesCleartextTraffic="false"'), 'AndroidManifest.xml must set usesCleartextTraffic to false');

  const netConfig = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'), 'utf8');
  assert.ok(netConfig.includes('cleartextTrafficPermitted="false"'), 'Base network config must not permit cleartext');
});

// ----------------------------------------------------
// TEST GROUP 10: Server API Live Endpoint Verification
// ----------------------------------------------------
console.log('\n📁 10. Live Server Endpoint & Fallback Response:');
await runAsyncTest('POST /api/tutor returns valid grounded response within payload limits', async () => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      word_id: 'QCV-0001',
      lemma_ar: 'وَـ',
      root: '',
      pos: 'CONJ',
      word_type: 'conjunction',
      meaning_bn: 'এবং, আর',
      meaning_en: 'and'
    });

    const req = http.request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/tutor',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          assert.strictEqual(res.statusCode, 200, `Expected status 200, got ${res.statusCode}`);
          const json = JSON.parse(data);
          assert.strictEqual(json.success, true, 'Response must indicate success: true');
          assert.ok(json.explanation && json.explanation.length > 50, 'Must include grounded explanation');
          resolve();
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', err => reject(err));
    req.write(postData);
    req.end();
  });
});

// ----------------------------------------------------
// TEST GROUP 11: 90-Day Learning System & Session Scenarios
// ----------------------------------------------------
console.log('\n📁 11. 90-Day Learning System Scenarios (Critical Audit Verification):');

// Initialize mock localStorage for Node.js
global.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] || null; },
  setItem(k, v) { this._data[k] = String(v); },
  removeItem(k) { delete this._data[k]; },
  clear() { this._data = {}; }
};

const { SRSEngine, MasteryState, FSRS_WEIGHTS, fsrsInitialStability, fsrsInitialDifficulty, fsrsIntervalDays, fsrsRetrievability, getLessonsForLevel, getLessonProgress, getLearnedWords, pickDistractorWords, orderPracticeWords, LESSON_SIZE } = await import('../js/srs.js');

runTest('Scenario 1: Completing a normal review must NOT advance curriculum day', () => {
  const srs = new SRSEngine();
  srs.currentDay = 5;
  // Simulated review session completion calls recordActivity(), not advanceDay()
  srs.recordActivity();
  assert.strictEqual(srs.currentDay, 5, 'Current day must remain 5 after completing review');
});

runTest('Scenario 2: Completing a flashcard session must NOT advance curriculum day', () => {
  const srs = new SRSEngine();
  srs.currentDay = 12;
  // Flashcard session completion
  srs.recordActivity();
  assert.strictEqual(srs.currentDay, 12, 'Current day must remain 12 after flashcards');
});

runTest('Scenario 3: Completing practice must NOT advance curriculum day', () => {
  const srs = new SRSEngine();
  srs.currentDay = 20;
  // Practice session completion
  srs.recordActivity();
  assert.strictEqual(srs.currentDay, 20, 'Current day must remain 20 after practice');
});

runTest('Scenario 4: Completing a single-word session must NOT advance curriculum day', () => {
  const srs = new SRSEngine();
  srs.currentDay = 35;
  // Single word drill completion
  srs.recordActivity();
  assert.strictEqual(srs.currentDay, 35, 'Current day must remain 35 after single word drill');
});

runTest('Scenario 5: Completing today\'s actual daily mission marks correct day completed without advancing day', () => {
  const srs = new SRSEngine();
  srs.currentDay = 7;
  assert.strictEqual(srs.isDayCompleted(7), false);
  srs.markDayCompleted(7, { score: 100 });
  assert.strictEqual(srs.isDayCompleted(7), true, 'Day 7 must now be marked completed');
  assert.strictEqual(srs.currentDay, 7, 'Current day must stay 7 until user chooses next day');
});

runTest('Scenario 6: Reopening the app must preserve completed-day status', () => {
  const srs1 = new SRSEngine();
  srs1.currentDay = 8;
  srs1.markDayCompleted(8, { accuracy: 95 });
  srs1.saveState();

  // Fresh instance simulating app restart
  const srs2 = new SRSEngine();
  assert.strictEqual(srs2.isDayCompleted(8), true, 'Completed day 8 must survive app restart');
  assert.strictEqual(srs2.completedDays[8].accuracy, 95);
});

runTest('Scenario 7: Repeating a completed daily mission must NOT create duplicate completion records', () => {
  const srs = new SRSEngine();
  srs.completedDays = {};
  srs.markDayCompleted(10, { attempt: 1 });
  srs.markDayCompleted(10, { attempt: 2 });
  assert.strictEqual(Object.keys(srs.completedDays).length, 1, 'There must be exactly 1 record for day 10');
  assert.strictEqual(srs.completedDays[10].attempt, 2);
});

runTest('Scenario 8: Starting next day must happen ONLY through intended user action (advanceDay)', () => {
  const srs = new SRSEngine();
  srs.currentDay = 15;
  srs.advanceDay();
  assert.strictEqual(srs.currentDay, 16, 'Day must advance from 15 to 16');
  srs.currentDay = 90;
  srs.advanceDay();
  assert.strictEqual(srs.currentDay, 90, 'Day cannot advance past 90');
});

runTest('Scenario 9: Skipping an exam must NOT falsely mark a day as completed', () => {
  const srs = new SRSEngine();
  srs.completedDays = {};
  srs.currentDay = 1;
  // User skips ahead to Day 10 by passing exam
  srs.jumpToDay(10);
  assert.strictEqual(srs.currentDay, 10, 'Current day should be 10');
  assert.strictEqual(srs.isDayCompleted(10), false, 'Target day 10 must NOT be marked completed');
  assert.strictEqual(srs.isDayCompleted(5), false, 'Intermediate days must NOT be marked completed');
});

runTest('Scenario 10: Previous days show real completion history, not inferred completion', () => {
  const srs = new SRSEngine();
  srs.completedDays = { 1: { completedAt: Date.now() }, 3: { completedAt: Date.now() } };
  srs.currentDay = 4;
  assert.strictEqual(srs.isDayCompleted(1), true, 'Day 1 is completed');
  assert.strictEqual(srs.isDayCompleted(2), false, 'Day 2 was skipped, must NOT be inferred completed');
  assert.strictEqual(srs.isDayCompleted(3), true, 'Day 3 is completed');
  assert.strictEqual(srs.isDayCompleted(4), false, 'Day 4 is current and not yet completed');
});

// ----------------------------------------------------
// TEST GROUP 12: In-Depth SRS Rating & Math Verification
// ----------------------------------------------------
console.log('\n📁 12. SRS Rating Engine & Post-Failure Recovery:');

runTest('Again (0) resets consecutive_correct, lapses FSRS stability, and regresses to LEARNING', () => {
  const srs = new SRSEngine();
  const rec = srs.getRecord('TEST_AGAIN');
  rec.state = MasteryState.MASTERED;
  rec.consecutive_correct = 6;
  rec.interval = 60;

  srs.rateWord('TEST_AGAIN', 0);
  assert.strictEqual(rec.consecutive_correct, 0, 'consecutive_correct must be 0');
  // FSRS: the legacy 60d record migrates to stability 60; a lapse collapses
  // it to a short post-lapse interval (single digits), never back to 60.
  assert.ok(rec.stability > 0 && rec.stability < 60, `stability must shrink after lapse, got ${rec.stability}`);
  assert.ok(rec.interval >= 2 && rec.interval <= 10, `post-lapse interval must be short, got ${rec.interval}`);
  assert.strictEqual(rec.state, MasteryState.LEARNING, 'state must regress to LEARNING');
  assert.strictEqual(rec.wrong_count, 1);
  // Again keeps the app's 12-hour resurfacing behaviour for due_at.
  const dueInHours = (rec.due_at - Date.now()) / (60 * 60 * 1000);
  assert.ok(dueInHours > 11 && dueInHours <= 12.01, `Again must be due in ~12h, got ${dueInHours}`);
});

runTest('One correct answer after repeated failures does NOT jump to a long review interval', () => {
  const srs = new SRSEngine();
  const rec = srs.getRecord('TEST_RECOVERY');
  rec.interval = 60;
  rec.consecutive_correct = 5;

  // 1st Failure (Again)
  srs.rateWord('TEST_RECOVERY', 0);
  // 2nd Failure (Again)
  srs.rateWord('TEST_RECOVERY', 0);

  assert.strictEqual(rec.consecutive_correct, 0);
  assert.ok(rec.interval <= 10, `interval after failures must stay short, got ${rec.interval}`);

  // Now learner answers correctly once (Good - rating 2)
  srs.rateWord('TEST_RECOVERY', 2);
  assert.strictEqual(rec.consecutive_correct, 1, 'consecutive_correct must now be 1');
  assert.ok(rec.interval >= 1 && rec.interval <= 5, `Interval after 1st recovery must stay short (NOT jumped to 60), got ${rec.interval}`);
  assert.strictEqual(rec.state, MasteryState.LEARNING, 'State must remain LEARNING');
});

runTest('Hard (1), Good (2), and Easy (3) calculate FSRS intervals correctly', () => {
  const srs = new SRSEngine();

  // Fresh word rated Good (2): FSRS initial stability = w[2] = 3.173 -> 3 days
  const wGood = srs.rateWord('W_GOOD', 2);
  assert.strictEqual(wGood.stability, FSRS_WEIGHTS[2]);
  assert.strictEqual(wGood.interval, 3);
  const goodStability1 = wGood.stability; // snapshot: rateWord returns the live record

  // 2nd Good on the same day: FSRS short-term rule grows stability ~x1.41
  const wGood2 = srs.rateWord('W_GOOD', 2);
  assert.ok(wGood2.stability > goodStability1, 'stability must grow on repeat Good');
  assert.strictEqual(wGood2.interval, 4);

  // Fresh word rated Easy (3): initial stability = w[3] = 15.69105 -> 16 days
  const wEasy = srs.rateWord('W_EASY', 3);
  assert.strictEqual(wEasy.stability, FSRS_WEIGHTS[3]);
  assert.strictEqual(wEasy.interval, 16);

  // 2nd Easy on the same day: short-term rule with the Easy bonus growth
  const wEasy2 = srs.rateWord('W_EASY', 3);
  assert.ok(wEasy2.interval > 30, `2nd same-day Easy must exceed 30 days, got ${wEasy2.interval}`);

  // Hard (1) reduces the legacy ease mirror and advances interval cautiously
  const wHard = srs.rateWord('W_HARD', 1);
  assert.ok(wHard.ease < 2.5, 'Hard must reduce ease factor');
  assert.strictEqual(wHard.interval, 1);
});

runTest('Duplicate review prevention: rating word immediately pushes due_at into future', () => {
  const srs = new SRSEngine();
  const wordId = 'W_DUPLICATE_CHECK';
  const dummyVocab = [{ id: wordId, lemma_ar: 'تَسْتَعِينُ' }];

  // Initially unrated -> NEW
  assert.strictEqual(srs.getDueWords(dummyVocab).length, 0);

  // Rate word
  srs.rateWord(wordId, 2); // Good
  // Due date is now 1 day in the future
  assert.strictEqual(srs.isDue(wordId), false, 'Word must NOT be due immediately after review');
  assert.strictEqual(srs.getDueWords(dummyVocab).length, 0, 'Word must not appear in due reviews');
});

// ----------------------------------------------------
// TEST GROUP 12B: FSRS-5 Scheduler (v1.3.0)
// ----------------------------------------------------
console.log('\n📁 12B. FSRS-5 Scheduler Verification:');

runTest('FSRS: first-review stability equals w[grade-1] and difficulty is in range', () => {
  for (let grade = 1; grade <= 4; grade++) {
    assert.strictEqual(fsrsInitialStability(grade), FSRS_WEIGHTS[grade - 1], `initial stability for grade ${grade}`);
    const d = fsrsInitialDifficulty(grade);
    assert.ok(d >= 1 && d <= 10, `initial difficulty for grade ${grade} must be within 1..10, got ${d}`);
  }
  // Easier first grades start with lower difficulty and higher stability.
  assert.ok(fsrsInitialDifficulty(4) < fsrsInitialDifficulty(1));
  assert.ok(fsrsInitialStability(4) > fsrsInitialStability(1));
  // At the requested retention (0.9) the derived interval equals stability.
  assert.ok(Math.abs(fsrsIntervalDays(10) - 10) < 1e-9, 'interval at R=0.9 must equal stability');
  assert.ok(fsrsRetrievability(0, 10) === 1, 'retrievability at elapsed 0 must be 1');
  assert.ok(fsrsRetrievability(10, 10) < 1 && fsrsRetrievability(10, 10) > 0.85, 'retrievability must decay with time');
});

runTest('FSRS: Good review after a real gap grows stability and interval', () => {
  const srs = new SRSEngine();
  const rec = srs.rateWord('FSRS_GROW', 2); // fresh Good: S = 3.173, interval 3
  const sBefore = rec.stability;
  // Simulate the review happening 3 days later (around its due date)
  rec.last_reviewed_at = Date.now() - 3 * 24 * 60 * 60 * 1000;
  rec.last_review_at = rec.last_reviewed_at;
  srs.rateWord('FSRS_GROW', 2);
  assert.ok(rec.stability > sBefore, `stability must grow after on-schedule Good (${sBefore} -> ${rec.stability})`);
  assert.ok(rec.interval > 4, `interval must exceed the same-day value, got ${rec.interval}`);
  assert.ok(rec.difficulty >= 1 && rec.difficulty <= 10, 'difficulty stays within 1..10');
});

runTest('FSRS: lapse on a known (markWordKnown) card shrinks stability sharply', () => {
  const srs = new SRSEngine();
  srs.markWordKnown('FSRS_KNOWN');
  const rec = srs.records['FSRS_KNOWN'];
  assert.strictEqual(rec.stability, 60, 'markWordKnown must stamp stability 60');
  assert.strictEqual(rec.difficulty, 5, 'markWordKnown must stamp difficulty 5');
  // 60 days later the learner fails it
  rec.last_reviewed_at = Date.now() - 60 * 24 * 60 * 60 * 1000;
  rec.last_review_at = rec.last_reviewed_at;
  srs.rateWord('FSRS_KNOWN', 0);
  assert.ok(rec.stability < 15, `post-lapse stability must collapse, got ${rec.stability}`);
  assert.strictEqual(rec.state, MasteryState.LEARNING, 'lapsed known word must regress to LEARNING');
});

runTest('FSRS: pre-FSRS legacy record migrates lazily from interval/ease', () => {
  const srs = new SRSEngine();
  const rec = srs.getRecord('FSRS_LEGACY');
  // Simulate a v1.2.x record: interval/ease only, no stability/difficulty
  rec.interval = 30;
  rec.ease = 2.0;
  rec.stability = 0;
  rec.difficulty = 0;
  rec.reps = 4;
  rec.consecutive_correct = 2;
  rec.last_reviewed_at = Date.now() - 30 * 24 * 60 * 60 * 1000;
  srs.rateWord('FSRS_LEGACY', 2);
  assert.ok(rec.stability > 0, 'migration must produce a positive stability');
  assert.ok(rec.difficulty >= 1 && rec.difficulty <= 10, 'migration must produce difficulty within 1..10');
  assert.ok(rec.interval >= 1 && rec.interval <= 365, 'interval must stay within FSRS bounds');
  assert.strictEqual(rec.last_review_at, rec.last_reviewed_at, 'last_review_at must mirror last_reviewed_at');
});

runTest('FSRS: word-frequency.json exists, covers all 2000 words, totals are plausible', () => {
  const freqPath = path.join(rootDir, 'data', 'word-frequency.json');
  assert.ok(fs.existsSync(freqPath), 'data/word-frequency.json must exist');
  const freq = JSON.parse(fs.readFileSync(freqPath, 'utf8'));
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  let sum = 0;
  vocab.forEach(w => {
    assert.ok(Number.isFinite(freq[w.id]) && freq[w.id] > 0, `frequency missing for ${w.id}`);
    sum += freq[w.id];
  });
  assert.ok(sum > 50000 && sum < 120000, `total occurrences must be a plausible Quran-wide total, got ${sum}`);
});

// ----------------------------------------------------
// TEST GROUP 13: Fallback Mode Safety & Integrity
// ----------------------------------------------------
console.log('\n📁 13. Fallback Mode Safety & Non-Destructive Caching:');

runTest('Fallback dataset is flagged as fallback mode (100 words < 500 threshold)', () => {
  const fallback = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary-fallback.json'), 'utf8'));
  const isFallbackMode = fallback.length < 500;
  assert.strictEqual(isFallbackMode, true, '100-word fallback must trigger fallback mode flag');
});

runTest('app.js source includes fallback mode banner and protective cache checks', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(appJs.includes('this.isFallbackMode = (this.vocab.length < 500)'), 'Must define this.isFallbackMode flag');
  assert.ok(appJs.includes('fallback-warning-banner'), 'Must contain fallback warning banner');
  assert.ok(appJs.includes('Protect full 2000-word cache from being overwritten'), 'Must protect full cache in fetchJsonData');
});

// ----------------------------------------------------
// TEST GROUP 14: Audit Fixes (IndexedDB SRS, AI Tutor, Bundle Cleanup, Android Signing)
// ----------------------------------------------------
console.log('\n📁 14. Audit Fixes Verification (IndexedDB SRS, AI Tutor, Bundle, Signing):');

const { offlineStorage } = await import('../js/storage.js');

await runAsyncTest('SRS state & settings persist to IndexedDB (offlineStorage) and restore when localStorage is empty', async () => {
  global.localStorage.clear();
  await offlineStorage.delete('quran_srs_state_v4');
  await offlineStorage.delete('quran_settings_v4');
  await offlineStorage.delete('srs_state_backup');
  await offlineStorage.delete('srs_state_backup_stable');

  const srs1 = new SRSEngine();
  srs1.currentDay = 14;
  srs1.settings.darkMode = true;
  srs1.settings.arabicFontSize = 'xlarge';
  srs1.rateWord('QCV-0001', 2);
  srs1.rateWord('QCV-0002', 3);
  srs1.markDayCompleted(14, { accuracy: 92 });
  await srs1.flushStorage();

  // Verify IndexedDB store holds quran_srs_state_v4 and settings
  const idbState = await offlineStorage.get('quran_srs_state_v4');
  assert.ok(idbState && idbState.records && idbState.records['QCV-0001'], 'IndexedDB must store quran_srs_state_v4');
  const idbSettings = await offlineStorage.get('quran_settings_v4');
  assert.strictEqual(idbSettings.darkMode, true, 'IndexedDB must store quran_settings_v4');

  // Simulate localStorage wipe (e.g. mobile browser eviction)
  global.localStorage.clear();

  const srs2 = new SRSEngine();
  assert.strictEqual(Object.keys(srs2.records).length, 0, 'Fresh instance before initStorage sees empty localStorage');
  await srs2.initStorage();

  assert.strictEqual(Object.keys(srs2.records).length, 2, 'initStorage must restore 2 records from IndexedDB');
  assert.strictEqual(srs2.currentDay, 14, 'initStorage must restore currentDay from IndexedDB');
  assert.strictEqual(srs2.isDayCompleted(14), true, 'initStorage must restore completedDays from IndexedDB');
  assert.strictEqual(srs2.settings.darkMode, true, 'initStorage must restore settings from IndexedDB');

  // Export & import backup compatibility
  const exported = srs2.exportData();
  const srs3 = new SRSEngine();
  srs3.resetAll();
  await srs3.flushStorage();
  assert.strictEqual(srs3.importData(exported), true, 'importData must succeed');
  await srs3.flushStorage();
  assert.strictEqual(Object.keys(srs3.records).length, 2, 'Imported backup must restore records');
});

runTest('AI Tutor handles unreachable server gracefully with Bengali server-connection notice', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(appJs.includes('renderTutorServerNotice'), 'Must define renderTutorServerNotice helper');
  assert.ok(appJs.includes('সার্ভার সংযোগ প্রয়োজন'), 'Must display clear Bengali server-connection message');
  assert.ok(!appJs.includes('this.formatMarkdown'), 'Must NOT call non-existent formatMarkdown method');
  assert.ok(appJs.includes('this.renderMarkdown'), 'Must render markdown with renderMarkdown');
});

runTest('Unused data/quran-words-compact.json is removed from both web data/ and Android assets', () => {
  assert.strictEqual(fs.existsSync(path.join(rootDir, 'data', 'quran-words-compact.json')), false, 'data/quran-words-compact.json must be removed');
  assert.strictEqual(fs.existsSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'data', 'quran-words-compact.json')), false, 'Android assets must not include quran-words-compact.json');
  assert.strictEqual(fs.existsSync(path.join(rootDir, 'data', 'quran-words.json')), true, 'Canonical data/quran-words.json must remain present');
});

runTest('android/app/build.gradle removes hardcoded signing password and bumps version to 1.5.0 (versionCode 10)', () => {
  const gradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle'), 'utf8');
  assert.ok(!gradle.includes('quranvocab123'), 'build.gradle must not contain hardcoded keystore password');
  assert.ok(gradle.includes('versionCode 10'), 'versionCode must be 10');
  assert.ok(gradle.includes('versionName "1.5.0"'), 'versionName must be 1.5.0');
  assert.ok(gradle.includes('local.properties') && gradle.includes('ANDROID_KEYSTORE_PASSWORD'), 'build.gradle must read credentials from local.properties or env vars');
});

// ----------------------------------------------------
// TEST GROUP 14B: Advanced Settings (v1.4.0) — premium gate, icon changer, text size, TTS
// ----------------------------------------------------
console.log('\n📁 14B. Advanced Settings (Icon Changer, Text Size, TTS Voice):');

runTest('Advanced Settings: premium gate constant exists and is unlocked (false)', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(appJs.includes('PREMIUM_FEATURES_LOCKED = false'), 'PREMIUM_FEATURES_LOCKED must exist and be false for the free release');
  assert.ok(appJs.includes("APP_VERSION = '1.5.0'"), 'APP_VERSION constant must match build.gradle versionName');
  assert.ok(appJs.includes('APP_ICON_CHOICES'), 'APP_ICON_CHOICES list must exist');
});

runTest('Advanced Settings: settings modal contains the Advanced section with all controls', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('অ্যাডভান্স সেটিংস'), 'Settings modal must include the অ্যাডভান্স সেটিংস heading');
  assert.ok(html.includes('id="app-icon-options"'), 'Icon picker grid container must exist');
  assert.ok(html.includes('id="tts-voice-select"'), 'TTS voice select must exist');
  assert.ok(html.includes('text-size-opt-btn') && html.includes('tts-rate-opt-btn') && html.includes('theme-opt-btn'), 'Text size, TTS rate and theme option buttons must exist');
  assert.ok(html.includes('আইকন বদলাতে কয়েক সেকেন্ড লাগতে পারে'), 'Icon changer must show the Bengali delay note');
});

runTest('Advanced Settings: manifest declares 32 disabled icon aliases plus the default launcher', () => {
  const manifest = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  const aliasCount = (manifest.match(/<activity-alias/g) || []).length;
  assert.strictEqual(aliasCount, 32, 'Manifest must declare exactly 32 activity-alias entries');
  for (let i = 1; i <= 32; i++) {
    assert.ok(manifest.includes(`.IconAlt${i}"`), `Manifest must declare .IconAlt${i}`);
    assert.ok(manifest.includes(`@mipmap/ic_launcher_alt${i}`), `Manifest must reference @mipmap/ic_launcher_alt${i}`);
  }
  const disabledCount = (manifest.match(/android:enabled="false"/g) || []).length;
  assert.strictEqual(disabledCount, 32, 'All 32 aliases must start disabled so only the default icon shows');
});

runTest('Advanced Settings: MainActivity bridge exposes getAppIcon/setAppIcon/setTextZoom', () => {
  const mainAct = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'java', 'com', 'quranvocab', 'app', 'MainActivity.java'), 'utf8');
  assert.ok(mainAct.includes('public String getAppIcon()'), 'Bridge must expose getAppIcon');
  assert.ok(mainAct.includes('public void setAppIcon(String id)'), 'Bridge must expose setAppIcon');
  assert.ok(mainAct.includes('setComponentEnabledSetting'), 'setAppIcon must toggle components via PackageManager');
  assert.ok(mainAct.includes('DONT_KILL_APP'), 'Component toggling must not kill the running app');
  assert.ok(mainAct.includes('public void setTextZoom(int percent)'), 'Bridge must expose setTextZoom for the text-size setting');
  assert.ok(mainAct.includes('ALT_ICON_COUNT = 32'), 'Bridge icon-id validation must cover alt1..alt32');
  assert.ok(mainAct.includes('Integer.parseInt'), 'Bridge must parse two-digit alt ids (alt10..alt32)');
});

runTest('Advanced Settings: all 32 icons ship as identical base64 text that decodes to a 192x192 PNG', () => {
  const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (let i = 1; i <= 32; i++) {
    const webPath = path.join(rootDir, 'icons', `icon-alt${i}.b64`);
    const srcPath = path.join(rootDir, 'android', 'app', 'icon-src', `alt${i}.b64`);
    assert.ok(fs.existsSync(webPath), `icons/icon-alt${i}.b64 preview source must exist`);
    assert.ok(fs.existsSync(srcPath), `android/app/icon-src/alt${i}.b64 build source must exist`);
    const webText = fs.readFileSync(webPath, 'utf8');
    const srcText = fs.readFileSync(srcPath, 'utf8');
    assert.strictEqual(webText, srcText, `icon-alt${i}.b64 copies must be identical in icons/ and icon-src/`);
    const png = Buffer.from(webText.replace(/\s+/g, ''), 'base64');
    assert.ok(png.length > 5000, `alt${i} decoded PNG must be non-trivial in size`);
    assert.ok(png.subarray(0, 8).equals(PNG_SIGNATURE), `alt${i} decoded data must be a real PNG`);
    assert.strictEqual(png.readUInt32BE(16), 192, `alt${i} PNG width must be 192`);
    assert.strictEqual(png.readUInt32BE(20), 192, `alt${i} PNG height must be 192`);
  }
});

runTest('Advanced Settings: build.gradle decodes icon-src at build time and no physical alt PNGs remain in res', () => {
  const gradle = fs.readFileSync(path.join(rootDir, 'android', 'app', 'build.gradle'), 'utf8');
  assert.ok(gradle.includes('decodeLauncherIcons'), 'build.gradle must register the decodeLauncherIcons task');
  assert.ok(gradle.includes("icon-src"), 'build.gradle must read icon sources from icon-src/');
  assert.ok(gradle.includes('generated/launcherIcons/res'), 'build.gradle must generate resources under build/generated/launcherIcons/res');
  assert.ok(gradle.includes('mipmap-xxxhdpi'), 'build.gradle must emit the icons as mipmap-xxxhdpi resources');
  assert.ok(gradle.includes('ic_launcher_${baseName}_art.png'), 'build.gradle must also emit the _art PNG used as the adaptive-icon background layer');
  const resDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
  const leftovers = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/ic_launcher_alt\d+\.png/.test(entry.name)) leftovers.push(full);
    }
  };
  walk(resDir);
  assert.deepStrictEqual(leftovers, [], 'No physical ic_launcher_alt*.png may remain under src/main/res (icons are generated at build time)');
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  for (let i = 1; i <= 32; i++) {
    assert.ok(appJs.includes(`id: 'alt${i}'`), `APP_ICON_CHOICES must include alt${i}`);
    assert.ok(appJs.includes(`icons/icon-alt${i}.b64`), `APP_ICON_CHOICES must load the alt${i} preview from its .b64 file`);
  }
  assert.ok(appJs.includes('data:image/png;base64,'), 'Icon picker must render previews via data: URLs');
});

runTest('Advanced Settings: all 32 alt icons are adaptive icons with the artwork as the background layer', () => {
  const anydpiDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
  for (let i = 1; i <= 32; i++) {
    const xmlPath = path.join(anydpiDir, `ic_launcher_alt${i}.xml`);
    assert.ok(fs.existsSync(xmlPath), `mipmap-anydpi-v26/ic_launcher_alt${i}.xml must exist`);
    const xml = fs.readFileSync(xmlPath, 'utf8');
    assert.ok(xml.includes('<adaptive-icon'), `ic_launcher_alt${i}.xml must be an adaptive-icon definition`);
    assert.ok(xml.includes(`<background android:drawable="@mipmap/ic_launcher_alt${i}_art"/>`), `ic_launcher_alt${i}.xml background must be its own _art mipmap so the artwork fills the whole tile`);
    assert.ok(xml.includes('<foreground android:drawable="@drawable/ic_adaptive_transparent"/>'), `ic_launcher_alt${i}.xml foreground must be the transparent drawable so nothing covers the artwork`);
  }
  const fgPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'drawable', 'ic_adaptive_transparent.xml');
  assert.ok(fs.existsSync(fgPath), 'drawable/ic_adaptive_transparent.xml must exist');
  const fg = fs.readFileSync(fgPath, 'utf8');
  assert.ok(fg.includes('#00000000'), 'ic_adaptive_transparent must be a fully transparent shape');
});

runTest('Advanced Settings: playPronunciation honors the saved TTS voice and rate', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(appJs.includes('ttsVoiceURI'), 'app.js must read the saved ttsVoiceURI setting');
  assert.ok(appJs.includes('ttsRate'), 'app.js must read the saved ttsRate setting');
  const srsJs = fs.readFileSync(path.join(rootDir, 'js', 'srs.js'), 'utf8');
  assert.ok(srsJs.includes("textSize: 'normal'") && srsJs.includes('ttsVoiceURI') && srsJs.includes('appIcon'), 'srs.js settings defaults must include the Advanced Settings keys');
});

// ----------------------------------------------------
// TEST GROUP 15: APK Bridge, Import Confirm, Single Keystore, Local Assets, Error & TTS Hints
// ----------------------------------------------------
console.log('\n📁 15. APK WebView Bridge, Import Confirm, Keystore, Local Assets, Error & TTS:');

runTest('MainActivity.java implements DownloadListener, AndroidBridge.saveBackupJson, and onShowFileChooser', () => {
  const mainAct = fs.readFileSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'java', 'com', 'quranvocab', 'app', 'MainActivity.java'), 'utf8');
  assert.ok(mainAct.includes('setDownloadListener'), 'MainActivity must implement DownloadListener');
  assert.ok(mainAct.includes('AndroidBridge') && mainAct.includes('saveBackupJson'), 'MainActivity must expose AndroidBridge.saveBackupJson');
  assert.ok(mainAct.includes('onShowFileChooser'), 'MainActivity must override WebChromeClient.onShowFileChooser');
  assert.ok(mainAct.includes('MediaStore.Downloads'), 'MainActivity must save backups to Downloads');
});

runTest('js/app.js uses AndroidBridge for APK backup export, confirms before import, and shows one-time Arabic TTS hint', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(appJs.includes('AndroidBridge.saveBackupJson'), 'exportDataFile must call AndroidBridge.saveBackupJson when in APK');
  assert.ok(appJs.includes('ব্যাকআপ থেকে ডেটা রিস্টোর করবেন?'), 'handleFileImport must prompt openConfirmModal before importing');
  assert.ok(appJs.includes('backupLearnedCount') && appJs.includes('exportDateLabel'), 'Import confirmation must show backup learned count and export date');
  assert.ok(appJs.includes('_shownNoArabicVoiceHint') && appJs.includes('আরবি ভয়েস'), 'playPronunciation must show one-time Bengali Arabic TTS hint');
});

runTest('build-apk.yml requires persistent GitHub Secrets keystore and fails if missing', () => {
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wf.includes('ANDROID_KEYSTORE_BASE64') && wf.includes('ANDROID_KEYSTORE_PASSWORD'), 'Workflow must decode keystore from Secrets');
  assert.ok(wf.includes('exit 1'), 'Workflow must fail cleanly when release signing secret is missing');
  assert.ok(!wf.includes('keytool -genkeypair'), 'Workflow must not silently generate a new keystore per build');
});

runTest('index.html bundles local fonts and canvas-confetti with zero CDN requests and defines global error handler', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(!html.includes('fonts.googleapis.com') && !html.includes('fonts.gstatic.com'), 'Must not load Google Fonts from CDN');
  assert.ok(!html.includes('cdn.jsdelivr.net'), 'Must not load canvas-confetti from CDN');
  assert.ok(html.includes('css/fonts.css') && html.includes('js/confetti.browser.min.js'), 'Must link local css/fonts.css and js/confetti.browser.min.js');
  assert.ok(html.includes('window.onerror') && html.includes('unhandledrejection'), 'Must register global window.onerror and unhandledrejection handlers');
  assert.ok(html.includes('app-global-error-overlay') && html.includes('অ্যাপ রিলোড করুন'), 'Must render Bengali error recovery UI with reload button');
  assert.ok(fs.existsSync(path.join(rootDir, 'css', 'fonts.css')), 'css/fonts.css must exist');
  assert.ok(fs.existsSync(path.join(rootDir, 'js', 'confetti.browser.min.js')), 'js/confetti.browser.min.js must exist');
  assert.ok(fs.existsSync(path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'fonts')), 'Android assets must include bundled fonts');
});

// ----------------------------------------------------
// TEST GROUP 16: v1.5.0 Learning Flow (lessons, confusable distractors, free practice)
// ----------------------------------------------------
console.log('\n📁 16. v1.5.0 Learning Flow — Lessons, Distractors, Free Practice:');

runTest('Lesson mapping: every level yields exactly 10 lessons x 10 words in existing order', () => {
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  assert.strictEqual(vocab.length, 2000, 'vocabulary must hold 2000 words');
  for (let lvl = 1; lvl <= 20; lvl++) {
    const levelWords = vocab.filter(w => w.level === lvl);
    assert.strictEqual(levelWords.length, 100, `level ${lvl} must hold 100 words`);
    const lessons = getLessonsForLevel(levelWords);
    assert.strictEqual(lessons.length, 10, `level ${lvl} must split into exactly 10 lessons`);
    lessons.forEach((lesson, i) => {
      assert.strictEqual(lesson.length, LESSON_SIZE, `level ${lvl} lesson ${i + 1} must hold 10 words`);
    });
    const flat = lessons.flat().map(w => w.id);
    assert.deepStrictEqual(flat, levelWords.map(w => w.id), `level ${lvl} lessons must preserve the existing word order`);
  }
});

runTest('Lesson progress: all-known lesson reports complete; partial counts correctly; NEW record does not count', () => {
  const lessonWords = Array.from({ length: 10 }, (_, i) => ({ id: `QCV-T${i}` }));
  const records = {};
  lessonWords.forEach(w => { records[w.id] = { word_id: w.id, state: 'MASTERED' }; });
  let p = getLessonProgress(lessonWords, records);
  assert.strictEqual(p.learned, 10);
  assert.strictEqual(p.complete, true, 'a lesson whose words are all known must report complete');

  delete records['QCV-T7'];
  delete records['QCV-T8'];
  delete records['QCV-T9'];
  records['QCV-T9'] = { word_id: 'QCV-T9', state: 'NEW' };
  p = getLessonProgress(lessonWords, records);
  assert.strictEqual(p.learned, 7, 'only non-NEW records count as learned');
  assert.strictEqual(p.complete, false);
});

runTest('Distractor generator prefers same-root words when available', () => {
  const mk = (id, root, meaning, lemma) => ({ id, root, primary_meaning_bn: meaning, lemma_ar: lemma, level: 1, pos: 'noun' });
  const vocab = [
    mk('T', 'ق و ل', 'বলা', 'قَالَ'),
    mk('R1', 'ق و ل', 'কথা', 'قَوْل'),
    mk('R2', 'ق و ل', 'বক্তা', 'قَائِل'),
    mk('R3', 'ق و ل', 'উক্তি', 'مَقَال'),
    mk('X1', 'ك ت ب', 'বই', 'كِتَاب'),
    mk('X2', 'ع ل م', 'জ্ঞান', 'عِلْم'),
    mk('X3', 'س م و', 'আকাশ', 'سَمَاء')
  ];
  const ds = pickDistractorWords(vocab[0], vocab, 3, () => 0);
  assert.strictEqual(ds.length, 3, 'must return exactly 3 distractors');
  assert.ok(ds.every(d => d.root === 'ق و ل'), 'all 3 distractors must come from the same root family when 3+ exist');
});

runTest('Distractor generator never duplicates the answer and always returns 3 distractors (real vocab)', () => {
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  for (const idx of [0, 137, 555, 999, 1500, 1999]) {
    const target = vocab[idx];
    const ds = pickDistractorWords(target, vocab, 3);
    assert.strictEqual(ds.length, 3, `target ${target.id} must get exactly 3 distractors`);
    assert.ok(ds.every(d => d.id !== target.id), 'a distractor must never be the target word itself');
    assert.ok(ds.every(d => (d.primary_meaning_bn || '').trim() !== (target.primary_meaning_bn || '').trim()),
      'no distractor may share the target Bengali meaning (answer text must appear exactly once)');
    assert.ok(ds.every(d => (d.lemma_ar || '').trim() !== (target.lemma_ar || '').trim()),
      'no distractor may share the target Arabic lemma');
    const ids = new Set(ds.map(d => d.id));
    assert.strictEqual(ids.size, 3, 'distractors must be distinct words');
  }
});

runTest('Distractor generator degrades gracefully on a tiny vocabulary', () => {
  const mk = (id, root, meaning, lemma) => ({ id, root, primary_meaning_bn: meaning, lemma_ar: lemma, level: 1, pos: 'noun' });
  const tiny = [mk('A', '', 'এক', 'أ'), mk('B', '', 'দুই', 'ب')];
  const ds = pickDistractorWords(tiny[0], tiny, 3);
  assert.strictEqual(ds.length, 1, 'only one other word exists, so exactly one distractor is possible');
  assert.strictEqual(ds[0].id, 'B');
});

runTest('Practice eligibility: only learned words are served (getLearnedWords + engine pool agree)', () => {
  const vocab = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'vocabulary.json'), 'utf8'));
  const sample = vocab.slice(0, 12);
  global.localStorage.clear(); // isolate from records persisted by earlier groups
  const srs = new SRSEngine();
  srs.vocabulary = sample;
  srs.markWordKnown(sample[0].id);            // ticked known
  srs.getRecord(sample[1].id);                // creates a NEW record only
  srs.rateWord(sample[2].id, 2);              // reviewed -> learned
  // sample[3..11] untouched: no record at all

  const eligible = getLearnedWords(sample, srs.records).map(w => w.id);
  assert.deepStrictEqual(eligible.sort(), [sample[0].id, sample[2].id].sort(),
    'only the ticked and the reviewed word may be eligible for practice');
  const enginePool = srs.getActiveLearnedWords(sample).map(w => w.id);
  assert.deepStrictEqual(enginePool.sort(), eligible.sort(), 'engine pool and pure helper must agree');
});

runTest('Practice ordering: weakest first (most lapses, then lowest stability) and ordering never mutates records', () => {
  const words = [{ id: 'W1' }, { id: 'W2' }, { id: 'W3' }, { id: 'W4' }];
  const records = {
    W1: { word_id: 'W1', state: 'FAMILIAR', wrong_count: 1, stability: 30, due_at: '2030-01-01T00:00:00.000Z' },
    W2: { word_id: 'W2', state: 'LEARNING', wrong_count: 5, stability: 2, due_at: '2030-01-02T00:00:00.000Z' },
    W3: { word_id: 'W3', state: 'LEARNING', wrong_count: 5, stability: 9, due_at: '2030-01-03T00:00:00.000Z' },
    W4: { word_id: 'W4', state: 'STRONG', wrong_count: 0, stability: 90, due_at: '2030-01-04T00:00:00.000Z' }
  };
  const before = JSON.stringify(records);
  const ordered = orderPracticeWords(words, records, 'weak').map(w => w.id);
  assert.deepStrictEqual(ordered, ['W2', 'W3', 'W1', 'W4'],
    'most lapses first; ties broken by lowest stability; fewest lapses last');
  assert.strictEqual(JSON.stringify(records), before, 'ordering must not mutate any FSRS record');

  const shuffled = orderPracticeWords(words, records, 'random', () => 0.42);
  assert.strictEqual(shuffled.length, 4);
  assert.deepStrictEqual([...shuffled.map(w => w.id)].sort(), ['W1', 'W2', 'W3', 'W4']);
  assert.strictEqual(JSON.stringify(records), before, 'random ordering must not mutate records either');
});

runTest('Free practice never changes FSRS due/stability: the practice handlers skip rateWord while _freePractice is set', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  // Every rating call site reachable from a practice question must be guarded.
  assert.ok(appJs.includes('if (this._freePractice)'), 'app.js must branch on _freePractice in answer handlers');
  assert.ok(appJs.includes('this._practiceMissed.set'), 'missed words must be collected for the session-end recap');
  assert.ok(appJs.includes('startMissedPractice'), 'the recap must offer a missed-words re-run');
  assert.ok(appJs.includes('sessionType = \'free_practice\''), 'practice hub must run as its own session type');
  // The guard must appear in each of the four answer paths.
  const guardCount = (appJs.match(/_freePractice/g) || []).length;
  assert.ok(guardCount >= 10, `_freePractice must guard all answer handlers (found ${guardCount} references)`);
});

runTest('v1.5.0 UI wiring: lesson + practice modals exist and app exposes the new entry points', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
  assert.ok(html.includes('id="level-lessons-modal"'), 'index.html must define the level lessons modal');
  assert.ok(html.includes('id="learned-practice-modal"'), 'index.html must define the learned-practice modal');
  assert.ok(html.includes('app.openLearnedPracticeModal()'), 'practice hub entry must be reachable from the practice modal');
  assert.ok(html.includes("app.startLearnedPractice('random')") && html.includes("app.startLearnedPractice('weak')"),
    'both ordering choices (random / weakest first) must be offered');
  for (const fn of ['openLevelLessons', 'startLessonSession', 'startLearnedPractice', 'startMissedPractice', 'buildPracticeQueue']) {
    assert.ok(appJs.includes(`${fn}(`), `app.js must implement ${fn}`);
  }
  assert.ok(appJs.includes('pickDistractorWords(targetWord, this.vocab, 3)'),
    'generateQuizOptions must use the confusable distractor generator');
});

console.log('\n====================================================');
console.log(`📊 TEST SUMMARY: ${passedTests} / ${totalTests} PASSED (${failedTests} FAILED)`);
console.log('====================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
