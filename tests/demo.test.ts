import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaper } from '../src/shared/questions.js';
import { weekPlan } from '../src/shared/review.js';

test('演示模式不读写个人题库，默认组卷、七天计划、刷新重置均可用', async () => {
  // This test file runs in its own node:test worker. Fail on any use of real storage.
  Object.defineProperty(globalThis, 'window', { value: { location: { search: '?demo=1' } }, configurable: true });
  let accesses = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    get() { accesses++; throw new Error('Unexpected localStorage access'); }, configurable: true,
  });
  const { appStorage } = await import('../src/services/appStorage');
  const { loadDemo, createDemoBank } = await import('../src/services/demoData');
  const { localEngine } = await import('../src/api/localStorageEngine');
  const { settingsService } = await import('../src/services/settingsService');
  const { checkinService } = await import('../src/services/checkinService');
  const { reviewService } = await import('../src/services/reviewService');

  loadDemo();
  const questions = await localEngine.getQuestions();
  const folders = await localEngine.getFolders();
  assert.equal(questions.length, 16);
  assert.ok(questions.every(q => folders.some(f => f.id === q.folderId) && q.answerMd));
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  const paper = buildPaper(questions, { choice: 5, blank: 3, solution: 2 });
  assert.equal(paper.questions.length, 10);
  assert.deepEqual(paper.shortages, { choice: 0, blank: 0, solution: 0 });
  const now = new Date(2026, 11, 31, 23, 55);
  const plan = weekPlan(createDemoBank(now).questions, 5, now);
  assert.deepEqual(plan.map(day => day.questions.length), [5, 3, 2, 2, 1, 2, 1]);
  assert.equal(checkinService.getCheckinData().currentStreak, 5);
  checkinService.checkInToday();
  settingsService.saveThemeColor('emerald');
  assert.equal(settingsService.getThemeColor(), 'emerald');
  assert.equal(reviewService.getTodayCompletedCount(), 0);
  await localEngine.deleteQuestion(questions[0].id);
  assert.equal(JSON.parse(appStorage.getItem('zhiwei_questions_clean_v2')!).length, 15);
  assert.equal(createDemoBank().questions.length, 16);
  assert.equal(accesses, 0);
});
