import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Folder as FolderIcon, 
  FolderPlus, 
  ChevronRight, 
  MoreVertical, 
  Edit2, 
  Trash2, 
  Layers, 
  BookOpen, 
  ArrowLeft,
  Sigma,
  TrendingUp,
  Compass,
  Languages,
  Atom,
  Code2,
  FileText,
  Calculator,
  Binary,
  PieChart,
  FlaskConical,
  Cpu,
  Dna,
  Orbit,
  GraduationCap,
  Globe,
  Scroll,
  Terminal,
  Database,
  Target,
  Award,
  Lightbulb,
  Sparkles
} from 'lucide-react';
import { Folder, Question } from '../types';

interface FolderGridProps {
  currentFolderId: string | null;
  folders: Folder[];
  questions: Question[];
  onSelectFolder: (folderId: string | null) => void;
  onCreateFolder: (data: Partial<Folder>) => void;
  onUpdateFolder: (id: string, data: Partial<Folder>) => void;
  onDeleteFolder: (id: string) => void;
}

const COLOR_PALETTE = [
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#6366f1', // Indigo
  '#f97316'  // Orange
];

export const ICON_CATEGORIES = [
  {
    name: '数理 / 计算',
    items: [
      { key: 'Calculator', icon: Calculator, label: '计算' },
      { key: 'Sigma', icon: Sigma, label: '求和' },
      { key: 'TrendingUp', icon: TrendingUp, label: '函数' },
      { key: 'Compass', icon: Compass, label: '几何' },
      { key: 'Binary', icon: Binary, label: '算法' },
      { key: 'PieChart', icon: PieChart, label: '统计' },
    ]
  },
  {
    name: '自然科学',
    items: [
      { key: 'Atom', icon: Atom, label: '物理' },
      { key: 'FlaskConical', icon: FlaskConical, label: '化学' },
      { key: 'Dna', icon: Dna, label: '生物' },
      { key: 'Cpu', icon: Cpu, label: '信息' },
      { key: 'Orbit', icon: Orbit, label: '综合' },
    ]
  },
  {
    name: '人文 / 语言',
    items: [
      { key: 'Languages', icon: Languages, label: '外语' },
      { key: 'BookOpen', icon: BookOpen, label: '语文' },
      { key: 'GraduationCap', icon: GraduationCap, label: '升学' },
      { key: 'Globe', icon: Globe, label: '地理' },
      { key: 'Scroll', icon: Scroll, label: '文史' },
    ]
  },
  {
    name: '技术 / 备考',
    items: [
      { key: 'Code2', icon: Code2, label: '编程' },
      { key: 'Terminal', icon: Terminal, label: '命令行' },
      { key: 'Database', icon: Database, label: '数据' },
      { key: 'Target', icon: Target, label: '真题' },
      { key: 'Award', icon: Award, label: '竞赛' },
      { key: 'Lightbulb', icon: Lightbulb, label: '心得' },
      { key: 'Sparkles', icon: Sparkles, label: '精选' },
      { key: 'Folder', icon: FolderIcon, label: '常规' },
    ]
  }
];

const ICON_MAP: Record<string, React.ElementType> = {
  Calculator,
  Sigma,
  TrendingUp,
  Compass,
  Binary,
  PieChart,
  Atom,
  FlaskConical,
  Dna,
  Cpu,
  Orbit,
  Languages,
  BookOpen,
  GraduationCap,
  Globe,
  Scroll,
  Code2,
  Terminal,
  Database,
  Target,
  Award,
  Lightbulb,
  Sparkles,
  FileText,
  Folder: FolderIcon
};

export const FolderGrid: React.FC<FolderGridProps> = ({
  currentFolderId,
  folders,
  questions,
  onSelectFolder,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [folderColor, setFolderColor] = useState(COLOR_PALETTE[0]);
  const [folderIcon, setFolderIcon] = useState('Folder');

  // Breadcrumbs calculation
  const getBreadcrumbs = () => {
    const crumbs: Folder[] = [];
    let curr = folders.find(f => f.id === currentFolderId);
    while (curr) {
      crumbs.unshift(curr);
      curr = folders.find(f => f.id === curr?.parentId);
    }
    return crumbs;
  };
  const breadcrumbs = getBreadcrumbs();
  const currentFolder = folders.find(f => f.id === currentFolderId);

  // Folders to display at this level
  const displayedFolders = folders.filter(f => (f.parentId || null) === (currentFolderId || null));

  // Helper to count questions in a folder (including subfolders)
  const getFolderStats = (fId: string) => {
    const subFolderIds = new Set<string>([fId]);
    let changed = true;
    while (changed) {
      changed = false;
      folders.forEach(f => {
        if (f.parentId && subFolderIds.has(f.parentId) && !subFolderIds.has(f.id)) {
          subFolderIds.add(f.id);
          changed = true;
        }
      });
    }

    const folderQuestions = questions.filter(q => subFolderIds.has(q.folderId));
    const masteredCount = folderQuestions.filter(q => q.mastery === 'mastered').length;
    const reviewingCount = folderQuestions.filter(q => q.mastery === 'reviewing').length;
    const unmasteredCount = folderQuestions.filter(q => q.mastery === 'unmastered').length;
    
    return {
      total: folderQuestions.length,
      mastered: masteredCount,
      subfolders: folders.filter(f => (f.parentId || null) === fId).length,
      percent: folderQuestions.length > 0 ? Math.round((masteredCount / folderQuestions.length) * 100) : 0
    };
  };

  const openCreateModal = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderDesc('');
    setFolderColor(COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)]);
    setFolderIcon('Folder');
    setIsModalOpen(true);
  };

  const openEditModal = (folder: Folder, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderDesc(folder.description || '');
    setFolderColor(folder.color || COLOR_PALETTE[0]);
    setFolderIcon(folder.icon || 'Folder');
    setIsModalOpen(true);
  };

  const handleSave = (e?: React.FormEvent | React.MouseEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmed = folderName.trim();
    if (!trimmed) {
      alert('请输入文件夹名称');
      return;
    }

    if (editingFolder) {
      onUpdateFolder(editingFolder.id, {
        name: trimmed,
        description: folderDesc.trim(),
        color: folderColor,
        icon: folderIcon
      });
    } else {
      onCreateFolder({
        name: trimmed,
        description: folderDesc.trim(),
        color: folderColor,
        icon: folderIcon,
        parentId: currentFolderId || null
      });
    }
    setIsModalOpen(false);
  };

  return (
    <>
      <section className="space-y-3">
        {/* 模块顶部标题与面包屑栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 shrink-0">
              学科分类
            </h2>
            {breadcrumbs.length > 0 ? (
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 overflow-x-auto scrollbar-none">
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <button
                  type="button"
                  onClick={() => onSelectFolder(null)}
                  className="hover:text-blue-600 dark:hover:text-blue-400 shrink-0 cursor-pointer"
                >
                  全部科目
                </button>
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.id}>
                    <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                    <button
                      type="button"
                      onClick={() => onSelectFolder(crumb.id)}
                      className={`shrink-0 cursor-pointer ${
                        idx === breadcrumbs.length - 1
                          ? 'font-semibold text-slate-800 dark:text-slate-200'
                          : 'hover:text-blue-600 dark:hover:text-blue-400'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {displayedFolders.length} 个
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {currentFolderId && (
              <button
                type="button"
                onClick={() => {
                  const parent = folders.find(f => f.id === currentFolderId)?.parentId || null;
                  onSelectFolder(parent);
                }}
                className="min-h-[34px] flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回上级</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[34px] flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 rounded-lg transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{currentFolderId ? '新建子分类' : '新建文件夹'}</span>
            </button>
          </div>
        </div>

        {/* Folders Grid - Flat Paper Notebook Spine Style */}
        {displayedFolders.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {displayedFolders.map((folder) => {
              const stats = getFolderStats(folder.id);
              const IconComponent = ICON_MAP[folder.icon] || FolderIcon;

              return (
                <div
                  key={folder.id}
                  onClick={() => onSelectFolder(folder.id)}
                  style={{ borderLeftColor: folder.color }}
                  className="group relative cursor-pointer flex flex-col justify-between bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/75 rounded-xl p-3 sm:p-3.5 border border-slate-200/85 dark:border-slate-800 border-l-[3px] transition-colors"
                >
                  {/* Card Header: Flat Icon & Edit Action */}
                  <div className="flex items-start justify-between mb-2">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${folder.color}16`,
                        color: folder.color
                      }}
                    >
                      <IconComponent className="w-4 h-4" strokeWidth={1.9} />
                    </div>

                    <button
                      type="button"
                      aria-label={`编辑分类 ${folder.name}`}
                      onClick={(e) => openEditModal(folder, e)}
                      className="w-9 h-9 -mr-1 -mt-0.5 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="编辑分类"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Folder Info */}
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      <button type="button" className="block truncate max-w-full cursor-pointer text-left">
                        {folder.name}
                      </button>
                    </h4>
                    {folder.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {folder.description}
                      </p>
                    )}
                  </div>

                  {/* Stats & Thin Progress Line */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex flex-wrap gap-1 items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums mb-1.5">
                      <span>
                        {stats.total} 题{stats.subfolders > 0 ? ` · ${stats.subfolders} 子类` : ''}
                      </span>
                      <span>{stats.percent}%</span>
                    </div>

                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 dark:bg-emerald-500 h-full rounded-full transition-all duration-300"
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : !currentFolderId ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 rounded-xl py-7 px-5 text-center">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              尚无学科分类
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              按科目或章节建立错题夹（如数学、物理、期末复习），便于归档与组卷
            </p>
          </div>
        ) : null}
      </section>

    {/* Create / Edit Folder Modal */}
    {isModalOpen && typeof document !== 'undefined' && createPortal(
        <div 
          style={{
            paddingTop: 'max(env(safe-area-inset-top, 0px), 32px)',
            paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 32px)',
            paddingLeft: '16px',
            paddingRight: '16px',
          }}
          className="fixed inset-0 z-[9999] flex justify-center items-start bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 mb-8 animate-scale-in">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <FolderIcon className="w-5 h-5 text-blue-600" />
              {editingFolder ? '编辑文件夹' : '新建文件夹'}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  文件夹名称 *
                </label>
                <input
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSave();
                    }
                  }}
                  placeholder="输入任意文件夹名称（如：数学、物理、高数、期末冲刺...）"
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  文件夹描述 (可选)
                </label>
                <input
                  type="text"
                  value={folderDesc}
                  onChange={(e) => setFolderDesc(e.target.value)}
                  placeholder="例如: 重点关注切线方程与极值点偏移..."
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  封面色调
                </label>
                <div className="flex gap-2">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setFolderColor(c);
                      }}
                      className={`w-7 h-7 rounded-full transition-transform ${folderColor === c ? 'scale-125 ring-2 ring-offset-2 ring-blue-500' : 'hover:scale-110'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    代表图标
                  </label>
                  <span className="text-[11px] text-slate-400">选择学科专属矢量图标</span>
                </div>
                <div className="space-y-3 max-h-44 overflow-y-auto pr-1">
                  {ICON_CATEGORIES.map((cat) => (
                    <div key={cat.name}>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                        {cat.name}
                      </span>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                        {cat.items.map((item) => {
                          const Comp = item.icon;
                          const isSelected = folderIcon === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onPointerDown={(e) => e.preventDefault()}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setFolderIcon(item.key);
                              }}
                              className={`p-2 rounded-xl flex flex-col items-center gap-1 border transition-all ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm scale-105'
                                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 hover:scale-102'
                              }`}
                              title={item.label}
                            >
                              <Comp className="w-4 h-4" />
                              <span className="text-[9px] leading-tight truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                {editingFolder ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`确定删除文件夹 "${editingFolder.name}" 及其所有子分类吗？`)) {
                        onDeleteFolder(editingFolder.id);
                        setIsModalOpen(false);
                      }
                    }}
                    className="flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    删除此文件夹
                  </button>
                ) : <div />}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="px-5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all"
                  >
                    {editingFolder ? '保存修改' : '确认创建文件夹'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
