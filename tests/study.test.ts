import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, dueInDays, nextReview, weekPlan } from '../src/shared/review.js';
import { parseQuestions, buildPaper, prepareImport } from '../src/shared/questions.js';
import { localEngine } from '../src/api/localStorageEngine';
import { reviewService } from '../src/services/reviewService';

const now = new Date(2026, 11, 31, 23, 55);
const q = (id, day, stage = 0) => ({
  id, folderId: 'a', mastery: 'unmastered', reviewStage: stage,
  nextReviewDate: new Date(2026, 11, day, 0, 1).toISOString()
});

test('按本地日历跨年，逾期优先，按每日上限顺延，不提前抽题', () => {
  assert.equal(dueInDays(q('a', 32), now), 1);
  assert.equal(dueInDays({nextReviewDate:'invalid'}, now), 0);
  const plan = weekPlan([q('c',32), q('b',31,2), q('a',30), q('d',31)], 2, now);
  assert.equal(plan.length, 7);
  assert.equal(plan[1].date, '2027-01-01');
  assert.deepEqual(plan.map(d => d.questions.map(x => x.id)), [['a','d'],['b','c'],[],[],[],[],[]]);
});

test('三档反馈共用间隔，异常阶段不会生成无效日期', () => {
  assert.equal(nextReview(3,'partial',now).nextDays,5);
  assert.equal(nextReview(4,'correct',now).mastery,'mastered');
  assert.equal(nextReview(99,'correct',now).nextDays,30);
  assert.equal(dayKey(new Date(nextReview(5,'wrong',now).nextReviewDate)), '2027-01-01');
});

const sample = '模拟卷\n一、选择题\n1. 3.14 是什么？\nA. 数字\nB. 字母\n【答案】A\n二、填空题\n2、填入____\n答案：4\n三、解答题\n第3题 证明\n(1) 第一步\n(2) 第二步';
test('按题号拆分并保留选项、小题和答案', () => {
  const rows = parseQuestions(sample);
  assert.deepEqual(rows.map(x=>x.questionType), ['choice','blank','solution']);
  assert.equal(rows[0].answerMd,'A');
  assert.equal(rows[0].mdContent,'3.14 是什么？\nA. 数字\nB. 字母');
  assert.equal(rows[1].answerMd,'4');
  assert.match(rows[2].mdContent,/\(2\) 第二步/);
  assert.equal(parseQuestions('1. 计算\n3.14 + 2\n2．证明').length,2);
  assert.deepEqual(parseQuestions('  '),[]);
});

test('先校验整批，按目标文件夹去重，不采纳外部 ID', () => {
  const rows = parseQuestions(sample);
  const existing = [{folderId:'a',content:rows[0].mdContent},{folderId:'b',content:rows[1].mdContent}];
  const batch = prepareImport(existing,'a',[...rows,{...rows[1],id:'existing'}],'卷.pdf');
  assert.equal(batch.length,2);
  assert.equal(batch[0].answerMd,'4');
  assert.equal(batch[0].source,'卷.pdf');
  assert.throws(()=>prepareImport([], 'a', [...rows,{mdContent:''}]));
  assert.throws(()=>prepareImport([], 'a', Array(501).fill(rows[0])));
});

test('旧题自动判断题型，组卷优先薄弱题且缺题不重复补齐', () => {
  const bank = [
    {id:'1', content:'A.猫 B.狗', mastery:'mastered'},
    {id:'2', content:'A.是 B.否', mastery:'unmastered'},
    {id:'3', content:'x=___'},
    {id:'4', content:'证明等式'},
  ];
  const paper = buildPaper([...bank,bank[2]],{choice:1,blank:2,solution:1},'weak');
  assert.deepEqual(paper.questions.map(x=>x.id), ['2','3','4']);
  assert.equal(paper.shortages.blank,1);
  assert.equal(bank[0].questionType,undefined);
  assert.throws(()=>buildPaper(bank,{choice:-1,blank:1,solution:0},'weak'));
});

function mockStorage() {
  const data = new Map<string, string>();
  const storage = {
    full: false,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) { if (this.full) throw new Error('full'); data.set(k,v); },
    removeItem: (k: string) => data.delete(k)
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  return storage;
}

test('存储空间不足不留下半批数据，重复导入不重复写入', async () => {
  const storage = mockStorage();
  const {id} = await localEngine.createFolder({name:'数学'});
  const rows = parseQuestions(sample);
  storage.full = true;
  await assert.rejects(localEngine.importQuestions(id,rows));
  assert.equal((await localEngine.getQuestions()).length,0);
  storage.full = false;
  assert.deepEqual(await localEngine.importQuestions(id,rows),{created:3, skipped:0});
  assert.deepEqual(await localEngine.importQuestions(id,rows),{created:0, skipped:3});
  assert.equal((await localEngine.getQuestions({mastery:'due_today'})).length,0);
  await assert.rejects(localEngine.importQuestions('missing',rows));
});

test('完成一题后队列位置稳定，角标递减，撤销恢复，明天的题不挤进来', async () => {
  mockStorage();
  const bank = [await localEngine.createQuestion({folderId:'only',content:'test'})];
  const due = await localEngine.updateQuestion(bank[0].id, {nextReviewDate:new Date(0).toISOString()});
  const settings = {dailyQuota:1,folderScope:'custom' as const,selectedFolderIds:['only']};
  const plan = async () => reviewService.getDailyReviewQuestions(await localEngine.getQuestions(),settings).reviewQuestions;
  assert.equal((await plan()).length,1);
  const {updatedQuestion} = await reviewService.completeReview(due,'good');
  assert.equal((await plan())[0].id,due.id);
  assert.equal(reviewService.getRemainingDueCount(await plan()),0);
  await assert.rejects(reviewService.completeReview(due,'perfect'));
  await reviewService.revertReview(updatedQuestion);
  assert.equal(reviewService.getRemainingDueCount(await plan()),1);
  assert.equal(reviewService.getDailyReviewQuestions(bank,{...settings,dailyQuota:3}).reviewQuestions.length,0);
});

test('卷末答案按题号回填，不能把答案当新题', () => {
  const rows = parseQuestions('1. 选择题 A. 1 B. 2\n2. 求 x\n参考答案及解析\n2. x=3\n说明过程\n1. B');
  assert.deepEqual(rows.map(r => r.answerMd), ['B', 'x=3\n说明过程']);
  assert.equal(parseQuestions('填空题\n请填空').at(0).questionType,'blank');
});

test('当日复盘后的新排期也应出现在本周，且不能占用其他科目的配额', async () => {
  mockStorage();
  const item = await localEngine.createQuestion({folderId:'other',content:'test'});
  const {updatedQuestion} = await reviewService.completeReview(item, 'unfamiliar');
  const settings = {dailyQuota:1,folderScope:'all' as const,selectedFolderIds:[]};
  const all = [updatedQuestion, q('another',1)];
  all[1].nextReviewDate = new Date(0).toISOString();
  const day = reviewService.getDailyReviewQuestions(all, settings);
  assert.equal(day.hasMoreDue, true);
  assert.equal(day.forecast()[1].questions[0].id,'another');
  assert.equal(day.forecast()[2].questions[0].id,item.id);
  const custom = reviewService.getDailyReviewQuestions(all, {...settings,folderScope:'custom',selectedFolderIds:['a']});
  assert.deepEqual(custom.reviewQuestions.map(q=>q.id), ['another']);
});
