import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('独立服务的导入、查重、组卷、练习与周计划', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'zhiwei-api-'));
  process.env.ZHIWEI_DATA_DIR = dir;
  t.after(() => {
    delete process.env.ZHIWEI_DATA_DIR;
    rmSync(dir, { recursive: true, force: true });
  });
  const { app } = await import('../server/index.js');
  const { initStorage, DATA_DIR } = await import('../server/storageService.js');
  assert.equal(DATA_DIR, dir);
  initStorage();
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function request(path, body?, expected = 200) {
    const res = await fetch(base + path, body && {
      method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' }
    });
    assert.equal(res.status, expected);
    return res.json();
  }
  const folderId = (await request('/folders', { name: '数学' })).id;
  const rows = [{ questionType: 'blank', mdContent: '1+1=___', answerMd: '2', id: 'foreign' }];
  await request('/questions/import', { folderId, rows: [...rows, {}] }, 400);
  assert.deepEqual(await request('/questions'), []);
  assert.deepEqual(await request('/questions/import', { folderId, rows }), {created:1, skipped:0});
  assert.deepEqual(await request('/questions/import', { folderId, rows }), {created:0, skipped:1});
  const counts = {choice:1, blank:1, solution:0};
  const paper = await request('/papers', {folderId, counts, mode:'random'});
  assert.equal(paper.shortages.choice, 1);
  const [q] = paper.questions;
  assert.notEqual(q.id, 'foreign');
  assert.equal(q.answerMd, '2');
  assert.deepEqual(await request('/questions?mastery=due_today'), []);
  const week = await request('/reviews/week?quota=1');
  assert.equal(week[1].questions[0].id, q.id);
  await request('/reviews/week?quota=0', undefined, 400);
  const updated = await request('/questions/' + q.id + '/attempts', { result:'correct' });
  assert.equal(updated.question.reviewStage, 1);
  assert.equal((await request('/reviews/week'))[2].questions[0].id, q.id);
});
