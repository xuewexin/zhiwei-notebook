import React from 'react';
import { ArrowRight, CalendarCheck, FileText, Upload } from 'lucide-react';

export interface StudyOverviewProps {
  remaining: number;
  completed: number;
  hasMoreDue: boolean;
  weekPlan: { date: string; questions: { id: string }[] }[];
  onStart: () => void;
  onWeek: () => void;
  onImport: () => void;
  onPaper: () => void;
}

const SHORT_WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const StudyOverview: React.FC<StudyOverviewProps> = ({
  remaining,
  completed,
  hasMoreDue,
  weekPlan,
  onStart,
  onWeek,
  onImport,
  onPaper,
}) => {
  const actions = [
    { label: '未来七天复盘', icon: CalendarCheck, onClick: onWeek },
    { label: '批量导入', icon: Upload, onClick: onImport },
    { label: '智能组卷', icon: FileText, onClick: onPaper },
  ];
  const actionLabel = remaining ? (completed ? '继续复盘' : '开始复盘') : '查看看板';
  const statusMeta = remaining > 0
    ? (completed ? '已评 ' + completed + ' 题' : '')
    : hasMoreDue ? '计划完成 · 可加练' : completed ? '已完成 ' + completed + ' 题' : '今日无到期';

  const bars = weekPlan.map(({ date, questions }, index) => {
    const shortDay = SHORT_WEEKDAYS[new Date(date + 'T00:00:00').getDay()];
    return { key: date, count: questions.length, shortDay, fullDay: '周' + shortDay, isToday: index === 0 };
  });

  const maxCount = Math.max(0, ...bars.map((b) => b.count));
  const totalWeekCount = bars.reduce((sum, b) => sum + b.count, 0);
  const chartSummary = bars
    .map((b) => `${b.isToday ? '今天' : ''}${b.fullDay} ${b.count} 题`)
    .join('，');
  const chartAriaLabel = `七天复盘题量图，共 ${totalWeekCount} 题：${chartSummary}`;

  return (
    <section
      aria-label="学习概览"
      className="zw-no-print print:hidden w-full max-w-5xl mx-auto rounded-xl border border-slate-200/85 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-[114px_minmax(0,1fr)] min-[375px]:grid-cols-[142px_minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      {/* Left: Today's pending count & single primary next-step CTA */}
      <div className="col-start-1 row-start-1 px-2.5 py-2.5 min-[375px]:px-3.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                remaining > 0
                  ? 'bg-blue-600 dark:bg-blue-400'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
            <span className="truncate">今日待复盘</span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <div className="inline-flex items-baseline gap-1">
              <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums leading-none">
                {remaining}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                题
              </span>
            </div>
            {statusMeta && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight tabular-nums">
                {statusMeta}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className={`w-full sm:w-auto min-h-9 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
            remaining > 0 || hasMoreDue
              ? 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white'
              : 'bg-blue-50 hover:bg-blue-100/80 text-blue-700 border border-blue-200/90 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 dark:text-blue-300 dark:border-blue-800'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
        </button>
      </div>

      {/* Right: 7-day real count mini bar chart (opens onWeek) */}
      <button
        type="button"
        onClick={onWeek}
        aria-label={chartAriaLabel}
        className="group col-start-2 row-start-1 lg:row-span-2 border-l border-slate-200/80 dark:border-slate-800 px-2 min-[375px]:px-2.5 sm:px-3.5 py-2.5 sm:py-3 flex flex-col gap-2 justify-center hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors cursor-pointer focus-visible:-outline-offset-2 min-w-0"
      >
        <span className="w-full flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>七天安排</span>
          <span>共 {totalWeekCount} 题</span>
        </span>
        <span className="grid grid-cols-7 gap-0.5 sm:gap-1.5 w-full">
          {bars.map((bar) => {
            const barHeight =
              bar.count > 0 && maxCount > 0
                ? `${Math.max(2, Math.round(bar.count * 100 / maxCount))}%`
                : '2px';

            return (
              <span
                key={bar.key}
                title={`${bar.fullDay}${bar.isToday ? '（今天）' : ''}：${bar.count} 题`}
                className="flex flex-col items-center min-w-0"
              >
                <span
                  className={`text-[10px] sm:text-[11px] leading-none tabular-nums mb-1 ${
                    bar.isToday
                      ? 'font-bold text-blue-600 dark:text-blue-300'
                      : bar.count > 0
                      ? 'font-medium text-slate-700 dark:text-slate-200'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {bar.count}
                </span>

                <span className="w-full h-8 sm:h-9 flex items-end justify-center border-b border-slate-200/85 dark:border-slate-700/80 px-0.5">
                  <span
                    style={{ height: barHeight }}
                    className={`w-full max-w-[11px] min-[375px]:max-w-[13px] sm:max-w-[16px] rounded-t-[3px] transition-all duration-200 ${
                      !bar.count
                        ? 'bg-slate-200 dark:bg-slate-700/80'
                        : bar.isToday
                        ? 'bg-blue-600 dark:bg-blue-400'
                        : 'bg-blue-500/40 dark:bg-blue-400/40 group-hover:bg-blue-500/60 dark:group-hover:bg-blue-400/60'
                    }`}
                  />
                </span>

                <span
                  className={`mt-1 text-[10px] sm:text-[11px] leading-none whitespace-nowrap ${
                    bar.isToday
                      ? 'font-bold text-blue-600 dark:text-blue-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {bar.isToday ? '今' : bar.shortDay}
                </span>
              </span>
            );
          })}
        </span>
      </button>

      {/* Hairline-divided explicit text actions */}
      <div
        role="group"
        aria-label="学习工具"
        className="col-span-2 lg:col-span-1 row-start-2 grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800 border-t border-slate-200/80 dark:border-slate-800 bg-[#faf9f5]/90 dark:bg-slate-800/35"
      >
        {actions.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="min-h-10 sm:min-h-9 px-1.5 sm:px-3 py-1.5 inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] min-[360px]:text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-300 hover:bg-slate-100/75 dark:hover:bg-slate-800/70 transition-colors cursor-pointer whitespace-nowrap focus-visible:-outline-offset-2"
          >
            <Icon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
