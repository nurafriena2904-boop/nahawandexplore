import { Anchor, Crown, Trophy, X } from 'lucide-react';
import type { LeaderboardEntry } from '../game/gameLogic';
import { getOutfitOption } from '../game/nahawandData';

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
  roomCode: string | null;
  onClose?: () => void;
}

export function LeaderboardPanel({
  entries,
  roomCode,
  onClose,
}: LeaderboardPanelProps) {
  return (
    <div
      data-testid="leaderboard-panel"
      className="pointer-events-auto rounded-lg border border-amber-400/45 shadow-xl overflow-hidden w-72 max-w-[calc(100vw-1.5rem)] sm:w-80"
      style={{ backgroundColor: 'rgba(17, 31, 22, 0.94)' }}
      aria-label="Papan Skor Langsung"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-400/25">
        <div className="flex items-center gap-1.5 min-w-0">
          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-amber-100 truncate">
            Papan Skor Langsung
          </span>
          {roomCode && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-900/90 border border-amber-400/30 text-[10px] font-mono-num font-bold text-amber-200 shrink-0">
              {roomCode}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-mono-num text-emerald-200/80">
            {entries.length} Pemain
          </span>
          {onClose && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tutup Papan Skor"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="w-5 h-5 rounded border border-amber-400/30 flex items-center justify-center text-amber-200 hover:bg-emerald-900 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="max-h-52 overflow-y-auto kampung-scroll p-2 space-y-1">
        {entries.map((entry, idx) => {
          const outfit = getOutfitOption(entry.outfit);
          return (
            <div
              key={entry.id}
              data-testid={`leaderboard-row-${entry.id}`}
              data-player-name={entry.name}
              data-self={entry.isSelf ? 'true' : 'false'}
              data-host={entry.isHost ? 'true' : 'false'}
              className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs border ${
                entry.isSelf
                  ? 'bg-emerald-900/80 border-amber-300/60'
                  : 'bg-emerald-950/75 border-emerald-800/80'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-4 text-[11px] font-mono-num font-bold text-amber-300 shrink-0">
                  #{idx + 1}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0"
                  style={{ backgroundColor: outfit.topHex }}
                  aria-hidden="true"
                />
                <span className="font-bold text-amber-50 truncate">
                  {entry.name}
                </span>
                {entry.isHost && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[9px] font-extrabold uppercase tracking-wide text-amber-200 shrink-0">
                    <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>GURU</span>
                  </span>
                )}
                {entry.isSelf && (
                  <span className="px-1 py-0.5 rounded bg-emerald-700/80 border border-emerald-400/40 text-[9px] font-bold text-emerald-100 shrink-0">
                    Anda
                  </span>
                )}
                {entry.boatId && (
                  <Anchor
                    className="w-3 h-3 text-sky-300 shrink-0"
                    aria-label="Sedang menaiki bot"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 font-mono-num text-[11px]">
                <span className="text-emerald-200/85">CP {entry.cpDone}/4</span>
                <span className="font-extrabold text-amber-300">{entry.score}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
