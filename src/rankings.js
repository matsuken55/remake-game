export const RANKING_API_URL = 'https://ranking.redaatore.net/v1/api.php';
export const RANKING_MODES = new Set(['normal', 'easy']);

function board(mode) {
  if (!RANKING_MODES.has(mode)) throw new Error('invalid_mode');
  return { gameId: 'narabete-pon', mode, stage: 0 };
}

export function normalizeName(value) {
  const name = String(value).replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 65248))
    .replace(/　/g, ' ').trim();
  if (!/^[\p{L}\p{N}ー][\p{L}\p{M}\p{N} ー・_.!?☆★-]{0,11}$/u.test(name)) throw new Error('invalid_name');
  return name;
}

export function getLocalRankings(storage, key) {
  try {
    const rankings = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(rankings) ? rankings : [];
  } catch {
    return [];
  }
}

export function saveLocalRanking(storage, key, rankings) {
  storage.setItem(key, JSON.stringify(rankings));
  return rankings;
}

function validScore(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 99999995 && value % 5 === 0;
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      ...options, signal: controller.signal, cache: 'no-store', credentials: 'omit',
      referrerPolicy: 'no-referrer', redirect: 'error',
    });
    const data = await response.json();
    if (!response.ok || data?.ok !== true) {
      throw Object.assign(new Error(data?.error || 'invalid_response'), { status: response.status });
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function getRemoteRankings(mode) {
  const selection = board(mode);
  const url = new URL(RANKING_API_URL);
  url.search = new URLSearchParams({ ...selection, period: 'all' });
  const data = await request(url);
  const rows = data.rankings;
  if (data.gameId !== selection.gameId || data.mode !== mode || data.stage !== 0 ||
      data.metric !== 'score' || data.period !== 'all' || data.limit !== 15 ||
      !Array.isArray(rows) || rows.length > 15 ||
      !rows.every((r, i) => r?.rank === i + 1 && typeof r.name === 'string' && validScore(r.score))) {
    throw new Error('invalid_response');
  }
  return rows;
}

export async function submitRemoteRanking(mode, name, score, requestId = crypto.randomUUID()) {
  if (!validScore(score)) throw new Error('invalid_score');
  const data = await request(RANKING_API_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...board(mode), name: normalizeName(name), score, requestId }),
  });
  if (!['published', 'pending'].includes(data.status) || typeof data.replayed !== 'boolean') {
    throw new Error('invalid_response');
  }
  return data;
}
