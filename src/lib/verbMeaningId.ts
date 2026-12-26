import type { RuleId, VerbEntry } from '../types/verbs.ts';

/**
 * Converts an active Indonesian verb phrase (typically meN-...) to a natural
 * di-... passive equivalent when no explicit `meaningPassive` override is given.
 */
export function toIndonesianPassive(verb: VerbEntry): string {
  if (verb.meaningPassive) {
    return verb.meaningPassive;
  }

  const raw = verb.meaning.trim();
  const [first, ...rest] = raw.split(/\s+/);
  const tail = rest.length > 0 ? ` ${rest.join(' ')}` : '';
  const lower = first.toLowerCase();

  if (lower.startsWith('di')) {
    return raw;
  }

  if (verb.transitivity === 'intransitive') {
    return `terimbas (${raw})`;
  }

  let passiveFirst = '';

  if (lower.startsWith('meny')) {
    passiveFirst = `dis${lower.slice(4)}`;
  } else if (lower.startsWith('menge')) {
    passiveFirst = `di${lower.slice(5)}`;
  } else if (lower.startsWith('meng')) {
    const after = lower.slice(4);
    if (/^[aiueo]/.test(after)) {
      passiveFirst = `di${after}`;
    } else {
      passiveFirst = `di${after}`;
    }
  } else if (lower.startsWith('mem')) {
    const after = lower.slice(3);
    if (/^[bfv]/.test(after)) {
      passiveFirst = `di${after}`;
    } else if (after.startsWith('p')) {
      passiveFirst = `di${after}`;
    } else {
      passiveFirst = `dip${after}`;
    }
  } else if (lower.startsWith('men')) {
    const after = lower.slice(3);
    if (/^[cdjz]/.test(after)) {
      passiveFirst = `di${after}`;
    } else if (after.startsWith('t')) {
      passiveFirst = `di${after}`;
    } else {
      passiveFirst = `dit${after}`;
    }
  } else if (lower.startsWith('me')) {
    passiveFirst = `di${lower.slice(2)}`;
  } else {
    passiveFirst = `di${lower}`;
  }

  return `${passiveFirst}${tail}`;
}

/**
 * Composes a natural Indonesian gloss for any valid rule chain applied to a verb.
 */
export function composeIndonesianMeaning(verb: VerbEntry, ruleIds: RuleId[]): string {
  if (ruleIds.length === 0 || (ruleIds.length === 1 && ruleIds[0] === 'dictionary')) {
    return verb.meaning;
  }

  let phrase = verb.meaning;
  let hasVoice = false;
  let isNegated = false;
  let isPast = false;
  let politeTag = false;

  for (let i = 0; i < ruleIds.length; i++) {
    const rule = ruleIds[i];

    switch (rule) {
      case 'dictionary':
        break;

      case 'masu':
        politeTag = true;
        break;

      case 'potential':
        hasVoice = true;
        phrase = `bisa ${phrase}`;
        break;

      case 'passive':
        hasVoice = true;
        phrase = toIndonesianPassive(verb);
        break;

      case 'causative':
        hasVoice = true;
        phrase = `membuat ${phrase}`;
        break;

      case 'causative_passive':
        hasVoice = true;
        phrase = `dipaksa ${phrase}`;
        break;

      case 'te_iru':
        phrase = `sedang ${phrase}`;
        break;

      case 'te_aru':
        phrase = `sudah ${toIndonesianPassive(verb)}`;
        break;

      case 'te_oku':
        phrase = `${phrase} terlebih dahulu`;
        break;

      case 'te_shimau':
        phrase = `selesai/terlanjur ${phrase}`;
        break;

      case 'te_miru':
        phrase = `mencoba ${phrase}`;
        break;

      case 'te_iku':
        phrase = `${phrase} terus ke depan`;
        break;

      case 'te_kuru':
        phrase = `${phrase} lalu datang / mulai berlangsung`;
        break;

      case 'te_hoshii':
        phrase = `ingin (orang lain) ${phrase}`;
        break;

      case 'te_ageru':
        phrase = `${phrase} untuk orang lain`;
        break;

      case 'te_morau':
        phrase = `meminta/menerima bantuan untuk ${phrase}`;
        break;

      case 'te_kureru':
        phrase = `(orang lain) ${phrase} untukku`;
        break;

      case 'tai':
        phrase = `ingin ${phrase}`;
        break;

      case 'tagaru':
        phrase = `tampak ingin ${phrase}`;
        break;

      case 'sugiru':
        phrase = `terlalu ${phrase}`;
        break;

      case 'yasui':
        phrase =
          !hasVoice && verb.transitivity !== 'intransitive'
            ? `mudah ${toIndonesianPassive(verb)}`
            : `mudah ${phrase}`;
        break;

      case 'nikui':
        phrase =
          !hasVoice && verb.transitivity !== 'intransitive'
            ? `sulit ${toIndonesianPassive(verb)}`
            : `sulit ${phrase}`;
        break;

      case 'hajimeru':
        phrase = `mulai ${phrase}`;
        break;

      case 'tsuzukeru':
        phrase = `terus ${phrase}`;
        break;

      case 'nai':
        isNegated = true;
        if (phrase.startsWith('sedang ')) {
          phrase = `tidak ${phrase}`;
        } else {
          phrase = `tidak ${phrase}`;
        }
        break;

      case 'zu':
        isNegated = true;
        phrase = `tanpa ${phrase}`;
        break;

      case 'ta':
        isPast = true;
        if (isNegated || phrase.startsWith('ingin ') || phrase.startsWith('bisa ') || phrase.startsWith('mudah ') || phrase.startsWith('sulit ') || phrase.startsWith('sedang ')) {
          phrase = `tadinya ${phrase}`;
        } else {
          phrase = `sudah ${phrase}`;
        }
        break;

      case 'te':
        if (isNegated) {
          phrase = `karena ${phrase} (lalu...)`;
        } else {
          phrase = `${phrase}, lalu...`;
        }
        break;

      case 'ba':
        phrase = `kalau ${phrase}`;
        break;

      case 'tara':
        phrase = `kalau / setelah ${phrase}`;
        break;

      case 'volitional':
        phrase = politeTag ? `mari ${phrase}` : `ayo ${phrase}`;
        break;

      case 'imperative':
        phrase = `${phrase}! (perintah)`;
        break;

      case 'prohibitive':
        phrase = `jangan ${phrase}!`;
        break;

      case 'nagara':
        phrase = `sambil ${phrase}`;
        break;

      case 'sou':
        phrase = `tampaknya ${phrase}`;
        break;

      case 'nakereba_naranai':
        phrase = `harus ${phrase}`;
        break;

      case 'hazu':
        phrase = `seharusnya ${phrase}`;
        break;

      case 'kamoshirenai':
        phrase = `mungkin ${phrase}`;
        break;

      case 'rashii':
        phrase = `katanya ${phrase}`;
        break;

      case 'keigo_sonkei':
        phrase = `${phrase} (hormat / sonkeigo)`;
        break;

      case 'keigo_kenjou':
        phrase = `${phrase} (rendah hati / kenjougo)`;
        break;
    }
  }

  if (politeTag && !isPast && !ruleIds.includes('volitional')) {
    return `${phrase} (sopan)`;
  }
  if (politeTag && isPast) {
    return `${phrase} (sopan)`;
  }

  return phrase;
}
