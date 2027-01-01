import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { THEME_PALETTES } from '../services/settingsService';
import {
  CircleHelp,
  X,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
  Check,
  AlertCircle,
  Printer,
  RotateCcw,
} from 'lucide-react';

export type FeatureGuideTopic =
  | 'todayReview'
  | 'weekPlan'
  | 'batchImport'
  | 'smartPaper'
  | 'theme';

interface GuideStep {
  title: string;
  body: string;
  note?: string;
  renderDiagram: () => React.ReactNode;
}

interface GuideDefinition {
  title: string;
  subtitle: string;
  ariaLabel: string;
  steps: GuideStep[];
}

const GUIDE_DEFINITIONS: Record<FeatureGuideTopic, GuideDefinition> = {
  todayReview: {
    title: '今日复盘使用说明',
    subtitle: '调整题量、评分与撤销',
    ariaLabel: '今日复盘图文教程说明',
    steps: [
      {
        title: '设置今天的题量',
        body: '点「计划」调整题量和科目。系统先安排逾期最久的题，再安排今天到期的题。',
        note: '完成每日目标的两倍，可以补签本月漏打卡的一天。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">
                <CalendarCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                今日复盘
              </span>
              <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300">
                计划 5 题 · 全部科目
              </span>
            </div>
            <div className="space-y-1">
              <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div className="h-full w-2/5 bg-blue-600 dark:bg-blue-500 rounded-full" />
                <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400 dark:bg-slate-600" />
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>已完成 4 题</span>
                <span>目标 5 题</span>
                <span>双倍 10 题补签</span>
              </div>
            </div>
          </div>
        ),
      },
      {
        title: '做完再看答案，给自己评分',
        body: '先独立作答，再展开标准解析。记下卡住的地方，选一档掌握程度。评分按钮会提示下次复盘时间。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 text-[11px]">
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300">
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                等差数列的第 3 项为 8，第 7 项为 20，求公差。
              </div>
              <div className="mt-1 text-emerald-700 dark:text-emerald-400">
                参考解析　(20 − 8) ÷ (7 − 3) = 3
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 text-center text-[10px] font-semibold text-white">
              <span className="py-1 rounded bg-emerald-600">完全掌握 · +4天</span>
              <span className="py-1 rounded bg-blue-600">基本掌握 · +2天</span>
              <span className="py-1 rounded bg-rose-600">不熟悉 · 次日</span>
            </div>
          </div>
        ),
      },
      {
        title: '选错了可以撤销',
        body: '每题每天评一次。当天点「撤销重选」可恢复评分前的复盘日期，再选一次。',
        note: '过了当天就无法撤销这次评分。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2 p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 text-[10px]">
                  <span>今日已选：基本掌握</span>
                  <span className="px-1 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px]">
                    已锁定
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  选错档位可回退原阶段
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-bold shrink-0">
                <RotateCcw className="w-3 h-3" />
                撤销重选
              </span>
            </div>
          </div>
        ),
      },
    ],
  },

  weekPlan: {
    title: '未来七天复盘说明',
    subtitle: '查看每日题量与题目',
    ariaLabel: '未来七天复盘图文教程说明',
    steps: [
      {
        title: '找出哪天题目多',
        body: '从今天开始，每行代表一天。横条越长，当天安排的题越多。超过每日上限的题会顺延。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[10px]">
            {[
              { d: '2026-12-31', tag: '今天', w: '75%', c: '4 题' },
              { d: '2027-01-01', tag: '明天', w: '40%', c: '2 题' },
              { d: '2027-01-02', tag: '周六', w: '0%', c: '0 题' },
            ].map((row) => (
              <div
                key={row.d}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {row.d}
                  </span>
                  <span className="px-1 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                    {row.tag}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-12 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: row.w }} />
                  </div>
                  <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    {row.c}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ),
      },
      {
        title: '提前查看题目',
        body: '点日期展开题目，再点「查看答案」核对。想看整周题目，可以点「全部展开」。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[10px]">
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/70 space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-blue-600">#1</span>
                  <span className="px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    高等数学
                  </span>
                  <span className="px-1 rounded bg-violet-50 dark:bg-violet-950 text-violet-700 dark:text-violet-300">
                    解答题
                  </span>
                </div>
                <span className="text-blue-600 dark:text-blue-400 font-semibold">查看答案</span>
              </div>
              <div className="text-slate-700 dark:text-slate-300">
                求极限 lim(x→0) (tan x - sin x) / x³ 的值。
              </div>
            </div>
          </div>
        ),
      },
      {
        title: '评分后再看新计划',
        body: '这里仅供预览。要给题目评分，请回到「今日复盘」。评分后，新排期会反映在七天计划里。',
        note: '在这里看答案不会打卡，也不会改变复盘进度。',
        renderDiagram: () => (
          <svg
            viewBox="0 0 280 68"
            className="w-full h-auto rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-1.5"
            role="img"
            aria-label="排期预测与正式复盘流程示意图"
          >
            <rect
              x="8"
              y="14"
              width="108"
              height="40"
              rx="6"
              className="fill-white dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
              strokeWidth="1.2"
            />
            <text
              x="62"
              y="31"
              textAnchor="middle"
              className="fill-slate-800 dark:fill-slate-100 text-[10px] font-bold"
            >
              未来七天窗口
            </text>
            <text
              x="62"
              y="45"
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px]"
            >
              只读排期与速览
            </text>
            <path
              d="M122 34 H156 M151 29 L157 34 L151 39"
              className="stroke-blue-600 dark:stroke-blue-400"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="164"
              y="14"
              width="108"
              height="40"
              rx="6"
              className="fill-blue-50 dark:fill-blue-950/60 stroke-blue-400 dark:stroke-blue-700"
              strokeWidth="1.2"
            />
            <text
              x="218"
              y="31"
              textAnchor="middle"
              className="fill-blue-800 dark:fill-blue-200 text-[10px] font-bold"
            >
              今日复盘看板
            </text>
            <text
              x="218"
              y="45"
              textAnchor="middle"
              className="fill-blue-600 dark:fill-blue-300 text-[10px]"
            >
              正式评级并顺延周期
            </text>
          </svg>
        ),
      },
    ],
  },

  batchImport: {
    title: '批量导入使用说明',
    subtitle: '分题、校对与查重',
    ariaLabel: '批量导入图文教程说明',
    steps: [
      {
        title: '粘贴文字或选择 PDF',
        body: '每道题另起一行，以「1.」「2、」或「第3题」开头。答案前写「答案：」。粘贴后点「解析分题预览」，或选择 PDF 自动分题。',
        note: '扫描件需要先识别文字。双栏排版和复杂公式容易断行，导入前请核对。',
        renderDiagram: () => (
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 p-2 space-y-1">
              <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                <Check className="w-3 h-3 shrink-0" />
                <span>电子文字版 PDF</span>
              </div>
              <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900 p-1.5 rounded">
                1. 2 + 3 = ____
                <br />
                答案：5
              </div>
            </div>
            <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-2 space-y-1">
              <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>扫描图 / 双栏公式</span>
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900 p-1.5 rounded leading-snug">
                扫描件无文本层；分栏与根号分式需校对断行
              </div>
            </div>
          </div>
        ),
      },
      {
        title: '校对题干和答案',
        body: '检查每道题的题型、题干和答案。可以直接修改文字，取消勾选不想导入的题。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-blue-600 text-white inline-flex items-center justify-center text-[10px]">
                  ✓
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-100">第 1 题</span>
              </div>
              <span className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                填空题 ▾
              </span>
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              <div className="col-span-7 p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                题干　2 + 3 = ____
              </div>
              <div className="col-span-5 p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                答案　5
              </div>
            </div>
          </div>
        ),
      },
      {
        title: '选好分类再导入',
        body: '选好目标文件夹，检查「分类中已有」和「本批重复」提示。可取消勾选重复题，再点「一键导入」。',
        note: '已勾选的题干不能为空。同一分类里的重复题会自动跳过。',
        renderDiagram: () => (
          <div className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/80 p-2.5 space-y-1 text-[10px]">
            <div className="font-bold text-emerald-800 dark:text-emerald-200">
              ✓ 导入完成：成功导入 5 题，跳过 1 题
            </div>
            <div className="inline-block px-1.5 py-0.5 rounded bg-amber-100/90 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[10px]">
              已跳过同一分类下的重复题目 1 道
            </div>
          </div>
        ),
      },
    ],
  },

  smartPaper: {
    title: '智能组卷使用说明',
    subtitle: '选题、预览与打印',
    ariaLabel: '智能组卷图文教程说明',
    steps: [
      {
        title: '从哪个范围抽题？',
        body: '选择全部题库、单个分类或多个分类。选中分类会包含子分类。「薄弱优先」先选掌握程度较低的题，也可以随机抽题。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 text-[10px]">
            <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                高等数学（含子类）
              </span>
              <span className="text-slate-400">候选 16 题 ▾</span>
            </div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-center font-semibold">
              <span className="py-1 rounded bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300">
                薄弱优先
              </span>
              <span className="py-1 text-slate-500 dark:text-slate-400">随机抽题</span>
            </div>
          </div>
        ),
      },
      {
        title: '设置三种题型的数量',
        body: '可选 5、10、20 题预设，再调整各题型数量。题量不足时，可点「按可用数量调整」缩减缺题的部分。',
        note: '题量不足时只用现有的题，不会重复凑数。可以扩大范围或调低数量。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-200">填空题</span>
                <span className="px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-[10px]">
                  不足 2 题
                </span>
              </div>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                - 3 +
              </span>
            </div>
            <div className="px-2 py-1 rounded bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[10px]">
              填空题还差 2 题，已加入全部可用题目
            </div>
          </div>
        ),
      },
      {
        title: '打印练习卷或答案卷',
        body: '手机上点「查看试卷」直接跳到预览，点「组卷设置」返回。打印练习卷时隐藏答案，需要解析时打开「显示答案」。',
        note: '要保存为 PDF，请在打印窗口中选择「另存为 PDF」。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2 text-[10px]">
            <div className="flex-1 p-2 rounded bg-white text-slate-900 border border-slate-300 space-y-1">
              <div className="text-center font-bold border-b border-dashed border-slate-300 pb-0.5 text-[10px]">
                知微错题专项巩固卷 (A4)
              </div>
              <div className="text-[10px] text-slate-700">一、选择题（共 5 题）</div>
              <div className="text-[8px] text-slate-500">1. 下列哪个数是偶数？</div>
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <span className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] text-center">
                显示答案
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-white font-bold text-[10px]">
                <Printer className="w-2.5 h-2.5" />
                另存 PDF
              </span>
            </div>
          </div>
        ),
      },
    ],
  },

  theme: {
    title: '主题颜色使用说明',
    subtitle: '选择主色与显示模式',
    ariaLabel: '主题颜色图文教程说明',
    steps: [
      {
        title: '选一个喜欢的颜色',
        body: '点选圆形色块即可更换主色。看看导航、按钮和选中标记的变化，再决定保留哪种配色。',
        renderDiagram: () => (
          <div className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <div className="flex justify-between text-xs"><span>主题颜色</span><strong>翡翠绿</strong></div>
            <div className="flex justify-between">
              {Object.values(THEME_PALETTES).map(item => (
                <span key={item.key} style={{backgroundColor: item.primary, outlineColor: item.primary}}
                  className={'grid place-items-center size-6 sm:size-8 rounded-full ' + (item.key === 'emerald' ? 'outline-2 outline-offset-2' : '')}>
                  {item.key === 'emerald' && <Check className="size-4 text-white" />}
                </span>
              ))}
            </div>
          </div>
        ),
      },
      {
        title: '对照预览检查效果',
        body: '预览会随配色更新。留意小字是否清楚、主按钮是否容易找到。切换颜色不会更换你的壁纸。',
        renderDiagram: () => (
          <div className="rounded-lg bg-[#faf9f5] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[10px]">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1e56a0]" />
                主色
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#60a5fa]" />
                辅色
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#dbeafe]" />
                浅衬
              </span>
            </div>
            <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-[3px] border-l-[#1e56a0] flex items-center justify-between gap-2">
              <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                效果预览
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#1e56a0] text-white text-[10px] shrink-0">
                开始复盘
              </span>
            </div>
          </div>
        ),
      },
      {
        title: '选择显示模式',
        body: '选择浅色或深色，也可以跟随系统自动切换。正式题库会在本机记住你的选择，示例题库刷新后重置。',
        note: '试卷打印使用白底。',
        renderDiagram: () => (
          <div className="grid grid-cols-3 rounded-xl p-1 gap-1 bg-slate-100 dark:bg-slate-800 text-xs text-center text-slate-600 dark:text-slate-200">
            <span className="py-2 rounded-lg shadow-sm bg-white text-slate-900">跟随系统</span>
            <span className="py-2">浅色</span>
            <span className="py-2">深色</span>
          </div>
        ),
      },
    ],
  },
};

export interface FeatureGuideProps {
  topic: FeatureGuideTopic;
  ariaLabel?: string;
  className?: string;
}

export const FeatureGuide: React.FC<FeatureGuideProps> = ({
  topic,
  ariaLabel,
  className = '',
}) => {
  const guide = GUIDE_DEFINITIONS[topic];
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const totalSteps = guide.steps.length;
  const currentStep = guide.steps[stepIndex] || guide.steps[0];

  const closeGuide = () => {
    setIsOpen(false);
    setTimeout(() => {
      triggerRef.current?.focus();
    }, 0);
  };

  // Focus close button on open & intercept Escape / Arrow keys in CAPTURE phase
  // so underlying modals (e.g. StudyTools) stay open and keep their form data.
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const dialog = dialogRef.current;
    dialog?.showModal();
    closeBtnRef.current?.focus();

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeGuide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setStepIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
      }
    };

    window.addEventListener('keydown', onKeyDownCapture, true);
    return () => {
      dialog?.close();
      window.removeEventListener('keydown', onKeyDownCapture, true);
    };
  }, [isOpen, totalSteps]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel || guide.ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={guide.title}
        onClick={(e) => {
          e.stopPropagation();
          setStepIndex(0);
          setIsOpen(true);
        }}
        className={`zw-no-print w-8 h-8 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ${className}`}
      >
        <CircleHelp className="w-4 h-4" strokeWidth={1.9} />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <dialog
            ref={dialogRef}
            aria-label={guide.title}
            onCancel={closeGuide}
            data-zw-feature-guide-open="true"
            style={{
              paddingTop: 'max(env(safe-area-inset-top, 0px), 12px)',
              paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)',
            }}
            onClick={(e) => {
              e.stopPropagation();
              closeGuide();
            }}
            className="zw-no-print fixed inset-0 w-full h-full max-w-none max-h-none m-0 bg-transparent backdrop:bg-black/55 flex items-center justify-center px-2.5 sm:px-5 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in overflow-hidden"
            >
              {/* Header */}
              <div className="px-3.5 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-[#faf9f5] dark:bg-slate-900">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {guide.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {guide.subtitle}
                  </p>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  aria-label="关闭教程"
                  onClick={closeGuide}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Numbered Step Tabs */}
              <div className="px-3.5 sm:px-5 pt-3 pb-1 flex items-center justify-between gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5" role="group" aria-label="教程步骤">
                  {guide.steps.map((s, idx) => {
                    const active = idx === stepIndex;
                    return (
                      <button
                        key={s.title}
                        type="button"
                        aria-pressed={active}
                        aria-label={`第 ${idx + 1} 步：${s.title}`}
                        onClick={() => setStepIndex(idx)}
                        className={`min-w-[34px] h-8 px-2 rounded-md text-xs font-bold tabular-nums transition-colors cursor-pointer border ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  步骤 {stepIndex + 1} / {totalSteps}
                </span>
              </div>

              {/* Step Body & Simulated Interface Diagram */}
              <div key={stepIndex} aria-live="polite" className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-2.5 space-y-3 min-w-0">
                <div className="flex items-start gap-2">
                  <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                    {currentStep.title}
                  </h5>
                </div>

                {/* Original Simulated Mini-UI / SVG Schematic */}
                <div className="min-w-0">{currentStep.renderDiagram()}</div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                  {currentStep.body}
                </p>

                {currentStep.note && (
                  <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed break-words">
                    {currentStep.note}
                  </div>
                )}
              </div>

              {/* Footer Controls */}
              <div className="px-3.5 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-[#faf9f5] dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  className="min-h-9 inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>上一步</span>
                </button>

                <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500">
                  支持 ← → 翻页 · Esc 关闭
                </span>

                {stepIndex < totalSteps - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))}
                    className="min-h-9 inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                  >
                    <span>下一步</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeGuide}
                    className="min-h-9 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                  >
                    <span>完成</span>
                  </button>
                )}
              </div>
            </div>
          </dialog>,
          document.body
        )}
    </>
  );
};
