import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRemoteRankings, normalizeName, submitRemoteRanking } from '../src/rankings.js';

const endpoint = 'https://ranking.redaatore.net/v1/api.php';
const fresh = {
  ok: true, gameId: 'narabete-pon', mode: 'normal', stage: 0, metric: 'score',
  period: 'all', limit: 15, rankings: [],
};

test('a new board is empty, uses the selected mode, and sends no identity', async t => {
  for (const mode of ['normal', 'easy']) {
    const mock = t.mock.method(globalThis, 'fetch', async (url, opts) => {
      assert.equal(url.href, endpoint + '?gameId=narabete-pon&mode=' + mode + '&stage=0&period=all');
      assert.equal(opts.credentials, 'omit');
      assert.equal(opts.cache, 'no-store');
      assert.equal(opts.redirect, 'error');
      return Response.json({ ...fresh, mode });
    });
    assert.deepEqual(await getRemoteRankings(mode), []);
    assert.equal(mock.mock.callCount(), 1);
    mock.mock.restore();
  }
});

test('server order is preserved for ties, a mismatched mode is rejected', async t => {
  const rankings = [{ rank: 1, name: 'にわ', score: 50 }, { rank: 2, name: 'そら', score: 50 }];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...fresh, rankings }));
  assert.deepEqual(await getRemoteRankings('normal'), rankings);
  await assert.rejects(getRemoteRankings('easy'), /invalid_response/);
});

test('opt-in submission uses six fields, same request ID on retry, and honors moderation', async t => {
  const requestId = '1b52a67b-1d89-4291-a107-e99051fa2422';
  let count = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, endpoint);
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.method, 'POST');
    assert.equal(opts.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(opts.body), {
      gameId: 'narabete-pon', mode: 'easy', stage: 0, score: 0, name: 'A ほし', requestId,
    });
    if (!count++) throw new Error('network');
    return Response.json({ ok: true, status: 'pending', replayed: true });
  });
  const send = () => submitRemoteRanking('easy', ' Ａ　ほし ', 0, requestId);
  await assert.rejects(send(), /network/);
  assert.deepEqual(await send(), { ok: true, status: 'pending', replayed: true });
});

test('invalid values never reach the network', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => assert.fail());
  await assert.rejects(getRemoteRankings('other'), /invalid_mode/);
  for (const points of [3, -5, 100000000, '5', NaN]) {
    await assert.rejects(submitRemoteRanking('normal', 'あお', points, 'x'), /invalid_score/);
  }
  for (const name of ['', '　', '<script>', '1234567890123', '☆彡']) {
    assert.throws(() => normalizeName(name), /invalid_name/);
  }
  assert.equal(mock.mock.callCount(), 0);
});

test('an explicit rejection is surfaced so the player can correct the name', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ok: false, error: 'invalid_name' }, { status: 422 }));
  await assert.rejects(submitRemoteRanking('normal', 'あお', 120), { message: 'invalid_name', status: 422 });
});
