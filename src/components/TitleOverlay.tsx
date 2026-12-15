import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Heart,
  MapPin,
  Music2,
  QrCode,
  User,
  Users,
} from 'lucide-react';
import {
  GENDER_AVATAR_OPTIONS,
  OUTFIT_OPTIONS,
  STATIONS,
  type GenderId,
  type OutfitId,
} from '../game/nahawandData';
import { cleanRoomCodeInput } from '../game/roomFallback';

export type IntroStep = 1 | 2 | 3 | 4;

interface TitleOverlayProps {
  introStep: IntroStep;
  playerName: string;
  playerGender: GenderId;
  playerOutfit: OutfitId;
  roomCodeInput: string;
  joinedRoomCode: string | null;
  isRoomInvite?: boolean;
  roomWaitingForHost: boolean;
  roomError: string | null;
  roomPlayerCount: number;
  onChangeIntroStep: (step: IntroStep) => void;
  onChangePlayerName: (name: string) => void;
  onSelectGender: (gender: GenderId) => void;
  onSelectOutfit: (outfit: OutfitId) => void;
  onChangeRoomCodeInput: (code: string) => void;
  onJoinRoom: (code: string, name: string, gender: GenderId, outfit: OutfitId) => Promise<boolean>;
  onMarkReadyAndPlay: () => void;
  onOpenNota: () => void;
  onOpenTeacherAudio: () => void;
  onOpenHostLobby: () => void;
}

export function TitleOverlay({
  introStep,
  playerName,
  playerGender,
  playerOutfit,
  roomCodeInput,
  joinedRoomCode,
  isRoomInvite = false,
  roomWaitingForHost,
  roomError,
  roomPlayerCount,
  onChangeIntroStep,
  onChangePlayerName,
  onSelectGender,
  onSelectOutfit,
  onChangeRoomCodeInput,
  onJoinRoom,
  onMarkReadyAndPlay,
  onOpenNota,
  onOpenTeacherAudio,
  onOpenHostLobby,
}: TitleOverlayProps) {
  const [nameError, setNameError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const handleStep2Continue = async () => {
    const trimmed = playerName.trim();
    if (!trimmed) {
      setNameError('Sila tulis nama anda terlebih dahulu sebelum meneruskan.');
      return;
    }
    setNameError(null);

    const codeTrimmed = roomCodeInput.trim().toUpperCase();
    if (codeTrimmed && codeTrimmed !== joinedRoomCode) {
      setJoining(true);
      const ok = await onJoinRoom(codeTrimmed, trimmed, playerGender, playerOutfit);
      setJoining(false);
      if (!ok) return;
    }
    onChangeIntroStep(3);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle cinematic scrim keeping the photorealistic 3D world visible */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            introStep === 1
              ? 'radial-gradient(circle at 50% 52%, rgba(8, 18, 13, 0.42) 0%, rgba(8, 18, 13, 0.22) 50%, rgba(6, 14, 10, 0.62) 100%)'
              : 'rgba(11, 23, 16, 0.78)',
        }}
      />

      {/* Top bar — hidden on opening screen until START is clicked */}
      {introStep > 1 ? (
        <div className="relative z-10 px-5 pt-4 sm:px-10 sm:pt-6 flex items-center justify-between gap-3">
          <span className="text-xs font-medium tracking-wide text-amber-300/95">
            Kembara Ilmu Al-Quran · Kampung Pantai &amp; Bandar 3D (Isometrik)
          </span>
          {joinedRoomCode && (
            <span className="px-2.5 py-1 rounded-md border border-amber-400/50 bg-emerald-950/90 text-xs font-bold text-amber-200 font-mono-num">
              Bilik: {joinedRoomCode} · {roomPlayerCount} Pemain
            </span>
          )}
        </div>
      ) : (
        <div />
      )}

      {/* PAPARAN 1: ONLY NAHAWAND EXPLORACE + START */}
      {introStep === 1 && (
        <div className="relative z-10 px-6 my-auto mx-auto text-center pointer-events-auto flex flex-col items-center justify-center">
          <h1
            className="font-display text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-wide text-amber-50 leading-tight mb-8 hud-text-shadow uppercase"
            style={{
              textWrap: 'balance',
              textShadow: '0 6px 28px rgba(0, 0, 0, 0.65), 0 2px 8px rgba(0, 0, 0, 0.75)',
            }}
          >
            NAHAWAND EXPLORACE
          </h1>

          <button
            type="button"
            data-start="true"
            data-testid="start-game-btn"
            onClick={() => onChangeIntroStep(2)}
            className="inline-flex items-center justify-center px-12 py-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-emerald-950 font-extrabold text-lg sm:text-xl tracking-widest uppercase shadow-2xl border-2 border-amber-200/80 transition-transform hover:scale-105 active:scale-95 whitespace-nowrap cursor-pointer"
          >
            START
          </button>
        </div>
      )}

      {/* PAPARAN 2: Tulis Nama, Pilih Jantina & Pilih Pakaian (+ Kod Bilik Pilihan) */}
      {introStep === 2 && (
        <div className="relative z-10 px-3 sm:px-8 my-auto w-full max-w-2xl mx-auto pointer-events-auto pb-[env(safe-area-inset-bottom)]">
          <div
            className="rounded-xl border border-amber-400/45 p-4 sm:p-6 shadow-2xl space-y-4 max-h-[86dvh] overflow-y-auto overscroll-contain kampung-scroll"
            style={{ backgroundColor: '#16281d', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Langkah 1 daripada 3 · Profil Pemain
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 mt-0.5">
                  Nama, Jantina &amp; Pakaian Watak
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeIntroStep(1)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 hover:text-amber-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
            </div>

            {/* Name Input (Empty by default!) */}
            <div>
              <label
                htmlFor="player-name-input"
                className="block text-xs font-bold uppercase tracking-wider text-amber-200 mb-1.5"
              >
                Nama Pemain
              </label>
              <input
                id="player-name-input"
                data-testid="player-name-input"
                type="text"
                maxLength={28}
                autoComplete="name"
                enterKeyHint="next"
                value={playerName}
                onChange={(e) => {
                  onChangePlayerName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Tulis nama anda di sini..."
                className="w-full rounded-lg border border-emerald-600/80 bg-emerald-950/90 px-4 py-2.5 text-base text-amber-50 placeholder:text-emerald-200/45 focus:outline-none focus:border-amber-400"
              />
              {nameError && (
                <p className="text-xs text-rose-300 mt-1.5 font-medium">{nameError}</p>
              )}
            </div>

            {/* Gender Picker */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-200 mb-1.5">
                Jantina Watak
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GENDER_AVATAR_OPTIONS.map((opt) => {
                  const selected = playerGender === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`gender-btn-${opt.id}`}
                      aria-pressed={selected}
                      onClick={() => onSelectGender(opt.id)}
                      className={`text-left rounded-lg px-3 py-2.5 border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        selected
                          ? 'border-amber-400 bg-emerald-900/95 shadow-md'
                          : 'border-emerald-700/75 bg-emerald-950/75 hover:border-amber-400/50'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-md border border-amber-300/45 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: opt.primaryColor }}
                        aria-hidden="true"
                      >
                        <User className="w-4 h-4" style={{ color: opt.accentColor }} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-amber-50">{opt.label}</div>
                        <p className="text-[11px] text-emerald-100/80 leading-snug mt-0.5">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outfit Picker (Pilih Pakaian) */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-200 mb-1.5">
                Pilih Pakaian
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {OUTFIT_OPTIONS.map((opt) => {
                  const selected = playerOutfit === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`outfit-btn-${opt.id}`}
                      aria-pressed={selected}
                      onClick={() => onSelectOutfit(opt.id)}
                      className={`text-left rounded-lg px-2.5 py-2 border transition-colors cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? 'border-amber-400 bg-emerald-900/95 shadow-md'
                          : 'border-emerald-700/75 bg-emerald-950/75 hover:border-amber-400/50'
                      }`}
                    >
                      <div
                        className="w-7 h-9 rounded border border-amber-200/45 overflow-hidden shrink-0 flex flex-col"
                        aria-hidden="true"
                      >
                        <span className="h-4.5 w-full block" style={{ backgroundColor: opt.topHex }} />
                        <span className="h-1.5 w-full block" style={{ backgroundColor: opt.accentHex }} />
                        <span className="h-3 w-full block" style={{ backgroundColor: opt.bottomHex }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-amber-50 truncate">{opt.label}</div>
                        <p className="text-[10px] text-emerald-100/75 leading-tight line-clamp-2 mt-0.5">
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Classroom Code */}
            <div className="rounded-lg border border-emerald-800/80 bg-emerald-950/55 p-3.5 space-y-1.5">
              <label
                htmlFor="room-code-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-200"
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kod Bilik Guru (Pilihan — kosongkan jika main bersendirian)</span>
              </label>
              <input
                id="room-code-input"
                data-testid="room-code-input"
                type="text"
                maxLength={64}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                value={roomCodeInput}
                onChange={(e) => onChangeRoomCodeInput(cleanRoomCodeInput(e.target.value))}
                placeholder="Contoh: A7K9P"
                className="w-full rounded-md border border-emerald-700 bg-emerald-950 px-3 py-2 text-base font-mono-num tracking-widest uppercase text-amber-100 placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
              {roomError && (
                <p className="text-xs text-rose-300 font-medium">{roomError}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {!joinedRoomCode && !isRoomInvite && (
                  <button
                    type="button"
                    data-testid="open-host-lobby-btn"
                    onClick={onOpenHostLobby}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-amber-400/45 text-amber-200 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hos Guru</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNota}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-100 font-semibold text-xs transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Nota</span>
                </button>
                {!joinedRoomCode && !isRoomInvite && (
                  <button
                    type="button"
                    onClick={onOpenTeacherAudio}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-100 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <Music2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Audio Guru</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                data-testid="step2-next-btn"
                disabled={joining}
                onClick={() => void handleStep2Continue()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer disabled:opacity-60 ml-auto"
              >
                <span>{joining ? 'Menyertai Bilik...' : 'Seterusnya'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAPARAN 3: Arahan Explorace */}
      {introStep === 3 && (
        <div className="relative z-10 px-3 sm:px-8 my-auto w-full max-w-xl mx-auto pointer-events-auto pb-[env(safe-area-inset-bottom)]">
          <div
            className="rounded-xl border border-amber-400/45 p-5 sm:p-7 shadow-2xl space-y-5 max-h-[86dvh] overflow-y-auto overscroll-contain kampung-scroll"
            style={{ backgroundColor: '#16281d', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Langkah 2 daripada 3 · Arahan Explorace
              </span>
              <button
                type="button"
                onClick={() => onChangeIntroStep(2)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 hover:text-amber-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
            </div>

            <div className="rounded-lg border border-amber-400/35 bg-emerald-950/65 p-5 space-y-3">
              <h2 className="font-display text-2xl font-bold text-amber-100 leading-snug">
                Selamat Datang ke Nahawand Explorace
              </h2>
              <p className="text-sm sm:text-base text-emerald-50/90 leading-relaxed">
                Pada kali ini anda perlu menyelesaikan soalan di setiap check point. Lihat arahan dengan teliti supaya anda berjaya menyelesaikannya sehingga ke check point terakhir.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-emerald-800 bg-emerald-950/55 p-3 space-y-1">
                <div className="font-bold text-amber-200">Cara Gerak &amp; Kutip</div>
                <p className="text-emerald-100/80 leading-relaxed">
                  Gunakan kayu bedik analog 360°, butang RUN &amp; JUMP, sentuh tanah terus, atau papan kekunci WASD.
                </p>
              </div>
              <div className="rounded-lg border border-emerald-800 bg-emerald-950/55 p-3 space-y-1">
                <div className="font-bold text-amber-200 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-current" />
                  <span>Sistem 3 Nyawa</span>
                </div>
                <p className="text-emerald-100/80 leading-relaxed">
                  Jawapan salah menolak 1 nyawa. Nyawa pulih selepas 3 minit; jika nyawa habis, permainan dimulakan semula.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                data-testid="step3-next-btn"
                onClick={() => onChangeIntroStep(4)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-sm cursor-pointer"
              >
                <span>Lihat Peta Explorace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAPARAN 4: Peta Explorace + "Are You Ready?" + "Yes!" */}
      {introStep === 4 && (
        <div className="relative z-10 px-3 sm:px-8 my-auto w-full max-w-2xl mx-auto pointer-events-auto pb-[env(safe-area-inset-bottom)]">
          <div
            className="rounded-xl border border-amber-400/50 p-4 sm:p-7 shadow-2xl space-y-4 max-h-[86dvh] overflow-y-auto overscroll-contain kampung-scroll"
            style={{ backgroundColor: '#16281d', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Langkah 3 daripada 3 · Peta Misi Utama
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 mt-0.5">
                  Peta Nahawand Explorace
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeIntroStep(3)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 hover:text-amber-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
            </div>

            {/* Illustrated Topographic Explorace Map */}
            <div className="relative rounded-xl border border-amber-400/35 bg-[#12261b] p-3 overflow-hidden">
              <svg
                viewBox="0 0 640 310"
                className="w-full h-44 sm:h-56 rounded-lg block"
                role="img"
                aria-label="Peta Laluan 4 Checkpoint Nahawand Explorace"
              >
                {/* Grass & Town Ground */}
                <rect width="640" height="310" fill="#2d5a34" />
                {/* Town Asphalt Roads */}
                <rect x="35" y="55" width="415" height="24" fill="#334155" />
                <rect x="135" y="18" width="24" height="260" fill="#334155" />
                <line x1="40" y1="67" x2="445" y2="67" stroke="#facc15" strokeWidth="1.5" strokeDasharray="8 6" />
                <line x1="147" y1="22" x2="147" y2="275" stroke="#facc15" strokeWidth="1.5" strokeDasharray="8 6" />

                {/* Unlabeled Town Blocks */}
                <rect x="52" y="14" width="55" height="30" rx="4" fill="#cbd5e1" />
                <rect x="200" y="14" width="44" height="30" rx="4" fill="#94a3b8" />
                <rect x="320" y="14" width="66" height="30" rx="4" fill="#fca5a5" />
                <rect x="50" y="112" width="54" height="44" rx="4" fill="#fcd34d" />
                <rect x="46" y="190" width="64" height="54" rx="4" fill="#e2e8f0" />

                {/* Sand Shoreline & Ocean */}
                <path d="M510 0 Q482 110 515 210 Q535 270 505 310 L640 310 L640 0 Z" fill="#e6cf9a" />
                <path d="M540 0 Q512 110 545 210 Q565 270 535 310 L640 310 L640 0 Z" fill="#0284c7" />

                {/* Kampung Dirt Paths */}
                <path
                  d="M320 265 L320 155 L260 148 M320 155 L425 110 M320 155 L210 105 M425 110 L505 168"
                  fill="none"
                  stroke="#b88b58"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Dashed Mission Route */}
                <path
                  d="M320 255 L265 150 L425 112 L212 108 L498 168"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="3"
                  strokeDasharray="6 5"
                />

                {/* Spawn */}
                <circle cx="320" cy="260" r="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
                <text x="334" y="264" fill="#fef3c7" fontSize="11" fontWeight="bold">
                  MULA ({playerName.trim() || 'Pemain'})
                </text>

                {/* CP 1 */}
                <circle cx="265" cy="150" r="13" fill="#d4a34a" stroke="#13251b" strokeWidth="2.5" />
                <text x="265" y="154" textAnchor="middle" fill="#13251b" fontSize="10" fontWeight="bold">1</text>
                <text x="220" y="178" fill="#fef08a" fontSize="11" fontWeight="bold">CP 1 · Surau Osman</text>

                {/* CP 2 */}
                <circle cx="425" cy="112" r="13" fill="#38bdf8" stroke="#13251b" strokeWidth="2.5" />
                <text x="425" y="116" textAnchor="middle" fill="#13251b" fontSize="10" fontWeight="bold">2</text>
                <text x="368" y="92" fill="#bae6fd" fontSize="11" fontWeight="bold">CP 2 · Rumah Imam Amin</text>

                {/* CP 3 */}
                <circle cx="212" cy="108" r="13" fill="#34d399" stroke="#13251b" strokeWidth="2.5" />
                <text x="212" y="112" textAnchor="middle" fill="#13251b" fontSize="10" fontWeight="bold">3</text>
                <text x="166" y="136" fill="#a7f3d0" fontSize="11" fontWeight="bold">CP 3 · Warung Pak Mat</text>

                {/* CP 4 */}
                <circle cx="502" cy="168" r="13" fill="#f59e0b" stroke="#13251b" strokeWidth="2.5" />
                <text x="502" y="172" textAnchor="middle" fill="#13251b" fontSize="10" fontWeight="bold">4</text>
                <text x="412" y="196" fill="#fde68a" fontSize="11" fontWeight="bold">CP 4 · Jeti Pantai</text>
              </svg>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {STATIONS.map((st) => (
                <div
                  key={st.id}
                  className="rounded-lg border border-emerald-800 bg-emerald-950/60 px-2.5 py-2"
                >
                  <div className="flex items-center gap-1 font-bold text-amber-300">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{st.cpLabel}</span>
                  </div>
                  <div className="text-amber-50 font-semibold truncate mt-0.5">
                    {st.locationName.replace(/^CP \d · /, '')}
                  </div>
                  <div className="text-emerald-200/75 truncate">
                    Kutip {st.requiredItemId} dahulu
                  </div>
                </div>
              ))}
            </div>

            {/* Are You Ready? + Yes! */}
            <div className="rounded-xl border border-amber-400/40 bg-emerald-950/75 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <Compass className="w-6 h-6 text-amber-300 shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-display text-xl font-bold text-amber-50">
                    Are You Ready?
                  </div>
                  {roomWaitingForHost && (
                    <p className="text-xs text-amber-200/90 mt-0.5">
                      Status sedia dihantar! Menunggu guru memulakan permainan bilik {joinedRoomCode}...
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                data-testid="are-you-ready-yes-btn"
                onClick={onMarkReadyAndPlay}
                className="w-full sm:w-auto px-8 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-extrabold text-base shadow-lg cursor-pointer"
              >
                {roomWaitingForHost ? 'Sudah Sedia ✓' : 'Yes!'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom hint — hidden on opening screen until START is clicked */}
      {introStep > 1 ? (
        <div className="relative z-10 px-6 pb-4 sm:px-10 sm:pb-5">
          <p className="text-xs text-emerald-100/75 tracking-wide hud-text-shadow">
            Kayu Bedik 360° / WASD · RUN / Shift Lari · JUMP / Space Lompat · Sentuh Tanah untuk Berjalan
          </p>
        </div>
      ) : (
        <div />
      )}
    </div>
  );
}
