import React from 'react';
import {
  BookOpen,
  House,
  CalendarCheck,
  GitBranch,
  Settings,
  Plus,
  ChevronRight,
  X
} from 'lucide-react';
import { Folder, Question, GitStatus } from '../types';
import { isNativePlatform } from '../api/client';

interface SidebarProps {
  dueTodayCount: number;
  atHome: boolean;
  folders: Folder[];
  allQuestions: Question[];
  currentFolderId: string | null;
  selectedMastery: string | null;
  gitStatus: GitStatus | null;
  onSelectFolder: (folderId: string | null) => void;
  onSelectMastery: (mastery: string | null) => void;
  onOpenCreateQuestion: () => void;
  onOpenGitModal: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  folders,
  dueTodayCount,
  atHome,
  allQuestions,
  currentFolderId,
  selectedMastery,
  gitStatus,
  onSelectFolder,
  onSelectMastery,
  onOpenCreateQuestion,
  onOpenGitModal,
  isOpen = false,
  onClose
}) => {
  const handleSelectFolder = (folderId: string | null) => {
    onSelectFolder(folderId);
    onClose?.();
  };

  const handleSelectMastery = (mastery: string | null) => {
    onSelectMastery(mastery);
    onClose?.();
  };

  const handleCreateQuestion = () => {
    onOpenCreateQuestion();
    onClose?.();
  };

  const handleOpenGitModal = () => {
    onOpenGitModal();
    onClose?.();
  };

  const rootFolders = (folders || []).filter(f => !f.parentId);

  const qList = allQuestions || [];
  const totalQuestions = qList.length;
  const unmasteredCount = qList.filter(q => q.mastery === 'unmastered').length;
  const reviewingCount = qList.filter(q => q.mastery === 'reviewing').length;
  const masteredCount = qList.filter(q => q.mastery === 'mastered').length;

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/40 z-40 md:hidden animate-fade-in"
        />
      )}

      <aside
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 52px)'
        }}
        className={`
          fixed inset-y-0 left-0 z-50 md:relative md:translate-x-0
          w-72 md:w-48 lg:w-60 h-full bg-[#fbfaf7] dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800
          flex flex-col justify-between select-none shrink-0 shadow-xl md:shadow-none transition-transform duration-200 ease-out
          md:!pt-0
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        {/* Top Branding */}
        <div className="px-4 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/app-icon.png"
                alt="知微错题"
                className="w-8 h-8 rounded-lg border border-slate-200/80 dark:border-slate-700 shrink-0 object-cover"
              />
              <div>
                <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                  知微错题
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  错题整理与周期复盘
                </p>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                aria-label="关闭侧边栏"
                onClick={onClose}
                className="md:hidden w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                title="关闭侧边栏"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            )}
          </div>

          {/* Mobile Drawer Quick Record Action */}
          <button
            type="button"
            onClick={handleCreateQuestion}
            className="md:hidden mt-3 w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>录入新错题</span>
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-5 text-xs">
          {/* Group 1: Primary Study Views */}
          <div>
            <span className="px-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
              学习视图
            </span>
            <div className="space-y-0.5">
              <button type="button" aria-current={atHome ? 'page' : undefined}
                onClick={() => handleSelectFolder(null)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 min-h-9 cursor-pointer text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800 aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-700 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-300 aria-[current=page]:font-semibold">
                <House className="size-4" strokeWidth={1.85} />
                学习首页
              </button>
              <button
                type="button"
                onClick={() => handleSelectMastery(null)}
                className={`w-full min-h-[36px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  !atHome && currentFolderId === null && selectedMastery === null
                    ? 'bg-blue-50/90 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 shrink-0 opacity-85" strokeWidth={1.85} />
                  <span>全部错题</span>
                </div>
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {totalQuestions}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMastery('due_today')}
                className={`w-full min-h-[36px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  selectedMastery === 'due_today'
                    ? 'bg-blue-50/90 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CalendarCheck className="w-4 h-4 shrink-0 opacity-90" strokeWidth={1.85} />
                  <span>今日复盘</span>
                </div>
                <span
                  className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold ${
                    dueTodayCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {dueTodayCount}
                </span>
              </button>
            </div>
          </div>

          {/* Group 2: Mastery Status */}
          <div>
            <span className="px-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
              掌握进度
            </span>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelectMastery('unmastered')}
                className={`w-full min-h-[34px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  selectedMastery === 'unmastered'
                    ? 'bg-rose-50/90 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>未掌握</span>
                </div>
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {unmasteredCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMastery('reviewing')}
                className={`w-full min-h-[34px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  selectedMastery === 'reviewing'
                    ? 'bg-amber-50/90 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <span>攻克中</span>
                </div>
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {reviewingCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMastery('mastered')}
                className={`w-full min-h-[34px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  selectedMastery === 'mastered'
                    ? 'bg-emerald-50/90 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>已掌握</span>
                </div>
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {masteredCount}
                </span>
              </button>
            </div>
          </div>

          {/* Group 3: Subject Folders */}
          <div>
            <span className="px-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
              学科目录
            </span>

            <div className="space-y-0.5">
              {rootFolders.length === 0 ? (
                <div className="px-2.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                  尚无分类，可在右侧主页面新建
                </div>
              ) : (
                rootFolders.map((rf) => {
                  const isSelected = currentFolderId === rf.id;
                  const subCount = (folders || []).filter(f => f.parentId === rf.id).length;
                  const qCount = qList.filter(q => q.folderId === rf.id).length;

                  return (
                    <button
                      key={rf.id}
                      type="button"
                      onClick={() => handleSelectFolder(rf.id)}
                      className={`w-full min-h-[34px] flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: rf.color }}
                        />
                        <span className="truncate">{rf.name}</span>
                      </div>

                      <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                        {subCount > 0 ? `${subCount} 子类` : qCount > 0 ? `${qCount}` : ''}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom Section: Compact Git Sync Status */}
        <div
          style={isNativePlatform ? { paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 14px)' } : undefined}
          className="px-3 py-2.5 border-t border-slate-200/80 dark:border-slate-800"
        >
          <button
            type="button"
            onClick={handleOpenGitModal}
            className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800/70 transition-colors group cursor-pointer text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  gitStatus?.autoSyncEnabled
                    ? 'bg-emerald-500'
                    : gitStatus?.isRepo
                    ? 'bg-blue-500'
                    : 'bg-slate-400'
                }`}
              />
              <GitBranch className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Git 云端同步
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {gitStatus?.autoSyncEnabled
                    ? '定时自动同步已开启'
                    : gitStatus?.isRepo
                    ? '已连接仓库 · 手动同步'
                    : '未配置远程仓库'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-0.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
              <Settings className="w-3.5 h-3.5" />
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      </aside>
    </>
  );
};
