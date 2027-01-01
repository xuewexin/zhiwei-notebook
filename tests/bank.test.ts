import test from 'node:test';
import assert from 'node:assert/strict';
import { selectQuestions, collectDescendantFolderIds } from '../src/services/questionBank';
import { buildPaper, findImportDuplicates, prepareImport } from '../src/shared/questions.js';
import { createDemoBank } from '../src/services/demoData';

const now = new Date(2027, 0, 1, 13, 30);
const { folders, questions } = createDemoBank(now);

test('按题型筛选与组卷对旧题的推断一致，筛选不改变题库顺序', () => {
  const bank = questions.map(q => ({...q, questionType: undefined}));
  const order = bank.map(q => q.id);
  const selected = selectQuestions(bank, folders, { type: 'choice', sort: 'difficulty' });
  const paper = buildPaper(bank, { choice: 100, blank: 0, solution: 0 });
  assert.ok(selected.length > 0);
  assert.equal(paper.available.choice, selected.length);
  assert.deepEqual(new Set(selected.map(q => q.id)), new Set(paper.questions.map(q => q.id)));
  assert.ok(selected.every((q, i) => !i || selected[i - 1].difficulty >= q.difficulty));
  assert.deepEqual(bank.map(q => q.id), order);
});

test('搜索可跨来源、标签和错因组合关键词，范围限定到指定科目及其子目录', () => {
  const nested = folders.map(f => f.id === 'english' ? {...f, parentId:'math'} : f);
  const match = selectQuestions(questions, nested, {folderId:'math', search:'期中   LIBRARY 地点状语', type:'blank'});
  assert.equal(match.length, 1);
  assert.equal(match[0].folderId, 'english');
  assert.equal(selectQuestions(questions, folders, {folderId:'math', search:'library'}).length, 0);
  const cyclic = nested.map(f => f.id === 'math' ? {...f, parentId:'english'} : f);
  assert.deepEqual(collectDescendantFolderIds(['math'], cyclic),new Set(['math','english']));
});

test('到期优先跨年排序且不遗漏未到期题，掌握度条件独立生效', () => {
  const due = selectQuestions(questions, folders, { sort:'due' }, now);
  assert.equal(due.length, questions.length);
  assert.equal(due[0].id, 'sample-0');
  assert.equal(due.at(-1)?.id, 'sample-15');
  const weak = selectQuestions(questions, folders, { mastery:'unmastered', type:'blank' });
  assert.deepEqual(new Set(weak.map(q => q.id)),new Set(['sample-2','sample-4']));
});

test('导入前标记和提交去重一致，换目录或取消勾选第一条后重新计算', () => {
  const rows = ['同 一题','同   一题','新增','新增'].map(mdContent => ({mdContent,questionType:'blank',answerMd:''}));
  const saved = [{folderId:'math',content:' 同 一题 '}];
  assert.deepEqual(findImportDuplicates(saved,'math',rows),['saved','saved',null,'batch']);
  assert.deepEqual(findImportDuplicates(saved,'english',rows),[null,'batch',null,'batch']);
  assert.deepEqual(findImportDuplicates(saved,'english',rows.slice(1)),[null,null,'batch']);
  assert.deepEqual(prepareImport(saved,'math',rows).map(q=>q.mdContent),['新增']);
  assert.equal(prepareImport(saved,'english',rows).length,2);
  assert.throws(()=>prepareImport(saved,'math',[...rows,null]), /题干/);
});
