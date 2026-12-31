/**
 * Idempotent data fixes from the 2026-12-31 lesson audits.
 * Corrects verified-wrong examples/forms/transliterations, removes bracket
 * artifacts from common forms, de-honorifics verb meanings (বললেন -> বলল),
 * and writes a Bengali explanation (short_explanation_bn) for every word.
 * Run: node scripts/fix-vocabulary-audit.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBengaliExplanation } from '../js/srs.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['data/vocabulary.json', 'data/vocabulary-fallback.json'];

const ref = (surah, ayah, token, form) => ({
  surah, ayah, match_type: 'exact', token_indices: [token], matched_form_ar: form
});

// Verified corrections keyed by word ID (audit findings, checked against
// data/quran-context-verses.json token positions).
const FIXES = {
  'QCV-0006': { transliteration: 'inna', pronunciation_bn: 'ইন্না',
    short_explanation_bn: 'إِنَّ (ইন্না) মানে নিশ্চয়ই — বাক্যের শুরুতে তাগিদ দেয়। إِنْ (ইন, যদি) আর أَنَّ (আন্না, যে) থেকে আলাদা করে চিনুন: মাঝখানে শাদ্দাহ আছে।' },
  'QCV-0013': { primary_meaning_bn: 'বলল', forms: ['قَالَ', 'قَالُوا', 'يَقُولُ', 'قُلْ'] },
  'QCV-0015': { transliteration: 'ila', pronunciation_bn: 'ইলা',
    short_explanation_bn: 'إِلَى (ইলা) মানে দিকে/পর্যন্ত — গন্তব্য বোঝায়। إِلَّا (ইল্লা, ছাড়া) থেকে আলাদা: এতে শাদ্দাহ নেই।' },
  'QCV-0016': { transliteration: 'illa', pronunciation_bn: 'ইল্লা',
    short_explanation_bn: 'إِلَّا (ইল্লা) মানে ছাড়া/ব্যতীত — ব্যতিক্রম বোঝায়। إِلَى (ইলা, দিকে) থেকে আলাদা: এতে শাদ্দাহ আছে।' },
  'QCV-0017': { transliteration: 'in', pronunciation_bn: 'ইন',
    example_references: [ref(86, 4, 0, 'إِن'), ref(96, 13, 1, 'إِن')],
    short_explanation_bn: 'إِنْ (ইন) মানে যদি (শর্ত), কখনো না-ও বোঝায়। إِنَّ (ইন্না, নিশ্চয়ই) থেকে আলাদা: শাদ্দাহ নেই, শেষে সুকুন।' },
  'QCV-0018': { transliteration: 'an', pronunciation_bn: 'আন',
    example_references: [ref(2, 26, 4, 'أَن'), ref(2, 67, 7, 'أَن'), ref(2, 75, 1, 'أَن')],
    short_explanation_bn: 'أَنْ (আন) ক্রিয়ার আগে এসে “যে/যেন/করা” অর্থ দেয় (যেমন أَن يَضْرِبَ = আঘাত করা)। أَنَّ (আন্না) থেকে আলাদা: শাদ্দাহ নেই।' },
  'QCV-0021': { transliteration: 'a', pronunciation_bn: 'আ' },
  'QCV-0023': { transliteration: 'idha', pronunciation_bn: 'ইযা' },
  'QCV-0024': { forms: ['ءَامَنَ', 'ءَامَنُوا', 'يُؤْمِنُ'] },
  'QCV-0026': { transliteration: 'anna', pronunciation_bn: 'আন্না',
    example_references: [ref(2, 25, 5, 'أَنَّ'), ref(2, 77, 2, 'أَنَّ'), ref(2, 26, 15, 'أَنَّهُ')],
    short_explanation_bn: 'أَنَّ (আন্না) মানে যে/এই মর্মে যে — জানা/বলা জাতীয় ক্রিয়ার পরে আসে। أَنْ (আন) থেকে আলাদা: শাদ্দাহ আছে।' },
  'QCV-0028': { primary_meaning_bn: 'জানল',
    forms: ['عَلِمَ', 'يَعْلَمُ', 'تَعْلَمُ', 'ٱعْلَمْ'],
    example_references: [ref(2, 60, 14, 'عَلِمَ'), ref(2, 187, 13, 'عَلِمَ'), ref(2, 77, 4, 'يَعْلَمُ')],
    short_explanation_bn: 'عَلِمَ (আলিমা) মানে জানল। عَلَّمَ (আল্লামা, শাদ্দাহসহ) মানে শেখাল — দুটো আলাদা শব্দ, শাদ্দাহ দেখে চিনুন।' },
  'QCV-0043': { primary_meaning_bn: 'পথ দেখাল',
    example_references: [ref(20, 50, 8, 'هَدَىٰ'), ref(2, 213, 32, 'فَهَدَى')],
    short_explanation_bn: 'هَدَى (হাদা) ক্রিয়া, মানে পথ দেখাল। هُدًى (হুদান) বিশেষ্য, মানে হেদায়েত/পথনির্দেশ — রূপ দেখে আলাদা করুন।' },
  'QCV-0050': { transliteration: "shay'", pronunciation_bn: 'শাই',
    short_explanation_bn: 'شَيْء (শাই) মানে জিনিস/বস্তু। شَاءَ (শাআ, চাইল) থেকে আলাদা: শেষে য়া-হামযা।' },
  'QCV-0049': { transliteration: "sha'a", pronunciation_bn: 'শাআ',
    short_explanation_bn: 'شَاءَ (শাআ) মানে চাইল/ইচ্ছা করল। شَيْء (শাই, জিনিস) থেকে আলাদা।' },
  'QCV-0063': { transliteration: 'ayy', pronunciation_bn: 'আইয়ু' },
  'QCV-0064': { transliteration: 'idh', pronunciation_bn: 'ইয' },
  'QCV-0065': { transliteration: 'innama', pronunciation_bn: 'ইন্নামা' },
  'QCV-0071': { transliteration: 'anta', pronunciation_bn: 'আনতা' },
  'QCV-0072': { transliteration: 'antum', pronunciation_bn: 'আনতুম' },
  'QCV-0073': { transliteration: 'ana', pronunciation_bn: 'আনা' },
  'QCV-0080': { transliteration: 'ayna', pronunciation_bn: 'আইনা' },
  'QCV-0354': { pos: 'N', word_type: 'noun', root: 'ع ص و',
    forms: ['عَصًا', 'عَصَاهُ', 'عَصَاكَ'],
    short_explanation_bn: 'عَصًا (আসা) বিশেষ্য, মানে লাঠি (মূসা আ.-এর লাঠি)। عَصَىٰ (আসা, অবাধ্য হল) ক্রিয়া থেকে আলাদা — শেষের রূপ আর বাক্যের জায়গা দেখে চিনুন।',
    short_explanation_en: 'Noun: staff (e.g. the staff of Musa). Not the verb عصى (to disobey).' },
  'QCV-0373': { lemma_ar: 'بَغْي', pos: 'N', word_type: 'noun',
    primary_meaning_bn: 'সীমালঙ্ঘন, বিদ্রোহ',
    forms: ['بَغْيًا', 'بِبَغْيِهِمْ'],
    example_references: [ref(2, 90, 9, 'بَغْيًا'), ref(2, 213, 30, 'بَغْيًۢا'), ref(3, 19, 16, 'بَغْيًۢا')],
    short_explanation_bn: 'بَغْي (বাগয়) বিশেষ্য, মানে সীমালঙ্ঘন/বিদ্রোহ। يَبْغِيَانِ (সীমা ছাড়ায়) একই মূলের ক্রিয়ারূপ — অর্থের যোগটা সীমা ছাড়ানো।',
    short_explanation_en: 'Noun: transgression, rebellion (root ب غ ي).' },
  'QCV-0382': {
    example_references: [ref(36, 71, 8, 'أَنْعَٰمًا'), ref(16, 5, 0, 'وَٱلْأَنْعَٰمَ')],
    short_explanation_bn: 'نَعَم (না‘আম) মানে গবাদি পশু; বহুবচন أَنْعَام। نَعَمْ (না‘আম, হ্যাঁ) থেকে আলাদা — শেষে সুকুন থাকলে “হ্যাঁ”, ফাতহা থাকলে পশু।' },
  'QCV-0400': { transliteration: 'anja', pronunciation_bn: 'আনজা',
    short_explanation_bn: 'أَنْجَىٰ (আনজা) মানে উদ্ধার করল — ন জ ও মূলের Form IV। আগে শেখা نَجَّىٰ-ও একই মূল ও কাছাকাছি অর্থ; দুটোকে এক পরিবার হিসেবে মনে রাখুন।' }
};

let totalChanged = 0;
for (const rel of files) {
  const file = path.join(rootDir, rel);
  if (!fs.existsSync(file)) continue;
  const vocab = JSON.parse(fs.readFileSync(file, 'utf8'));
  let changed = 0;
  for (const w of vocab) {
    const before = JSON.stringify(w);
    // Bracket artifacts in common forms (ذَن[بِ, عَلِيمٌ[ …) are extraction
    // noise, never real Arabic forms.
    if (w.morphology && Array.isArray(w.morphology.common_forms)) {
      w.morphology.common_forms = w.morphology.common_forms
        .map(f => String(f).replace(/[\[\]]/g, ''))
        .filter((f, i, arr) => f && arr.indexOf(f) === i);
    }
    // Verb meanings: dictionary form, not honorific (বললেন -> বলল).
    if (w.pos === 'V' && typeof w.primary_meaning_bn === 'string') {
      w.primary_meaning_bn = w.primary_meaning_bn.replace(/লেন(?=$|[,،])/g, 'ল');
    }
    const fix = FIXES[w.id];
    if (fix) {
      const { forms, ...rest } = fix;
      Object.assign(w, rest);
      if (forms) {
        w.morphology = w.morphology || { form: '', common_forms: [], related_forms: [] };
        w.morphology.common_forms = forms;
      }
    }
    // Bengali explanation for every word (manual ones above win).
    if (!fix || !fix.short_explanation_bn) {
      delete w.short_explanation_bn;
      w.short_explanation_bn = getBengaliExplanation(w);
    }
    if (JSON.stringify(w) !== before) changed += 1;
  }
  fs.writeFileSync(file, JSON.stringify(vocab, null, 2) + '\n');
  console.log(`${rel}: ${changed}/${vocab.length} entries updated`);
  totalChanged += changed;
}
console.log(`Done. ${totalChanged} entries updated across ${files.length} files.`);
