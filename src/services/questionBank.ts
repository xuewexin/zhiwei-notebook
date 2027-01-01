import type { Folder, Question, QuestionType } from '../types';
import { dueInDays, orderedDue } from '../shared/review.js';
import { questionTypeOf } from '../shared/questions.js';

export type BankSort = 'recent' | 'due' | 'difficulty';
export type TypeFilter = QuestionType | 'all';

export function collectDescendantFolderIds(roots: string[], folders: Folder[]) {
  const children = new Map<string, string[]>();
  for (const folder of folders) {
    if (!folder.parentId) continue;
    if (!children.has(folder.parentId)) children.set(folder.parentId, []);
    children.get(folder.parentId)!.push(folder.id);
  }
  const ids = new Set(roots);
  // The iterator visits newly added ids, and a cycle cannot re-add a folder.
  for (const id of ids) {
    for (const child of children.get(id) || []) ids.add(child);
  }
  return ids;
}

interface BankQuery {
  folderId?: string | null;
  mastery?: string | null;
  search?: string;
  type?: TypeFilter;
  sort?: BankSort;
}

export function selectQuestions(bank: Question[], folders: Folder[], query: BankQuery, now = new Date()): Question[] {
  const allowed = query.folderId ? collectDescendantFolderIds([query.folderId], folders) : null;
  const words = query.search?.trim().toLowerCase().split(/\s+/).filter(Boolean) || [];
  const filtered = bank.filter(q => {
    if (allowed && !allowed.has(q.folderId)) return false;
    if (query.mastery === 'due_today') {
      if (dueInDays(q, now) > 0) return false;
    } else if (query.mastery && q.mastery !== query.mastery) {
      return false;
    }
    if (query.type && query.type !== 'all' && questionTypeOf(q) !== query.type) return false;
    if (!words.length) return true;
    const fields = [q.title, q.source, q.mdContent, q.content, q.reflectionMd, q.reflectionContent,
      ...(q.tags || []), ...(q.errorCauses || [])]
      .filter(value => typeof value === 'string' && !value.startsWith('data:'))
      .map(value => value!.toLowerCase());
    return words.every(word => fields.some(value => value.includes(word)));
  });
  if (query.sort === 'due') return orderedDue(filtered, now).map(row => row.question);
  return filtered.sort((a, b) => {
    if (query.sort === 'difficulty' && a.difficulty !== b.difficulty) {
      const diff = (b.difficulty || 3) - (a.difficulty || 3);
      if (diff) return diff;
    }
    return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
  });
}
