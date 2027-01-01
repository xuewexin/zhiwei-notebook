import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sliders,
  X
} from 'lucide-react';
import { checkinService, CheckinData } from '../services/checkinService';
import { reviewService, ReviewSettings, DEFAULT_REVIEW_SETTINGS } from '../services/reviewService';
import { ThemeConfig } from '../services/settingsService';
import { Question, Folder } from '../types';
import { FeatureGuide } from './FeatureGuide';

interface ReviewCheckinViewProps {
  currentTheme: ThemeConfig;
  reviewQuestions: Question[];
  folders?: Folder[];
  allQuestions?: Question[];
  hasMoreDue?: boolean;
  onStartExtraPractice?: () => void;
  onStartReview: () => void;
  onViewAllQuestions: () => void;
  onQuestionUpdated?: (updated: Question) => void;
  onSelectQuestion?: (question: Question) => void;
  onSettingsChange?: (settings: ReviewSettings) => void;
}

export const ReviewCheckinView: React.FC<ReviewCheckinViewProps> = ({
  currentTheme,
  reviewQuestions,
  folders = [],
  allQuestions = [],
  hasMoreDue = false,
  onStartExtraPractice,
  onStartReview,
  onViewAllQuestions,
  onSettingsChange
}) => {
  const [checkinData, setCheckinData] = useState<CheckinData>(() => checkinService.getCheckinData());
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [makeupNotice, setMakeupNotice] = useState<string | null>(null);

  // Review Scope & Daily Quota Settings
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ReviewSettings>(() => reviewService.getReviewSettings());
  const [tempQuota, setTempQuota] = useState(settings.dailyQuota);
  const [tempScope, setTempScope] = useState<'all' | 'custom'>(settings.folderScope);
  const [tempFolderIds, setTempFolderIds] = useState<string[]>(settings.selectedFolderIds);

  const makeUpStatus = reviewService.getMakeUpStatus();
  const remainingDueCount = reviewService.getRemainingDueCount(reviewQuestions);

  const handleOpenSettings = () => {
    setTempQuota(settings.dailyQuota);
    setTempScope(settings.folderScope);
    setTempFolderIds(settings.selectedFolderIds);
    setIsSettingsOpen(true);
  };

  const handleSaveSettings = () => {
    const updated = reviewService.saveReviewSettings({
      dailyQuota: Math.max(1, Number(tempQuota) || 5),
      folderScope: tempScope,
      selectedFolderIds: tempFolderIds
    });
    setSettings(updated);
    setIsSettingsOpen(false);
    onSettingsChange?.(updated);
  };

  const handleResetSettings = () => {
    setTempQuota(DEFAULT_REVIEW_SETTINGS.dailyQuota);
    setTempScope(DEFAULT_REVIEW_SETTINGS.folderScope);
    setTempFolderIds([]);
  };

  const handleTriggerMakeUp = () => {
    const res = reviewService.triggerMakeUp();
    if (res.success && res.dateStr) {
      setCheckinData(checkinService.getCheckinData());
      setMakeupNotice(res.message);
      setTimeout(() => setMakeupNotice(null), 5000);
    } else {
      setMakeupNotice(res.message);
      setTimeout(() => setMakeupNotice(null), 4000);
    }
  };

  const getScopeLabel = () => {
    if (settings.folderScope === 'all') {
      return '全部科目';
    }
    if (settings.selectedFolderIds.length === 0) {
      return '默认全题库';
    }
    if (settings.selectedFolderIds.length === 1) {
      const f = folders.find(item => item.id === settings.selectedFolderIds[0]);
      return f ? f.name : '指定科目';
    }
    const matchedNames = folders
      .filter(f => settings.selectedFolderIds.includes(f.id))
      .map(f => f.name);
    return `${matchedNames.slice(0, 2).join('、')}${
      settings.selectedFolderIds.length > 2 ? ` 等 ${settings.selectedFolderIds.length} 科` : ''
    }`;
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const cells = checkinService.getMonthCalendarGrid(year, month);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleResetToCurrentMonth = () => {
    setCurrentDate(new Date());
  };

  const handleCheckIn = () => {
    const updated = checkinService.checkInToday();
    setCheckinData(updated);
  };

  const weekHeaders = ['一', '二', '三', '四', '五', '六', '日'];
  const progressPercent = Math.min(
    100,
    (makeUpStatus.todayCompletedCount / Math.max(1, makeUpStatus.doubleQuota)) * 100
  );

  const showExtraPracticePrimary =
    remainingDueCount === 0 && hasMoreDue && Boolean(onStartExtraPractice);

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      {/* First Layer: Today's Progress, Pending Due Count, & Single Merged Primary Action */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/85 dark:border-slate-800 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border dark:!text-blue-300"
              style={{
                backgroundColor: `${currentTheme.primary}12`,
                borderColor: `${currentTheme.primary}28`,
                color: currentTheme.primary
              }}
            >
              <CalendarCheck className="w-5 h-5" strokeWidth={1.85} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center gap-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                    今日复盘
                  </h2>
                  <FeatureGuide topic="todayReview" />
                </div>
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className="min-h-9 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-[#faf9f5] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  title="自定义每日复盘题量上限与科目范围"
                >
                  <Sliders className="w-3 h-3" />
                  <span>计划 {settings.dailyQuota} 题 · {getScopeLabel()}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {reviewQuestions.length === 0
                  ? '今天没有到期的错题，可以到题库查看未来七天的安排。'
                  : remainingDueCount === 0
                  ? '今天的计划已完成，可以回顾已评定的题目。'
                  : `优先复习逾期题。今天完成 ${makeUpStatus.doubleQuota} 题可补签一次。`}
              </p>
            </div>
          </div>

          {/* Merged Action Bar (Single Primary Start CTA) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewAllQuestions}
              className="min-h-11 sm:min-h-10 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200/90 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              浏览题库
            </button>

            {showExtraPracticePrimary ? (
              <>
                {reviewQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={onStartReview}
                    className="min-h-11 sm:min-h-10 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200/90 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    回顾今日题目
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStartExtraPractice}
                  className="min-h-11 sm:min-h-10 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-92 transition-opacity flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: currentTheme.primary }}
                >
                  <span>继续加练</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : reviewQuestions.length > 0 && (
              <button
                type="button"
                onClick={onStartReview}
                className="min-h-11 sm:min-h-10 px-4.5 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-92 transition-opacity flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: currentTheme.primary }}
              >
                <span>
                  {makeUpStatus.todayCompletedCount > 0 && remainingDueCount > 0
                    ? `继续今日复盘（剩 ${remainingDueCount} 题）`
                    : remainingDueCount > 0
                    ? `开始今日复盘（${remainingDueCount} 题）`
                    : '回顾今日题目'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Today's Core Numbers & Progress Bar */}
        <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">待复盘</div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {remainingDueCount}
                <span className="ml-1 text-xs font-normal text-slate-500">题</span>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">今日已完成</div>
              <div className="mt-0.5 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {makeUpStatus.todayCompletedCount}
                <span className="text-xs font-normal text-slate-500">
                  {' '}
                  / {makeUpStatus.dailyQuota} 题
                </span>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-1.5">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">双倍补卡进度</div>
                <div className="mt-0.5 text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {makeUpStatus.isDoubleReached ? (
                    <span className="text-emerald-700 dark:text-emerald-400">已达成资格</span>
                  ) : (
                    <span>还差 {makeUpStatus.remainingToDouble} 题</span>
                  )}
                </div>
              </div>

              {makeUpStatus.isDoubleReached && makeUpStatus.missedDatesThisMonth.length > 0 && (
                <button
                  type="button"
                  onClick={handleTriggerMakeUp}
                  className="min-h-[30px] self-start sm:self-auto px-2.5 py-1 rounded-md text-[11px] font-semibold text-white hover:opacity-92 transition-opacity cursor-pointer shrink-0"
                  style={{ backgroundColor: currentTheme.primary }}
                >
                  补打本月漏卡
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="relative w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-300 rounded-full"
                style={{
                  backgroundColor: currentTheme.primary,
                  width: `${progressPercent}%`
                }}
              />
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-300/80 dark:bg-slate-600"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>0 题</span>
              <span>每日目标 {makeUpStatus.dailyQuota} 题</span>
              <span>双倍补卡 {makeUpStatus.doubleQuota} 题</span>
            </div>
          </div>

          {makeupNotice && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{makeupNotice}</span>
            </div>
          )}
        </div>
      </section>

      {/* Second Layer: Streak Summary + Monthly Check-in Calendar */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/85 dark:border-slate-800 overflow-hidden">
        {/* Top Streak & Check-in Strip */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#faf9f5] dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-3 w-full sm:w-auto sm:flex items-center gap-x-2 sm:gap-x-4 gap-y-1 text-xs">
            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-slate-500 dark:text-slate-400">连续打卡</span>
              <strong className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {checkinData.currentStreak}
              </strong>
              <span className="text-slate-500 dark:text-slate-400">天</span>
            </div>

            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>

            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-slate-500 dark:text-slate-400">历史最长</span>
              <strong className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {checkinData.maxStreak}
              </strong>
              <span className="text-slate-500 dark:text-slate-400">天</span>
            </div>

            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>

            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-slate-500 dark:text-slate-400">累计研习</span>
              <strong className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {checkinData.totalDays}
              </strong>
              <span className="text-slate-500 dark:text-slate-400">天</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheckIn}
            className={`min-h-10 w-full sm:w-auto justify-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
              checkinData.isTodayCheckedIn
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'text-white hover:opacity-92'
            }`}
            style={!checkinData.isTodayCheckedIn ? { backgroundColor: currentTheme.primary } : {}}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{checkinData.isTodayCheckedIn ? '今日已打卡' : '今日打卡'}</span>
          </button>
        </div>

        {/* Monthly Calendar Body */}
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" strokeWidth={1.85} />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {year} 年 {month + 1} 月打卡记录
              </h3>
              <button
                type="button"
                onClick={handleResetToCurrentMonth}
                className="min-h-[26px] text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer font-medium"
              >
                本月
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="上个月"
                onClick={handlePrevMonth}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                title="上个月"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="下个月"
                onClick={handleNextMonth}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                title="下个月"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {weekHeaders.map((w, idx) => (
              <div key={idx} className="py-1">
                周{w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {cells.map((cell) => (
              <div
                key={cell.dateStr}
                className={`relative min-h-[44px] sm:min-h-[52px] p-1.5 rounded-lg flex flex-col items-center justify-center transition-colors border ${
                  cell.isCurrentMonth
                    ? 'bg-[#faf9f5] dark:bg-slate-800/35 border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    : 'bg-transparent border-transparent text-slate-300 dark:text-slate-700'
                }`}
                style={
                  cell.isToday
                    ? {
                        borderColor: currentTheme.primary,
                        borderWidth: '1.5px'
                      }
                    : undefined
                }
              >
                <span
                  className={`text-xs tabular-nums ${
                    cell.isToday ? 'font-bold text-slate-900 dark:text-white' : 'font-medium'
                  }`}
                >
                  {cell.dayNumber}
                </span>

                <div className="mt-1 h-4 flex items-center justify-center">
                  {cell.isCheckedIn ? (
                    <span
                      className="w-4 h-4 rounded-full text-white flex items-center justify-center text-[9px] font-bold"
                      style={{ backgroundColor: currentTheme.primary }}
                      title={`已于 ${cell.dateStr} 复盘打卡`}
                    >
                      ✓
                    </span>
                  ) : cell.isToday ? (
                    <span
                      className="w-2 h-2 rounded-full border"
                      style={{ borderColor: currentTheme.primary }}
                      title="今日待打卡"
                    />
                  ) : (
                    <span className="w-1 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span
                className="w-3.5 h-3.5 rounded-full text-white text-[8px] flex items-center justify-center font-bold"
                style={{ backgroundColor: currentTheme.primary }}
              >
                ✓
              </span>
              <span>已打卡</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full border"
                style={{ borderColor: currentTheme.primary }}
              />
              <span>今日</span>
            </span>
          </div>
        </div>
      </section>

      {/* Review Settings Modal */}
      {isSettingsOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in"
          onClick={() => setIsSettingsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="每日复盘设置"
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 dark:border-slate-800 space-y-4 animate-scale-in my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: currentTheme.primary }}
                >
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    每日复盘设置
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    按遗忘曲线与紧迫度自动抽取每日待复盘题目
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setIsSettingsOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section 1: 每日复盘题目数量 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="zw-review-quota-input"
                  className="text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  1. 每日复盘题目数量（目标上限）
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  当前设定: {tempQuota} 题
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {[3, 5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setTempQuota(num)}
                    className={`min-h-11 sm:min-h-10 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                      tempQuota === num
                        ? 'text-white border-transparent'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                    style={tempQuota === num ? { backgroundColor: currentTheme.primary } : {}}
                  >
                    {num} 题
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-slate-600 dark:text-slate-400">自定义题数:</span>
                <input
                  id="zw-review-quota-input"
                  type="number"
                  min="1"
                  max="100"
                  value={tempQuota}
                  onChange={(e) => setTempQuota(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-16 px-2.5 py-1 text-xs text-center font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  道题 / 每天
                </span>
              </div>
            </div>

            {/* Section 2: 题目出处（文件夹范围） */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                2. 题目出处与科目范围
              </span>

              <div
                onClick={() => setTempScope('all')}
                className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                  tempScope === 'all'
                    ? 'border-blue-500/80 bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100/60'
                }`}
              >
                <input
                  type="radio"
                  name="review_scope"
                  checked={tempScope === 'all'}
                  onChange={() => setTempScope('all')}
                  className="mt-0.5 cursor-pointer"
                />
                <div className="flex-1 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    全部科目（默认）
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    跨全部学科按遗忘紧迫度综合排序抽题。
                  </p>
                </div>
              </div>

              <div
                onClick={() => setTempScope('custom')}
                className={`p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                  tempScope === 'custom'
                    ? 'border-blue-500/80 bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100/60'
                }`}
              >
                <input
                  type="radio"
                  name="review_scope"
                  checked={tempScope === 'custom'}
                  onChange={() => setTempScope('custom')}
                  className="mt-0.5 cursor-pointer"
                />
                <div className="flex-1 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    指定科目与文件夹
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                    仅从勾选的分类中按遗忘曲线排序抽题。
                  </p>
                </div>
              </div>

              {tempScope === 'custom' && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 rounded-xl space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between text-[11px] px-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      选择复盘科目（已选 {tempFolderIds.length} 个）
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTempFolderIds(folders?.map(f => f.id) || []);
                        }}
                        className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        全选
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTempFolderIds([]);
                        }}
                        className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                      >
                        清空
                      </button>
                    </div>
                  </div>

                  {folders && folders.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-0.5">
                      {folders.map(f => {
                        const isSelected = tempFolderIds.includes(f.id);
                        const qCount = allQuestions ? allQuestions.filter(q => q.folderId === f.id).length : 0;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTempFolderIds(prev =>
                                isSelected ? prev.filter(id => id !== f.id) : [...prev, f.id]
                              );
                            }}
                            className={`p-2 rounded-lg text-left border text-xs transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                              isSelected
                                ? 'bg-white dark:bg-slate-900 border-blue-500 font-semibold text-slate-900 dark:text-white'
                                : 'bg-white/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <span
                                className="w-2 h-2 rounded-xs shrink-0"
                                style={{ backgroundColor: f.color || '#3b82f6' }}
                              />
                              <span className="truncate">{f.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                              {qCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-2 text-center">暂无文件夹分类</p>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={handleResetSettings}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                恢复默认（5 题 / 全部科目）
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="min-h-[34px] px-3.5 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="min-h-[34px] px-4 py-1.5 text-xs font-semibold text-white rounded-lg hover:opacity-92 transition-opacity cursor-pointer"
                  style={{ backgroundColor: currentTheme.primary }}
                >
                  保存设置
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
