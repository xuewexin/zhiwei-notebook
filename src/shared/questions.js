import { addDays, byWeakness } from './review.js';

const types = ['choice', 'blank', 'solution'];
const heading = /^(?:[一二三四五六七八九十]+[、.．]\s*)?(?:单项|多项|单|多)?(选择题|填空题|解答题|计算题|证明题|大题)(?:\s*[（(].*)?[：:]?$/;
const number = /^(?:第\s*(\d{1,4})\s*题[.．、:：]?|(\d{1,4})\s*(?:[、．:：)]|\.(?!\d)))\s*/;
const answer = /(?:【(?:参考)?答案】\s*[:：]?|(?:参考)?答案\s*[:：]|【解析】|解析\s*[:：])/;
const labels = { '选择题': 'choice', '填空题': 'blank' };

export function inferType(text) {
  if (/选择题|[AＡ][、.．:：)）][\s\S]*?[BＢ][、.．:：)）]/.test(text)) return 'choice';
  if (/填空题|_{2,}|＿{2,}|[（(]\s*[）)]/.test(text)) return 'blank';
  return 'solution';
}

export function parseQuestions(text) {
  if (typeof text !== 'string' || text.length > 1_000_000) throw new Error('请分批导入，每次不超过 100 万字。');
  const rows = [];
  const byNumber = new Map();
  let section, questionNumber;
  let inAnswers = false;
  let lines = [];
  function finish() {
    const body = lines.join('\n').trim();
    lines = [];
    if (!body) return;
    if (inAnswers) {
      const row = byNumber.get(questionNumber);
      if (row && !row.answerMd) row.answerMd = body;
      return;
    }
    const match = answer.exec(body);
    const mdContent = body.slice(0, match?.index).trim();
    const answerMd = match ? body.slice(match.index + match[0].length).trim() : '';
    if (!mdContent) return;
    const row = { mdContent, answerMd, questionType: section || inferType(mdContent) };
    if (rows.length >= 500) throw new Error('一次最多解析 500 题，请分批导入。');
    rows.push(row);
    // Repeated numbering across sections is ambiguous. Never guess the answer.
    if (questionNumber) byNumber.set(questionNumber, byNumber.has(questionNumber) ? null : row);
  }
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim();
    const title = heading.exec(line);
    const marker = number.exec(line);
    const keyHeading = /^(?:参考)?答案(?:与解析|及解析)?[:：]?$/.test(line)
      && !/^答案[:：]$/.test(line);
    if (title || marker || keyHeading) {
      if (questionNumber || keyHeading) finish();
      else lines = []; // Ignore cover text and section instructions before a question.
      questionNumber = undefined;
      if (keyHeading) {
        inAnswers = true;
      } else if (title) {
        section = labels[title[1]] || 'solution';
      } else {
        questionNumber = marker[1] || marker[2];
        lines.push(line.slice(marker[0].length));
      }
    } else {
      lines.push(raw.trimEnd());
    }
  }
  finish();
  return rows;
}

const textKey = text => text.trim().replace(/\s+/g, ' ');

export function questionTypeOf(q) {
  return types.includes(q.questionType) ? q.questionType :
    inferType([q.title, ...(q.tags || []), q.mdContent || q.content].join('\n'));
}

// Preview and import use the same folder boundary and whitespace normalization.
export function findImportDuplicates(existing, folderId, rows) {
  const saved = new Set(existing.filter(q => q.folderId === folderId)
    .map(q => textKey(q.mdContent || q.content || '')));
  const batch = new Set();
  return rows.map(row => {
    const key = typeof row?.mdContent === 'string' && textKey(row.mdContent);
    if (!key) return null;
    if (saved.has(key)) return 'saved';
    if (batch.has(key)) return 'batch';
    batch.add(key);
    return null;
  });
}

// Validate the complete batch before any store is changed. Only copy content fields.
export function prepareImport(existing, folderId, rows, source = '', now = new Date()) {
  if (typeof folderId !== 'string' || !folderId || typeof source !== 'string' || source.length > 500)
    throw new Error('分类或来源无效');
  if (!Array.isArray(rows) || !rows.length || rows.length > 500)
    throw new Error('请每次选择 1 至 500 道题');
  const duplicates = findImportDuplicates(existing, folderId, rows);
  const result = [];
  let size = 0;
  for (const [index, row] of rows.entries()) {
    const mdContent = typeof row?.mdContent === 'string' && row.mdContent.trim();
    const answerMd = row?.answerMd ?? '';
    if (!mdContent || typeof answerMd !== 'string' || !types.includes(row.questionType))
      throw new Error('请检查题干、答案和题型');
    size += mdContent.length + answerMd.length;
    if (size > 1_000_000) throw new Error('请分批导入，每次不超过 100 万字。');
    const key = textKey(mdContent);
    if (duplicates[index]) continue;
    result.push({
      folderId, source, questionType: row.questionType, title: key.slice(0, 50),
      mdContent, content: mdContent, contentType: 'text', questionDefaultTab: 'md',
      answerMd, answerContent: answerMd, answerType: 'text', answerDefaultTab: 'md',
      difficulty: 3, mastery: 'unmastered', tags: [], attempts: [], reviewStage: 0,
      createdAt: now.toISOString(), updatedAt: now.toISOString(),
      nextReviewDate: addDays(now, 1).toISOString()
    });
  }
  return result;
}

export function buildPaper(bank, counts, mode = 'weak') {
  if (!['weak', 'random'].includes(mode) ||
      types.some(t => !Number.isInteger(counts?.[t]) || counts[t] < 0 || counts[t] > 500)) {
    throw new Error('每种题型的数量须为 0 至 500 的整数，请检查组卷方式。');
  }
  const pools = { choice: [], blank: [], solution: [] };
  const seen = new Set();
  for (const q of bank) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    const type = questionTypeOf(q);
    pools[type].push({ ...q, questionType: type });
  }
  const questions = [];
  const shortages = { choice: 0, blank: 0, solution: 0 };
  for (const type of types) {
    const pool = pools[type];
    if (mode === 'weak') pool.sort(byWeakness);
    else {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    questions.push(...pool.slice(0, counts[type]));
    shortages[type] = Math.max(0, counts[type] - pool.length);
  }
  const available = { choice: pools.choice.length, blank: pools.blank.length, solution: pools.solution.length };
  return { questions, shortages, available };
}
