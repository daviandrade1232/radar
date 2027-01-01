export const SHORT_MAX_SECONDS = 180;
export const DATASET_WINDOW_DAYS = 30;
export const MIN_OUTLIER = 2;
export const MAX_FEED_VIDEOS = 1000;
export const BASELINE_MAX_UPLOADS = 15;
export const BASELINE_MIN_VIDEOS = 2;
export const BASELINE_MIN_AGE_HOURS = 48;
export const MIN_CHANNEL_SUBS = 5000;
// Teto de inscritos: o painel caça canais pequenos; estúdios e canais gigantes ficam de fora.
export const MAX_CHANNEL_SUBS = 100000;
export const MIN_VIDEO_VIEWS = 10000;

// Países de língua inglesa aceitos quando o canal declara o país.
// Canal sem país declarado passa (a filtragem fica com idioma/título).
export const ENGLISH_COUNTRIES = new Set([
  'US', 'GB', 'CA', 'AU', 'NZ', 'IE', 'ZA', 'SG', 'PH', 'NG', 'KE', 'GH',
]);

// Palavras que, sozinhas no título/canal, indicam conteúdo em hindi/urdu ou
// outras línguas sul-asiáticas romanizadas (Hinglish, Tanglish, Tenglish etc.).
const HINGLISH_MARKERS = new Set([
  'hai', 'hain', 'nahi', 'nahin', 'kya', 'kyun', 'kyon', 'kaise', 'kab', 'kahan', 'wala', 'wali', 'wale',
  'walon', 'gayab', 'pahunche', 'kholna', 'kholo', 'khologe', 'sarkari', 'yojana', 'rupaye', 'paise', 'bharat',
  'desi', 'chahiye', 'hoga', 'hogi', 'honge', 'karna', 'karne', 'karta', 'karti', 'karte', 'raha', 'rahi', 'rahe',
  'tha', 'thi', 'mein', 'bhi', 'aur', 'yeh', 'woh', 'kuch', 'bahut', 'bohot', 'jab', 'tab', 'abhi', 'phir', 'gayi',
  'gaya', 'gaye', 'banaya', 'banai', 'banta', 'banti', 'duniya', 'zindagi', 'kahani', 'kahaniyan', 'raaz',
  'rahasya', 'sabse', 'sabko', 'kaun', 'kitna', 'itna', 'aisa', 'jaise', 'warna', 'liye', 'saath', 'bina', 'andar',
  'bahar', 'aaj', 'kal', 'saal', 'raat', 'ghar', 'paisa', 'kaam', 'naam', 'logon', 'aadmi', 'bacche', 'bachche',
  'gaon', 'sheher', 'shahar', 'jhooth', 'dost', 'dushman', 'khoon', 'maut', 'zinda', 'bhoot', 'pret', 'mandir',
  'masjid', 'bhagwan', 'khuda', 'jaadu', 'tantrik', 'shraap', 'shaap', 'hindi', 'krodh', 'loot', 'chori', 'dhoka',
  'ka', 'ki', 'ke', 'ko', 'ye', 'wo', 'ek', 'bhale', 'samne', 'peeche', 'kiska', 'kisne', 'kaati', 'jaata', 'dekhein',
  'larka', 'ladke', 'chaaron', 'patang', 'pehelwan', 'patle', 'rassa', 'kashi', 'sachi', 'sach',
  // romanizações de tâmil/telugu/malaiala que aparecem em Shorts da Índia
  'yedi', 'irundhu', 'varaikkum', 'eppadi', 'aagudhu', 'epdi', 'ippo', 'ippudu', 'unnaru', 'unnadu', 'cheppadu',
  'bagundi', 'chala', 'koncham', 'kooda', 'venum', 'kadhai', 'katha', 'bhaiya', 'bhai',
  'oka', 'tayaru', 'chesthe', 'chesadu', 'unnadi', 'kavali', 'vachindi', 'bana',
]);

// Palavras de espanhol/português/italiano/francês/alemão que aparecem em títulos
// escritos em latim. Só descarta com 2+ marcadores distintos (evita falso positivo).
const NON_ENGLISH_LATIN_MARKERS = new Set([
  // espanhol
  'que', 'los', 'las', 'del', 'por', 'para', 'con', 'una', 'uno', 'es', 'son', 'como', 'mas', 'pero', 'sus', 'su',
  'muy', 'sin', 'sobre', 'tambien', 'también', 'cuando', 'donde', 'quien', 'hay', 'esto', 'esta', 'este', 'eso',
  'ese', 'esa', 'tiene', 'puede', 'hace', 'todo', 'todos', 'nada', 'nadie', 'siempre', 'nunca', 'porque', 'hasta',
  'desde', 'entre', 'contra', 'durante', 'segun', 'según', 'ademas', 'además', 'aunque', 'mientras', 'entonces',
  'asi', 'así', 'aqui', 'aquí', 'alli', 'allí', 'ahora', 'despues', 'después', 'antes', 'mejor', 'peor', 'grande',
  'nuevo', 'nueva', 'primera', 'primer', 'ultimo', 'último', 'última', 'tengo', 'quiero', 'sobrevivir', 'museo',
  'caso', 'sociedad', 'pesadillas', 'cambio', 'relación', 'relacion', 'consiguió', 'consiguio', 'tuvo', 'sostener',
  'pidió', 'pidio', 'amigo', 'segundo', 'historias', 'animadas', 'burlo', 'burlarme', 'falsa', 'abismo', 'cósmico',
  'cosmico', 'mundo', 'historia', 'ciencia', 'ciencias', 'documental', 'documentales', 'misterio', 'misterios',
  'noche', 'estrellas', 'universo', 'planeta', 'espacio', 'miedo', 'oscuro', 'oscura', 'secreto', 'secretos',
  'secreta', 'leyenda', 'leyendas', 'muerte', 'fuego', 'tierra',
  // português
  'nao', 'não', 'uma', 'dois', 'duas', 'mais', 'dos', 'das', 'ao', 'aos', 'sao', 'são', 'sou', 'está', 'estao',
  'estão', 'ser', 'ter', 'foi', 'tem', 'têm', 'pelo', 'pela', 'pelos', 'pelas', 'esse', 'essa', 'isso', 'isto',
  'aquele', 'aquela', 'ele', 'ela', 'eles', 'elas', 'voce', 'você', 'vocês', 'nós', 'eu', 'tudo', 'sempre',
  'quando', 'onde', 'quem', 'então', 'entao', 'tambem', 'também', 'só', 'ja', 'já', 'muito', 'muita', 'muitos',
  'muitas', 'melhor', 'pior', 'novo', 'nova', 'depois', 'agora', 'aqui', 'assim', 'ate', 'até', 'sem', 'minha',
  'meu', 'nossa', 'nosso', 'mão', 'mao', 'cidade', 'gigante', 'falta', 'dedo', 'fechar', 'mistério', 'mistérios',
  'história', 'ciência', 'noite', 'estrelas', 'espaço', 'medo', 'escuro', 'escura', 'segredo', 'segredos', 'lenda',
  'lendas', 'documentário', 'documentários',
  // italiano
  'che', 'chi', 'della', 'delle', 'dei', 'degli', 'sono', 'anche', 'molto', 'questo', 'questa', 'quello', 'quella',
  'perché', 'perche', 'dove', 'vedi', 'guarda', 'piedi',
  // francês
  'les', 'des', 'une', 'est', 'sont', 'dans', 'avec', 'pour', 'pas', 'plus', 'mais', 'qui', 'sur', 'ce', 'cette',
  'ces', 'rencontré', 'rencontre', 'chefs', 'puissantes', 'organisations', 'criminelles', 'monde',
  // alemão
  'der', 'die', 'das', 'und', 'ist', 'nicht', 'ein', 'eine', 'mit', 'von', 'zu', 'den', 'dem', 'sich', 'auf',
  'für', 'fur', 'auch', 'wie', 'aber', 'oder', 'wenn', 'noch', 'nur', 'schon', 'sehr', 'wird', 'sind', 'hat',
  'haben', 'kann', 'muss', 'über', 'uber', 'bevor', 'nach', 'bei', 'aus', 'durch', 'gegen', 'ohne', 'um', 'wilde',
  'geschichte', 'suche', 'leben', 'wirklichkeit', 'tür', 'abschließt', 'flüstert', 'verkäuferin', 'engel', 'armen',
  'größte', 'betrug', 'weltrekord',
]);

// Palavras inglesas (ou abreviações comuns em inglês) que coincidem com os marcadores acima.
const ENGLISH_LOOKALIKES = new Set([
  'no', 'me', 'son', 'come', 'era', 'hat', 'die', 'den', 'plus', 'sin', 'dos', 'um', 'con', 'sus', 'real', 'prof', 'star',
]);

const MS_PER_DAY = 86400000;
const MS_PER_HOUR = 3600000;
const ISO_DURATION_RE = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

export function parseISODuration(iso) {
  if (typeof iso !== 'string') return 0;
  const match = ISO_DURATION_RE.exec(iso);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Math.floor(Number(match[4] ?? 0));
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function isShortDuration(seconds) {
  return seconds <= SHORT_MAX_SECONDS;
}

export function ageInDays(publishedAtISO, nowMs) {
  return (nowMs - Date.parse(publishedAtISO)) / MS_PER_DAY;
}

export function viewsPerDay(views, publishedAtISO, nowMs) {
  return Math.round(views / Math.max(1, ageInDays(publishedAtISO, nowMs)));
}

export function outlierScore(views, baseline) {
  if (baseline == null || baseline <= 0) return null;
  return Math.round((views / baseline) * 100) / 100;
}

function tokensOf(text) {
  return String(text ?? '').toLowerCase().match(/\p{Letter}+/gu) ?? [];
}

export function hasNonLatinLetters(text) {
  return [...String(text ?? '')].some(
    (ch) => /\p{Letter}/u.test(ch) && !/\p{Script=Latin}/u.test(ch),
  );
}

export function isLikelyHinglish(text) {
  return tokensOf(text).some((word) => HINGLISH_MARKERS.has(word));
}

export function isLikelyNonEnglishLatin(text) {
  const hits = new Set(
    tokensOf(text).filter((word) => NON_ENGLISH_LATIN_MARKERS.has(word) && !ENGLISH_LOOKALIKES.has(word)),
  );
  return hits.size >= 2;
}

export function isNonEnglishLanguage(code) {
  if (code == null || code === '') return false;
  return !/^en(?:[-_]|$)/i.test(String(code).trim());
}

export function isBlockedTitle(text, blockedTerms = []) {
  const haystack = String(text ?? '').toLowerCase();
  return (blockedTerms ?? []).some((term) => {
    const needle = String(term ?? '').trim().toLowerCase();
    return needle !== '' && haystack.includes(needle);
  });
}

// Motivo para descartar um vídeo por idioma/região/termo proibido (null = passa).
export function contentRejectReason(base, blockedTerms = []) {
  if (hasNonLatinLetters(base?.title) || hasNonLatinLetters(base?.channelTitle)) return 'script';
  if (isBlockedTitle(base?.title, blockedTerms) || isBlockedTitle(base?.channelTitle, blockedTerms)) return 'blocked';
  if (isNonEnglishLanguage(base?.defaultAudioLanguage) || isNonEnglishLanguage(base?.defaultLanguage)) return 'language';
  if (isLikelyHinglish(base?.title) || isLikelyHinglish(base?.channelTitle)) return 'hinglish';
  if (isLikelyNonEnglishLatin(base?.title) || isLikelyNonEnglishLatin(base?.channelTitle)) return 'otherLanguage';
  return null;
}

// País declarado pelo canal fora do mercado de língua inglesa (null/ausente = passa).
export function countryRejectReason(country) {
  if (country == null || country === '') return null;
  return ENGLISH_COUNTRIES.has(String(country).toUpperCase()) ? null : 'country';
}

// Faixa de audiência: canal com inscritos públicos entre MIN_CHANNEL_SUBS e MAX_CHANNEL_SUBS
// e vídeo ≥ MIN_VIDEO_VIEWS. Canais gigantes ('bigSubs') ficam de fora para o viral aparecer.
export function audienceRejectReason({ channelSubs, views }) {
  if (!(Number.isFinite(channelSubs) && channelSubs >= MIN_CHANNEL_SUBS)) return 'subs';
  if (channelSubs > MAX_CHANNEL_SUBS) return 'bigSubs';
  if (!(Number.isFinite(views) && views >= MIN_VIDEO_VIEWS)) return 'views';
  return null;
}

export function meetsAudienceFloor(video) {
  return audienceRejectReason(video) == null;
}

export function computeBaseline(uploads, candidate, nowMs) {
  const eligible = uploads
    .filter((u) => u.id !== candidate.id)
    .filter((u) => isShortDuration(u.durationSeconds) === candidate.isShort)
    .filter((u) => nowMs - Date.parse(u.publishedAt) >= BASELINE_MIN_AGE_HOURS * MS_PER_HOUR)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, BASELINE_MAX_UPLOADS);
  if (eligible.length < BASELINE_MIN_VIDEOS) return null;
  return median(eligible.map((u) => u.views));
}

export function selectFeed(videos, nowMs) {
  const eligible = videos.filter(
    (v) =>
      ageInDays(v.publishedAt, nowMs) <= DATASET_WINDOW_DAYS &&
      v.outlier != null &&
      v.outlier >= MIN_OUTLIER &&
      meetsAudienceFloor(v),
  );

  const byId = new Map();
  for (const v of eligible) {
    const existing = byId.get(v.id);
    if (!existing) {
      byId.set(v.id, v);
      continue;
    }
    const niches = [...(existing.niches ?? [])];
    for (const niche of v.niches ?? []) {
      if (!niches.includes(niche)) niches.push(niche);
    }
    byId.set(v.id, { ...existing, niches });
  }

  return [...byId.values()]
    .sort((a, b) => b.outlier - a.outlier || b.vpd - a.vpd || b.views - a.views)
    .slice(0, MAX_FEED_VIDEOS);
}

export function serializeData(data) {
  return (
    'window.RADAR_DATA = {"meta":' +
    JSON.stringify(data.meta) +
    ',"niches":' +
    JSON.stringify(data.niches) +
    ',"videos":' +
    (data.videos.length
      ? '[\n' + data.videos.map((v) => JSON.stringify(v)).join(',\n') + '\n]'
      : '[]') +
    '};\n'
  );
}
