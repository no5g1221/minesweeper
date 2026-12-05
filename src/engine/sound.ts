/**
 * Web Audio API を用いた軽量シンセ効果音エンジン
 * 外部音声ファイルを一切使わず、初回操作時に AudioContext を遅延初期化する。
 */

/**
 * Safari 等のベンダープレフィックス互換用ウィンドウ型
 */
type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;

/**
 * 共有 AudioContext を遅延取得し、サスペンド状態なら再開を試みる
 */
function getReadyAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    if (sharedAudioContext === null) {
      const AudioCtx =
        window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      sharedAudioContext = new AudioCtx();
    }

    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {
        // 自動再生ポリシー等で resume が拒否された場合は無音で継続する
      });
    }

    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * 単一のオシレーター音をスケジュール再生する内部ヘルパー
 */
function scheduleTone(
  ctx: AudioContext,
  options: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    delaySec?: number;
    durationSec: number;
    peakGain: number;
  },
): void {
  const {
    type,
    startFreq,
    endFreq,
    delaySec = 0,
    durationSec,
    peakGain,
  } = options;

  const startTime = ctx.currentTime + delaySec;
  const endTime = startTime + durationSec;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  if (endFreq !== undefined && endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      endTime,
    );
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(endTime + 0.01);
}

/**
 * 1マス開封時の軽やかで歯切れの良いクリック音
 */
export function playDig(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 520,
      endFreq: 240,
      durationSec: 0.045,
      peakGain: 0.12,
    });
  } catch {
    // 再生エラーは無視する
  }
}

/**
 * 複数マス連鎖オープン時の心地よい上昇トーン
 */
export function playCascade(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'sine',
        startFreq: freq,
        delaySec: idx * 0.042,
        durationSec: 0.09,
        peakGain: 0.09,
      });
    });
  } catch {
    // 再生エラーは無視する
  }
}

/**
 * 旗の立て外し用の落ち着いたタップ音
 */
export function playFlag(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 320,
      endFreq: 220,
      durationSec: 0.055,
      peakGain: 0.11,
    });
  } catch {
    // 再生エラーは無視する
  }
}

/**
 * ヒント表示時の気づきを演出する柔らかいチャイム音
 */
export function playHint(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 783.99,
      durationSec: 0.13,
      peakGain: 0.08,
    });
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 1174.66,
      delaySec: 0.075,
      durationSec: 0.2,
      peakGain: 0.085,
    });
  } catch {
    // 再生エラーは無視する
  }
}

/**
 * クリア時の明るい短いアルペジオ
 */
export function playWin(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const arpeggio = [523.25, 659.25, 783.99, 1046.5];
    arpeggio.forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: freq,
        delaySec: idx * 0.07,
        durationSec: idx === arpeggio.length - 1 ? 0.26 : 0.13,
        peakGain: 0.1,
      });
    });
  } catch {
    // 再生エラーは無視する
  }
}

/**
 * 爆発時の控えめな低音ドン音
 */
export function playLose(enabled = true): void {
  if (!enabled) return;
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 135,
      endFreq: 42,
      durationSec: 0.26,
      peakGain: 0.18,
    });
  } catch {
    // 再生エラーは無視する
  }
}
