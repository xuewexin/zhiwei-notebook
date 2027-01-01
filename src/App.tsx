import { selectQuestions, type BankSort, type TypeFilter } from './services/questionBank';
import { appStorage, isDemo } from './services/appStorage';
import { StudyTools } from './components/StudyTools';
import { dayKey } from './shared/review.js';
import React, { useState, useEffect, useMemo } from 'react';
const CapApp = typeof window !== 'undefined' ? (window as any).Capacitor?.Plugins?.App : null;
const StatusBar = typeof window !== 'undefined' ? (window as any).Capacitor?.Plugins?.StatusBar : null;
import { 
  Search, 
  Plus, 
  RefreshCw, 
  GitBranch, 
  SlidersHorizontal, 
  BookOpen, 
  Folder as FolderIcon,
  Moon,
  Sun,
  Layers,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarCheck,
  ArrowUpCircle,
  User,
  CloudOff
} from 'lucide-react';
import { Folder, Question, GitStatus, MasteryStatus } from './types';
import { api } from './api/client';
import { Sidebar } from './components/Sidebar';
import { FolderGrid } from './components/FolderGrid';
import { QuestionList } from './components/QuestionList';
import { QuestionDetail } from './components/QuestionDetail';
import { QuestionModal } from './components/QuestionModal';
import { GitSyncModal } from './components/GitSyncModal';
import { ImageViewerModal } from './components/ImageViewerModal';
import { OneNoteSyncIndicator } from './components/OneNoteSyncIndicator';
import { UpdateModal } from './components/UpdateModal';
import { UserProfileView } from './components/UserProfileView';
import { ReviewCheckinView } from './components/ReviewCheckinView';
import { ReviewSessionView } from './components/ReviewSessionView';
import { OnboardingTutorialModal, ONBOARDING_STORAGE_KEY } from './components/OnboardingTutorialModal';
import { reviewService, ReviewSettings } from './services/reviewService';
import { checkForUpdates, UpdateInfo, CURRENT_VERSION } from './services/updateService';
import { getAppearance, settingsService, ThemeColorKey, BackgroundConfig, UserProfile, THEME_PALETTES } from './services/settingsService';

export const App: React.FC = () => {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [bankLoaded, setBankLoaded] = useState(false);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]); // Global questions for stable sidebar badges
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [bankSort, setBankSort] = useState<BankSort>('recent');
  const workspaceRef = React.useRef<HTMLDivElement>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [wideLayout, setWideLayout] = useState(() => window.matchMedia('(min-width: 48rem)').matches);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 48rem)');
    const onLayoutChange = () => {
      setWideLayout(media.matches);
      setIsMobileSidebarOpen(false);
      setIsMobileSearchOpen(false);
    };
    media.addEventListener('change', onLayoutChange);
    return () => media.removeEventListener('change', onLayoutChange);
  }, []);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('question')) return params.get('question');
      if (params.has('tab')) return null;
      return appStorage.getItem('last_active_question_id');
    } catch {
      return null;
    }
  });
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(() => {
    try {
      const qId = new URLSearchParams(window.location.search).get('question');
      if (qId) {
        const raw = appStorage.getItem('zhiwei_questions_clean_v2');
        if (raw) {
          const qs = JSON.parse(raw);
          const found = qs.find((item: any) => item.id === qId);
          if (found) return found;
        }
      }
    } catch {}
    return null;
  });
  const [selectedMastery, setSelectedMastery] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'folders' | 'questions' | 'review' | 'profile'>(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'profile' || tab === 'questions' || tab === 'review') return tab;
    } catch {}
    return 'folders';
  });
  const [isReviewSessionActive, setIsReviewSessionActive] = useState(false);
  const [themeKey, setThemeKey] = useState<ThemeColorKey>(() => settingsService.getThemeColor());
  const currentTheme = THEME_PALETTES[themeKey] || THEME_PALETTES.blue;
  const [bgConfig, setBgConfig] = useState<BackgroundConfig>(() => settingsService.getBackground());
  const [userProfile, setUserProfile] = useState<UserProfile>(() => settingsService.getProfile());
  const [isGitNotConfiguredNoticeOpen, setIsGitNotConfiguredNoticeOpen] = useState(false);

  useEffect(() => {
    if (mobileTab !== 'review') setIsReviewSessionActive(false);
  }, [mobileTab]);

  const [appearance, setAppearance] = useState(getAppearance);
  React.useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      const dark = appearance === 'system' ? media.matches : appearance === 'dark';
      document.documentElement.classList.toggle('dark', dark);
    };
    update();
    if (appearance === 'system') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
  }, [appearance]);

  // Apply active theme color
  useEffect(() => {
    settingsService.applyThemeToDOM(themeKey);
  }, [themeKey]);
  
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Modals
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    try {
      return !appStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [isGitModalOpen, setIsGitModalOpen] = useState(false);
  const [viewerImageUrl, setViewerImageUrl] = useState<string | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  // Virtual Keyboard & Active Input Detection for Mobile Navigation Bar
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkKeyboard = () => {
      if (window.visualViewport) {
        const heightDiff = window.innerHeight - window.visualViewport.height;
        if (heightDiff > 120) {
          setIsKeyboardVisible(true);
          return;
        }
      }
      const activeEl = document.activeElement;
      const isInput = activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        (activeEl as HTMLElement).isContentEditable
      );
      if (!isInput) {
        setIsKeyboardVisible(false);
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        setIsKeyboardVisible(true);
      }
    };

    const onFocusOut = () => {
      setTimeout(() => {
        const activeEl = document.activeElement;
        const isInput = activeEl && (
          activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable
        );
        if (!isInput) {
          setIsKeyboardVisible(false);
        }
      }, 150);
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', checkKeyboard);
      window.visualViewport.addEventListener('scroll', checkKeyboard);
    }
    window.addEventListener('resize', checkKeyboard);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', checkKeyboard);
        window.visualViewport.removeEventListener('scroll', checkKeyboard);
      }
      window.removeEventListener('resize', checkKeyboard);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Smoothly transition and remove splash screen
  useEffect(() => {
    // Guarantee clean cache on version upgrade across mobile APK and WebView2
    try {
      const savedVersion = appStorage.getItem('zhiwei_installed_version');
      if (!isDemo && savedVersion !== CURRENT_VERSION) {
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then(regs => {
            for (const r of regs) r.unregister();
          });
        }
        if ('caches' in window) {
          caches.keys().then(keys => {
            for (const k of keys) caches.delete(k);
          });
        }
        appStorage.setItem('zhiwei_installed_version', CURRENT_VERSION);
      }
    } catch {}

    const splash = document.getElementById('app-splash');
    if (splash) {
      const timer = setTimeout(() => {
        splash.classList.add('splash-fade-out');
        setTimeout(() => {
          splash.remove();
        }, 650);
      }, 750);
      return () => clearTimeout(timer);
    }
  }, []);

  // Auto check for updates on startup (after 2.8s calm delay)
  useEffect(() => {
    if (isDemo) return;
    const timer = setTimeout(async () => {
      try {
        const res = await checkForUpdates({ checkIgnored: true });
        if (res && res.hasUpdate) {
          setUpdateInfo(res);
          setIsUpdateModalOpen(true);
        }
      } catch (err) {
        console.warn('Auto update check failed:', err);
      }
    }, 2800);
    return () => clearTimeout(timer);
  }, []);

  const handleManualCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    setSyncNotice('正在比对 GitHub 官方仓库最新版本...');
    try {
      const res = await checkForUpdates({ checkIgnored: false });
      if (res && res.hasUpdate) {
        setUpdateInfo(res);
        setIsUpdateModalOpen(true);
        setSyncNotice(`发现新版本 v${res.latestVersion}！`);
      } else {
        setSyncNotice(`当前已是最新版本 (v${CURRENT_VERSION})`);
      }
      setTimeout(() => setSyncNotice(null), 3500);
    } catch (err) {
      setSyncNotice('检测更新失败，请检查网络');
      setTimeout(() => setSyncNotice(null), 3500);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  // Auto-restore or sync selected question from loaded list
  useEffect(() => {
    if (selectedQuestionId && allQuestions.length > 0) {
      const found = allQuestions.find(q => q.id === selectedQuestionId);
      if (found) {
        setSelectedQuestion(found);
      }
    }
  }, [allQuestions, selectedQuestionId]);

  // Load initial data
  useEffect(() => {
    loadFolders();
    loadAllQuestions();
    loadGitStatus();
  }, []);

  // 1. Android Status Bar Theme Adaptation (white background with notch inset handling)
  useEffect(() => {
    try {
      if (StatusBar) {
        StatusBar.setStyle?.({ style: 'LIGHT' });
        StatusBar.setBackgroundColor?.({ color: '#ffffff' });
        StatusBar.setOverlaysWebView?.({ overlay: true });
      }
    } catch (e) {
      // Ignored outside native container
    }
  }, []);

  // 2. Android Hardware / Gesture Back Button Interception
  useEffect(() => {
    let backHandler: any;
    let lastBackPress = 0;
    try {
      if (CapApp?.addListener) {
        backHandler = CapApp.addListener('backButton', () => {
        const guide = document.querySelector<HTMLDialogElement>('dialog[data-zw-feature-guide-open]');
        if (guide?.open) {
          guide.querySelector<HTMLButtonElement>('[aria-label="关闭教程"]')?.click();
          return;
        }
        // Priority 0: Close Onboarding Tutorial Modal
        if (isOnboardingOpen) {
          setIsOnboardingOpen(false);
          try {
            appStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
          } catch {}
          return;
        }
        // Priority 1: Close lightbox image viewer
        if (viewerImageUrl) {
          setViewerImageUrl(null);
          return;
        }
        // Priority 2: Close QuestionModal
        if (isQuestionModalOpen) {
          setIsQuestionModalOpen(false);
          return;
        }
        // Priority 3: Close GitSyncModal
        if (isGitModalOpen) {
          setIsGitModalOpen(false);
          return;
        }
        // Priority 4: Close mobile sidebar drawer
        if (isMobileSidebarOpen) {
          setIsMobileSidebarOpen(false);
          return;
        }
        // Priority 4.5: Close mobile search bar
        if (isMobileSearchOpen) {
          setIsMobileSearchOpen(false);
          setSearchQuery('');
          return;
        }
        // Priority 5: Exit QuestionDetail back to QuestionList
        if (selectedQuestion) {
          handleSelectQuestion(null);
          return;
        }
        if (isReviewSessionActive) {
          setIsReviewSessionActive(false);
          return;
        }
        if (mobileTab === 'profile' || mobileTab === 'review') {
          setMobileTab('folders');
          return;
        }
        // Priority 6: Return from subfolder to all questions
        if (currentFolderId) {
          setCurrentFolderId(null);
          return;
        }
        // Priority 7: Exit App at root - require double tap within 2000ms
        const now = Date.now();
        if (now - lastBackPress < 2000) {
          CapApp?.exitApp?.();
        } else {
          lastBackPress = now;
          setSyncNotice('再按一次返回键退出知微错题');
          setTimeout(() => setSyncNotice(null), 2000);
        }
      });
    }
  } catch (err) {
      // Ignored outside native container
    }

    return () => {
      if (backHandler && backHandler.remove) {
        backHandler.remove();
      }
    };
  }, [isOnboardingOpen, viewerImageUrl, isQuestionModalOpen, isGitModalOpen, isMobileSidebarOpen, isMobileSearchOpen, selectedQuestion, mobileTab, isReviewSessionActive, currentFolderId]);

  const loadFolders = async () => {
    try {
      const data = await api.getFolders();
      setFolders(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('加载文件夹失败:', e);
      setFolders([]);
    }
  };

  const loadAllQuestions = async () => {
    try {
      const data = await api.getQuestions({});
      setAllQuestions(Array.isArray(data) ? data : []);
      setBankLoaded(true);
    } catch (e) {
      console.error('加载全部错题失败:', e);
    }
  };

  const loadGitStatus = async () => {
    try {
      const st = await api.getGitStatus();
      setGitStatus(st);
    } catch (e) {
      console.error('加载 Git 状态失败:', e);
    }
  };

  React.useLayoutEffect(() => {
    workspaceRef.current?.scrollTo(0, 0);
  }, [mobileTab, currentFolderId, selectedMastery, isReviewSessionActive]);

  // A new scope starts with all types. Returning from a detail keeps the filters.
  useEffect(() => {
    setTypeFilter('all');
  }, [currentFolderId, selectedMastery, mobileTab]);

  const handleCreateFolder = async (folderData: Partial<Folder>) => {
    try {
      const created = await api.createFolder(folderData);
      setFolders(prev => {
        const filtered = prev.filter(f => f.id !== created.id);
        return [...filtered, created];
      });
      setSyncNotice(`已创建文件夹: ${created.name}`);
      setTimeout(() => setSyncNotice(null), 2500);
      loadFolders();
    } catch (e: any) {
      alert('创建文件夹失败: ' + (e?.message || '未知错误'));
    }
  };

  const handleUpdateFolder = async (id: string, folderData: Partial<Folder>) => {
    try {
      const updated = await api.updateFolder(id, folderData);
      setFolders(prev => prev.map(f => f.id === id ? updated : f));
      setSyncNotice(`已修改文件夹: ${updated.name}`);
      setTimeout(() => setSyncNotice(null), 2500);
      loadFolders();
    } catch (e: any) {
      alert('更新文件夹失败: ' + (e?.message || '未知错误'));
    }
  };

  const handleDeleteFolder = async (id: string) => {
    try {
      const res = await api.deleteFolder(id);
      const deletedSet = new Set(res.deletedFolderIds);
      setFolders(prev => prev.filter(f => !deletedSet.has(f.id)));
      if (currentFolderId && deletedSet.has(currentFolderId)) {
        setCurrentFolderId(null);
      }
      await loadAllQuestions();
      setTimeout(loadGitStatus, 800);
      setTimeout(loadGitStatus, 3200);
    } catch (e: any) {
      alert('删除文件夹失败: ' + e.message);
    }
  };

  const openSyncSettings = () => {
    if (isDemo) {
      setSyncNotice('请退出演示后再设置同步');
      setTimeout(() => setSyncNotice(null), 3000);
      return;
    }
    setIsGitModalOpen(true);
  };

  const handleQuickSync = async () => {
    if (!gitStatus || !gitStatus.isRepo) {
      setIsGitNotConfiguredNoticeOpen(true);
      return;
    }
    setIsSyncing(true);
    setSyncNotice('正在与 Git 云端仓库同步中...');
    try {
      const res = await api.syncGit();
      if (res.success) {
        setSyncNotice('云端同步成功！已更新最新数据');
        loadFolders();
        loadAllQuestions();
        loadGitStatus();
      } else {
        setSyncNotice('同步遇到问题，请检查仓库配置');
      }
      setTimeout(() => setSyncNotice(null), 3500);
    } catch (e: any) {
      setSyncNotice('同步异常: ' + e.message);
      setTimeout(() => setSyncNotice(null), 3500);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleQuickPull = async () => {
    if (!gitStatus || !gitStatus.isRepo) {
      setIsGitNotConfiguredNoticeOpen(true);
      return;
    }
    setIsSyncing(true);
    setSyncNotice('正在从云端拉取最新错题...');
    try {
      const res = await api.pullGit();
      if (res.success) {
        setSyncNotice('云端拉取完成！已获取最新数据');
        loadFolders();
        loadAllQuestions();
        loadGitStatus();
      } else {
        setSyncNotice('拉取提示: ' + (res.message || ''));
      }
      setTimeout(() => setSyncNotice(null), 3000);
    } catch (e: any) {
      setSyncNotice('拉取异常: ' + e.message);
      setTimeout(() => setSyncNotice(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleQuickPush = async () => {
    if (!gitStatus || !gitStatus.isRepo) {
      setIsGitNotConfiguredNoticeOpen(true);
      return;
    }
    setIsSyncing(true);
    setSyncNotice('正在向云端推送本地错题...');
    try {
      const res = await api.pushGit();
      if (res.success) {
        setSyncNotice('本地错题已成功同步推送到云端！');
        loadGitStatus();
      } else {
        setSyncNotice('推送失败: ' + (res.message || ''));
      }
      setTimeout(() => setSyncNotice(null), 3000);
    } catch (e: any) {
      setSyncNotice('推送异常: ' + e.message);
      setTimeout(() => setSyncNotice(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectQuestion = (q: Question | null) => {
    setSelectedQuestion(q);
    try {
      if (q) {
        appStorage.setItem('last_active_question_id', q.id);
        setSelectedQuestionId(q.id);
      } else {
        appStorage.removeItem('last_active_question_id');
        setSelectedQuestionId(null);
      }
    } catch {}
  };

  const handleQuestionCreated = (newQ: Question) => {
    setAllQuestions(prev => [newQ, ...prev]);
    handleSelectQuestion(newQ);
    setTimeout(loadGitStatus, 800);
    setTimeout(loadGitStatus, 3200);
  };

  const handleQuestionUpdated = (updatedQ: Question) => {
    setAllQuestions(prev => prev.map(q => q.id === updatedQ.id ? updatedQ : q));
    // Updating a rating or a list item must not navigate to its detail view.
    setSelectedQuestion(current => current?.id === updatedQ.id ? updatedQ : current);
    setTimeout(loadGitStatus, 800);
    setTimeout(loadGitStatus, 3200);
  };

  const handleQuestionDeleted = async (id: string) => {
    try {
      await api.deleteQuestion(id);
      setAllQuestions(prev => prev.filter(q => q.id !== id));
      handleSelectQuestion(null);
      setTimeout(loadGitStatus, 800);
      setTimeout(loadGitStatus, 3200);
    } catch (e: any) {
      alert('删除错题失败: ' + e.message);
    }
  };

  const currentFolder = folders.find(f => f.id === currentFolderId);

  // Ebbinghaus Daily Review Settings & Memory Curve calculations
  const [reviewSettings, setReviewSettings] = useState<ReviewSettings>(() => reviewService.getReviewSettings());

  const [reviewDay, setReviewDay] = useState(() => dayKey(new Date()));
  const [extraQuota, setExtraQuota] = useState(0);
  useEffect(() => {
    const refreshDay = () => {
      const today = dayKey(new Date());
      if (today !== reviewDay) {
        setReviewDay(today);
        setExtraQuota(0);
      }
    };
    const timer = window.setInterval(refreshDay, 30000);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [reviewDay]);

  const dailyReviewResult = useMemo(() => {
    return reviewService.getDailyReviewQuestions(allQuestions, {
      ...reviewSettings, dailyQuota: reviewSettings.dailyQuota + extraQuota
    });
  }, [allQuestions, reviewSettings, reviewDay, extraQuota]);

  const weekPlan = useMemo(() => dailyReviewResult.forecast(), [dailyReviewResult]);
  const dueTodayQuestions = dailyReviewResult.reviewQuestions;
  const remainingReviewCount = useMemo(() => {
    return reviewService.getRemainingDueCount(dueTodayQuestions);
  }, [dueTodayQuestions]);

  const displayQuestions = useMemo(() => selectQuestions(allQuestions, folders, {
    folderId: currentFolderId, mastery: selectedMastery, search: searchQuery,
    type: typeFilter, sort: bankSort,
  }), [allQuestions, folders, currentFolderId, selectedMastery, searchQuery, typeFilter, bankSort, reviewDay]);

  const showOverview = !selectedQuestion && mobileTab === 'folders' && !currentFolderId && !selectedMastery && !searchQuery.trim();
  const startFromHome = () => {
    setMobileTab('review');
    setIsReviewSessionActive(remainingReviewCount > 0);
  };

  const canSearch = !selectedQuestion && (mobileTab === 'folders' || mobileTab === 'questions');
  const activePageTitle = canSearch && searchQuery.trim()
    ? '搜索结果'
    : selectedQuestion
    ? (selectedQuestion.title || '错题详情')
    : mobileTab === 'profile'
    ? '个人主页'
    : mobileTab === 'review'
    ? '今日复盘'
    : currentFolder
    ? currentFolder.name
    : selectedMastery
    ? (selectedMastery === 'mastered' ? '已掌握错题' : selectedMastery === 'reviewing' ? '攻克中错题' : '未掌握错题')
    : mobileTab === 'questions'
    ? '全部错题'
    : '学习首页';

  const activePageMeta = selectedQuestion || isReviewSessionActive || mobileTab === 'profile'
    ? ''
    : mobileTab === 'review'
    ? `待复盘 ${remainingReviewCount} 题`
    : `${displayQuestions.length} 题`;

  return (
    <div className="flex h-screen w-screen bg-[#f7f6f2] dark:bg-slate-950 overflow-hidden text-slate-800 dark:text-slate-100 font-sans pb-[env(safe-area-inset-bottom,0px)] relative">
      {/* Optional Custom Background Wallpaper */}
      {bgConfig.imageUrl && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-cover bg-center bg-no-repeat transition-opacity duration-500"
          style={{
            backgroundImage: `url(${bgConfig.imageUrl})`,
            opacity: bgConfig.opacity
          }}
        />
      )}

      {/* 1. Sleek Left Sidebar with stable global counts and mobile drawer */}
      {(wideLayout ? !isDesktopSidebarCollapsed : isMobileSidebarOpen) && (
        <Sidebar
          atHome={showOverview}
          dueTodayCount={remainingReviewCount}
          folders={folders}
          allQuestions={allQuestions}
          currentFolderId={currentFolderId}
          selectedMastery={mobileTab === 'review' ? 'due_today' : selectedMastery}
          gitStatus={gitStatus}
          onSelectFolder={(fId) => {
            setMobileTab('folders');
            setIsReviewSessionActive(false);
            setTypeFilter('all');
            setSearchQuery('');
            setCurrentFolderId(fId);
            setSelectedMastery(null);
            handleSelectQuestion(null);
          }}
          onSelectMastery={(m) => {
            setSearchQuery('');
            setTypeFilter('all');
            setMobileTab(m === 'due_today' ? 'review' : 'questions');
            setIsReviewSessionActive(false);
            setCurrentFolderId(null);
            setSelectedMastery(m === 'due_today' ? null : m);
            handleSelectQuestion(null);
          }}
          onOpenCreateQuestion={() => setIsQuestionModalOpen(true)}
          onOpenGitModal={openSyncSettings}
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* 2. Main Workspace */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header Bar - Optimized for Mobile & Desktop (safe from camera notch/island) */}
        <header
          style={{ paddingTop: (window as any).Capacitor?.isNativePlatform?.()
            ? 'max(env(safe-area-inset-top, 0px), 42px)'
            : 'env(safe-area-inset-top, 0px)' }}
          className="relative z-30 min-h-14 box-content px-3.5 sm:px-4 lg:px-6 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-4 shrink-0"
        >
          {/* Mobile Top Header (Hidden on Desktop) */}
          {canSearch && isMobileSearchOpen ? (
            <div className="flex items-center gap-2 w-full md:hidden">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="搜索错题"
                  placeholder="搜索标题、题干、来源或错因"
                  className="w-full text-xs pl-8 pr-8 py-2 bg-[#f7f6f2] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-blue-500 text-slate-800 dark:text-slate-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="清空搜索"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 p-1.5 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMobileSearchOpen(false);
                  setSearchQuery('');
                }}
                className="min-h-[36px] text-xs font-semibold text-blue-600 dark:text-blue-400 px-2 py-1 whitespace-nowrap cursor-pointer"
              >
                取消
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full md:hidden">
              {/* Left: Top-left Drawer Button + Clean Title */}
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  aria-label="打开学科分类抽屉"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="w-10 h-10 -ml-1.5 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
                  title="打开学科分类抽屉"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <h1 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {mobileTab === 'folders' && !currentFolder && !selectedQuestion && !searchQuery.trim()
                      ? '全部科目'
                      : activePageTitle}
                  </h1>
                  {!selectedQuestion && !isReviewSessionActive && mobileTab !== 'profile' && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {mobileTab === 'review'
                        ? `待复盘 ${remainingReviewCount}`
                        : mobileTab === 'folders' && !currentFolder && !searchQuery.trim()
                        ? `${folders.length} 科`
                        : `${displayQuestions.length} 题`}
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Quick Search + Sync */}
              <div className="flex items-center gap-1 shrink-0">
                {syncNotice && (
                  <div className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md truncate max-w-[100px]">
                    {syncNotice}
                  </div>
                )}

                {canSearch && (
                  <button
                    type="button"
                    aria-label="搜索错题"
                    onClick={() => setIsMobileSearchOpen(true)}
                    className="w-10 h-10 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    title="搜索错题"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                )}

                {!isDemo && (
                  <OneNoteSyncIndicator
                    gitStatus={gitStatus}
                    isSyncing={isSyncing}
                    onSyncNow={handleQuickSync}
                    onPullNow={handleQuickPull}
                    onPushNow={handleQuickPush}
                    onOpenSettings={openSyncSettings}
                  />
                )}
              </div>
            </div>
          )}

          {/* Desktop/Tablet Header (Hidden on Mobile) */}
          <div className="hidden md:flex items-center justify-between gap-2 lg:gap-4 w-full">
            {/* Left: Sidebar Toggle + Current View Context Heading */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                aria-label={isDesktopSidebarCollapsed ? '展开分类侧栏' : '折叠分类侧栏'}
                onClick={() => setIsDesktopSidebarCollapsed(prev => !prev)}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                title={isDesktopSidebarCollapsed ? '展开分类侧栏' : '折叠侧栏'}
              >
                {isDesktopSidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>

              <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate max-w-[220px] lg:max-w-xs">
                  {activePageTitle}
                </h2>
                {activePageMeta && (
                  <span className="hidden lg:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {activePageMeta}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Search + Sync + Utilities + Primary Record Action */}
            <div className="flex items-center gap-1.5 lg:gap-2.5 shrink-0">
              {syncNotice && (
                <div role="status" className="absolute z-30 top-full right-4 shadow-sm text-xs font-medium px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg truncate max-w-[180px]">
                  {syncNotice}
                </div>
              )}

              {/* Desktop Search bar */}
              {canSearch && (
                <div className="w-36 lg:w-52 xl:w-64 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="搜索错题"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索题目、来源、错因"
                    className="w-full h-9 text-xs pl-8 pr-7 bg-[#f7f6f2] dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 rounded-lg focus:outline-none text-slate-800 dark:text-slate-100 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="清空搜索"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}

              {!isDemo && (
                <>
                  <OneNoteSyncIndicator
                    gitStatus={gitStatus}
                    isSyncing={isSyncing}
                    onSyncNow={handleQuickSync}
                    onPullNow={handleQuickPull}
                    onPushNow={handleQuickPush}
                    onOpenSettings={openSyncSettings}
                  />

                  <button
                    type="button"
                    aria-label="检测软件更新"
                    onClick={handleManualCheckUpdate}
                    disabled={isCheckingUpdate}
                    className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title={`检测软件更新 (当前 v${CURRENT_VERSION})`}
                  >
                    <ArrowUpCircle className={`w-4 h-4 ${isCheckingUpdate ? 'animate-spin text-blue-600' : ''}`} />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  handleSelectQuestion(null);
                  setMobileTab(prev => prev === 'profile' ? 'folders' : 'profile');
                }}
                className={`h-9 flex items-center gap-2 px-1.5 xl:px-2.5 rounded-lg transition-colors cursor-pointer border ${
                  mobileTab === 'profile'
                    ? 'bg-slate-100 dark:bg-slate-800 font-semibold border-slate-300 dark:border-slate-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-700/80'
                }`}
                style={mobileTab === 'profile' ? { color: currentTheme.primary, borderColor: `${currentTheme.primary}55` } : {}}
                title="个人主页与系统设置"
              >
                <img
                  src={userProfile.avatar || '/app-icon.png'}
                  alt={userProfile.name || '知微学者'}
                  className="w-5 h-5 rounded-full object-cover border border-slate-300/60 dark:border-slate-600 shrink-0"
                />
                <span className="hidden xl:inline text-xs font-medium truncate max-w-[84px]">
                  {userProfile.name || '知微学者'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsQuestionModalOpen(true)}
                className="h-9 flex items-center gap-1.5 px-2 lg:px-3.5 text-xs font-semibold text-white rounded-lg hover:opacity-92 transition-opacity cursor-pointer"
                style={{ backgroundColor: currentTheme.primary }}
              >
                <Plus className="w-4 h-4" />
                <span>录入错题</span>
              </button>
            </div>
          </div>
        </header>

        {isDemo && (
          <div className="relative flex shrink-0 items-center justify-between gap-1 bg-blue-50 dark:bg-blue-950 px-3 sm:px-6 text-xs text-blue-900 dark:text-blue-100 print:hidden">
            <span><strong>示例题库</strong> · 修改不保存</span>
            <div className="flex gap-2 items-center">
              <button className="min-h-9 px-1 hover:underline" onClick={() => window.location.reload()}>重置</button>
              <a className="py-2 font-semibold hover:underline" href="?nosplash=1&tab=folders">退出演示</a>
            </div>
          </div>
        )}

        {/* Workspace Body: Profile View OR Detail View OR Folders / Questions */}
        <div ref={workspaceRef} className="flex-1 overflow-y-auto p-3 sm:p-6 pb-24 md:pb-6 relative z-10">
          {!isDemo && (mobileTab === 'profile' || (mobileTab === 'folders' && !selectedQuestion && bankLoaded && allQuestions.length === 0)) && (
            <div className="relative max-w-4xl mx-auto mb-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
              <span className="leading-5 text-slate-600 dark:text-slate-300">用示例题试试复盘和组卷，操作不会影响你的题库。</span>
              <a href="?demo=1" className="shrink-0 py-2 font-semibold text-blue-700 dark:text-blue-300 hover:underline">体验示例题库</a>
            </div>
          )}
          {mobileTab === 'profile' ? (
            <UserProfileView
              questions={allQuestions}
              folders={folders}
              onOpenGitModal={openSyncSettings}
              onRefreshData={() => {
                loadFolders();
                loadAllQuestions();
              }}
              onCheckUpdate={handleManualCheckUpdate}
              onBackToQuestions={() => setMobileTab('folders')}
              onProfileUpdated={(p) => setUserProfile(p)}
              onBackgroundUpdated={(bg) => setBgConfig(bg)}
              appearance={appearance}
              onAppearanceChange={mode => {
                setAppearance(mode);
                try {
                  if (mode === 'system') appStorage.removeItem('theme');
                  else appStorage.setItem('theme', mode);
                } catch {
                  setSyncNotice('外观已切换，本次设置无法保存');
                  setTimeout(() => setSyncNotice(null), 3000);
                }
              }}
              onThemeUpdated={(t) => setThemeKey(t)}
              onOpenTutorial={() => setIsOnboardingOpen(true)}
            />
          ) : isReviewSessionActive ? (
            <ReviewSessionView
              currentTheme={currentTheme}
              questions={dueTodayQuestions}
              folders={folders}
              onBack={() => setIsReviewSessionActive(false)}
              onQuestionUpdated={handleQuestionUpdated}
              onViewImage={(url) => setViewerImageUrl(url)}
            />
          ) : selectedQuestion ? (
            <QuestionDetail
              question={selectedQuestion}
              folder={folders.find(f => f.id === selectedQuestion.folderId)}
              allFolders={folders}
              onBack={() => handleSelectQuestion(null)}
              onUpdate={handleQuestionUpdated}
              onDelete={handleQuestionDeleted}
              onViewImage={(url) => setViewerImageUrl(url)}
              currentTheme={currentTheme}
            />
          ) : (
            <div className="max-w-5xl mx-auto space-y-5">
              {mobileTab !== 'review' && (
                <StudyTools
                  overview={showOverview && bankLoaded && allQuestions.length > 0 ? {
                    remaining: remainingReviewCount,
                    completed: dueTodayQuestions.length - remainingReviewCount,
                    hasMoreDue: dailyReviewResult.hasMoreDue,
                    onStart: startFromHome,
                  } : undefined}
                  weekPlan={weekPlan}
                  folders={folders}
                  questions={allQuestions}
                  currentFolderId={currentFolderId}
                  onImported={loadAllQuestions}
                />
              )}
              {/* Ebbinghaus Review & Checkin Streak Calendar (when Review Mode is active) */}
              {mobileTab === 'review' && (
                <ReviewCheckinView
                  currentTheme={currentTheme}
                  reviewQuestions={dueTodayQuestions}
                  folders={folders}
                  allQuestions={allQuestions}
                  hasMoreDue={dailyReviewResult.hasMoreDue}
                  onStartExtraPractice={() => {
                    setExtraQuota(n => Math.max(n, dueTodayQuestions.length - reviewSettings.dailyQuota) + reviewSettings.dailyQuota);
                    setIsReviewSessionActive(true);
                  }}
                  onStartReview={() => {
                    setIsReviewSessionActive(true);
                  }}
                  onViewAllQuestions={() => {
                    setMobileTab('questions');
                    setSearchQuery('');
                    setCurrentFolderId(null);
                    setSelectedMastery(null);
                  }}
                  onQuestionUpdated={handleQuestionUpdated}
                  onSelectQuestion={handleSelectQuestion}
                  onSettingsChange={settings => { setExtraQuota(0); setReviewSettings(settings); }}
                />
              )}

              {/* Keep search and the flat list focused on matching questions. */}
              {mobileTab === 'folders' && !searchQuery.trim() && (
                <FolderGrid
                  currentFolderId={currentFolderId}
                  folders={folders}
                  questions={allQuestions}
                  onSelectFolder={(fId) => setCurrentFolderId(fId)}
                  onCreateFolder={handleCreateFolder}
                  onUpdateFolder={handleUpdateFolder}
                  onDeleteFolder={handleDeleteFolder}
                />
              )}

              {/* 2. Questions in this Category or Flat List */}
              {/* On mobile: if on 'folders' and currentFolderId is null, keep focus on folder covers; otherwise show questions */}
              {mobileTab !== 'review' && (mobileTab === 'questions' || currentFolderId !== null || wideLayout || !!searchQuery) && (
                <QuestionList
                  questions={displayQuestions}
                  typeFilter={typeFilter}
                  onTypeFilter={setTypeFilter}
                  sort={bankSort}
                  onSort={setBankSort}
                  hasSearch={!!searchQuery.trim() || !!selectedMastery}
                  onClearFilters={() => {
                    setSearchQuery('');
                    setSelectedMastery(null);
                    setTypeFilter('all');
                    setBankSort('recent');
                  }}
                  folders={folders}
                  currentFolderId={currentFolderId}
                  onSelectQuestion={handleSelectQuestion}
                  onOpenCreateModal={() => setIsQuestionModalOpen(true)}
                  onQuestionUpdated={handleQuestionUpdated}
                  currentTheme={currentTheme}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* 3. Mobile Bottom Navigation Bar (5 Streamlined Tabs) */}
      <nav
        aria-label="底部主导航"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 pb-[max(env(safe-area-inset-bottom,0px),4px)] transition-opacity duration-200 ${
          isKeyboardVisible || isQuestionModalOpen || isGitModalOpen || !!viewerImageUrl || isUpdateModalOpen
            ? 'hidden pointer-events-none'
            : 'block'
        }`}
      >
        <div className="w-full max-w-md mx-auto grid grid-cols-5 items-center h-15 px-1.5">
          {/* Tab 1: 全部科目 */}
          <button
            type="button"
            onClick={() => {
              setMobileTab('folders');
              setCurrentFolderId(null);
              setSearchQuery('');
              setIsMobileSearchOpen(false);
              setSelectedMastery(null);
              handleSelectQuestion(null);
            }}
            className={`min-h-[48px] col-span-1 flex flex-col items-center justify-center py-1 rounded-lg cursor-pointer transition-colors select-none ${
              mobileTab === 'folders' && !selectedQuestion
                ? 'font-semibold dark:!text-blue-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
            style={mobileTab === 'folders' && !selectedQuestion ? { color: currentTheme.primary } : {}}
          >
            <FolderIcon className="w-5 h-5 mb-0.5" strokeWidth={1.85} />
            <span className="text-[11px] leading-tight whitespace-nowrap">科目</span>
          </button>

          {/* Tab 2: 全部错题 */}
          <button
            type="button"
            onClick={() => {
              setMobileTab('questions');
              handleSelectQuestion(null);
              setCurrentFolderId(null);
              setSelectedMastery(null);
            }}
            className={`min-h-[48px] col-span-1 flex flex-col items-center justify-center py-1 rounded-lg cursor-pointer transition-colors select-none ${
              mobileTab === 'questions' && !selectedQuestion
                ? 'font-semibold dark:!text-blue-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
            style={mobileTab === 'questions' && !selectedQuestion ? { color: currentTheme.primary } : {}}
          >
            <BookOpen className="w-5 h-5 mb-0.5" strokeWidth={1.85} />
            <span className="text-[11px] leading-tight whitespace-nowrap">错题</span>
          </button>

          {/* Center Record Action */}
          <div className="col-span-1 flex items-center justify-center">
            <button
              type="button"
              aria-label="录入新错题"
              onClick={() => setIsQuestionModalOpen(true)}
              className="w-11 h-10 rounded-xl text-white flex items-center justify-center hover:opacity-92 transition-opacity cursor-pointer"
              style={{ backgroundColor: currentTheme.primary }}
              title="录入新错题"
            >
              <Plus className="w-5 h-5" strokeWidth={2.25} />
            </button>
          </div>

          {/* Tab 4: 今日复盘 */}
          <button
            type="button"
            onClick={() => {
              setMobileTab('review');
              handleSelectQuestion(null);
              setIsReviewSessionActive(false);
            }}
            className={`min-h-[48px] col-span-1 flex flex-col items-center justify-center py-1 rounded-lg cursor-pointer transition-colors select-none relative ${
              mobileTab === 'review' && !selectedQuestion && !isReviewSessionActive
                ? 'font-semibold dark:!text-blue-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
            style={mobileTab === 'review' && !selectedQuestion && !isReviewSessionActive ? { color: currentTheme.primary } : {}}
          >
            <div className="relative">
              <CalendarCheck className="w-5 h-5 mb-0.5" strokeWidth={1.85} />
              {remainingReviewCount > 0 && (
                <span className="absolute -top-1 -right-2.5 bg-rose-600 text-white text-[9px] font-bold px-1.5 py-0.5 leading-none rounded-full min-w-[16px] text-center tabular-nums">
                  {remainingReviewCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-tight whitespace-nowrap">今日复盘</span>
          </button>

          {/* Tab 5: 个人主页 */}
          <button
            type="button"
            onClick={() => {
              handleSelectQuestion(null);
              setMobileTab('profile');
            }}
            className={`min-h-[48px] col-span-1 flex flex-col items-center justify-center py-1 rounded-lg cursor-pointer transition-colors select-none ${
              mobileTab === 'profile'
                ? 'font-semibold dark:!text-blue-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-normal'
            }`}
            style={mobileTab === 'profile' ? { color: currentTheme.primary } : {}}
          >
            <User className="w-5 h-5 mb-0.5" strokeWidth={1.85} />
            <span className="text-[11px] leading-tight whitespace-nowrap">我的</span>
          </button>
        </div>
      </nav>

      {/* MODALS */}
      {/* 1. Create Question Modal */}
      <QuestionModal
        isOpen={isQuestionModalOpen}
        currentFolderId={currentFolderId}
        folders={folders}
        onClose={() => setIsQuestionModalOpen(false)}
        onCreated={handleQuestionCreated}
      />

      {/* 2. Git Cloud Sync Modal */}
      <GitSyncModal
        isOpen={isGitModalOpen}
        onClose={() => setIsGitModalOpen(false)}
        onSyncSuccess={() => {
          loadFolders();
          loadGitStatus();
        }}
      />

      {/* 3. Fullscreen Lightbox Image Viewer */}
      <ImageViewerModal
        isOpen={!!viewerImageUrl}
        imageUrl={viewerImageUrl || ''}
        onClose={() => setViewerImageUrl(null)}
      />

      {/* 4. Auto Update Modal */}
      {updateInfo && (
        <UpdateModal
          updateInfo={updateInfo}
          isOpen={isUpdateModalOpen}
          onClose={() => setIsUpdateModalOpen(false)}
        />
      )}

      {/* 5. Git Not Configured Alert Modal */}
      {isGitNotConfiguredNoticeOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
              <CloudOff className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              未配置 Git 云端同步仓库
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
              当前尚未关联 Gitee 或 GitHub 远程仓库，无法进行多端数据双向同步。<br />
              请先在 Git 仓库设置中填入您的仓库 HTTPS 地址与 Personal Access Token，配置完成后即可自动同步。
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsGitNotConfiguredNoticeOpen(false)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                稍后配置
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsGitNotConfiguredNoticeOpen(false);
                  setIsGitModalOpen(true);
                }}
                className="px-5 py-2.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>立即配置 Git 仓库</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Onboarding Swiping Tutorial Modal (First launch only) */}
      <OnboardingTutorialModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        currentTheme={currentTheme}
      />
    </div>
  );
};
export default App;
