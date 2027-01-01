import type { BankSort, TypeFilter } from '../services/questionBank';
import { questionTypeOf } from '../shared/questions.js';
import { dueInDays } from '../shared/review.js';
import React from 'react';
import {
  Star,
  BookOpen,
  Image as ImageIcon,
  Plus,
  CalendarCheck,
  ChevronRight
} from 'lucide-react';
import { Question, Folder, MasteryStatus } from '../types';
import { ThemeConfig, THEME_PALETTES } from '../services/settingsService';
import { reviewService } from '../services/reviewService';

const typeNames = { all: '全部', choice: '选择题', blank: '填空题', solution: '解答题' };

interface QuestionListProps {
  typeFilter: TypeFilter;
  onTypeFilter: (value: TypeFilter) => void;
  sort: BankSort;
  onSort: (value: BankSort) => void;
  hasSearch: boolean;
  onClearFilters: () => void;
  questions: Question[];
  folders: Folder[];
  currentFolderId: string | null;
  onSelectQuestion: (question: Question) => void;
  onOpenCreateModal: () => void;
  onQuestionUpdated?: (updated: Question) => void;
  currentTheme?: ThemeConfig;
}

export const QuestionList: React.FC<QuestionListProps> = ({
  questions,
  typeFilter, onTypeFilter, sort, onSort, hasSearch, onClearFilters,
  folders,
  onSelectQuestion,
  onOpenCreateModal,
  onQuestionUpdated,
  currentTheme = THEME_PALETTES.blue
}) => {
  const getFolderName = (fId: string) => {
    return folders.find(f => f.id === fId)?.name || '未分类';
  };

  const getFolderColor = (fId: string) => {
    return folders.find(f => f.id === fId)?.color || '#3b82f6';
  };

  const masteryMeta: Record<MasteryStatus, { label: string; textCls: string }> = {
    unmastered: {
      label: '未掌握',
      textCls: 'text-rose-600 dark:text-rose-400 font-medium'
    },
    reviewing: {
      label: '攻克中',
      textCls: 'text-amber-700 dark:text-amber-400 font-medium'
    },
    mastered: {
      label: '已掌握',
      textCls: 'text-emerald-700 dark:text-emerald-400 font-medium'
    }
  };

  if (!questions.length && !hasSearch && typeFilter === 'all') {
    return (
      <section className="bg-white dark:bg-slate-900 rounded-xl py-10 px-6 text-center border border-slate-200/85 dark:border-slate-800">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center mx-auto mb-3"
          style={{ backgroundColor: `${currentTheme.primary}14`, color: currentTheme.primary }}
        >
          <BookOpen className="w-5 h-5" strokeWidth={1.85} />
        </div>
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
          当前暂无错题记录
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
          录入错题题干、解析与错因记录，按周期复盘巩固
        </p>
        <button
          type="button"
          onClick={onOpenCreateModal}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-4 py-1.5 text-white text-xs font-semibold rounded-lg hover:opacity-92 transition-opacity cursor-pointer"
          style={{ backgroundColor: currentTheme.primary }}
        >
          <Plus className="w-4 h-4" />
          <span>录入错题</span>
        </button>
      </section>
    );
  }

  return (
    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/85 dark:border-slate-800 overflow-hidden">
      <div className="px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">错题列表</h2>
          <span aria-live="polite" className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{questions.length} 题</span>
        </div>
        <select aria-label="错题排序" value={sort} onChange={e => onSort(e.target.value as BankSort)}
          className="order-2 sm:order-3 min-h-9 bg-transparent text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
          <option value="recent">最近更新</option>
          <option value="due">到期优先</option>
          <option value="difficulty">难题优先</option>
        </select>
        <div role="group" aria-label="按题型筛选" className="order-3 sm:order-2 grid grid-cols-4 w-full sm:w-auto gap-1">
          {(Object.keys(typeNames) as TypeFilter[]).map(key => (
            <button type="button" key={key} aria-pressed={typeFilter === key} onClick={() => onTypeFilter(key)}
              className="min-h-10 sm:min-h-9 sm:px-3 text-xs rounded-lg cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 aria-pressed:bg-blue-50 aria-pressed:text-blue-700 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-200 aria-pressed:font-semibold">
              {typeNames[key]}
            </button>
          ))}
        </div>
      </div>
      {!questions.length && (
        <div className="text-center py-8 px-4">
          <p className="text-sm">没有符合条件的错题</p>
          <button type="button" onClick={onClearFilters} className="mt-2 text-xs font-medium text-blue-700 dark:text-blue-300 min-h-10">清除筛选和搜索</button>
        </div>
      )}

      {/* Lined Paper Ledger Entries */}
      <div className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
        {questions.map((q) => {
          const meta = masteryMeta[q.mastery] || masteryMeta.unmastered;
          const attemptsCount = (q.attempts || []).length;
          const lastAttempt = attemptsCount > 0 ? q.attempts[attemptsCount - 1] : null;
          const due = dueInDays(q);
          const isDue = due <= 0;
          const rawSnippet =
            q.contentType !== 'image'
              ? (q.mdContent?.trim() || q.content?.trim() || '')
              : '';
          const showSnippet =
            Boolean(rawSnippet) &&
            !rawSnippet.startsWith('data:') &&
            rawSnippet !== (q.title || '').trim();

          return (
            <article
              key={q.id}
              onClick={() => onSelectQuestion(q)}
              className="group cursor-pointer px-4 py-3.5 sm:px-5 sm:py-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-5 hover:bg-[#faf9f5] dark:hover:bg-slate-800/45 transition-colors"
            >
              {/* Metadata Margin Line */}
              <div className="lg:col-span-2 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: getFolderColor(q.folderId) }}
                    />
                    <span className="truncate max-w-[100px] sm:max-w-[220px]">
                      {getFolderName(q.folderId)}
                    </span>
                  </span>

                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>{typeNames[questionTypeOf(q) as TypeFilter]}</span>
                  <span className={meta.textCls}>{meta.label}</span>

                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  {isDue ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                      <CalendarCheck className="w-3 h-3 shrink-0" strokeWidth={2} />
                      <span>{due < 0 ? '逾期 ' + -due + ' 天' : '今日到期'}</span>
                    </span>
                  ) : q.nextReviewDate ? (
                    <span className="tabular-nums">
                      下次复盘{' '}
                      {new Date(q.nextReviewDate).toLocaleDateString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric'
                      })}
                    </span>
                  ) : null}

                  <span className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
                  <span className="hidden sm:inline tabular-nums">
                    {attemptsCount === 0
                      ? '待练习'
                      : `${attemptsCount} 次练习${
                          lastAttempt
                            ? lastAttempt.result === 'correct'
                              ? '（近次正确）'
                              : '（待巩固）'
                            : ''
                        }`}
                  </span>
                </div>

                {/* Difficulty & Chevron */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="hidden min-[375px]:flex items-center gap-0.5 text-amber-400" aria-label={`难度 ${q.difficulty || 3} 星`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3 h-3 ${
                          i < (q.difficulty || 3)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 transition-colors" />
                </div>
              </div>

              {/* Title + Plain Snippet / Optional Thumbnail */}
              <div className={`flex items-start justify-between gap-3.5 ${isDue ? "" : "lg:col-span-2"}`}>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug">
                    <button type="button" className="cursor-pointer text-left break-words line-clamp-2">
                      {q.title || '未命名错题'}
                    </button>
                  </h3>
                  {showSnippet && (
                    <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {rawSnippet}
                    </p>
                  )}
                </div>

                {q.contentType === 'image' && q.content && (
                  <div className="relative w-20 h-14 sm:w-24 sm:h-16 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shrink-0">
                    <img
                      src={q.content}
                      alt="题目缩略图"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 bg-slate-900/65 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-0.5">
                      <ImageIcon className="w-2.5 h-2.5" />
                      <span>图</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Quick 3-Tier Review Action Row when due (Flat inline, no nested card) */}
              {isDue && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  role="group"
                  aria-label="复盘评定"
                  className="mt-2.5 pt-2.5 border-t border-dashed border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 lg:mt-0 lg:pt-0 lg:border-0"
                >
                  <span className="hidden sm:block lg:hidden text-xs text-slate-500 dark:text-slate-400">
                    复盘评定
                  </span>
                  <div className="grid grid-cols-3 w-full sm:w-auto sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const { updatedQuestion } = await reviewService.completeReview(q, 'perfect');
                        onQuestionUpdated?.(updatedQuestion);
                      }}
                      className="min-h-11 md:min-h-9 px-2.5 py-1 rounded-md text-xs font-semibold border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 dark:text-emerald-300 cursor-pointer transition-colors"
                      title="完全掌握：进入下一周期，延长复盘时间"
                    >
                      完全掌握
                    </button>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const { updatedQuestion } = await reviewService.completeReview(q, 'good');
                        onQuestionUpdated?.(updatedQuestion);
                      }}
                      className="min-h-11 md:min-h-9 px-2.5 py-1 rounded-md text-xs font-semibold border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 dark:text-blue-300 cursor-pointer transition-colors"
                      title="基本掌握：维持当前阶段继续巩固"
                    >
                      基本掌握
                    </button>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const { updatedQuestion } = await reviewService.completeReview(q, 'unfamiliar');
                        onQuestionUpdated?.(updatedQuestion);
                      }}
                      className="min-h-11 md:min-h-9 px-2.5 py-1 rounded-md text-xs font-semibold border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 text-rose-700 dark:border-rose-800/80 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 dark:text-rose-300 cursor-pointer transition-colors"
                      title="不熟悉：重置回第一阶段，明天重点复查"
                    >
                      不熟悉
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
};
