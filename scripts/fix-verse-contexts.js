import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const bwToArPlainMap = {
  "'": 'ء', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ',
  'A': 'ا', 'b': 'ب', 'p': 'ة', 't': 'ت', 'v': 'ث',
  'j': 'ج', 'H': 'ح', 'x': 'خ', 'd': 'د', '*': 'ذ',
  'r': 'ر', 'z': 'ز', 's': 'س', '$': 'ش', 'S': 'ص',
  'D': 'ض', 'T': 'ط', 'Z': 'ظ', 'E': 'ع', 'g': 'غ',
  'f': 'ف', 'q': 'ق', 'k': 'ك', 'l': 'ل', 'm': 'م',
  'n': 'ن', 'h': 'ه', 'w': 'و', 'Y': 'ى', 'y': 'ي',
  '`': '', '{': 'ا'
};

function bwToAr(bw, daggerAsAlif = false) {
  let out = '';
  for (let i = 0; i < bw.length; i++) {
    const ch = bw[i];
    if (ch === '`') {
      if (daggerAsAlif) out += 'ا';
    } else if (bwToArPlainMap[ch] !== undefined) {
      out += bwToArPlainMap[ch];
    }
  }
  return out;
}

// Surface normalization (for word/lemma text matching; handles Uthmani dagger alif + waw/alif spelling like زكوة->زكاة)
function normAr(str, daggerAsAlif = false) {
  if (!str) return '';
  let s = str;
  if (daggerAsAlif) {
    // Uthmani وٰ (e.g., ٱلزَّكَوٰةَ, ٱلصَّلَوٰةَ, ٱلْحَيَوٰةَ) and يٰ -> ا
    s = s.replace(/[وى]\u0670/g, 'ا').replace(/\u0670/g, 'ا');
  }
  return s
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0610-\u061A\u08D4-\u08E1\u08E3-\u08FF\u0640]/g, '')
    .replace(/[أإآٱءؤئ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ي+/g, 'ي')
    .replace(/ا+/g, 'ا')
    .replace(/ـ/g, '')
    .replace(/[0-9@\[\]]/g, '')
    .trim();
}

// Root normalization: NEVER merge hamza [ءأإآؤئ] into bare alif 'ا'! Keep hamza as 'ء'.
function normRoot(str) {
  if (!str) return '';
  return str
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]/g, '')
    .replace(/[أإآٱءؤئ]/g, 'ء')
    .replace(/ـ/g, '')
    .replace(/[0-9@\[\]]/g, '')
    .trim();
}

// Strip diacritics EXCEPT shaddah (\u0651), and preserve hamza distinction
function stripDiacriticsKeepHamzaAndShaddah(str) {
  return (str || '')
    .replace(/[\u064B-\u0650\u0652-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/ـ/g, '')
    .replace(/[0-9@\[\]]/g, '')
    .trim();
}

// Expand shaddah X\u0651 -> XX before stripping remaining shaddah
function expandShaddah(str) {
  return str.replace(/(.)\u0651/g, '$1$1').replace(/\u0651/g, '');
}

function loadTanzilMap(filePath) {
  const map = {};
  const lines = fs.readFileSync(filePath, 'utf8').split('\n');
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|');
    if (parts.length < 3) continue;
    const s = parseInt(parts[0], 10);
    const a = parseInt(parts[1], 10);
    if (!s || !a) continue;
    map[`${s}:${a}`] = parts.slice(2).join('|').trim();
  }
  return map;
}

console.log('📖 Loading Tanzil texts and Leeds Corpus...');
const uthMap = loadTanzilMap(path.join(rootDir, 'quran-uthmani.txt'));
const bnMap = loadTanzilMap(path.join(rootDir, 'quran-bn.txt'));
const enMap = loadTanzilMap(path.join(rootDir, 'quran-en.txt'));

const vocabPath = path.join(rootDir, 'data', 'vocabulary.json');
const fallbackPath = path.join(rootDir, 'data', 'vocabulary-fallback.json');
const versesPath = path.join(rootDir, 'data', 'quran-context-verses.json');

const vocab = JSON.parse(fs.readFileSync(vocabPath, 'utf8'));
const existingVerses = JSON.parse(fs.readFileSync(versesPath, 'utf8'));

// Fix the 2 stray Buckwalter typos in lemma_ar
for (const w of vocab) {
  if (w.id === 'QCV-0407' && w.lemma_ar === 'يَرْجُوا@') w.lemma_ar = 'يَرْجُوا';
  if (w.id === 'QCV-0525' && w.lemma_ar === 'أَن[بَتَ') w.lemma_ar = 'أَنْبَتَ';
}

const verseTokensInfo = new Map();
for (const [vKey, text] of Object.entries(uthMap)) {
  const toks = text.split(/\s+/);
  const clean1 = toks.map(t => normAr(t, false));
  const clean2 = toks.map(t => normAr(t, true));
  verseTokensInfo.set(vKey, {
    toks,
    clean1,
    clean2,
    normJoined1: clean1.join(' '),
    normJoined2: clean2.join(' '),
    wordCount: toks.length
  });
}

// First pass over Leeds corpus: track max corpus word index per verse for accurate Tanzil alignment
const corpusLines = fs.readFileSync(path.join(rootDir, 'corpus_data', 'quranic-corpus-morphology-0.4.txt'), 'utf8').split('\n');
const corpusMaxIdx = new Map();
const corpusRawTokens = new Map(); // vKey -> Map<idx0, { form1, form2 }>

for (const line of corpusLines) {
  if (!line || line.startsWith('#')) continue;
  const parts = line.split('\t');
  if (parts.length < 4) continue;
  const loc = parts[0].match(/^\((\d+):(\d+):(\d+):(\d+)\)$/);
  if (!loc) continue;
  const vKey = `${loc[1]}:${loc[2]}`;
  const idx = parseInt(loc[3], 10);
  if (!corpusMaxIdx.has(vKey) || idx > corpusMaxIdx.get(vKey)) corpusMaxIdx.set(vKey, idx);
}

// Precompute Tanzil token offset for each verse
function resolveTanzilIdx(vKey, corpusIdx0, form1, form2) {
  const info = verseTokensInfo.get(vKey);
  if (!info) return -1;
  const maxC = corpusMaxIdx.get(vKey) || info.toks.length;

  // Standard 1:1 alignment
  let candidate = corpusIdx0;
  // Surah != 1 && Surah != 9, Ayah 1: Tanzil prepends 4-word Bismillah
  if (info.toks.length === maxC + 4 && vKey.endsWith(':1')) {
    candidate = corpusIdx0 + 4;
  }

  if (candidate >= 0 && candidate < info.toks.length) {
    // Quick check for exact alignment or nearby match (handles the 4 verses with 1 extra space in Tanzil like 2:181, 8:6, 13:37, 37:130)
    if (info.toks.length === maxC || info.toks.length === maxC + 4) {
      return candidate;
    }
  }
  // Search forward/around candidate for matching form
  for (let offset = 0; offset <= 3; offset++) {
    const k = candidate + offset;
    if (k >= 0 && k < info.toks.length) {
      if (info.clean1[k] === form1 || info.clean2[k] === form2 || info.clean1[k].includes(form1)) {
        return k;
      }
    }
  }
  return Math.min(Math.max(candidate, 0), info.toks.length - 1);
}

const lemMap = new Map();
const formMap = new Map();
const rootMap = new Map();
const verseMeta = new Map();

function addOcc(map, key, vKey, idx0) {
  if (!key) return;
  if (!map.has(key)) map.set(key, new Map());
  const vMap = map.get(key);
  if (!vMap.has(vKey)) vMap.set(vKey, new Set());
  vMap.get(vKey).add(idx0);
}

// Group corpus segments by (vKey, corpusIdx0) so we know the whole word form for resolveTanzilIdx
const groupedCorpus = new Map();
for (const line of corpusLines) {
  if (!line || line.startsWith('#')) continue;
  const parts = line.split('\t');
  if (parts.length < 4) continue;
  const loc = parts[0].match(/^\((\d+):(\d+):(\d+):(\d+)\)$/);
  if (!loc) continue;
  const vKey = `${loc[1]}:${loc[2]}`;
  const idx0 = parseInt(loc[3], 10) - 1;
  const segKey = `${vKey}|${idx0}`;
  if (!groupedCorpus.has(segKey)) groupedCorpus.set(segKey, { vKey, idx0, bwFull: '', segs: [] });
  const g = groupedCorpus.get(segKey);
  g.bwFull += parts[1];
  g.segs.push({ formBw: parts[1], tag: parts[2], feats: parts[3] });
}

for (const g of groupedCorpus.values()) {
  const full1 = normAr(bwToAr(g.bwFull, false), false);
  const full2 = normAr(bwToAr(g.bwFull, true), true);
  const tanzilIdx = resolveTanzilIdx(g.vKey, g.idx0, full1, full2);
  if (tanzilIdx < 0) continue;

  for (const seg of g.segs) {
    const lemMatch = seg.feats.match(/LEM:([^|]+)/);
    const rootMatch = seg.feats.match(/ROOT:([^|]+)/);

    const form1 = normAr(bwToAr(seg.formBw, false), false);
    const form2 = normAr(bwToAr(seg.formBw, true), true);
    const lem1 = lemMatch ? normAr(bwToAr(lemMatch[1], false), false) : '';
    const lem2 = lemMatch ? normAr(bwToAr(lemMatch[1], true), true) : '';
    const root = rootMatch ? normRoot(bwToAr(rootMatch[1], false)) : '';

    addOcc(formMap, form1, g.vKey, tanzilIdx);
    if (form2 !== form1) addOcc(formMap, form2, g.vKey, tanzilIdx);
    if (lem1) addOcc(lemMap, lem1, g.vKey, tanzilIdx);
    if (lem2 && lem2 !== lem1) addOcc(lemMap, lem2, g.vKey, tanzilIdx);
    if (root) addOcc(rootMap, root, g.vKey, tanzilIdx);

    if (!verseMeta.has(g.vKey)) verseMeta.set(g.vKey, []);
    verseMeta.get(g.vKey).push({ idx0: tanzilIdx, form1, form2, lem1, lem2, root, tag: seg.tag });
  }
}

// Accurate, strict Arabic root extractor (preserves shaddah & hamza; never invents false hollow/defective roots)
function extractConservativeRoots(wordAr) {
  const rawWithShaddah = stripDiacriticsKeepHamzaAndShaddah(wordAr);
  if (!rawWithShaddah || rawWithShaddah.includes(' ')) return [];
  const noAlWithShaddah = rawWithShaddah.startsWith('ال') ? rawWithShaddah.slice(2) : rawWithShaddah;

  const candidates = new Set();
  // Note: NEVER strip 'ا' or 'ي' blindly when word length is <= 3; only strip clear inflectional/pronominal suffixes
  const sufList = ['كما', 'هما', 'هم', 'هن', 'كم', 'نا', 'ها', 'ون', 'ين', 'ات', 'ان', 'وا', 'تم', 'تن', 'ة', 'ه', 'ك', 'ت'];
  const stems = new Set([noAlWithShaddah]);
  for (const suf of sufList) {
    if (noAlWithShaddah.endsWith(suf) && noAlWithShaddah.length - suf.length >= 3) {
      stems.add(noAlWithShaddah.slice(0, -suf.length));
    }
  }

  for (const stRaw of Array.from(stems)) {
    const hasShaddah = stRaw.includes('\u0651');
    const stExp = expandShaddah(stRaw);
    const stNoShad = stRaw.replace(/\u0651/g, '');

    const variants = hasShaddah ? [stExp] : [stNoShad];
    for (const st of variants) {
      const prefixStrips = [];
      if (/^(يست|تست|نست|است|مست)/.test(st) && st.length >= 5) {
        prefixStrips.push(st.slice(3));
      } else if (st.startsWith('أ') && st.length >= 4) {
        prefixStrips.push(st.slice(1));
      } else if (/^[يتنم]/.test(st) && st.length >= 4) {
        prefixStrips.push(st.slice(1));
        if (/^(مت|يت)/.test(st) && st.length >= 5) prefixStrips.push(st.slice(2));
        if (st.length === 4 && !hasShaddah) prefixStrips.push(st);
      } else if (st.startsWith('من') && st.length >= 5) {
        prefixStrips.push(st.slice(2));
      } else if (st.startsWith('ا') && st.length >= 5 && st[2] === 'ت') {
        prefixStrips.push(st[1] + st.slice(3));
      } else {
        prefixStrips.push(st);
      }

      for (const p of prefixStrips) {
        const pn = p.replace(/[أإآٱءؤئ]/g, 'ء').replace(/ى/g, 'ا');
        if (pn.length === 3) {
          if (pn[1] === 'ا') {
            candidates.add(pn[0] + 'و' + pn[2]);
            candidates.add(pn[0] + 'ي' + pn[2]);
          } else if (pn[2] === 'ا' || pn[2] === 'ي') {
            candidates.add(pn.slice(0, 2) + 'و');
            candidates.add(pn.slice(0, 2) + 'ي');
          } else {
            candidates.add(pn);
          }
        } else if (pn.length === 2 && hasShaddah) {
          // Geminate only when shaddah was genuinely present
          candidates.add(pn[0] + pn[1] + pn[1]);
        } else if (pn.length === 4) {
          // فاعل -> ف ع ل (or فاعى/فاعي -> ف ع و / ف ع ي)
          if (pn[1] === 'ا') {
            const c = pn[0] + pn[2] + pn[3];
            if (pn[3] === 'ي' || pn[3] === 'ا') {
              candidates.add(pn[0] + pn[2] + 'و');
              candidates.add(pn[0] + pn[2] + 'ي');
            } else {
              candidates.add(c);
            }
          }
          // فعيل / فعول / فعال -> strictly drop medial vowel pn[2]
          if (pn[2] === 'ي' || pn[2] === 'و' || pn[2] === 'ا') {
            candidates.add(pn[0] + pn[1] + pn[3]);
          }
          // فعلاء -> ف ع ل
          if (pn[3] === 'ا' && pn[0] !== 'ا') {
            candidates.add(pn.slice(0, 3));
          }
        }
      }
    }
  }
  return Array.from(candidates).filter(c => c.length === 3 && !c.includes('ا'));
}

const iconicSurahs = new Set([1, 2, 3, 18, 36, 55, 67, 78, 87, 93, 94, 95, 96, 97, 99, 102, 103, 105, 106, 107, 108, 109, 110, 112, 113, 114]);

function scoreVerse(vKey, word, match) {
  const info = verseTokensInfo.get(vKey);
  if (!info) return -9999;
  const [surahStr] = vKey.split(':');
  const surah = parseInt(surahStr, 10);
  const wc = info.wordCount;

  let score = 0;
  if (wc >= 4 && wc <= 12) score += 70 + (14 - wc);
  else if (wc >= 3 && wc <= 18) score += 45;
  else if (wc <= 26) score += 15;
  else score -= (wc - 24) * 3;

  if (surah === 1) score += 30;
  else if (surah >= 78) score += 18;
  else if (iconicSurahs.has(surah)) score += 10;

  if (existingVerses[vKey]) score += 12;

  if (match && match.matchedForm) {
    const cleanForm = normAr(match.matchedForm, false);
    const cleanLem = normAr(word.lemma_ar, false);
    if (cleanForm === cleanLem) score += 25;
  }

  // Semantic alignment boost using English/Bengali translations
  const enText = (enMap[vKey] || '').toLowerCase();
  const bnText = (bnMap[vKey] || '');
  const enKeys = (word.primary_meaning_en || '').toLowerCase().split(/[,;\/()]+/).map(s => s.trim()).filter(s => s.length >= 4);
  for (const ek of enKeys) {
    const firstWord = ek.replace(/^(to |the |a |an |he |she |it |they |was |were |is |are )/, '').split(/\s+/)[0];
    if (firstWord && firstWord.length >= 4 && enText.includes(firstWord)) {
      score += 40;
      break;
    }
  }
  const bnKeys = (word.primary_meaning_bn || '').split(/[,;\/()]+/).map(s => s.trim()).filter(s => s.length >= 2);
  for (const bk of bnKeys) {
    if (bnText.includes(bk)) {
      score += 30;
      break;
    }
  }

  return score;
}

const FALSE_HOMOGRAPH_ROOT_IDS = new Set([
  'QCV-1018', // حارٍ (hot -> حرر, not حور)
  'QCV-1315', // قمار (gambling, not قمر moon)
  'QCV-1317', // راح (wine, not روح spirit)
  'QCV-1343', // مغفر (helmet, not غفر forgive)
  'QCV-1349', // منطقة (belt, not نطق speak)
  'QCV-1353', // حلقة (ring, not حلقوم throat)
  'QCV-1357', // عمامة (turban, not عمات aunts)
  'QCV-1590', // حبر (ink, not حبر delight)
  'QCV-1592', // محبرة (inkpot, not حبر delight)
  'QCV-1689', // ساعد (arm, not سعد blessed)
  'QCV-1276', // أكوار (ages, not كور)
  'QCV-1278', // غاية (limit, not غوي)
  'QCV-1284', // أسبوع (week, not سبع seven)
  'QCV-1290', // أجداد (ancestors, not جدد new)
  'QCV-1326'  // لحاف (blanket, not لحف importunity)
]);

function isNonQuranicProperOrModern(word) {
  if (FALSE_HOMOGRAPH_ROOT_IDS.has(word.id)) return true;
  const pos = (word.pos || '').toLowerCase();
  const bn = word.primary_meaning_bn || '';
  const en = (word.primary_meaning_en || '').trim();
  const enLower = en.toLowerCase();
  if (pos === 'proper noun' || pos === 'phrase') return true;
  if (/গোত্র|স্থানের নাম|সূরার নাম|ঐতিহাসিক|সাহাবা|স্ত্রী\)|মদের দোকান|ড্রাগন|মুসহাফ|উট/.test(bn)) return true;
  if (/tribe|companion|surah|dragon|tavern|mushaf|sudan|nubia|jeddah|yanbu/.test(enLower)) return true;
  // Historical companions/figures (QCV-1471..QCV-1535) should only match literally if mentioned by name
  const numId = parseInt((word.id || '').replace('QCV-', ''), 10);
  if (numId >= 1471 && numId <= 1535) return true;
  return false;
}

function findMatchesInVerse(vKey, word) {
  const info = verseTokensInfo.get(vKey);
  const meta = verseMeta.get(vKey) || [];
  if (!info) return null;

  const wClean = normAr(word.lemma_ar, false);
  const wCleanDag = normAr(word.lemma_ar, true);
  const noAl = wClean.startsWith('ال') ? wClean.slice(2) : wClean;

  if (wClean.includes(' ')) {
    const phraseWords = wClean.split(/\s+/);
    const idxs = [];
    for (let i = 0; i <= info.clean1.length - phraseWords.length; i++) {
      // Allow optional single-letter proclitic (و/ف/ب/ل/ك/س) on the first word of the phrase
      const first1 = info.clean1[i];
      const first2 = info.clean2[i];
      const firstMatch = (first1 === phraseWords[0] || first2 === phraseWords[0] ||
        (first1.length === phraseWords[0].length + 1 && /^[وفبلكس]/.test(first1) && first1.slice(1) === phraseWords[0]));
      if (!firstMatch) continue;
      let restOk = true;
      for (let k = 1; k < phraseWords.length; k++) {
        if (info.clean1[i + k] !== phraseWords[k] && info.clean2[i + k] !== phraseWords[k]) {
          restOk = false;
          break;
        }
      }
      if (restOk) {
        for (let k = 0; k < phraseWords.length; k++) idxs.push(i + k);
        break;
      }
    }
    if (idxs.length > 0) {
      return {
        matchType: 'exact',
        tokenIndices: idxs,
        matchedForm: idxs.map(i => info.toks[i]).join(' ')
      };
    }
    return null;
  }

  const exactIndices = new Set();
  for (const m of meta) {
    if (m.lem1 === wClean || m.lem2 === wClean || m.lem1 === wCleanDag || m.lem2 === wCleanDag ||
        (noAl.length >= 2 && (m.lem1 === noAl || m.lem2 === noAl)) ||
        m.form1 === wClean || m.form2 === wClean || m.form1 === wCleanDag || m.form2 === wCleanDag ||
        (noAl.length >= 2 && (m.form1 === noAl || m.form2 === noAl))) {
      if (m.idx0 >= 0 && m.idx0 < info.toks.length) exactIndices.add(m.idx0);
    }
  }
  if (exactIndices.size > 0) {
    const arr = Array.from(exactIndices).sort((a, b) => a - b);
    return {
      matchType: 'exact',
      tokenIndices: arr,
      matchedForm: info.toks[arr[0]]
    };
  }

  const tokIndices = [];
  if (wClean.length >= 2) {
    for (let i = 0; i < info.clean1.length; i++) {
      const t1 = info.clean1[i];
      const t2 = info.clean2[i];
      if (t1 === wClean || t2 === wClean || t1 === 'ال' + wClean || t2 === 'ال' + wClean ||
          t1 === wCleanDag || t2 === wCleanDag ||
          (noAl.length >= 2 && (t1 === noAl || t2 === noAl || t1 === 'ال' + noAl || t2 === 'ال' + noAl))) {
        tokIndices.push(i);
      }
    }
    if (tokIndices.length > 0) {
      return {
        matchType: 'exact',
        tokenIndices: tokIndices,
        matchedForm: info.toks[tokIndices[0]]
      };
    }
  }

  if (isNonQuranicProperOrModern(word)) return null;

  const explicitRoot = normRoot(word.root);
  const rootCands = explicitRoot ? [explicitRoot] : extractConservativeRoots(word.lemma_ar);
  const rootIndices = new Set();
  let matchedRoot = '';
  for (const m of meta) {
    if (m.root && rootCands.includes(m.root)) {
      if (m.idx0 >= 0 && m.idx0 < info.toks.length) {
        rootIndices.add(m.idx0);
        matchedRoot = m.root;
      }
    }
  }
  if (rootIndices.size > 0) {
    const arr = Array.from(rootIndices).sort((a, b) => a - b);
    return {
      matchType: 'root_family',
      matchedRoot,
      tokenIndices: arr,
      matchedForm: info.toks[arr[0]]
    };
  }

  return null;
}

const stats = {
  upgradedToExact: 0,
  upgradedToRootFamily: 0,
  clearedNonQuranic: 0,
  newVersesAdded: 0
};

// Re-evaluate ALL 2000 entries cleanly so even pre-existing exact matches get exact Tanzil token_indices
for (const word of vocab) {
  const wClean = normAr(word.lemma_ar, false);
  const wCleanDag = normAr(word.lemma_ar, true);
  const noAl = wClean.startsWith('ال') ? wClean.slice(2) : wClean;
  const oldRefs = word.example_references || [];

  const exactCandidates = new Set();
  for (const r of oldRefs) {
    const k = `${r.surah}:${r.ayah}`;
    if (uthMap[k]) {
      const m = findMatchesInVerse(k, word);
      if (m && m.matchType === 'exact') exactCandidates.add(k);
    }
  }

  if (!wClean.includes(' ')) {
    for (const k of [wClean, wCleanDag, noAl]) {
      if (lemMap.has(k)) for (const vk of lemMap.get(k).keys()) exactCandidates.add(vk);
      if (formMap.has(k)) for (const vk of formMap.get(k).keys()) exactCandidates.add(vk);
    }
    if (wClean.length >= 2) {
      for (const [vk, info] of verseTokensInfo.entries()) {
        if (exactCandidates.size >= 600) break;
        if (info.clean1.includes(wClean) || info.clean2.includes(wClean) ||
            info.clean1.includes('ال' + wClean) || info.clean2.includes('ال' + wClean)) {
          exactCandidates.add(vk);
        }
      }
    }
  } else {
    const phraseWords = wClean.split(/\s+/);
    for (const [vk, info] of verseTokensInfo.entries()) {
      if (info.clean1.length >= phraseWords.length &&
          (info.normJoined1.includes(phraseWords[phraseWords.length - 1]) || info.normJoined2.includes(phraseWords[phraseWords.length - 1]))) {
        const m = findMatchesInVerse(vk, word);
        if (m && m.matchType === 'exact') exactCandidates.add(vk);
      }
    }
  }

  if (exactCandidates.size > 0) {
    const scored = Array.from(exactCandidates)
      .map(vk => {
        const match = findMatchesInVerse(vk, word);
        // Keep previously chosen ref slightly boosted if it's reasonably short (<=24 words) and valid exact
        const wasExisting = oldRefs.some(r => `${r.surah}:${r.ayah}` === vk);
        const info = verseTokensInfo.get(vk);
        const keepBonus = (wasExisting && info && info.wordCount <= 22) ? 25 : 0;
        return { vk, match, score: scoreVerse(vk, word, match) + keepBonus };
      })
      .filter(x => x.match && x.match.matchType === 'exact')
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) {
      word.example_references = scored.slice(0, 3).map(x => {
        const [s, a] = x.vk.split(':').map(Number);
        return {
          surah: s,
          ayah: a,
          match_type: x.match.matchType,
          token_indices: x.match.tokenIndices,
          matched_form_ar: x.match.matchedForm
        };
      });
      stats.upgradedToExact++;
      continue;
    }
  }

  if (!isNonQuranicProperOrModern(word)) {
    const explicitRoot = normRoot(word.root);
    const rootCands = explicitRoot ? [explicitRoot] : extractConservativeRoots(word.lemma_ar);
    const rootCandidates = new Set();
    for (const rc of rootCands) {
      if (rootMap.has(rc)) {
        for (const vk of rootMap.get(rc).keys()) rootCandidates.add(vk);
      }
    }

    if (rootCandidates.size > 0) {
      const scored = Array.from(rootCandidates)
        .map(vk => {
          const match = findMatchesInVerse(vk, word);
          return { vk, match, score: scoreVerse(vk, word, match) };
        })
        .filter(x => x.match && x.match.matchType === 'root_family')
        .sort((a, b) => b.score - a.score);

      if (scored.length > 0) {
        word.example_references = scored.slice(0, 2).map(x => {
          const [s, a] = x.vk.split(':').map(Number);
          return {
            surah: s,
            ayah: a,
            match_type: x.match.matchType,
            matched_root: x.match.matchedRoot,
            token_indices: x.match.tokenIndices,
            matched_form_ar: x.match.matchedForm
          };
        });
        stats.upgradedToRootFamily++;
        continue;
      }
    }
  }

  word.example_references = [];
  stats.clearedNonQuranic++;
}

for (const word of vocab) {
  for (const ref of (word.example_references || [])) {
    const vk = `${ref.surah}:${ref.ayah}`;
    if (!existingVerses[vk] && uthMap[vk]) {
      existingVerses[vk] = {
        surah: ref.surah,
        ayah: ref.ayah,
        text_ar: uthMap[vk],
        text_bn: bnMap[vk] || '',
        text_en: enMap[vk] || ''
      };
      stats.newVersesAdded++;
    }
  }
}

fs.writeFileSync(vocabPath, JSON.stringify(vocab, null, 2));
fs.writeFileSync(fallbackPath, JSON.stringify(vocab.slice(0, 100), null, 2));
fs.writeFileSync(versesPath, JSON.stringify(existingVerses, null, 2));

console.log('✅ VERSE CONTEXT REPAIR COMPLETE (v3):');
console.log(stats);
console.log('Total verses now in quran-context-verses.json:', Object.keys(existingVerses).length);
