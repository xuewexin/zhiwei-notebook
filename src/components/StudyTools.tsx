import { StudyOverview } from './StudyOverview';
import { collectDescendantFolderIds } from '../services/questionBank';
import { findImportDuplicates } from '../shared/questions.js';
import { isDemo } from '../services/appStorage';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarCheck,
  Upload,
  FileText,
  X,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Printer,
  RefreshCw,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Folder as FolderIcon,
  Layers,
} from 'lucide-react';
import { Question, Folder, QuestionType } from '../types';
import {
  parseQuestions,
  extractPdfText,
  importQuestions,
  buildPaper,
} from '../services/studyService';
import { FeatureGuide } from './FeatureGuide';
import './StudyTools.css';

export interface StudyToolsProps {
  overview?: Pick<React.ComponentProps<typeof StudyOverview>, 'remaining' | 'completed' | 'hasMoreDue' | 'onStart'>;
  questions: Question[];
  weekPlan: {date: string; questions: Question[]}[];
  folders: Folder[];
  currentFolderId: string | null;
  onImported: () => Promise<void>;
}

type ActiveToolModal = 'week' | 'import' | 'paper' | null;

interface EditableImportRow {
  id: string;
  checked: boolean;
  mdContent: string;
  answerMd: string;
  questionType: QuestionType;
}

const QUESTION_TYPES: QuestionType[] = ['choice', 'blank', 'solution'];

const QUESTION_TYPE_META: Record<
  QuestionType,
  { label: string; badgeClass: string }
> = {
  choice: {
    label: '选择题',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/80',
  },
  blank: {
    label: '填空题',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/80',
  },
  solution: {
    label: '解答题',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/80',
  },
};

const MASTERY_LABELS: Record<string, { label: string; cls: string }> = {
  unmastered: {
    label: '未掌握',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900',
  },
  reviewing: {
    label: '攻克中',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
  },
  mastered: {
    label: '已掌握',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
  },
};

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const CN_SECTION_NUMS = ['一', '二', '三', '四'];

function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDateMeta(ymd: string): { weekday: string; relative: string | null } {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return { weekday: '', relative: null };
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekday = WEEKDAY_NAMES[dt.getDay()] || '';

  const now = new Date();
  const todayStr = formatLocalYmd(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowStr = formatLocalYmd(tomorrow);

  const relative = ymd === todayStr ? '今天' : ymd === tomorrowStr ? '明天' : null;
  return { weekday, relative };
}

/**
 * Safely extracts plain-text question stem without any HTML interpretation.
 */
function getSafeQuestionStem(q: Question): string {
  const md = q.mdContent?.trim();
  if (md && !md.startsWith('data:')) return md;
  if (q.contentType !== 'image' && q.content?.trim()) {
    return q.content.trim();
  }
  if (q.title?.trim()) {
    return q.contentType === 'image' ? `[图片题] ${q.title.trim()}` : q.title.trim();
  }
  return q.contentType === 'image' ? '（图片错题，请前往错题详情查看原图）' : '（暂无文字题干）';
}

/**
 * Safely extracts plain-text question answer without any HTML interpretation.
 */
function getSafeQuestionAnswer(q: Question): string {
  const md = q.answerMd?.trim();
  if (md && !md.startsWith('data:')) return md;
  if (q.answerType !== 'image' && q.answerContent?.trim() && !q.answerContent.startsWith('data:')) {
    return q.answerContent.trim();
  }
  return '';
}

function QuestionImages({ question, answer = false }: { question: Question; answer?: boolean }) {
  const images = answer ? question.answerImages : question.images;
  const legacy = answer ? question.answerContent : question.content;
  const sources = images?.length ? images : [legacy];
  return <>{sources.map((src, i) => src && /^(data:image\/|\/uploads\/|blob:)/i.test(src)
    ? <img key={i} src={src} alt={answer ? '参考答案' : '题图'} className="max-h-80 max-w-full object-contain my-2" />
    : null)}</>;
}

function buildFolderPathLabel(folder: Folder, folderMap: Map<string, Folder>): string {
  const names: string[] = [folder.name];
  const visited = new Set<string>([folder.id]);
  let currParentId = folder.parentId;
  while (currParentId && !visited.has(currParentId)) {
    visited.add(currParentId);
    const parent = folderMap.get(currParentId);
    if (!parent) break;
    names.unshift(parent.name);
    currParentId = parent.parentId;
  }
  return names.join(' / ');
}

export const StudyTools: React.FC<StudyToolsProps> = ({
  questions,
  overview,
  weekPlan,
  folders,
  currentFolderId,
  onImported,
}) => {
  const [activeModal, setActiveModal] = useState<ActiveToolModal>(null);

  // ==================== 1. 未来七天复盘 State ====================
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [revealedWeekAnswers, setRevealedWeekAnswers] = useState<Record<string, boolean>>({});

  const totalWeekDue = useMemo(
    () => weekPlan.reduce((sum, item) => sum + (item.questions?.length || 0), 0),
    [weekPlan]
  );

  const maxDayCount = useMemo(
    () => Math.max(1, ...weekPlan.map((d) => d.questions?.length || 0)),
    [weekPlan]
  );

  // ==================== 2. 批量导入 State ====================
  const [importFolderId, setImportFolderId] = useState<string>(
    () => currentFolderId || folders[0]?.id || 'default'
  );
  const [importSource, setImportSource] = useState<string>('');
  const [rawImportText, setRawImportText] = useState<string>('');
  const [pdfFileName, setPdfFileName] = useState<string>('');
  const [importRows, setImportRows] = useState<EditableImportRow[]>([]);
  const [isExtractingPdf, setIsExtractingPdf] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{ created: number; skipped: number } | null>(
    null
  );
  const pdfFileInputRef = useRef<HTMLInputElement>(null);
  const rowSeqRef = useRef<number>(1);

  // ==================== 3. 智能组卷 State ====================
  const paperOptions = useRef<HTMLElement>(null);
  const paperPreview = useRef<HTMLDivElement>(null);
  const [paperScope, setPaperScope] = useState<string>(() =>
    currentFolderId ? currentFolderId : '__ALL__'
  );
  const [customScopeFolderIds, setCustomScopeFolderIds] = useState<string[]>([]);
  const [paperCounts, setPaperCounts] = useState<Record<QuestionType, number>>({
    choice: 5,
    blank: 3,
    solution: 2,
  });
  const [paperMode, setPaperMode] = useState<'weak' | 'random'>('weak');
  const [paperTitle, setPaperTitle] = useState<string>('知微错题专项巩固卷');
  const [showPaperAnswers, setShowPaperAnswers] = useState<boolean>(false);
  const [paperRollSeed, setPaperRollSeed] = useState<number>(0);

  // Folder lookup helpers
  const folderMap = useMemo(() => {
    const m = new Map<string, Folder>();
    folders.forEach((f) => m.set(f.id, f));
    return m;
  }, [folders]);

  const folderOptions = useMemo(() => {
    return folders
      .map((f) => ({
        folder: f,
        pathLabel: buildFolderPathLabel(f, folderMap),
      }))
      .sort((a, b) => a.pathLabel.localeCompare(b.pathLabel, 'zh-CN'));
  }, [folders, folderMap]);

  // Filter questions by selected scope for Smart Paper
  const scopedPaperQuestions = useMemo(() => {
    if (paperScope === '__ALL__') {
      return questions;
    }
    if (paperScope === '__CUSTOM__') {
      if (customScopeFolderIds.length === 0) return [];
      const allowed = collectDescendantFolderIds(customScopeFolderIds, folders);
      return questions.filter((q) => allowed.has(q.folderId));
    }
    if (folderMap.has(paperScope)) {
      const allowed = collectDescendantFolderIds([paperScope], folders);
      return questions.filter((q) => allowed.has(q.folderId));
    }
    return questions;
  }, [questions, folders, folderMap, paperScope, customScopeFolderIds]);

  const paperScopeLabel = useMemo(() => {
    if (paperScope === '__ALL__') return '全部题库';
    if (paperScope === '__CUSTOM__') {
      if (customScopeFolderIds.length === 0) return '未选择分类';
      return customScopeFolderIds
        .map((id) => folderMap.get(id)?.name)
        .filter(Boolean)
        .join('、');
    }
    const found = folderMap.get(paperScope);
    return found ? buildFolderPathLabel(found, folderMap) : '全部题库';
  }, [paperScope, customScopeFolderIds, folderMap]);

  const paperData = useMemo(() => {
    if (activeModal !== 'paper') {
      return {
        questions: [] as Question[],
        available: { choice: 0, blank: 0, solution: 0 },
        shortages: { choice: 0, blank: 0, solution: 0 } as Record<QuestionType, number>,
      };
    }
    return buildPaper(scopedPaperQuestions, paperCounts, paperMode);
  }, [activeModal, scopedPaperQuestions, paperCounts, paperMode, paperRollSeed]);

  const { available } = paperData;
  const shortageEntries = useMemo(() => {
    return QUESTION_TYPES.filter((t) => (paperData.shortages?.[t] || 0) > 0).map((t) => ({
      type: t,
      label: QUESTION_TYPE_META[t].label,
      count: paperData.shortages[t],
    }));
  }, [paperData.shortages]);

  // Group paper questions consecutively while preserving buildPaper's ordering
  const paperSections = useMemo(() => {
    const sections: {
      key: string;
      title: string;
      type: QuestionType | undefined;
      items: { question: Question; globalIndex: number }[];
    }[] = [];

    paperData.questions.forEach((q, idx) => {
      const qType = q.questionType;
      const sectionLabel = qType ? QUESTION_TYPE_META[qType]?.label || '综合题' : '综合题';
      const last = sections[sections.length - 1];
      if (!last || last.title !== sectionLabel) {
        sections.push({
          key: `${sectionLabel}-${sections.length}`,
          title: sectionLabel,
          type: qType,
          items: [{ question: q, globalIndex: idx + 1 }],
        });
      } else {
        last.items.push({ question: q, globalIndex: idx + 1 });
      }
    });

    return sections;
  }, [paperData.questions]);

  // Toggle print-ready class on body while paper modal is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeModal === 'paper') {
      document.body.classList.add('zw-paper-print-ready');
      return () => {
        document.body.classList.remove('zw-paper-print-ready');
      };
    }
    document.body.classList.remove('zw-paper-print-ready');
  }, [activeModal]);

  // Escape key closes active modal when not busy (yields to FeatureGuide tutorial first)
  useEffect(() => {
    if (!activeModal || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        (typeof document !== 'undefined' &&
          document.querySelector('[data-zw-feature-guide-open="true"]'))
      ) {
        return;
      }
      if (e.key === 'Escape' && !isImporting && !isExtractingPdf) {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, isImporting, isExtractingPdf]);

  // ==================== Handlers ====================
  const openWeekModal = () => {
    setActiveModal('week');
  };

  const openImportModal = () => {
    if (!folders.length) {
      setImportFolderId('default');
    } else if (currentFolderId && folders.some((f) => f.id === currentFolderId)) {
      setImportFolderId(currentFolderId);
    } else if (folders.length > 0 && !folders.some((f) => f.id === importFolderId)) {
      setImportFolderId(folders[0].id);
    }
    setImportError(null);
    setActiveModal('import');
  };

  const openPaperModal = () => {
    if (currentFolderId && folders.some((f) => f.id === currentFolderId)) {
      setPaperScope(currentFolderId);
    } else if (paperScope !== '__CUSTOM__' && !folders.some((f) => f.id === paperScope)) {
      setPaperScope('__ALL__');
    }
    setShowPaperAnswers(false);
    setActiveModal('paper');
  };

  const applyParsedQuestions = (text: string) => {
    const list = parseQuestions(text);
    const mapped: EditableImportRow[] = list.map((item) => ({
      id: `row-${rowSeqRef.current++}`,
      checked: true,
      mdContent: item.mdContent ?? '',
      answerMd: item.answerMd ?? '',
      questionType: QUESTION_TYPES.includes(item.questionType) ? item.questionType : 'solution',
    }));
    setImportRows(mapped);
    setImportResult(null);
    if (mapped.length === 0) {
      setImportError('未识别出可拆分的题目，请检查文本内容或手动添题。');
    } else {
      setImportError(null);
    }
  };

  const handleParseClick = () => {
    if (!rawImportText.trim()) {
      setImportError('请先粘贴题目文本或选择 PDF 文件提取。');
      return;
    }
    try {
      applyParsedQuestions(rawImportText);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '无法解析文本');
    }
  };

  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsExtractingPdf(true);
    setImportError(null);
    setImportResult(null);

    try {
      const extractedText = await extractPdfText(file);
      setImportRows([]);
      const safeText = typeof extractedText === 'string' ? extractedText : '';
      setPdfFileName(file.name);
      setRawImportText(safeText);
      if (!safeText.trim()) {
        setImportRows([]);
        setImportError('该 PDF 未提取到文字内容（可能为扫描图片版），请尝试粘贴文本。');
      } else {
        applyParsedQuestions(safeText);
      }
    } catch (err: any) {
      setImportError(`PDF 提取失败：${err?.message || '未知错误'}`);
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleAddBlankRow = () => {
    setImportRows((prev) => [
      ...prev,
      {
        id: `row-${rowSeqRef.current++}`,
        checked: true,
        mdContent: '',
        answerMd: '',
        questionType: 'choice',
      },
    ]);
    setImportError(null);
  };

  const handleUpdateRow = (id: string, patch: Partial<EditableImportRow>) => {
    setImportRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleRemoveRow = (id: string) => {
    setImportRows((prev) => prev.filter((r) => r.id !== id));
  };

  const checkedRows = useMemo(
    () => importRows.filter((r) => r.checked),
    [importRows]
  );

  const duplicates = useMemo(() => {
    const found = new Map<string, string>();
    if (checkedRows.length) {
      findImportDuplicates(questions, importFolderId, checkedRows).forEach((reason, index) => {
        if (reason) found.set(checkedRows[index].id, reason === 'saved' ? '分类中已有' : '本批重复');
      });
    }
    return found;
  }, [questions, importFolderId, checkedRows]);

  const newQuestionCount = checkedRows.length - duplicates.size;
  const allRowsChecked =
    importRows.length > 0 && importRows.every((r) => r.checked);

  const handleToggleAllRows = () => {
    const next = !allRowsChecked;
    setImportRows((prev) => prev.map((r) => ({ ...r, checked: next })));
  };

  const handleBatchImport = async () => {
    setImportError(null);
    setImportResult(null);

    if (!importFolderId) {
      setImportError('请先选择目标文件夹（若无文件夹请先在题库页新建）。');
      return;
    }

    const validSelected = checkedRows.filter(r => r.mdContent.trim());
    if (validSelected.length !== checkedRows.length || !validSelected.length) {
      setImportError('请补全已选题目的题干或取消勾选。');
      return;
    }

    const payload = validSelected.map((r) => ({
      mdContent: r.mdContent.trim(),
      answerMd: r.answerMd.trim(),
      questionType: r.questionType,
    }));

    setIsImporting(true);
    try {
      const trimmedSource = importSource.trim() || pdfFileName;
      const res = trimmedSource
        ? await importQuestions(importFolderId, payload, trimmedSource)
        : await importQuestions(importFolderId, payload);
      await onImported();
      setImportResult({
        created: res?.created ?? 0,
        skipped: res?.skipped ?? 0,
      });
      const importedIds = new Set(validSelected.map((r) => r.id));
      setImportRows((prev) =>
        prev.map((r) => (importedIds.has(r.id) ? { ...r, checked: false } : r))
      );
    } catch (err: any) {
      setImportError(`导入失败：${err?.message || '请稍后重试'}`);
    } finally {
      setIsImporting(false);
    }
  };

  const handleCountChange = (type: QuestionType, nextVal: number) => {
    const clamped = Math.max(0, Math.min(100, Math.floor(Number.isNaN(nextVal) ? 0 : nextVal)));
    setPaperCounts((prev) => ({ ...prev, [type]: clamped }));
  };

  const handlePrintPaper = () => {
    if (typeof window === 'undefined') return;
    const prevTitle = document.title;
    const today = formatLocalYmd(new Date());
    const cleanTitle = paperTitle.trim() || '知微错题专项巩固卷';
    document.title = `${cleanTitle}_${today}${showPaperAnswers ? '_含解析' : ''}`;
    try {
      window.print();
    } finally {
      setTimeout(() => {
        document.title = prevTitle;
      }, 400);
    }
  };

  const nonEmptyWeekDates = useMemo(
    () => weekPlan.filter((d) => (d.questions?.length || 0) > 0).map((d) => d.date),
    [weekPlan]
  );

  const isAllWeekExpanded =
    nonEmptyWeekDates.length > 0 && nonEmptyWeekDates.every((d) => expandedDates[d]);

  const handleToggleAllWeekDays = () => {
    if (isAllWeekExpanded) {
      setExpandedDates({});
    } else {
      const next: Record<string, boolean> = {};
      weekPlan.forEach((d) => {
        if ((d.questions?.length || 0) > 0) next[d.date] = true;
      });
      setExpandedDates(next);
    }
  };

  // ==================== Modal Renderers ====================
  const renderWeekModal = () => {
    if (activeModal !== 'week') return null;

    return (
      <div
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 16px)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)',
        }}
        onClick={() => setActiveModal(null)}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs px-3 sm:px-6 animate-fade-in"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="未来七天复盘"
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[86vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in overflow-hidden"
        >
          {/* Header */}
          <div className="px-3.5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden min-[360px]:flex w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 items-center justify-center shrink-0 border border-blue-200/70 dark:border-blue-800/60">
                <CalendarCheck className="w-4.5 h-4.5" strokeWidth={1.85} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center gap-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      未来七天复盘计划
                    </h3>
                    <FeatureGuide topic="weekPlan" />
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 shrink-0">
                    共 {totalWeekDue} 题
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  按遗忘曲线排期，点击任意日期展开查看待复盘错题
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {nonEmptyWeekDates.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleAllWeekDays}
                  className="px-2.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-xl transition-colors cursor-pointer"
                >
                  {isAllWeekExpanded ? '全部收起' : '全部展开'}
                </button>
              )}
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setActiveModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 7-Day Accordion List */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-2.5">
            {weekPlan.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                暂无未来七天复盘排期数据
              </div>
            ) : (
              weekPlan.map((day) => {
                const dayQuestions = day.questions || [];
                const count = dayQuestions.length;
                const isExpanded = !!expandedDates[day.date];
                const { weekday, relative } = getDateMeta(day.date);
                const loadPercent = count > 0 ? Math.max(8, Math.round((count / maxDayCount) * 100)) : 0;

                return (
                  <div
                    key={day.date}
                    className={`rounded-2xl border transition-all ${
                      isExpanded
                        ? 'bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-700/80 shadow-xs'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/60 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedDates((prev) => ({
                          ...prev,
                          [day.date]: !prev[day.date],
                        }))
                      }
                      className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-slate-400 dark:text-slate-500 shrink-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                          {day.date}
                        </span>
                        {weekday && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {weekday}
                          </span>
                        )}
                        {relative && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                              relative === '今天'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                            }`}
                          >
                            {relative}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {/* Subtle workload bar on larger screens */}
                        <div className="hidden sm:block w-20 h-1.5 bg-slate-200/70 dark:bg-slate-700/70 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all"
                            style={{ width: `${loadPercent}%` }}
                          />
                        </div>

                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-lg tabular-nums ${
                            count > 0
                              ? 'bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
                              : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                          }`}
                        >
                          {count} 题
                        </span>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-2 animate-fade-in">
                        {count === 0 ? (
                          <p className="text-xs text-slate-400 dark:text-slate-500 py-2 text-center">
                            当日暂无待复盘错题
                          </p>
                        ) : (
                          dayQuestions.map((q, idx) => {
                            const folder = folderMap.get(q.folderId);
                            const stem = getSafeQuestionStem(q);
                            const answer = getSafeQuestionAnswer(q) || (q.answerImages?.length ? '图片解析' : '');
                            const masteryInfo = MASTERY_LABELS[q.mastery] || MASTERY_LABELS.unmastered;
                            const typeInfo = q.questionType
                              ? QUESTION_TYPE_META[q.questionType]
                              : null;
                            const answerKey = `${day.date}-${q.id || idx}`;
                            const isAnsShown = !!revealedWeekAnswers[answerKey];
                            const showDistinctTitle =
                              !!q.title?.trim() && q.title.trim() !== stem;

                            return (
                              <div
                                key={q.id || `${day.date}-${idx}`}
                                className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                                      #{idx + 1}
                                    </span>
                                    {folder && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200 border border-slate-200/70 dark:border-slate-600">
                                        <span
                                          className="w-1.5 h-1.5 rounded-full shrink-0"
                                          style={{ backgroundColor: folder.color || '#3b82f6' }}
                                        />
                                        <span>{folder.name}</span>
                                      </span>
                                    )}
                                    {typeInfo && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${typeInfo.badgeClass}`}
                                      >
                                        {typeInfo.label}
                                      </span>
                                    )}
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${masteryInfo.cls}`}
                                    >
                                      {masteryInfo.label}
                                    </span>
                                  </div>

                                  {answer && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRevealedWeekAnswers((prev) => ({
                                          ...prev,
                                          [answerKey]: !prev[answerKey],
                                        }))
                                      }
                                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                                    >
                                      {isAnsShown ? '收起答案' : '查看答案'}
                                    </button>
                                  )}
                                </div>

                                {showDistinctTitle && (
                                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 select-text break-words">
                                    {q.title}
                                  </div>
                                )}

                                <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed select-text">
                                  {stem}
                                  <QuestionImages question={q} />
                                </div>

                                {answer && isAnsShown && (
                                  <div className="mt-1.5 p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words select-text">
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400 block mb-0.5">
                                      参考答案：
                                    </span>
                                    {answer}
                                    <QuestionImages question={q} answer />
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderImportModal = () => {
    if (activeModal !== 'import') return null;

    return (
      <div
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 16px)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)',
        }}
        onClick={() => {
          if (!isImporting && !isExtractingPdf) setActiveModal(null);
        }}
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs px-3 sm:px-6 animate-fade-in"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="批量导入"
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in overflow-hidden"
        >
          {/* Header */}
          <div className="px-3.5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden min-[360px]:flex w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 items-center justify-center shrink-0 border border-emerald-200/70 dark:border-emerald-800/60">
                <Upload className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 max-w-full">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    批量导入错题
                  </h3>
                  <FeatureGuide topic="batchImport" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  解析后可编辑题干和答案，修改题型并勾选导入
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="关闭"
              disabled={isImporting || isExtractingPdf}
              onClick={() => setActiveModal(null)}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Step 1: Target Folder & Source */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="zw-import-folder"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  目标文件夹 *
                </label>
                <select
                  id="zw-import-folder"
                  value={importFolderId}
                  onChange={(e) => setImportFolderId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {folderOptions.length === 0 ? (
                    <option value="default">未分类（默认暂存）</option>
                  ) : (
                    folderOptions.map(({ folder, pathLabel }) => (
                      <option key={folder.id} value={folder.id}>
                        {pathLabel}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="zw-import-source"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  题目来源（可选）
                </label>
                <input
                  id="zw-import-source"
                  type="text"
                  value={importSource}
                  onChange={(e) => setImportSource(e.target.value)}
                  placeholder="例如：2026期末模拟卷、高数错题集"
                  className="w-full text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Step 2: Paste Text or Select PDF */}
            <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="zw-import-raw-text"
                  className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>粘贴文本或选择 PDF 提取</span>
                  {pdfFileName && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 truncate max-w-[180px]">
                      {pdfFileName}
                    </span>
                  )}
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  {isDemo && !rawImportText && !importRows.length && (
                    <button
                      type="button"
                      disabled={isExtractingPdf || isImporting}
                      onClick={() => {
                        const text = '1. 下列哪个数是质数？\nA. 1　B. 7　C. 9　D. 15\n答案：B\n2. 方程 3x + 2 = 17 的解是 ____。\n答案：5\n3. 已知长方形的周长为 26 cm，长为 8 cm，求面积。\n答案：宽为 26 ÷ 2 − 8 = 5 cm，面积为 40 cm²。';
                        setRawImportText(text);
                        applyParsedQuestions(text);
                      }}
                      className="text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline px-1 min-h-8"
                    >
                      试用 3 道示例题
                    </button>
                  )}
                  <input
                    ref={pdfFileInputRef}
                    id="zw-import-pdf-input"
                    type="file"
                    accept=".pdf,application/pdf"
                    aria-label="选择 PDF 提取"
                    onChange={handlePdfSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isExtractingPdf || isImporting}
                    onClick={() => pdfFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-rose-500" />
                    <span>{isExtractingPdf ? '正在提取 PDF...' : '选择 PDF 提取'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExtractingPdf || isImporting}
                    onClick={handleParseClick}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>解析分题预览</span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                每题另起一行，题号可用「1.」「2、」「第 3 题」。仅提取 PDF 文字，请核对公式和分栏内容。
              </p>
              <textarea
                id="zw-import-raw-text"
                rows={4}
                value={rawImportText}
                disabled={isExtractingPdf || isImporting}
                onChange={(e) => {
                  setRawImportText(e.target.value);
                  setImportResult(null);
                  setPdfFileName('');
                  setImportRows([]);
                }}
                placeholder="在此粘贴整段错题或试卷文本（含题号、选项或答案均可），点击“解析分题预览”自动拆分..."
                className="w-full text-xs p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed resize-y"
              />
            </div>

            {/* Notices: Errors & Import Report */}
            {importError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importResult && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    导入完成：成功导入 {importResult.created} 题，跳过 {importResult.skipped} 题
                  </span>
                </div>
                {importResult.skipped > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 font-medium">
                    已跳过同一分类下的重复题目 {importResult.skipped} 道
                  </span>
                )}
              </div>
            )}

            {duplicates.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                <span role="status">有 {duplicates.size} 道重复题，导入时会自动跳过。</span>
                <button type="button" className="min-h-9 font-semibold underline underline-offset-4"
                  onClick={() => setImportRows(rows => rows.map(row => duplicates.has(row.id) ? { ...row, checked: false } : row))}>
                  取消勾选重复题
                </button>
              </div>
            )}
            {/* Step 3: Split Questions Preview & Editor */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {importRows.length > 0 && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allRowsChecked}
                        onChange={handleToggleAllRows}
                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                      />
                      <span>全选</span>
                    </label>
                  )}
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    分题预览与编辑
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    （共 {importRows.length} 题，已勾选 {checkedRows.length} 题）
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddBlankRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>手动添题</span>
                  </button>
                  {importRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setImportRows([]);
                        setImportResult(null);
                      }}
                      className="px-2 py-1 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                    >
                      清空列表
                    </button>
                  )}
                </div>
              </div>

              {importRows.length === 0 ? (
                <div className="py-8 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/80 text-center text-xs text-slate-400 dark:text-slate-500">
                  粘贴文本后点击“解析分题预览”，或选择 PDF 文件自动提取并拆分为独立错题卡片
                </div>
              ) : (
                <div className="space-y-3">
                  {importRows.map((row, idx) => {
                    const typeMeta = QUESTION_TYPE_META[row.questionType];
                    return (
                      <div
                        key={row.id}
                        className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                          row.checked
                            ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-2xs'
                            : 'bg-slate-50/60 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800 opacity-65'
                        }`}
                      >
                        {duplicates.has(row.id) && (
                          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{duplicates.get(row.id)} · 将跳过</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={row.checked}
                              aria-label={`勾选第 ${idx + 1} 题`}
                              onChange={(e) =>
                                handleUpdateRow(row.id, { checked: e.target.checked })
                              }
                              className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                            />
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              第 {idx + 1} 题
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${typeMeta.badgeClass}`}
                            >
                              {typeMeta.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`第 ${idx + 1} 题题型`}
                              value={row.questionType}
                              onChange={(e) =>
                                handleUpdateRow(row.id, {
                                  questionType: e.target.value as QuestionType,
                                })
                              }
                              className="text-xs px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                            >
                              <option value="choice">选择题</option>
                              <option value="blank">填空题</option>
                              <option value="solution">解答题</option>
                            </select>

                            <button
                              type="button"
                              aria-label={`移除第 ${idx + 1} 题`}
                              onClick={() => handleRemoveRow(row.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="移除此题"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-7">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              题干内容
                            </label>
                            <textarea
                              rows={3}
                              aria-label={`第 ${idx + 1} 题题干`}
                              value={row.mdContent}
                              onChange={(e) =>
                                handleUpdateRow(row.id, { mdContent: e.target.value })
                              }
                              placeholder="输入或编辑题干文本..."
                              className="w-full text-xs p-2.5 bg-slate-50/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed resize-y"
                            />
                          </div>

                          <div className="sm:col-span-5">
                            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                              参考答案 / 解析（可选）
                            </label>
                            <textarea
                              rows={3}
                              aria-label={`第 ${idx + 1} 题答案`}
                              value={row.answerMd}
                              onChange={(e) =>
                                handleUpdateRow(row.id, { answerMd: e.target.value })
                              }
                              placeholder="可选填写标准答案或解析..."
                              className="w-full text-xs p-2.5 bg-slate-50/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed resize-y"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {duplicates.size ? '将跳过 ' + duplicates.size + ' 题' : '已选 ' + checkedRows.length + ' 题'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isImporting || isExtractingPdf}
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                关闭
              </button>
              <button
                type="button"
                disabled={isExtractingPdf || isImporting || newQuestionCount === 0 || !importFolderId}
                onClick={handleBatchImport}
                className="inline-flex items-center gap-1.5 px-2 sm:px-5 py-2 whitespace-nowrap text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isImporting ? '正在导入...' : `一键导入 (${newQuestionCount})`}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPaperModal = () => {
    if (activeModal !== 'paper') return null;

    const totalRequested =
      paperCounts.choice + paperCounts.blank + paperCounts.solution;

    return (
      <div
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 16px)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)',
        }}
        onClick={() => setActiveModal(null)}
        className="zw-paper-portal-host fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs px-3 sm:px-6 animate-fade-in"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="智能组卷"
          onClick={(e) => e.stopPropagation()}
          className="zw-paper-modal-shell bg-white dark:bg-slate-900 rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in overflow-hidden"
        >
          {/* Modal Header (Hidden on Print) */}
          <div className="zw-no-print px-3.5 sm:px-6 py-2 sm:py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden min-[360px]:flex w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 items-center justify-center shrink-0 border border-blue-200/70 dark:border-blue-800/60">
                <Layers className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 max-w-full">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    智能错题组卷
                  </h3>
                  <FeatureGuide topic="smartPaper" />
                </div>
                <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  选择题型和数量，预览后可打印或另存 PDF
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <label className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                <input
                  type="checkbox"
                  checked={showPaperAnswers}
                  onChange={(e) => setShowPaperAnswers(e.target.checked)}
                  className="sr-only"
                />
                {showPaperAnswers ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>{showPaperAnswers ? '已显示答案' : '显示答案'}</span>
              </label>

              <button
                type="button"
                disabled={paperData.questions.length === 0}
                onClick={handlePrintPaper}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>打印 / 另存 PDF</span>
              </button>

              <button
                type="button"
                aria-label="关闭"
                onClick={() => setActiveModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="zw-no-print lg:hidden flex items-center justify-between gap-1 border-b border-slate-200 dark:border-slate-800 px-4 shrink-0 text-xs">
            <button type="button" className="min-h-10 font-semibold text-slate-600 dark:text-slate-300"
              onClick={() => paperOptions.current?.scrollIntoView({block: 'start'})}>
              组卷设置
            </button>
            <button type="button" className="min-h-10 font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1"
              onClick={() => paperPreview.current?.scrollIntoView({block: 'start'})}>
              查看试卷 · {paperData.questions.length} 题 <ChevronDown className="size-3.5" />
            </button>
          </div>

          {/* Two-Pane Body: Controls (Left/Top) + Paper Preview (Right/Bottom) */}
          <div className="zw-paper-body-layout flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            {/* Left Config Panel (Hidden on Print) */}
            <aside ref={paperOptions} className="zw-no-print lg:col-span-4 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 lg:overflow-y-auto space-y-4">
              {/* 1. Paper Title */}
              <div>
                <label
                  htmlFor="zw-paper-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  试卷标题
                </label>
                <input
                  id="zw-paper-title"
                  type="text"
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  placeholder="输入试卷标题..."
                  className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              {/* 2. Scope Filter */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="zw-paper-scope"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    组卷范围
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    候选 {scopedPaperQuestions.length} 题
                  </span>
                </div>
                <select
                  id="zw-paper-scope"
                  value={paperScope}
                  onChange={(e) => setPaperScope(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="__ALL__">全部题库（{questions.length} 题）</option>
                  {folderOptions.map(({ folder, pathLabel }) => (
                    <option key={folder.id} value={folder.id}>
                      {pathLabel}（含子类）
                    </option>
                  ))}
                  {folders.length > 1 && (
                    <option value="__CUSTOM__">自定义多选分类...</option>
                  )}
                </select>

                {paperScope === '__CUSTOM__' && (
                  <div className="mt-2 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 max-h-32 overflow-y-auto flex flex-wrap gap-1.5">
                    {folderOptions.map(({ folder, pathLabel }) => {
                      const checked = customScopeFolderIds.includes(folder.id);
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() =>
                            setCustomScopeFolderIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== folder.id)
                                : [...prev, folder.id]
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            checked
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600'
                          }`}
                        >
                          <FolderIcon className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[150px]">{pathLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Three Question Type Counts + Shortages */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    题型与数量
                  </span>
                  <span className="text-[11px] text-slate-400">
                    计划共 {totalRequested} 题
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="组卷题量预设">
                  {[
                    { label: '5 题快练', counts: { choice: 2, blank: 2, solution: 1 } },
                    { label: '10 题巩固', counts: { choice: 5, blank: 3, solution: 2 } },
                    { label: '20 题综合', counts: { choice: 10, blank: 6, solution: 4 } },
                  ].map(({ label, counts }) => (
                    <button key={label} type="button" onClick={() => setPaperCounts(counts)}
                      aria-pressed={QUESTION_TYPES.every(t => counts[t] === paperCounts[t])}
                      className="text-xs min-h-10 px-1 border rounded-lg border-slate-200 dark:border-slate-700 aria-pressed:border-blue-500 aria-pressed:text-blue-700 aria-pressed:bg-blue-50 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-200">
                      {label}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  {QUESTION_TYPES.map((type) => {
                    const meta = QUESTION_TYPE_META[type];
                    const shortage = paperData.shortages?.[type] || 0;
                    const inputId = `zw-count-${type}`;

                    return (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex items-start flex-col min-w-0">
                          <label
                            htmlFor={inputId}
                            className="text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {meta.label}
                          </label>
                          <span className={shortage > 0 ? 'text-xs text-amber-700 dark:text-amber-300' : 'text-xs text-slate-500 dark:text-slate-400'}>
                            可用 {available[type]}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`减少${meta.label}`}
                            onClick={() => handleCountChange(type, paperCounts[type] - 1)}
                            className="w-8 h-9 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold flex items-center justify-center cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            id={inputId}
                            type="number"
                            min={0}
                            max={100}
                            value={paperCounts[type]}
                            onChange={(e) =>
                              handleCountChange(type, parseInt(e.target.value, 10) || 0)
                            }
                            className="zw-num-input w-11 text-center text-xs font-bold py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <button
                            type="button"
                            aria-label={`增加${meta.label}`}
                            onClick={() => handleCountChange(type, paperCounts[type] + 1)}
                            className="w-8 h-9 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 text-xs font-bold flex items-center justify-center cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. Mode: Weak First vs Random */}
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  抽题策略
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/60 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    aria-pressed={paperMode === 'weak'}
                    onClick={() => setPaperMode('weak')}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      paperMode === 'weak'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    薄弱优先
                  </button>
                  <button
                    type="button"
                    aria-pressed={paperMode === 'random'}
                    onClick={() => setPaperMode('random')}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      paperMode === 'random'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    随机抽题
                  </button>
                </div>
              </div>

              {/* 5. Shortage Summary Alert & Re-roll Action */}
              {shortageEntries.length > 0 && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-200 text-xs space-y-1"
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>题库题量不足提示</span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {shortageEntries.map((s) => `${s.label}不足 ${s.count} 题`).join('、')}
                    （实际组出 {paperData.questions.length} 题）。
                  </p>
                  {paperData.questions.length > 0 && (
                    <button type="button" className="font-semibold underline underline-offset-4 min-h-9"
                      onClick={() => setPaperCounts(prev => ({
                        choice: Math.min(prev.choice, available.choice),
                        blank: Math.min(prev.blank, available.blank),
                        solution: Math.min(prev.solution, available.solution),
                      }))}>
                      按可用数量调整为 {paperData.questions.length} 题
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setPaperMode('random');
                  setPaperRollSeed(s => s + 1);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{paperMode === 'weak' ? '改用随机抽题' : '重新随机组卷'}</span>
              </button>
            </aside>

            {/* Right Paper Preview Pane */}
            <div ref={paperPreview} className="zw-paper-preview-pane lg:col-span-8 p-3.5 sm:p-6 bg-slate-100/70 dark:bg-slate-950/60 lg:overflow-y-auto">
              <div className="zw-paper-sheet bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-8 max-w-3xl mx-auto">
                {/* Exam Paper Header */}
                <div className="text-center pb-4 mb-6 border-b-2 border-dashed border-slate-200 dark:border-slate-700">
                  <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-wide select-text">
                    {paperTitle.trim() || '知微错题专项巩固卷'}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>范围：{paperScopeLabel}</span>
                    <span>题数：共 {paperData.questions.length} 题</span>
                    <span>策略：{paperMode === 'weak' ? '薄弱优先' : '随机抽题'}</span>
                    <span>日期：{formatLocalYmd(new Date())}</span>
                  </div>
                </div>

                {/* Exam Paper Questions */}
                {paperData.questions.length === 0 ? (
                  <div className="zw-no-print py-14 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      当前条件下暂无可组出的题目
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      请尝试扩大组卷范围或调整各题型数量
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {paperSections.map((sec, secIdx) => {
                      const cnNum = CN_SECTION_NUMS[secIdx] || `${secIdx + 1}`;
                      return (
                        <div key={sec.key} className="space-y-3.5">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 pb-1 border-b border-slate-100 dark:border-slate-800">
                            {cnNum}、{sec.title}（共 {sec.items.length} 题）
                          </h4>

                          <div className="space-y-4">
                            {sec.items.map(({ question: q, globalIndex }) => {
                              const stem = getSafeQuestionStem(q);
                              const answer = getSafeQuestionAnswer(q) || (q.answerImages?.length ? '图片解析' : '');

                              return (
                                <div
                                  key={q.id || `paper-q-${globalIndex}`}
                                  className="zw-paper-question-item space-y-2"
                                >
                                  <div className="flex items-start gap-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed select-text">
                                    <span className="font-bold shrink-0 tabular-nums">
                                      {globalIndex}.
                                    </span>
                                    <div className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                                      {stem}
                                      <QuestionImages question={q} />
                                    </div>
                                  </div>

                                  {showPaperAnswers ? (
                                    <div className="zw-paper-answer-box ml-5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed select-text">
                                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                        【答案与解析】
                                      </span>{' '}
                                      {answer || '暂无参考答案'}
                                      <QuestionImages question={q} answer />
                                    </div>
                                  ) : (
                                    sec.type === 'solution' && (
                                      <div
                                        aria-hidden="true"
                                        className="zw-paper-solution-space hidden"
                                      />
                                    )
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {overview ? (
        <StudyOverview {...overview} weekPlan={weekPlan} onWeek={openWeekModal} onImport={openImportModal} onPaper={openPaperModal} />
      ) : (
      <section
        aria-label="知微研习工具栏"
        className="zw-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3.5 border-b border-slate-200/85 dark:border-slate-800"
      >
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">研习工具</h2>
          {totalWeekDue > 0 && (
            <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 sm:hidden lg:inline">
              未来七天待复盘 {totalWeekDue} 题
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={openWeekModal}
            className="min-h-11 sm:min-h-9 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CalendarCheck className="hidden min-[355px]:inline w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" strokeWidth={1.85} />
            <span>未来七天复盘</span>
          </button>

          <button
            type="button"
            onClick={openImportModal}
            className="min-h-11 sm:min-h-9 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" strokeWidth={1.85} />
            <span>批量导入</span>
          </button>

          <button
            type="button"
            onClick={openPaperModal}
            className="min-h-11 sm:min-h-9 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 border border-slate-200/90 dark:border-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
            <span>智能组卷</span>
          </button>
        </div>
      </section>
      )}

      {/* Portaled Modals */}
      {typeof document !== 'undefined' &&
        activeModal &&
        createPortal(
          <>
            {renderWeekModal()}
            {renderImportModal()}
            {renderPaperModal()}
          </>,
          document.body
        )}
    </>
  );
};
