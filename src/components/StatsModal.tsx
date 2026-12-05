import { useEffect, useState } from 'react';
import {
  DIFFICULTIES,
  type DifficultyKey,
  type DifficultyStats,
  type UserSettings,
  type ZoomMode,
} from '../types/game';

/**
 * StatsModal コンポーネントのプロパティ
 */
export type StatsModalProps = {
  /** モーダルの開閉状態 */
  isOpen: boolean;
  /** モーダルを閉じるコールバック */
  onClose: () => void;
  /** 難易度別のプレイ統計データ */
  stats: Record<DifficultyKey, DifficultyStats>;
  /** 現在のユーザー設定 */
  settings: UserSettings;
  /** ユーザー設定を更新するコールバック */
  onUpdateSettings: (next: UserSettings) => void;
  /** 全難易度の統計データをリセットするコールバック */
  onResetStats: () => void;
};

/** 難易度タブの表示順 */
const DIFFICULTY_ORDER: DifficultyKey[] = ['easy', 'medium', 'hard'];

/**
 * 秒数を表示用文字列（「秒」または「分:秒」）へ整形する
 */
function formatTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '--';
  }
  const wholeSec = Math.floor(seconds);
  if (wholeSec < 60) {
    return `${wholeSec}秒`;
  }
  const mins = Math.floor(wholeSec / 60);
  const secs = wholeSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * 閉じるボタン用の × インライン SVG アイコン
 */
function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="w-5 h-5"
    >
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 記録がない場合のエンプティステート用トロフィー・グラフイラスト（インライン SVG）
 */
function EmptyStatsIllustration() {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className="w-20 h-20 mx-auto mb-3"
    >
      {/* 背景の円 */}
      <circle
        cx="48"
        cy="48"
        r="40"
        fill="#0f172a"
        stroke="#334155"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      {/* 装飾の棒グラフ */}
      <rect x="24" y="54" width="8" height="16" rx="2" fill="#1e293b" />
      <rect x="36" y="44" width="8" height="26" rx="2" fill="#1e293b" />
      <rect x="52" y="48" width="8" height="22" rx="2" fill="#1e293b" />
      <rect x="64" y="38" width="8" height="32" rx="2" fill="#1e293b" />
      {/* 中央のトロフィー */}
      <path
        d="M36 28h24v11c0 6.627-5.373 12-12 12s-12-5.373-12-12V28z"
        fill="#1e293b"
        stroke="#f59e0b"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M36 32h-5c-1.657 0-3 1.343-3 3v2c0 3.314 2.686 6 6 6h2M60 32h5c1.657 0 3 1.343 3 3v2c0 3.314-2.686 6-6 6h-2"
        stroke="#f59e0b"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M48 51v10M39 61h18"
        stroke="#f59e0b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="48" cy="38" r="3" fill="#fbbf24" />
    </svg>
  );
}

/**
 * アクセシブルな ON/OFF トグルスイッチ
 */
function ToggleSwitch({
  id,
  checked,
  label,
  onToggle,
}: {
  id: string;
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="min-h-[44px] min-w-[56px] touch-manipulation flex items-center justify-end focus-visible:outline-2 focus-visible:outline-sky-400 rounded-lg cursor-pointer"
    >
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'bg-sky-500 border-sky-400'
            : 'bg-slate-700 border-slate-600'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

/**
 * 統計・設定モーダルコンポーネント
 *
 * 初級・中級・上級ごとのプレイ統計（勝率バー・最速タイム・ノーヒント最速・エンプティステート）と、
 * 効果音・長押し旗・盤面ズーム設定、および最下部の 2 段階確認付き統計リセットを提供する。
 */
export function StatsModal({
  isOpen,
  onClose,
  stats,
  settings,
  onUpdateSettings,
  onResetStats,
}: StatsModalProps) {
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<DifficultyKey>('easy');
  const [confirmingReset, setConfirmingReset] = useState(false);

  // モーダルが閉じられた際に確認状態をリセットし、開いている間は Escape キーで閉じられるようにする
  useEffect(() => {
    if (!isOpen) {
      setConfirmingReset(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  // 全難易度のプレイ数合計が 0 のときは温かみのある全体エンプティステートを表示する
  const totalPlayedAll = DIFFICULTY_ORDER.reduce(
    (acc, key) => acc + stats[key].played,
    0,
  );
  const hasAnyRecord = DIFFICULTY_ORDER.some(
    (key) => stats[key].played > 0 || stats[key].hintsUsed > 0,
  );

  const currentStats = stats[selectedDifficulty];
  const winRate =
    currentStats.played > 0
      ? Math.round((currentStats.won / currentStats.played) * 100)
      : 0;

  const handleToggleSound = () => {
    onUpdateSettings({
      ...settings,
      soundEnabled: !settings.soundEnabled,
    });
  };

  const handleToggleLongPressFlag = () => {
    onUpdateSettings({
      ...settings,
      longPressFlag: !settings.longPressFlag,
    });
  };

  const handleChangeZoomMode = (zoomMode: ZoomMode) => {
    if (settings.zoomMode === zoomMode) return;
    onUpdateSettings({
      ...settings,
      zoomMode,
    });
  };

  const handleConfirmReset = () => {
    onResetStats();
    setConfirmingReset(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        {/* モーダルヘッダー */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-800/80">
          <h2
            id="stats-modal-title"
            className="text-lg font-bold text-slate-100 tracking-tight"
          >
            統計・設定
          </h2>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] touch-manipulation -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        {/* スクロール可能なコンテンツ領域 */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-6">
          {/* 統計セクション */}
          <section aria-labelledby="stats-section-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3
                id="stats-section-heading"
                className="text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                プレイ統計
              </h3>
              {totalPlayedAll > 0 && (
                <span className="text-xs text-slate-400">
                  {DIFFICULTIES[selectedDifficulty].cols}×
                  {DIFFICULTIES[selectedDifficulty].rows} / 地雷{' '}
                  {DIFFICULTIES[selectedDifficulty].mines}
                </span>
              )}
            </div>

            {totalPlayedAll === 0 ? (
              <div className="rounded-2xl bg-slate-950/60 border border-slate-800/80 px-4 py-6 text-center">
                <EmptyStatsIllustration />
                <p className="text-sm font-semibold text-slate-100">
                  まだ記録がありません
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  まずは初級から1プレイ遊んでみよう。クリアタイムや勝率、ノーヒント最速記録がここに積み上がります。
                </p>
              </div>
            ) : (
              <>
                {/* 難易度別タブ */}
                <div
                  role="tablist"
                  aria-label="難易度別統計タブ"
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800/80"
                >
                  {DIFFICULTY_ORDER.map((key) => {
                    const isSelected = selectedDifficulty === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedDifficulty(key)}
                        className={`min-h-[44px] touch-manipulation rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        {DIFFICULTIES[key].label}
                      </button>
                    );
                  })}
                </div>

                {/* 選択中難易度の統計または個別エンプティステート */}
                {currentStats.played === 0 ? (
                  <div className="rounded-xl bg-slate-950/60 border border-slate-800/80 px-4 py-5 text-center">
                    <EmptyStatsIllustration />
                    <p className="text-sm font-semibold text-slate-200">
                      「{DIFFICULTIES[selectedDifficulty].label}」の記録はまだありません
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      この難易度を1回プレイすると、勝率バーや最速タイムが表示されます。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* 勝率バー付きサマリーカード */}
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-slate-400">
                          勝率（{currentStats.won}勝 / {currentStats.played}プレイ）
                        </span>
                        <span className="text-lg font-bold text-emerald-400 tabular-nums">
                          {winRate}%
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-valuenow={winRate}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${DIFFICULTIES[selectedDifficulty].label}の勝率`}
                        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
                      >
                        <div
                          style={{ width: `${winRate}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-300"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
                        <div className="text-xs text-slate-400">プレイ数</div>
                        <div className="mt-1 text-xl font-bold text-slate-100 tabular-nums">
                          {currentStats.played}
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            回
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
                        <div className="text-xs text-slate-400">クリア数</div>
                        <div className="mt-1 text-xl font-bold text-emerald-400 tabular-nums">
                          {currentStats.won}
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            勝
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
                        <div className="text-xs text-slate-400">ベストタイム</div>
                        <div className="mt-1 text-xl font-bold text-sky-400 tabular-nums">
                          {formatTime(currentStats.bestTimeSec)}
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3">
                        <div className="text-xs text-slate-400">ノーヒント最速</div>
                        <div className="mt-1 text-xl font-bold text-amber-400 tabular-nums">
                          {formatTime(currentStats.pureBestTimeSec)}
                        </div>
                      </div>

                      <div className="col-span-2 rounded-xl bg-slate-950/70 border border-slate-800/80 px-3 py-2.5 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          累計ヒント使用数
                        </span>
                        <span className="text-base font-bold text-slate-200 tabular-nums">
                          {currentStats.hintsUsed}
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            回
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 設定セクション */}
          <section aria-labelledby="settings-section-heading" className="space-y-3">
            <h3
              id="settings-section-heading"
              className="text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              操作・表示設定
            </h3>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 divide-y divide-slate-800/80">
              {/* 効果音設定 */}
              <div className="min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <label htmlFor="setting-sound" className="flex-1 cursor-pointer">
                  <div className="text-sm font-medium text-slate-100">
                    効果音
                  </div>
                  <div className="text-xs text-slate-400">
                    マス開封・旗立て・クリア時のシンセサウンド
                  </div>
                </label>
                <ToggleSwitch
                  id="setting-sound"
                  checked={settings.soundEnabled}
                  label="効果音を切り替え"
                  onToggle={handleToggleSound}
                />
              </div>

              {/* 長押しで旗を立てる設定 */}
              <div className="min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                <label
                  htmlFor="setting-long-press"
                  className="flex-1 cursor-pointer"
                >
                  <div className="text-sm font-medium text-slate-100">
                    長押しで旗を立てる
                  </div>
                  <div className="text-xs text-slate-400">
                    掘るモード中でも350ms長押しで旗を切り替え
                  </div>
                </label>
                <ToggleSwitch
                  id="setting-long-press"
                  checked={settings.longPressFlag}
                  label="長押しで旗を立てるを切り替え"
                  onToggle={handleToggleLongPressFlag}
                />
              </div>

              {/* 盤面ズームモード設定 */}
              <div className="min-h-[48px] px-3.5 py-3 space-y-2.5">
                <div>
                  <div className="text-sm font-medium text-slate-100">
                    盤面ズームモード
                  </div>
                  <div className="text-xs text-slate-400">
                    画面幅に収めるか、44px以上の拡大マスでスクロールするかを選択
                  </div>
                </div>
                <div
                  role="group"
                  aria-label="盤面ズームモード"
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800"
                >
                  <button
                    type="button"
                    aria-pressed={settings.zoomMode === 'fit'}
                    onClick={() => handleChangeZoomMode('fit')}
                    className={`min-h-[44px] touch-manipulation rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      settings.zoomMode === 'fit'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    全体表示
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.zoomMode === 'large'}
                    onClick={() => handleChangeZoomMode('large')}
                    className={`min-h-[44px] touch-manipulation rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      settings.zoomMode === 'large'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    拡大表示
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 最下部: 統計データをリセット（2 段階確認で誤操作防止） */}
          <section aria-label="統計データ管理" className="pt-1">
            {!confirmingReset ? (
              <button
                type="button"
                disabled={!hasAnyRecord}
                onClick={() => setConfirmingReset(true)}
                className={`w-full min-h-[44px] touch-manipulation rounded-xl border text-sm font-medium transition-colors ${
                  hasAnyRecord
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 active:scale-[0.99] cursor-pointer'
                    : 'border-slate-800 bg-slate-900/50 text-slate-600 cursor-not-allowed'
                }`}
              >
                統計データをリセット
              </button>
            ) : (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 space-y-2.5">
                <p className="text-xs text-rose-200 text-center font-medium">
                  本当にリセットする？全難易度のプレイ統計が完全に削除されます。
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="min-h-[44px] touch-manipulation rounded-lg border border-slate-700 bg-slate-800 text-sm font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="min-h-[44px] touch-manipulation rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white cursor-pointer"
                  >
                    リセットする
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
