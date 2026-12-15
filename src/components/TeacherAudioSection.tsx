import { useCallback, useEffect, useState } from 'react';
import { Check, Trash2, Upload, Volume2, X } from 'lucide-react';
import {
  TEACHER_AUDIO_SLOT_LABELS,
  type TeacherAudioSlotId,
} from '../game/nahawandData';
import {
  deleteTeacherAudio,
  deleteTeacherAudioFromRoom,
  listTeacherAudioMeta,
  saveTeacherAudio,
  uploadTeacherAudioToRoom,
  type RoomAudioMeta,
  type TeacherAudioMeta,
} from '../audio/teacherAudioStore';
import { nahawandAudio, type NahawandPhraseKey } from '../audio/nahawandAudio';

const SLOT_FALLBACK_KEY: Record<TeacherAudioSlotId, NahawandPhraseKey> = {
  cp3_audio_1: 'harakat_1',
  cp3_audio_2: 'harakat_2',
  cp3_audio_3: 'harakat_3',
  cp3_audio_4: 'harakat_4',
  cp4_audio_1: 'harakat_2',
  cp4_audio_2: 'harakat_4',
  cp4_audio_3: 'harakat_3',
  cp4_audio_4: 'harakat_1',
};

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

interface TeacherAudioSectionProps {
  slots: TeacherAudioSlotId[];
  title?: string;
  subtitle?: string;
  roomCode?: string | null;
  hostSecret?: string | null;
  roomAudioMeta?: Record<string, RoomAudioMeta>;
  onRoomAudioUpdated?: (meta: Record<string, RoomAudioMeta>) => void;
  onAudioChanged?: () => void;
}

export function TeacherAudioSection({
  slots,
  title = 'Ruang Guru: Muat Naik Audio Sendiri',
  subtitle = 'Muat naik fail audio (.mp3, .wav, .m4a, .ogg) untuk menggantikan melodi sintesis lalai.',
  roomCode,
  hostSecret,
  roomAudioMeta,
  onRoomAudioUpdated,
  onAudioChanged,
}: TeacherAudioSectionProps) {
  const [metaMap, setMetaMap] = useState<Partial<Record<TeacherAudioSlotId, TeacherAudioMeta>>>({});
  const [playingSlot, setPlayingSlot] = useState<TeacherAudioSlotId | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<TeacherAudioSlotId | null>(null);

  const refreshMeta = useCallback(async () => {
    const list = await listTeacherAudioMeta();
    setMetaMap(list);
  }, []);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  const handleUpload = async (slotId: TeacherAudioSlotId, file: File | undefined) => {
    if (!file) return;
    setBusySlot(slotId);
    try {
      await saveTeacherAudio(slotId, file);
      if (roomCode && hostSecret) {
        const updated = await uploadTeacherAudioToRoom(
          roomCode,
          hostSecret,
          slotId,
          file,
          roomAudioMeta,
        );
        onRoomAudioUpdated?.(updated);
      }
      await refreshMeta();
      setStatusMsg(
        `Audio "${file.name}" berjaya disimpan untuk ${TEACHER_AUDIO_SLOT_LABELS[slotId]}.`,
      );
      onAudioChanged?.();
    } catch {
      setStatusMsg(`Gagal memuat naik "${file.name}". Pastikan saiz fail di bawah 12 MB.`);
    } finally {
      setBusySlot(null);
    }
  };

  const handleDelete = async (slotId: TeacherAudioSlotId) => {
    setBusySlot(slotId);
    try {
      await deleteTeacherAudio(slotId);
      if (roomCode && hostSecret) {
        const updated = await deleteTeacherAudioFromRoom(
          roomCode,
          hostSecret,
          slotId,
          roomAudioMeta,
        );
        onRoomAudioUpdated?.(updated);
      }
      await refreshMeta();
      setStatusMsg(`Audio dipadam untuk ${TEACHER_AUDIO_SLOT_LABELS[slotId]}. Kembali ke audio lalai.`);
      onAudioChanged?.();
    } finally {
      setBusySlot(null);
    }
  };

  const handlePlaySlot = async (slotId: TeacherAudioSlotId) => {
    setPlayingSlot(slotId);
    await nahawandAudio.playSlotOrFallback(
      slotId,
      SLOT_FALLBACK_KEY[slotId],
      () => {
        setPlayingSlot((curr) => (curr === slotId ? null : curr));
      },
      roomCode,
    );
  };

  return (
    <div className="rounded-lg border border-amber-400/35 bg-emerald-950/75 p-4 space-y-3">
      <div>
        <h4 className="text-sm font-bold text-amber-200">{title}</h4>
        <p className="text-xs text-emerald-100/80 mt-0.5 leading-relaxed">{subtitle}</p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-900/50 px-3 py-2 text-xs text-emerald-100">
          <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="space-y-2">
        {slots.map((slotId) => {
          const roomMeta = roomAudioMeta?.[slotId];
          const localMeta = metaMap[slotId];
          const activeFileName = roomMeta?.fileName ?? localMeta?.fileName ?? null;
          const isPlaying = playingSlot === slotId;
          const isBusy = busySlot === slotId;
          const inputId = `teacher-audio-upload-${slotId}`;
          const label = TEACHER_AUDIO_SLOT_LABELS[slotId];

          return (
            <div
              key={slotId}
              className="rounded-md border border-emerald-800/80 bg-emerald-950/60 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-100">{label}</div>
                <div className="text-[11px] text-emerald-200/75 truncate mt-0.5">
                  {activeFileName
                    ? `Audio Guru: ${activeFileName}`
                    : 'Status: Audio Sintesis Lalai (Belum dimuat naik)'}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePlaySlot(slotId)}
                  aria-label={`Dengar ${label}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-800/85 hover:bg-emerald-700 text-amber-100 text-[11px] font-semibold cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isPlaying ? 'Main...' : 'Dengar'}</span>
                </button>

                <label
                  htmlFor={inputId}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-emerald-950 text-[11px] font-bold cursor-pointer ${
                    isBusy ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isBusy ? 'Memuat...' : activeFileName ? 'Tukar Fail' : 'Muat Naik'}</span>
                </label>
                <input
                  id={inputId}
                  type="file"
                  accept="audio/*"
                  aria-label={`Muat naik audio untuk ${label}`}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleUpload(slotId, file);
                    e.currentTarget.value = '';
                  }}
                />

                {activeFileName && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(slotId)}
                    aria-label={`Padam audio guru untuk ${label}`}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-rose-500/45 text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface TeacherAudioModalProps {
  roomCode?: string | null;
  hostSecret?: string | null;
  roomAudioMeta?: Record<string, RoomAudioMeta>;
  onRoomAudioUpdated?: (meta: Record<string, RoomAudioMeta>) => void;
  onClose: () => void;
}

export function TeacherAudioModal({
  roomCode,
  hostSecret,
  roomAudioMeta,
  onRoomAudioUpdated,
  onClose,
}: TeacherAudioModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 20, 14, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-audio-modal-title"
    >
      <div
        className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-xl border border-amber-400/45 shadow-2xl overflow-hidden"
        style={{ backgroundColor: '#16281d' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-amber-400/25">
          <div>
            <h2
              id="teacher-audio-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-amber-100"
            >
              Panel Audio Guru (CP 3 &amp; CP 4)
            </h2>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Muat naik 4 klip Surah Al-Waqi’ah untuk CP 3 dan 4 klip audio ujian untuk CP 4.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Panel Audio Guru"
            onClick={() => {
              nahawandAudio.stopPhrase();
              onClose();
            }}
            className="w-9 h-9 rounded-lg border border-amber-400/30 flex items-center justify-center text-amber-100 hover:bg-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto kampung-scroll space-y-4">
          <TeacherAudioSection
            slots={CP3_SLOTS}
            title="CP 3 · 4 Ruang Klip Audio Surah Al-Waqi’ah"
            subtitle="Muat naik 4 klip audio bacaan Surah Al-Waqi’ah untuk didengari murid di Warung Canai Pak Mat."
            roomCode={roomCode}
            hostSecret={hostSecret}
            roomAudioMeta={roomAudioMeta}
            onRoomAudioUpdated={onRoomAudioUpdated}
          />
          <TeacherAudioSection
            slots={CP4_SLOTS}
            title="CP 4 · 4 Ruang Klip Audio Ujian Pelbagai Surah"
            subtitle="Muat naik 4 klip audio pelbagai surah untuk diuji harakatnya oleh murid di Jeti tepi Pantai."
            roomCode={roomCode}
            hostSecret={hostSecret}
            roomAudioMeta={roomAudioMeta}
            onRoomAudioUpdated={onRoomAudioUpdated}
          />
        </div>
      </div>
    </div>
  );
}
