// Validates lesson files. Usage: node scripts/check-content.mjs [file-or-directory ...]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCALES = ['de', 'ja'];
const REGISTERS = ['neutral', 'polite', 'casual'];
const LETTER_KINDS = ['consonant', 'vowel', 'tone-mark'];
// Choice exercises show the right answer plus at least this many wrong ones.
const MIN_DISTRACTORS = 2;
const PLACEHOLDER = '\u25CC';
const LAO = /^[\u0E81-\u0EDF]+$/u;
const LAO_WITH_PLACEHOLDER = /^[\u0E81-\u0EDF\u25CC]+$/u;
// Vowel signs and the semivowel sign must be stored before the tone mark.
const TONE_BEFORE_VOWEL = /[\u0EC8-\u0ECB][\u0EB1\u0EB4-\u0EBC\u0ECD]/u;
const DECOMPOSED_AM = /\u0ECD[\u0EC8-\u0ECB]?\u0EB2/u;
const DOUBLE_E = /\u0EC0\u0EC0/u;
const TONES = '\u0300\u0301\u0302\u0304\u030C';
const ROMANIZATION = new RegExp(`^[a-zɔɛəʉ${TONES}-]+$`, 'u');

const errors = [];
let where = '';
const fail = (path, message) => errors.push(`${where}: ${path}: ${message}`);

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const objects = (value) => (Array.isArray(value) ? value.filter(isObject) : []);

function checkKeys(value, path, required, optional = []) {
  if (!isObject(value)) {
    fail(path, 'must be an object');
    return false;
  }
  for (const key of required) if (!(key in value)) fail(path, `missing field "${key}"`);
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) fail(path, `unknown field "${key}"`);
  }
  return true;
}

function checkLocalized(value, path) {
  if (!checkKeys(value, path, LOCALES)) return;
  for (const locale of LOCALES) if (!isText(value[locale])) fail(`${path}.${locale}`, 'must not be empty');
}

function checkLao(value, path, allowPlaceholder = false) {
  if (!isText(value)) return fail(path, 'must not be empty');
  if (!(allowPlaceholder ? LAO_WITH_PLACEHOLDER : LAO).test(value)) fail(path, `non-Lao characters in "${value}"`);
  if (TONE_BEFORE_VOWEL.test(value)) fail(path, `tone mark stored before vowel sign in "${value}"`);
  if (DECOMPOSED_AM.test(value)) fail(path, `use U+0EB3 in "${value}"`);
  if (DOUBLE_E.test(value)) fail(path, `use U+0EC1 in "${value}"`);
}

function checkRomanization(value, path) {
  if (!isText(value)) return fail(path, 'must not be empty');
  if (value !== value.normalize('NFC')) fail(path, `"${value}" is not NFC`);
  if (!ROMANIZATION.test(value.normalize('NFD'))) fail(path, `unexpected characters in "${value}"`);
}

const romanizations = new Map(); // lao -> { value, place }
function checkSpoken(entry, path) {
  checkLao(entry.lao, `${path}.lao`);
  checkRomanization(entry.romanization, `${path}.romanization`);
  if (!isText(entry.lao) || !isText(entry.romanization)) return;
  const known = romanizations.get(entry.lao);
  if (!known) romanizations.set(entry.lao, { value: entry.romanization, place: `${where}: ${path}` });
  else if (known.value !== entry.romanization) {
    fail(path, `"${entry.lao}" is "${entry.romanization}" here but "${known.value}" in ${known.place}`);
  }
}

const ids = new Map(); // id -> place
function checkId(id, path) {
  if (!isText(id)) return fail(`${path}.id`, 'must not be empty');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail(`${path}.id`, `"${id}" must be lower-case kebab-case`);
  if (ids.has(id)) fail(`${path}.id`, `"${id}" already used in ${ids.get(id)}`);
  else ids.set(id, `${where}: ${path}`);
}

function list(value, path, min = 1) {
  if (!Array.isArray(value)) {
    fail(path, 'must be an array');
    return [];
  }
  if (value.length < min) fail(path, `needs at least ${min} entries`);
  return value;
}

function checkRegister(value, path) {
  if (!REGISTERS.includes(value)) fail(`${path}.register`, `invalid value "${value}"`);
}

const comparable = (value) => (isText(value) ? value.trim().toLowerCase() : '');

// Entries of one lesson must be told apart by every listed value.
function checkDistinct(entries, path, label, read) {
  const seen = new Map();
  entries.forEach((entry, index) => {
    const key = isObject(entry) ? comparable(read(entry)) : '';
    if (key === '') return;
    if (seen.has(key)) fail(`${path}[${index}]`, `same ${label} "${read(entry)}" as ${path}[${seen.get(key)}]`);
    else seen.set(key, index);
  });
}

// Every entry needs enough others that differ in all values, also from each other, as wrong options.
function checkDistractors(entries, path, readAll, blocked = () => false) {
  const fits = (a, b) => {
    const other = readAll(b).map(comparable);
    return a !== b && !blocked(a, b) && readAll(a).map(comparable).every((value, i) => value !== '' && value !== other[i]);
  };
  const canPick = (chosen, pool) =>
    chosen.length > MIN_DISTRACTORS ||
    pool.some((entry, i) => chosen.every((other) => fits(other, entry)) && canPick([...chosen, entry], pool.slice(i + 1)));
  entries.forEach((entry, index) => {
    if (isObject(entry) && !canPick([entry], objects(entries))) {
      fail(`${path}[${index}]`, `needs ${MIN_DISTRACTORS} clearly different entries for choices`);
    }
  });
}

// conflictsWith works in both directions, even if only one word lists the other.
const wordsBlocked = (a, b) =>
  [[a, b], [b, a]].some(([from, to]) => Array.isArray(from.conflictsWith) && from.conflictsWith.includes(to.id));

function checkUnique(values, path) {
  values.forEach((value, i) => {
    if (values.indexOf(value) !== i) fail(`${path}[${i}]`, `duplicate "${value}"`);
  });
}

function checkAlternatives(sentence, path) {
  const own = objects(sentence.tokens).map((token) => token.lao);
  const seen = new Set([own.join('|')]);
  list(sentence.alternatives, path).forEach((alternative, i) => {
    const place = `${path}[${i}]`;
    const left = [...own];
    list(alternative, place).forEach((lao, j) => {
      const at = left.indexOf(lao);
      if (at < 0) fail(`${place}[${j}]`, `"${lao}" is not an unused token of this sentence`);
      else left.splice(at, 1);
    });
    if (!Array.isArray(alternative)) return;
    const key = alternative.join('|');
    if (seen.has(key)) fail(place, `"${alternative.join(' ')}" repeats the solution or another alternative`);
    seen.add(key);
  });
}

function checkBlockedDistractors(sentence, path, lessonTokens) {
  const blocked = list(sentence.blockedDistractors, path);
  const own = objects(sentence.tokens).map((token) => token.lao);
  blocked.forEach((lao, i) => {
    if (own.includes(lao)) fail(`${path}[${i}]`, `"${lao}" is a token of this sentence`);
    else if (!lessonTokens.has(lao)) fail(`${path}[${i}]`, `"${lao}" is not a sentence token in this lesson`);
  });
  checkUnique(blocked, path);
}

function checkLesson(lesson, file) {
  const required = ['id', 'order', 'title', 'description', 'words', 'letters', 'sentences', 'grammar'];
  if (!checkKeys(lesson, 'lesson', required)) return;
  checkId(lesson.id, 'lesson');
  if (!/^lesson-\d{2}$/.test(lesson.id ?? '')) fail('lesson.id', 'must look like "lesson-01"');
  else if (/^lesson-\d{2}\.json$/.test(basename(file)) && basename(file, '.json') !== lesson.id) {
    fail('lesson.id', 'does not match the file name');
  }
  if (!Number.isInteger(lesson.order) || lesson.order < 1) fail('lesson.order', 'must be a positive integer');
  checkLocalized(lesson.title, 'title');
  checkLocalized(lesson.description, 'description');

  const words = list(lesson.words, 'words');
  words.forEach((word, i) => {
    const path = `words[${i}]`;
    if (!checkKeys(word, path, ['id', 'lao', 'romanization', 'meaning', 'register'], ['note', 'audio', 'conflictsWith'])) return;
    checkId(word.id, path);
    checkSpoken(word, path);
    checkLocalized(word.meaning, `${path}.meaning`);
    checkRegister(word.register, path);
    if ('note' in word) checkLocalized(word.note, `${path}.note`);
    if ('audio' in word && !isText(word.audio)) fail(`${path}.audio`, 'must not be empty');
  });

  const letters = list(lesson.letters, 'letters');
  letters.forEach((letter, i) => {
    const path = `letters[${i}]`;
    if (!checkKeys(letter, path, ['id', 'lao', 'kind', 'sound', 'hint', 'exampleWordId'], ['name'])) return;
    checkId(letter.id, path);
    if (!LETTER_KINDS.includes(letter.kind)) fail(`${path}.kind`, `invalid value "${letter.kind}"`);
    checkLao(letter.lao, `${path}.lao`, letter.kind !== 'consonant');
    if (letter.kind === 'vowel' && !String(letter.lao).includes(PLACEHOLDER)) fail(`${path}.lao`, 'vowel needs U+25CC');
    checkRomanization(letter.sound, `${path}.sound`);
    checkLocalized(letter.hint, `${path}.hint`);
    if ('name' in letter && checkKeys(letter.name, `${path}.name`, ['lao', 'romanization', 'meaning'])) {
      checkSpoken(letter.name, `${path}.name`);
      checkLocalized(letter.name.meaning, `${path}.name.meaning`);
    }
  });

  const sentences = list(lesson.sentences, 'sentences');
  const lessonTokens = new Set(objects(sentences).flatMap((entry) => objects(entry.tokens)).map((token) => token.lao));
  const optional = ['counterpartId', 'alternatives', 'blockedDistractors'];
  sentences.forEach((sentence, i) => {
    const path = `sentences[${i}]`;
    if (!checkKeys(sentence, path, ['id', 'tokens', 'meaning', 'register'], optional)) return;
    checkId(sentence.id, path);
    checkLocalized(sentence.meaning, `${path}.meaning`);
    checkRegister(sentence.register, path);
    list(sentence.tokens, `${path}.tokens`, 2).forEach((token, j) => {
      const tokenPath = `${path}.tokens[${j}]`;
      if (!checkKeys(token, tokenPath, ['lao', 'romanization', 'gloss'])) return;
      checkSpoken(token, tokenPath);
      checkLocalized(token.gloss, `${tokenPath}.gloss`);
    });
    if ('alternatives' in sentence) checkAlternatives(sentence, `${path}.alternatives`);
    if ('blockedDistractors' in sentence) {
      checkBlockedDistractors(sentence, `${path}.blockedDistractors`, lessonTokens);
    }
  });

  if (checkKeys(lesson.grammar, 'grammar', ['title', 'body', 'exampleSentenceIds'])) {
    checkLocalized(lesson.grammar.title, 'grammar.title');
    checkLocalized(lesson.grammar.body, 'grammar.body');
    list(lesson.grammar.exampleSentenceIds, 'grammar.exampleSentenceIds');
  }

  for (const locale of LOCALES) {
    checkDistinct(words, 'words', `${locale} meaning`, (word) => word.meaning?.[locale]);
    checkDistinct(sentences, 'sentences', `${locale} meaning`, (sentence) => sentence.meaning?.[locale]);
  }
  checkDistinct(words, 'words', 'lao', (word) => word.lao);
  checkDistinct(letters, 'letters', 'lao', (letter) => letter.lao);
  checkDistinct(letters, 'letters', 'sound', (letter) => letter.sound);
  const wordValues = (word) => [word.lao, word.romanization, ...LOCALES.map((locale) => word.meaning?.[locale])];
  checkDistractors(words, 'words', wordValues, wordsBlocked);
  checkDistractors(letters, 'letters', (letter) => [letter.lao, letter.sound]);
}

function checkReferences(lesson, words, sentences) {
  objects(lesson.words).forEach((word, i) => {
    if (!('conflictsWith' in word)) return;
    const path = `words[${i}].conflictsWith`;
    const conflicts = list(word.conflictsWith, path);
    conflicts.forEach((id, j) => {
      if (id === word.id) fail(`${path}[${j}]`, 'must not name the word itself');
      else if (!words.has(id)) fail(`${path}[${j}]`, `unknown word "${id}"`);
    });
    checkUnique(conflicts, path);
  });
  objects(lesson.letters).forEach((letter, i) => {
    const path = `letters[${i}].exampleWordId`;
    const word = words.get(letter.exampleWordId);
    if (!word) return fail(path, `unknown word "${letter.exampleWordId}"`);
    const signs = [...String(letter.lao)].filter((sign) => sign !== PLACEHOLDER);
    if (!signs.every((sign) => String(word.lao).includes(sign))) fail(path, `"${word.lao}" does not contain "${letter.lao}"`);
  });
  objects(lesson.sentences).forEach((sentence, i) => {
    if (!('counterpartId' in sentence)) return;
    const path = `sentences[${i}].counterpartId`;
    const other = sentences.get(sentence.counterpartId);
    if (!other) return fail(path, `unknown sentence "${sentence.counterpartId}"`);
    if (other.counterpartId !== sentence.id) fail(path, `"${other.id}" does not point back`);
    if ([sentence.register, other.register].sort().join() !== 'casual,polite') {
      fail(path, 'needs one polite and one casual sentence');
    }
  });
  const examples = lesson.grammar?.exampleSentenceIds;
  if (Array.isArray(examples)) {
    examples.forEach((id, i) => {
      if (!sentences.has(id)) fail(`grammar.exampleSentenceIds[${i}]`, `unknown sentence "${id}"`);
    });
  }
}

function collectFiles(target) {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target).filter((name) => name.endsWith('.json')).sort().map((name) => join(target, name));
}

const defaultTarget = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'lessons');
const targets = process.argv.length > 2 ? process.argv.slice(2) : [defaultTarget];
const lessons = [];
let fileCount = 0;
for (const target of targets) {
  where = target;
  try {
    for (const file of collectFiles(target)) {
      where = basename(file);
      fileCount += 1;
      try {
        const lesson = JSON.parse(readFileSync(file, 'utf8'));
        checkLesson(lesson, file);
        if (isObject(lesson)) lessons.push({ name: where, lesson });
      } catch (error) {
        fail('file', error.message);
      }
    }
  } catch (error) {
    fail('path', error.message);
  }
}
where = 'content';
if (fileCount === 0) fail('files', 'no lesson files found');

const byId = (key) => new Map(lessons.flatMap(({ lesson }) => objects(lesson[key])).map((entry) => [entry.id, entry]));
const allWords = byId('words');
const allSentences = byId('sentences');
const orders = new Map();
for (const { name, lesson } of lessons) {
  where = name;
  checkReferences(lesson, allWords, allSentences);
  if (orders.has(lesson.order)) fail('lesson.order', `${lesson.order} already used in ${orders.get(lesson.order)}`);
  else orders.set(lesson.order, name);
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  console.error(`${errors.length} content error(s)`);
  process.exitCode = 1;
} else {
  console.log(`Content OK: ${lessons.length} lessons, ${allWords.size} words, ${allSentences.size} sentences`);
}
