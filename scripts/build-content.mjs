import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const levelsDir = join(root, 'content', 'levels');
const outFile = join(root, 'src', 'content', 'content.json');

const GAMES = ['picture-match', 'word-match', 'hear-and-tap', 'build-sentence', 'sentence-pick', 'balloon-hangman', 'unscramble', 'feed', 'memory', 'type-word', 'parrot', 'potion', 'detective', 'stones', 'planner'];
const POS = ['noun', 'adj', 'verb'];
const TAGS = ['animate', 'person', 'day', 'place', 'time', 'food'];
const PREPS = ['in', 'on'];
const POS_MSG = "must be 'noun', 'adj' or 'verb'";

function fail(file, field, msg) {
  throw new Error(`${file}: ${field} ${msg}`);
}
const isStr = (v) => typeof v === 'string' && v.length > 0;

function validateWord(file, w, i, level) {
  const f = `words[${i}]`;
  for (const k of ['id', 'en', 'he', 'image']) if (!isStr(w[k])) fail(file, `${f}.${k}`, 'must be a non-empty string');
  if (!POS.includes(w.pos)) fail(file, `${f}.pos`, POS_MSG);
  if (w.level !== level) fail(file, `${f}.level`, `must equal level ${level}`);
  if (!/^(emoji:[0-9a-f]{4,5}(-[0-9a-f]{4,5}){0,4}|swatch:#[0-9a-f]{6}|cal:[1-7])$/.test(w.image)) fail(file, `${f}.image`, 'has invalid format');
  if (w.gender !== undefined && !['m', 'f'].includes(w.gender)) fail(file, `${f}.gender`, "must be 'm' or 'f'");
  for (const k of ['heF', 'hePlural', 'plural', 'enS', 'enIng', 'enEd', 'heInf', 'hePast', 'hePastF']) if (w[k] !== undefined && !isStr(w[k])) fail(file, `${f}.${k}`, 'must be a non-empty string');
  if (w.countable !== undefined && typeof w.countable !== 'boolean') fail(file, `${f}.countable`, 'must be boolean');
  if (w.likesSingular !== undefined && typeof w.likesSingular !== 'boolean') fail(file, `${f}.likesSingular`, 'must be boolean');
  if (w.likesSingular !== undefined && w.pos !== 'noun') fail(file, `${f}.likesSingular`, 'is for nouns only');
  if (w.prep !== undefined) {
    if (!PREPS.includes(w.prep)) fail(file, `${f}.prep`, `must be one of ${PREPS.join('/')}`);
    if (w.pos !== 'noun') fail(file, `${f}.prep`, 'is for nouns only');
  }
  if (w.tags !== undefined) {
    if (!Array.isArray(w.tags) || !w.tags.every((t) => TAGS.includes(t))) fail(file, `${f}.tags`, `must be an array of ${TAGS.join('/')}`);
    if (w.pos !== 'noun') fail(file, `${f}.tags`, 'is for nouns only');
  }
  if (w.pos === 'verb') {
    for (const k of ['enS', 'enIng', 'heF', 'heInf']) if (!isStr(w[k])) fail(file, `${f}.${k}`, 'is required for verbs');
    if (w.enEd !== undefined && !(isStr(w.hePast) && isStr(w.hePastF))) fail(file, `${f}.enEd`, 'requires hePast and hePastF');
    if (w.subjectTag !== undefined && !TAGS.includes(w.subjectTag)) fail(file, `${f}.subjectTag`, `must be one of ${TAGS.join('/')}`);
  } else {
    for (const k of ['enS', 'enIng', 'enEd', 'heInf', 'hePast', 'hePastF', 'subjectTag']) if (w[k] !== undefined) fail(file, `${f}.${k}`, 'is for verbs only');
  }
  if ((w.hePast === undefined) !== (w.hePastF === undefined) || (w.hePast !== undefined && w.enEd === undefined))
    fail(file, `${f}.hePast`, 'hePast and hePastF go together with enEd');
}

function validatePattern(file, p, i, level) {
  const f = `patterns[${i}]`;
  for (const k of ['id', 'name', 'heExplain']) if (!isStr(p[k])) fail(file, `${f}.${k}`, 'must be a non-empty string');
  if (typeof p.level !== 'number') fail(file, `${f}.level`, 'must be a number');
  if (!Array.isArray(p.templates) || p.templates.length === 0) fail(file, `${f}.templates`, 'must be a non-empty array');
  p.templates.forEach((t, j) => {
    const g = `${f}.templates[${j}]`;
    if (!Array.isArray(t.en) || !t.en.every(isStr)) fail(file, `${g}.en`, 'must be an array of strings');
    if (!isStr(t.he)) fail(file, `${g}.he`, 'must be a non-empty string');
    if (typeof t.slots !== 'object' || t.slots === null) fail(file, `${g}.slots`, 'must be an object');
    // The verb needs a subject: a SUBJ slot, or the speaker "I" ("On Monday I swim").
    if ('VERB' in t.slots && !('SUBJ' in t.slots) && !t.en.includes('I'))
      fail(file, `${g}.slots`, 'with a VERB slot must also have a SUBJ slot or a literal "I"');
    for (const [name, s] of Object.entries(t.slots)) {
      if (!POS.includes(s.pos)) fail(file, `${g}.slots.${name}.pos`, POS_MSG);
      if (s.countable !== undefined && typeof s.countable !== 'boolean') fail(file, `${g}.slots.${name}.countable`, 'must be boolean');
      for (const k of ['tag', 'excludeTag']) if (s[k] !== undefined && !TAGS.includes(s[k])) fail(file, `${g}.slots.${name}.${k}`, `must be one of ${TAGS.join('/')}`);
      if (s.requires !== undefined && s.requires !== 'enEd') fail(file, `${g}.slots.${name}.requires`, "must be 'enEd'");
      if (s.excludeIds !== undefined && !(Array.isArray(s.excludeIds) && s.excludeIds.every(isStr)))
        fail(file, `${g}.slots.${name}.excludeIds`, 'must be an array of word ids');
    }
  });
}

export function validateLevel(file, l) {
  if (typeof l.level !== 'number') fail(file, 'level', 'must be a number');
  if (!isStr(l.name)) fail(file, 'name', 'must be a non-empty string');
  if (!Array.isArray(l.games) || !l.games.every((g) => GAMES.includes(g))) fail(file, 'games', 'must be an array of known game ids');
  if (l.mixWith !== undefined) {
    if (!Array.isArray(l.mixWith) || !l.mixWith.every((n) => Number.isInteger(n) && n !== l.level)) fail(file, 'mixWith', 'must be an array of other level numbers');
  }
  if (!Array.isArray(l.words)) fail(file, 'words', 'must be an array');
  if (!Array.isArray(l.patterns)) fail(file, 'patterns', 'must be an array');
  l.words.forEach((w, i) => validateWord(file, w, i, l.level));
  l.patterns.forEach((p, i) => validatePattern(file, p, i, l.level));
}

/** The words that may fill a slot (same rules as sentences.ts `fitsSlot`). */
function fits(w, s) {
  if (w.pos !== s.pos) return false;
  if (s.countable === true && w.countable === false) return false;
  if (s.tag !== undefined && !w.tags?.includes(s.tag)) return false;
  if (s.excludeTag !== undefined && w.tags?.includes(s.excludeTag)) return false;
  if (s.requires === 'enEd' && !w.enEd) return false;
  if (s.excludeIds?.includes(w.id)) return false;
  return true;
}

/** `{X.prep}` needs every word that can fill slot X (at levels <= the pattern's) to carry `prep`. */
export function validatePreps(levels) {
  const words = levels.flatMap((l) => l.words);
  for (const l of levels)
    for (const p of l.patterns)
      p.templates.forEach((t, j) => {
        for (const tok of t.en) {
          const m = /^\{(\w+)\.prep\}$/.exec(tok);
          if (!m) continue;
          const slot = t.slots[m[1]];
          const where = `patterns[${p.id}].templates[${j}].en`;
          if (!slot) fail(`level ${l.level}`, where, `uses {${m[1]}.prep} without a ${m[1]} slot`);
          for (const w of words)
            if (w.level <= p.level && fits(w, slot) && w.prep === undefined)
              fail(`level ${l.level}`, where, `uses {${m[1]}.prep} but "${w.id}" has no prep`);
        }
      });
}

function main() {
  const files = readdirSync(levelsDir).filter((f) => f.endsWith('.json')).sort();
  const levels = files.map((file) => {
    const level = JSON.parse(readFileSync(join(levelsDir, file), 'utf8'));
    validateLevel(file, level);
    return level;
  });
  validatePreps(levels);

  const version = parseInt(createHash('sha1').update(JSON.stringify(levels)).digest('hex').slice(0, 8), 16);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ version, levels }, null, 2) + '\n');
  console.log(`content: ${levels.length} levels, version ${version}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
