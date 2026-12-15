import { Award, HeartCrack, Home, Play, RotateCcw } from 'lucide-react';
import { calculateMasteryGrade } from '../game/gameLogic';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onReturnTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 20, 14, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-sm rounded-xl border border-amber-400/45 p-6 text-center shadow-2xl"
        style={{ backgroundColor: '#16281d' }}
      >
        <h2 id="pause-title" className="font-display text-2xl font-bold text-amber-100 mb-1">
          Permainan Dijeda
        </h2>
        <p className="text-xs text-emerald-100/80 mb-6">
          Berehat sebentar sebelum meneruskan pengembaraan Nahawand Explorace.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Sambung Explorace</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-amber-400/35 bg-emerald-950/70 hover:bg-emerald-900 text-amber-100 font-semibold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Mula Semula</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-emerald-700/60 hover:bg-emerald-900/50 text-emerald-100/90 font-medium text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverRestartModalProps {
  playerName: string;
  onImmediateRestart: () => void;
  onReturnTitle: () => void;
}

export function GameOverRestartModal({
  playerName,
  onImmediateRestart,
  onReturnTitle,
}: GameOverRestartModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 10, 12, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="life-lost-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-rose-400/55 p-6 text-center shadow-2xl space-y-4"
        style={{ backgroundColor: '#1f1519' }}
      >
        <div className="mx-auto w-14 h-14 rounded-full bg-rose-500/20 border border-rose-400/50 flex items-center justify-center">
          <HeartCrack className="w-7 h-7 text-rose-300" aria-hidden="true" />
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Nyawa Habis (0/3)
          </p>
          <h2 id="life-lost-title" className="font-display text-2xl font-bold text-amber-50 mt-1">
            Permainan Perlu Dimulakan Semula
          </h2>
          <p className="text-sm text-rose-100/85 mt-2 leading-relaxed">
            Maaf {playerName || 'Peneroka'}, kesemua 3 nyawa anda telah habis. Sila mulakan semula Nahawand Explorace dari awal.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            data-testid="instant-restart-btn"
            onClick={onImmediateRestart}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Mula Semula Game</span>
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-rose-400/40 hover:bg-rose-950/60 text-rose-100 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  playerName: string;
  score: number;
  elapsedSeconds: number;
  collectedCount: number;
  completedStationsCount: number;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function VictoryModal({
  playerName,
  score,
  elapsedSeconds,
  collectedCount,
  completedStationsCount,
  onPlayAgain,
  onReturnTitle,
}: VictoryModalProps) {
  const mastery = calculateMasteryGrade(score, elapsedSeconds);
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 20, 14, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-amber-400/55 p-7 text-center shadow-2xl"
        style={{ backgroundColor: '#16281d' }}
      >
        <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
          <Award className="w-8 h-8 text-amber-400" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1">
          Tahniah {playerName || 'Pemain'}! Misi Tamat
        </p>
        <h2 id="victory-title" className="font-display text-2xl sm:text-3xl font-bold text-amber-50 mb-1">
          {mastery.title}
        </h2>
        <p className="text-sm text-emerald-100/85 mb-5">
          Anda berjaya menyelesaikan kesemua 4 Checkpoint Tarannum Nahawand hingga ke Jeti tepi Pantai.
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-6">
          <div className="rounded-lg border border-amber-400/25 bg-emerald-950/60 p-3">
            <div className="text-[11px] text-emerald-200/75">Jumlah Skor</div>
            <div className="text-lg font-bold text-amber-300 font-mono-num">{Math.round(score)}</div>
          </div>
          <div className="rounded-lg border border-amber-400/25 bg-emerald-950/60 p-3">
            <div className="text-[11px] text-emerald-200/75">Objek · CP</div>
            <div className="text-lg font-bold text-emerald-100 font-mono-num">
              {collectedCount}/4 · {completedStationsCount}/4
            </div>
          </div>
          <div className="rounded-lg border border-amber-400/25 bg-emerald-950/60 p-3">
            <div className="text-[11px] text-emerald-200/75">Masa · Gred</div>
            <div className="text-lg font-bold text-amber-200 font-mono-num">
              {formattedTime} · {mastery.grade}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onReturnTitle}
            data-testid="victory-return-menu-btn"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Kembali ke Menu Utama</span>
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-amber-400/35 bg-emerald-950/70 hover:bg-emerald-900 text-amber-100 font-semibold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Main Semula</span>
          </button>
        </div>
      </div>
    </div>
  );
}
