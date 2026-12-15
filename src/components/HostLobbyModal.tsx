import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Play,
  QrCode,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { getOutfitOption, type OutfitId, type TeacherAudioSlotId } from '../game/nahawandData';
import type { RoomAudioMeta } from '../audio/teacherAudioStore';
import { TeacherAudioSection } from './TeacherAudioSection';
import { nahawandAudio } from '../audio/nahawandAudio';

export interface HostRosterPlayer {
  id: string;
  name: string;
  gender: 'lelaki' | 'perempuan';
  outfit?: OutfitId | string;
  isHost?: boolean;
  ready: boolean;
  score: number;
  cpDone: number;
  lives: number;
  boatId?: string | null;
}

interface HostLobbyModalProps {
  roomCode: string | null;
  hostSecret: string | null;
  roomStatus: 'lobby' | 'playing';
  isLocalRoom?: boolean;
  myPlayerId?: string;
  players: HostRosterPlayer[];
  roomAudioMeta: Record<string, RoomAudioMeta>;
  busyCreating: boolean;
  onCreateRoom: () => void;
  onStartRoomGame: () => void;
  onResetRoom: () => void;
  onRoomAudioUpdated: (meta: Record<string, RoomAudioMeta>) => void;
  onClose: () => void;
}

const CP3_SLOTS: TeacherAudioSlotId[] = [
  'cp3_audio_1',
  'cp3_audio_2',
  'cp3_audio_3',
  'cp3_audio_4',
];

const CP4_SLOTS: TeacherAudioSlotId[] = [
  'cp4_audio_1',
  'cp4_audio_2',
  'cp4_audio_3',
  'cp4_audio_4',
];

export function HostLobbyModal({
  roomCode,
  hostSecret,
  roomStatus,
  isLocalRoom = false,
  myPlayerId,
  players,
  roomAudioMeta,
  busyCreating,
  onCreateRoom,
  onStartRoomGame,
  onResetRoom,
  onRoomAudioUpdated,
  onClose,
}: HostLobbyModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const joinUrl =
    typeof window !== 'undefined' && roomCode
      ? `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`
      : '';

  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f291e', light: '#fffbeb' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [joinUrl]);

  const handleCopyLink = () => {
    if (!joinUrl) return;
    navigator.clipboard?.writeText(joinUrl).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 20, 14, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-lobby-title"
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-xl border border-amber-400/45 shadow-2xl overflow-hidden"
        style={{ backgroundColor: '#16281d' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-amber-400/25">
          <div>
            <h2
              id="host-lobby-title"
              className="font-display text-xl sm:text-2xl font-bold text-amber-100"
            >
              Hos Guru · Bilik Explorace &amp; Kod QR
            </h2>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Cipta bilik kelas, muat naik audio CP 3 &amp; CP 4, paparkan QR untuk murid imbas, dan mulakan permainan.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Panel Hos Guru"
            onClick={() => {
              nahawandAudio.stopPhrase();
              onClose();
            }}
            className="w-9 h-9 rounded-lg border border-amber-400/30 flex items-center justify-center text-amber-100 hover:bg-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto kampung-scroll space-y-5">
          {!roomCode ? (
            <div className="rounded-xl border border-amber-400/35 bg-emerald-950/60 p-6 text-center space-y-4">
              <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
                <QrCode className="w-7 h-7 text-amber-300" aria-hidden="true" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="text-lg font-bold text-amber-50">
                  Buka Bilik Permainan Guru
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                  Murid boleh menyertai menggunakan kod bilik atau imbas kod QR dengan telefon pintar mereka dan bermain serentak dalam dunia 3D yang sama.
                </p>
              </div>
              <button
                type="button"
                data-testid="create-room-qr-btn"
                disabled={busyCreating}
                onClick={onCreateRoom}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>{busyCreating ? 'Mencipta Bilik...' : 'Cipta Bilik & Jana Kod QR'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Room Code + QR + Live Student Roster */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-amber-400/40 bg-emerald-950/65 p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="shrink-0 rounded-lg bg-amber-50 p-2 border border-amber-300 shadow">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`Kod QR Bilik ${roomCode}`}
                        className="w-36 h-36 block"
                      />
                    ) : (
                      <div className="w-36 h-36 flex items-center justify-center text-xs text-emerald-900">
                        Menjana QR...
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                        Kod Bilik Explorace
                      </span>
                      <span
                        data-testid="host-role-badge"
                        className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-200"
                      >
                        Guru (Hos)
                      </span>
                      {isLocalRoom && (
                        <span
                          data-testid="host-local-badge"
                          className="px-2 py-0.5 rounded bg-emerald-800/80 border border-emerald-500/40 text-[10px] font-semibold text-emerald-200"
                        >
                          Awan · QR Aktif
                        </span>
                      )}
                    </div>
                    <div
                      data-testid="host-room-code"
                      className="text-3xl font-extrabold tracking-[0.2em] text-amber-50 font-mono-num"
                    >
                      {roomCode}
                    </div>
                    <p className="text-[11px] text-emerald-100/80 break-all">
                      {joinUrl}
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-400/45 bg-emerald-900/75 hover:bg-emerald-800 text-amber-100 text-xs font-semibold cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Pautan Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Pautan Bilik</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Roster + Teacher Start Controls */}
                <div className="rounded-xl border border-emerald-700/70 bg-emerald-950/65 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-amber-200">
                        <Users className="w-4 h-4" aria-hidden="true" />
                        <span>Guru &amp; Murid ({players.length})</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          roomStatus === 'playing'
                            ? 'bg-emerald-700/80 text-emerald-100'
                            : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                        }`}
                      >
                        {roomStatus === 'playing' ? 'Sedang Bermain' : 'Menunggu Mula'}
                      </span>
                    </div>

                    {players.length === 0 ? (
                      <p className="text-xs text-emerald-100/70 py-4 text-center border border-dashed border-emerald-800 rounded-lg">
                        Belum ada peserta. Paparkan QR atau kongsi kod bilik di sebelah.
                      </p>
                    ) : (
                      <div className="max-h-36 overflow-y-auto kampung-scroll space-y-1.5">
                        {[...players]
                          .sort((a, b) => b.score - a.score || (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0))
                          .map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-md bg-emerald-900/55 border border-emerald-800 px-3 py-1.5 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/30"
                                style={{ backgroundColor: getOutfitOption(p.outfit).topHex }}
                                aria-hidden="true"
                              />
                              <span className="font-bold text-amber-100 truncate">{p.name}</span>
                              {p.isHost && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-[10px] font-bold text-amber-200">
                                  GURU
                                </span>
                              )}
                              {myPlayerId && p.id === myPlayerId && (
                                <span className="px-1 py-0.5 rounded bg-emerald-700/70 text-[10px] font-semibold text-emerald-100">
                                  Anda
                                </span>
                              )}
                              <span className="text-emerald-200/70">
                                ({p.gender === 'perempuan' ? 'P' : 'L'})
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 font-mono-num">
                              {roomStatus === 'playing' ? (
                                <span className="text-amber-300">
                                  CP {p.cpDone}/4 · {Math.round(p.score)}
                                </span>
                              ) : (
                                <span
                                  className={
                                    p.ready ? 'text-emerald-300 font-semibold' : 'text-amber-200/70'
                                  }
                                >
                                  {p.ready ? 'Sedia ✓' : 'Menyertai'}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="host-start-game-btn"
                      onClick={onStartRoomGame}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-xs sm:text-sm cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>
                        {roomStatus === 'playing'
                          ? 'Masuk ke Permainan (Guru)'
                          : 'Mulakan & Masuk Permainan'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={onResetRoom}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-emerald-600/70 bg-emerald-900/60 hover:bg-emerald-800 text-amber-100 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Bilik</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Teacher Audio Upload directly synced to Room */}
              <div className="space-y-4">
                <TeacherAudioSection
                  slots={CP3_SLOTS}
                  title="CP 3 · 4 Ruang Audio Surah Al-Waqi’ah (Disegerakkan ke Semua Murid)"
                  subtitle="Muat naik 4 klip audio Surah Al-Waqi’ah bagi bilik ini."
                  roomCode={roomCode}
                  hostSecret={hostSecret}
                  roomAudioMeta={roomAudioMeta}
                  onRoomAudioUpdated={onRoomAudioUpdated}
                />
                <TeacherAudioSection
                  slots={CP4_SLOTS}
                  title="CP 4 · 4 Ruang Audio Pelbagai Surah (Disegerakkan ke Semua Murid)"
                  subtitle="Muat naik 4 klip audio ujian untuk CP 4. Jawapan tepat disorokkan daripada murid."
                  roomCode={roomCode}
                  hostSecret={hostSecret}
                  roomAudioMeta={roomAudioMeta}
                  onRoomAudioUpdated={onRoomAudioUpdated}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
