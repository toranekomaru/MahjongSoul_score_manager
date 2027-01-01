import React, { useState, useEffect, useMemo } from 'react';
import {
  Settings as SettingsIcon,
  BarChart3,
  List,
  User,
  Sun,
  Moon,
  TrendingUp,
  CandlestickChart as CandlestickChartIcon,
  Target,
  CalendarRange,
  Trophy,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  ClipboardPaste,
} from 'lucide-react';
import { useGameData } from './hooks/useGameData';
import { rankConfig } from './lib/mahjongLogic';
import GameFormCompact from './components/GameFormCompact';
import GameList from './components/GameList';
import PerformanceComment from './components/PerformanceComment';
import StatsByCondition from './components/StatsByCondition';
import RatingGraph from './components/RatingGraph';
import CandlestickChart from './components/CandlestickChart';
import DanSimulator from './components/DanSimulator';
import StatsByDayOfWeek from './components/StatsByDayOfWeek';
import RecordsRoom from './components/RecordsRoom';
import SettingsPanel from './components/Settings';
import KoromoImportModal from './components/KoromoImportModal';
import ErrorBoundary from './components/ErrorBoundary';
import AppLogo from './components/AppLogo';

type Tab = 'list' | 'stats' | 'candlestick' | 'chart' | 'dayofweek' | 'records' | 'simulator' | 'settings';

const NAV_ITEMS: { id: Tab; icon: React.ReactNode; label: string; shortLabel: string }[] = [
  { id: 'list', icon: <List size={16} />, label: '対局履歴', shortLabel: '履歴' },
  { id: 'stats', icon: <BarChart3 size={16} />, label: '基本集計', shortLabel: '集計' },
  { id: 'candlestick', icon: <CandlestickChartIcon size={16} />, label: 'ロウソク足', shortLabel: 'ロウソク' },
  { id: 'chart', icon: <TrendingUp size={16} />, label: '推移チャート', shortLabel: '推移' },
  { id: 'dayofweek', icon: <CalendarRange size={16} />, label: '曜日・時間・打数', shortLabel: '傾向' },
  { id: 'records', icon: <Trophy size={16} />, label: '記録室', shortLabel: '記録' },
  { id: 'simulator', icon: <Target size={16} />, label: '昇段試算', shortLabel: '試算' },
  { id: 'settings', icon: <SettingsIcon size={16} />, label: '初期設定', shortLabel: '設定' },
];

function App() {
  const {
    settings,
    records,
    currentRank,
    currentPt,
    loading,
    refresh,
    handleSaveSettings,
    handleAddRecord,
    handleBulkAddRecords,
    handleUpdateRecord,
    handleDeleteRecord,
    handleClearAll,
  } = useGameData();

  const [activeTab, setActiveTab] = useState<Tab>('list');
  const [quickBarOverride, setQuickBarOverride] = useState<boolean | null>(null);
  const [isKoromoModalOpen, setIsKoromoModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch { /* ignore storage errors */ }
  }, [isDark]);

  const avgRank = useMemo(() => {
    if (records.length === 0) return null;
    const sum = records.reduce((acc, r) => acc + r.rank, 0);
    return sum / records.length;
  }, [records]);

  if (loading || !settings) {
    return (
      <div className="min-h-screen flex items-center justify-center text-indigo-500 font-semibold text-sm">
        Loading Database...
      </div>
    );
  }

  const currentPromoPt = rankConfig[currentRank].promotion;
  const rankProgressPct = Math.max(0, Math.min(100, (currentPt / currentPromoPt) * 100));
  const isQuickBarExpanded = quickBarOverride !== null ? quickBarOverride : activeTab === 'list';

  const handleTabChange = (next: Tab) => {
    setActiveTab(next);
    setQuickBarOverride(null);
  };

  return (
    <div className="min-h-screen">
      {/* ===== ① タイトル + ステータス行 ===== */}
      <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-y-2 gap-x-4">
          {/* ロゴ＆タイトル */}
          <div className="flex items-center gap-2.5 shrink-0">
            <AppLogo size={34} className="shrink-0 drop-shadow-sm" />
            <div className="flex items-baseline gap-2">
              <h1 className="text-lg md:text-xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 dark:from-rose-400 dark:via-red-400 dark:to-amber-300 tracking-tight">
                MahjongSoul Manager
              </h1>
              <span className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 font-medium">
                雀魂成績管理
              </span>
            </div>
          </div>

          {/* テーマ切り替え (スマホ) */}
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            className="md:hidden shrink-0 flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
            aria-label="テーマ切り替え"
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* ステータスバー */}
          <div className="flex items-center justify-around md:justify-end gap-2 md:gap-6 w-full md:w-auto pt-1 md:pt-0 border-t md:border-t-0 border-slate-200/70 dark:border-slate-800/60 tabular-nums">
            <div className="text-center w-1/3 md:w-auto">
              <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-widest mb-0.5">
                Rank
              </div>
              <div className="font-extrabold text-slate-800 dark:text-slate-100 text-lg md:text-xl leading-none">
                {currentRank}
              </div>
            </div>
            <div className="w-px h-6 md:h-8 bg-slate-300/80 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => handleTabChange('simulator')}
              title={`昇段ラインまであと ${Math.max(0, currentPromoPt - currentPt)}pt（クリックで昇段・降段シミュレーターを開く）`}
              className="text-center w-1/3 md:w-auto rounded-lg px-1.5 py-0.5 -mx-1.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors"
            >
              <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold uppercase tracking-widest mb-0.5">
                Points
              </div>
              <div className="font-extrabold text-slate-800 dark:text-slate-100 text-lg md:text-xl leading-none">
                {currentPt}
                <span className="text-[10px] md:text-xs font-semibold text-slate-500 dark:text-slate-400 ml-0.5">
                  pt
                </span>
              </div>
              <div className="mt-1 h-1 w-full min-w-[64px] rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all"
                  style={{ width: `${rankProgressPct}%` }}
                />
              </div>
            </button>
            <div className="w-px h-6 md:h-8 bg-slate-300/80 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => handleTabChange('stats')}
              title={`通算 ${records.length}戦（クリックで基本集計を開く）`}
              className="text-center w-1/3 md:w-auto rounded-lg px-1.5 py-0.5 -mx-1.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors"
            >
              <div className="text-[10px] text-purple-600 dark:text-purple-400 font-bold uppercase tracking-widest mb-0.5">
                Avg Rank
              </div>
              <div className="font-extrabold text-slate-800 dark:text-slate-100 text-lg md:text-xl leading-none">
                {avgRank !== null ? avgRank.toFixed(2) : '—'}
                <span className="text-[10px] md:text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">
                  ({records.length}戦)
                </span>
              </div>
            </button>
          </div>

          {/* テーマ切り替え (PC) */}
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            className="hidden md:flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all text-xs font-bold"
            aria-label="テーマ切り替え"
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
            <span>{isDark ? 'ライト' : 'ダーク'}</span>
          </button>
        </div>
      </div>

      {/* ===== ② 入力フォーム＆コンディション帯（対局履歴では既定展開・他タブは折りたたみ） ===== */}
      <div className="bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2 space-y-2">
          {isQuickBarExpanded ? (
            <>
              <GameFormCompact onAdd={handleAddRecord} currentRank={currentRank} onOpenKoromoImport={() => setIsKoromoModalOpen(true)} />
              {records.length >= 3 && <PerformanceComment records={records} />}
              {activeTab !== 'list' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setQuickBarOverride(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
                  >
                    <ChevronUp size={13} /> 入力フォーム・コンディション帯を折りたたむ
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 py-0.5">
              <button
                type="button"
                onClick={() => setQuickBarOverride(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <PlusCircle size={14} className="text-indigo-500 dark:text-indigo-400" />
                <span>対局を記録・コンディション帯を開く</span>
                <ChevronDown size={14} />
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsKoromoModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-300/80 dark:border-indigo-500/40 bg-indigo-50/80 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors"
                >
                  <ClipboardPaste size={12} />
                  <span>牌譜屋取込</span>
                </button>
                <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  累計 {records.length}戦
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== ③ ナビゲーション (PC用) ===== */}
      <div className="hidden md:block bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <nav className="flex overflow-x-auto">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-all duration-200 ${
                  activeTab === item.id
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* ===== ④ メインコンテンツ ===== */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-5 pb-24 md:pb-10">
        {activeTab === 'list' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <List size={18} className="text-indigo-500 dark:text-indigo-400" /> 対局履歴
            </h2>
            <GameList
              records={records}
              onUpdate={handleUpdateRecord}
              onDelete={handleDeleteRecord}
            />
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <BarChart3 size={18} className="text-indigo-500 dark:text-indigo-400" /> 基本集計
            </h2>
            <ErrorBoundary>
              <StatsByCondition records={records} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'candlestick' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <CandlestickChartIcon size={18} className="text-indigo-500 dark:text-indigo-400" /> ロウソク足チャート
            </h2>
            <ErrorBoundary>
              <CandlestickChart records={records} settings={settings} isDark={isDark} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'chart' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <TrendingUp size={18} className="text-indigo-500 dark:text-indigo-400" /> 段位ポイント推移チャート
            </h2>
            <ErrorBoundary>
              <RatingGraph records={records} settings={settings} isDark={isDark} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'dayofweek' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <CalendarRange size={18} className="text-indigo-500 dark:text-indigo-400" /> 曜日・時間帯・セッション分析
            </h2>
            <ErrorBoundary>
              <StatsByDayOfWeek records={records} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <Trophy size={18} className="text-indigo-500 dark:text-indigo-400" /> 記録室
            </h2>
            <ErrorBoundary>
              <RecordsRoom records={records} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'simulator' && (
          <div className="glass-panel p-4 md:p-6">
            <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
              <Target size={18} className="text-indigo-500 dark:text-indigo-400" /> 昇段・降段シミュレーター
            </h2>
            <ErrorBoundary>
              <DanSimulator records={records} currentRank={currentRank} currentPt={currentPt} settings={settings} isDark={isDark} />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto">
            <div className="glass-panel p-4 md:p-6">
              <h2 className="text-base font-extrabold mb-4 flex items-center gap-2 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-3">
                <User size={18} className="text-indigo-500 dark:text-indigo-400" /> 初期設定・バックアップ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
                記録開始時点の段位とポイントを設定します。変更すると、登録済みの全対局履歴がこの起点から自動で再計算されます。
              </p>
              <SettingsPanel
                settings={settings}
                records={records}
                onSave={handleSaveSettings}
                onClearAll={handleClearAll}
                onRefresh={refresh}
                onOpenKoromoImport={() => setIsKoromoModalOpen(true)}
              />
            </div>
          </div>
        )}
      </main>

      {/* ===== 牌譜屋一括取り込みモーダル ===== */}
      <KoromoImportModal
        isOpen={isKoromoModalOpen}
        onClose={() => setIsKoromoModalOpen(false)}
        existingRecords={records}
        currentRank={currentRank}
        onImport={handleBulkAddRecords}
        onGoToSettings={() => handleTabChange('settings')}
      />

      {/* ===== ⑤ モバイル用ボトムナビゲーション ===== */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]">
        <nav className="flex overflow-x-auto scrollbar-none snap-x gap-0.5 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`flex-1 min-w-[54px] min-h-[44px] shrink-0 snap-center flex flex-col items-center justify-center py-1 px-1 rounded-xl active:scale-95 transition-all ${
                activeTab === item.id
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="mb-0.5">{item.icon}</div>
              <span className="text-[9.5px] font-bold leading-tight whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default App;