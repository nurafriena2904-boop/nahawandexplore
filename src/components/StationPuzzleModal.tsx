import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  CP1_JAWI_QUESTIONS,
  CP2_TABAQAT_INITIAL,
  CP2_TABAQAT_NOTE,
  CP3_AUDIO_CLIPS,
  CP4_AUDIO_CLIPS,
  STATIONS,
  type StationId,
  type TeacherAudioSlotId,
} from '../game/nahawandData';
import {
  validateCp1JawiQuiz,
  validateCp2TabaqatOrder,
  validateCp3AudioListened,
  validateCp4HarakatQuiz,
} from '../game/gameLogic';
import { nahawandAudio } from '../audio/nahawandAudio';
import {
  listTeacherAudioMeta,
  type RoomAudioMeta,
  type TeacherAudioMeta,
} from '../audio/teacherAudioStore';
import { TeacherAudioSection } from './TeacherAudioSection';

interface StationPuzzleModalProps {
  stationId: StationId;
  alreadyCompleted: boolean;
  roomCode?: string | null;
  hostSecret?: string | null;
  roomAudioMeta?: Record<string, RoomAudioMeta>;
  onRoomAudioUpdated?: (meta: Record<string, RoomAudioMeta>) => void;
  onComplete: (stationId: StationId, bonusScore: number) => void;
  onWrongAnswer: () => void;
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

export function StationPuzzleModal({
  stationId,
  alreadyCompleted,
  roomCode,
  hostSecret,
  roomAudioMeta,
  onRoomAudioUpdated,
  onComplete,
  onWrongAnswer,
  onClose,
}: StationPuzzleModalProps) {
  const station = STATIONS.find((s) => s.id === stationId)!;

  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showTeacherPanel, setShowTeacherPanel] = useState(false);
  const [teacherMeta, setTeacherMeta] = useState<Partial<Record<TeacherAudioSlotId, TeacherAudioMeta>>>({});

  // CP 1 state: 3 Jawi questions
  const [cp1Answers, setCp1Answers] = useState<Record<string, number | undefined>>({});

  // CP 2 state: tap-to-order 4 tabaqat items starting from نوى
  const [cp2SelectedOrder, setCp2SelectedOrder] = useState<string[]>([]);

  // CP 3 state: track which of the 4 Surah Al-Waqi'ah clips were listened
  const [cp3Listened, setCp3Listened] = useState<Set<string>>(() => new Set());

  // CP 4 state: track which of 4 clips were listened + selected Harakat 1..4 per audio
  const [cp4Listened, setCp4Listened] = useState<Set<string>>(() => new Set());
  const [cp4Answers, setCp4Answers] = useState<Record<string, number | undefined>>({});

  const refreshTeacherMeta = async () => {
    const meta = await listTeacherAudioMeta();
    setTeacherMeta(meta);
  };

  useEffect(() => {
    void refreshTeacherMeta();
  }, [stationId]);

  const playSlotAudio = async (
    slotId: TeacherAudioSlotId,
    fallbackKey: Parameters<typeof nahawandAudio.playPhrase>[0],
    onPlayed?: () => void,
  ) => {
    setPlayingKey(slotId);
    onPlayed?.();
    await nahawandAudio.playSlotOrFallback(
      slotId,
      fallbackKey,
      () => {
        setPlayingKey((curr) => (curr === slotId ? null : curr));
      },
      roomCode,
    );
  };

  const handleClose = () => {
    nahawandAudio.stopPhrase();
    onClose();
  };

  const handleCp2TapCandidate = (word: string) => {
    setFeedback(null);
    if (cp2SelectedOrder.includes(word)) {
      setCp2SelectedOrder((prev) => prev.filter((item) => item !== word));
    } else if (cp2SelectedOrder.length < 4) {
      setCp2SelectedOrder((prev) => [...prev, word]);
    }
  };

  const handleSubmit = () => {
    if (stationId === 'surau') {
      const res = validateCp1JawiQuiz(cp1Answers);
      if (res.passed) {
        nahawandAudio.playSfx('success');
        onComplete('surau', alreadyCompleted ? 0 : 250);
      } else {
        nahawandAudio.playSfx('error');
        setFeedback({
          ok: false,
          text: `${res.correctCount}/${res.total} jawapan tepat. Semak semula jawapan Jawi anda (1 nyawa ditolak).`,
        });
        onWrongAnswer();
      }
      return;
    }

    if (stationId === 'rumah_imam') {
      if (cp2SelectedOrder.length < 4) {
        setFeedback({
          ok: false,
          text: 'Sila klik/tap kesemua 4 tabaqat suara mengikut urutan 1 hingga 4 terlebih dahulu.',
        });
        return;
      }
      const res = validateCp2TabaqatOrder(cp2SelectedOrder);
      if (res.passed) {
        nahawandAudio.playSfx('success');
        onComplete('rumah_imam', alreadyCompleted ? 0 : 250);
      } else {
        nahawandAudio.playSfx('error');
        setFeedback({
          ok: false,
          text: `${res.correctPositions}/${res.total} kedudukan tepat. Susun bermula daripada نوى (1 nyawa ditolak).`,
        });
        onWrongAnswer();
      }
      return;
    }

    if (stationId === 'warung') {
      const res = validateCp3AudioListened(cp3Listened);
      if (res.passed) {
        nahawandAudio.playSfx('success');
        onComplete('warung', alreadyCompleted ? 0 : 300);
      } else {
        nahawandAudio.playSfx('error');
        setFeedback({
          ok: false,
          text: `Anda telah mendengar ${res.listenedCount}/${res.total} audio. Sila dengar keempat-empat klip Surah Al-Waqi’ah dengan teliti.`,
        });
      }
      return;
    }

    if (stationId === 'jeti') {
      if (cp4Listened.size < CP4_AUDIO_CLIPS.length) {
        setFeedback({
          ok: false,
          text: `Dengar kesemua 4 klip audio terlebih dahulu (${cp4Listened.size}/4 sudah didengar).`,
        });
        return;
      }
      const allAnswered = CP4_AUDIO_CLIPS.every((c) => typeof cp4Answers[c.id] === 'number');
      if (!allAnswered) {
        setFeedback({
          ok: false,
          text: 'Sila pilih Harakat (1–4) bagi keempat-empat audio sebelum menyemak.',
        });
        return;
      }
      const res = validateCp4HarakatQuiz(cp4Answers);
      if (res.passed) {
        nahawandAudio.playSfx('victory');
        onComplete('jeti', alreadyCompleted ? 0 : 400);
      } else {
        nahawandAudio.playSfx('error');
        setFeedback({
          ok: false,
          text: 'Susunan Harakat belum tepat. Dengarkan semula kesemua 4 audio dengan teliti (1 nyawa ditolak).',
        });
        onWrongAnswer();
      }
    }
  };

  // Show Teacher Upload toggle only if local mode or teacher host
  const canEditTeacherAudio = !roomCode || Boolean(hostSecret);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(8, 16, 11, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="station-modal-title"
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-xl border border-amber-400/45 shadow-2xl overflow-hidden"
        style={{ backgroundColor: '#16281d' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-amber-400/25">
          <div>
            <div className="text-xs font-semibold text-amber-300">
              {station.name} · {station.npcName}
            </div>
            <h2
              id="station-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-amber-50 mt-0.5"
            >
              {station.lessonTitle}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Tutup Stesen"
            onClick={handleClose}
            className="w-9 h-9 rounded-lg border border-amber-400/30 flex items-center justify-center text-amber-100 hover:bg-emerald-900 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto kampung-scroll space-y-5">
          <div className="rounded-lg p-4 border border-emerald-700/60 bg-emerald-950/55 space-y-3">
            <p className="text-sm text-emerald-50/90 leading-relaxed">
              {station.lessonSummary}
            </p>

            {(stationId === 'warung' || stationId === 'jeti') && canEditTeacherAudio && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowTeacherPanel((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-600/70 bg-emerald-900/70 hover:bg-emerald-800 text-amber-100 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Ruang Guru: Muat Naik Audio</span>
                  {showTeacherPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>

          {showTeacherPanel && stationId === 'warung' && canEditTeacherAudio && (
            <TeacherAudioSection
              slots={CP3_SLOTS}
              title="Ruang Guru · 4 Klip Audio Surah Al-Waqi’ah (CP 3)"
              subtitle="Muat naik 4 klip audio Surah Al-Waqi’ah untuk didengari oleh murid."
              roomCode={roomCode}
              hostSecret={hostSecret}
              roomAudioMeta={roomAudioMeta}
              onRoomAudioUpdated={onRoomAudioUpdated}
              onAudioChanged={() => void refreshTeacherMeta()}
            />
          )}

          {showTeacherPanel && stationId === 'jeti' && canEditTeacherAudio && (
            <TeacherAudioSection
              slots={CP4_SLOTS}
              title="Ruang Guru · 4 Klip Audio Pelbagai Surah (CP 4)"
              subtitle="Muat naik 4 klip audio ujian untuk CP 4. Jawapan disorokkan daripada murid."
              roomCode={roomCode}
              hostSecret={hostSecret}
              roomAudioMeta={roomAudioMeta}
              onRoomAudioUpdated={onRoomAudioUpdated}
              onAudioChanged={() => void refreshTeacherMeta()}
            />
          )}

          {/* CP 1: KUIZ TULISAN JAWI RTL */}
          {stationId === 'surau' && (
            <div className="space-y-3">
              {CP1_JAWI_QUESTIONS.map((q, qIdx) => (
                <div
                  key={q.id}
                  dir="rtl"
                  lang="ms-Arab"
                  className="rounded-xl p-3.5 sm:p-4 border border-emerald-700/70 bg-emerald-950/55 space-y-2.5 text-right"
                >
                  <div className="font-jawi text-base sm:text-lg font-bold text-amber-100 leading-relaxed">
                    <span>{qIdx + 1}. </span>
                    <span>{q.questionJawi}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.optionsJawi.map((opt, oIdx) => {
                      const selected = cp1Answers[q.id] === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          data-testid={`cp1-${q.id}-opt-${oIdx}`}
                          onClick={() => {
                            setCp1Answers((prev) => ({ ...prev, [q.id]: oIdx }));
                            setFeedback(null);
                          }}
                          className={`font-jawi text-right px-3.5 py-2.5 rounded-lg border text-sm sm:text-base leading-relaxed transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-500 text-emerald-950 border-amber-300 font-bold shadow'
                              : 'bg-emerald-900/65 text-amber-50 border-emerald-700/70 hover:bg-emerald-800/80'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CP 2: SUSUN URUTAN TABAQAT SUARA BERMULA DARI نوى */}
          {stationId === 'rumah_imam' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-400/35 bg-emerald-950/60 p-3.5 text-xs text-amber-100 leading-relaxed">
                {CP2_TABAQAT_NOTE}
              </div>

              {/* 4 Numbered Target Slots */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Susunan Pilihan Anda (Urutan 1 hingga 4)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCp2SelectedOrder([]);
                      setFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-emerald-200 hover:text-amber-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Set Semula</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const placed = cp2SelectedOrder[slotIdx];
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        disabled={!placed}
                        onClick={() => placed && handleCp2TapCandidate(placed)}
                        className={`rounded-lg border p-3 text-center transition-colors ${
                          placed
                            ? 'border-amber-400 bg-amber-500/20 text-amber-50 cursor-pointer hover:bg-amber-500/30'
                            : 'border-dashed border-emerald-700 bg-emerald-950/40 text-emerald-200/50 cursor-default'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-amber-300 mb-1">
                          Urutan {slotIdx + 1}
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-jawi text-xl font-bold min-h-[2rem]"
                        >
                          {placed ?? '—'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tap-to-Select Shuffled Candidates */}
              <div>
                <div className="text-xs font-semibold text-emerald-200/85 mb-2">
                  Klik / Sentuh kad di bawah mengikut urutan 1 → 4:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CP2_TABAQAT_INITIAL.map((word) => {
                    const orderPos = cp2SelectedOrder.indexOf(word);
                    const isUsed = orderPos !== -1;
                    return (
                      <button
                        key={word}
                        type="button"
                        data-testid={`cp2-word-${word}`}
                        onClick={() => handleCp2TapCandidate(word)}
                        className={`rounded-lg border px-3 py-3 text-center transition-colors cursor-pointer ${
                          isUsed
                            ? 'border-emerald-500 bg-emerald-800/85 text-emerald-100'
                            : 'border-amber-400/50 bg-emerald-900/70 hover:bg-emerald-800 text-amber-50'
                        }`}
                      >
                        <div dir="rtl" lang="ar" className="font-jawi text-xl font-bold">
                          {word}
                        </div>
                        <div className="text-[11px] mt-1 font-semibold text-amber-300">
                          {isUsed ? `Dipilih (#${orderPos + 1})` : 'Sentuh untuk pilih'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* CP 3: HANYA 4 RUANG AUDIO SURAH AL-WAQI'AH */}
          {stationId === 'warung' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-200">
                  4 Klip Audio Surah Al-Waqi’ah
                </span>
                <span className="text-emerald-200/80 font-mono-num">
                  Didengar: {cp3Listened.size}/4
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CP3_AUDIO_CLIPS.map((clip) => {
                  const isPlaying = playingKey === clip.id;
                  const heard = cp3Listened.has(clip.id);
                  const roomFile = roomAudioMeta?.[clip.id]?.fileName;
                  const localFile = teacherMeta[clip.id]?.fileName;
                  const fileName = roomFile ?? localFile;

                  return (
                    <div
                      key={clip.id}
                      className={`rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                        heard
                          ? 'border-emerald-400/60 bg-emerald-900/45'
                          : 'border-emerald-700/70 bg-emerald-950/55'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-amber-100">{clip.title}</span>
                          {heard && (
                            <span className="text-[11px] font-bold text-emerald-300">
                              Didengar ✓
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-emerald-100/80 mt-1">{clip.subtitle}</p>
                        {fileName && (
                          <div className="text-[11px] text-amber-300/90 mt-1 truncate">
                            Fail Guru: {fileName}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        data-testid={`cp3-play-${clip.id}`}
                        onClick={() =>
                          void playSlotAudio(clip.id, clip.fallbackPhraseKey, () => {
                            setCp3Listened((prev) => {
                              const next = new Set(prev);
                              next.add(clip.id);
                              return next;
                            });
                            setFeedback(null);
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 text-xs font-bold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                        <span>{isPlaying ? 'Sedang Dimainkan...' : 'Dengar Audio'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CP 4: 4 RUANG AUDIO PELBAGAI SURAH + KUIZ HARAKAT 1..4 (JAWAPAN DISOROKKAN) */}
          {stationId === 'jeti' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-200">
                  Dengar 4 Audio &amp; Tentukan Susunan Harakat (1 hingga 4)
                </span>
                <span className="text-emerald-200/80 font-mono-num">
                  Audio Didengar: {cp4Listened.size}/4
                </span>
              </div>

              <div className="space-y-3">
                {CP4_AUDIO_CLIPS.map((clip) => {
                  const isPlaying = playingKey === clip.id;
                  const heard = cp4Listened.has(clip.id);
                  const roomFile = roomAudioMeta?.[clip.id]?.fileName;
                  const localFile = teacherMeta[clip.id]?.fileName;
                  const fileName = roomFile ?? localFile;

                  return (
                    <div
                      key={clip.id}
                      className="rounded-xl p-4 border border-emerald-700/70 bg-emerald-950/55 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-amber-100">{clip.label}</span>
                            {heard && (
                              <span className="text-[11px] font-bold text-emerald-300">
                                Sudah Didengar ✓
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-emerald-100/80 mt-0.5">{clip.prompt}</p>
                          {fileName && (
                            <div className="text-[11px] text-amber-300/90 mt-0.5 truncate">
                              Fail Guru: {fileName}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          data-testid={`cp4-play-${clip.id}`}
                          onClick={() =>
                            void playSlotAudio(clip.id, clip.fallbackPhraseKey, () => {
                              setCp4Listened((prev) => {
                                const next = new Set(prev);
                                next.add(clip.id);
                                return next;
                              });
                              setFeedback(null);
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                          <span>{isPlaying ? 'Sedang Dimainkan...' : `Dengar ${clip.label}`}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[1, 2, 3, 4].map((num) => {
                          const selected = cp4Answers[clip.id] === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              data-testid={`cp4-${clip.id}-h${num}`}
                              onClick={() => {
                                setCp4Answers((prev) => ({ ...prev, [clip.id]: num }));
                                setFeedback(null);
                              }}
                              className={`px-3 py-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-amber-500 text-emerald-950 border-amber-300'
                                  : 'bg-emerald-900/65 text-emerald-100 border-emerald-700/60 hover:bg-emerald-800'
                              }`}
                            >
                              Harakat {num}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Validation Feedback */}
          {feedback && (
            <div
              data-testid="puzzle-feedback"
              className={`rounded-lg px-4 py-3 border text-xs sm:text-sm flex items-center gap-2.5 ${
                feedback.ok
                  ? 'border-emerald-400/50 bg-emerald-900/50 text-emerald-100'
                  : 'border-rose-400/50 bg-rose-950/65 text-rose-100'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-amber-400/25 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2.5 rounded-lg border border-emerald-700 text-emerald-100 hover:bg-emerald-900 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Kembali ke Peta
          </button>
          <button
            type="button"
            data-testid="submit-cp-btn"
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-xs sm:text-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {stationId === 'warung'
                ? 'Sahkan Sudah Dengar (CP 3)'
                : stationId === 'jeti'
                ? 'Semak & Tamatkan Explorace'
                : 'Semak Jawapan'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
