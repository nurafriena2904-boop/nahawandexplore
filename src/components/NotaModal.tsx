import { useState } from 'react';
import { Volume2, X, CheckCircle2 } from 'lucide-react';
import { NOTA_CHAPTERS, COLLECTIBLE_ITEMS } from '../game/nahawandData';
import { nahawandAudio } from '../audio/nahawandAudio';

interface NotaModalProps {
  collectedIds: ReadonlySet<string>;
  onClose: () => void;
}

export function NotaModal({ collectedIds, onClose }: NotaModalProps) {
  const [playingScale, setPlayingScale] = useState(false);

  const handlePlayScale = () => {
    setPlayingScale(true);
    nahawandAudio.playPhrase('maqam_scale', () => setPlayingScale(false));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 20, 14, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="nota-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-xl border border-amber-400/40 shadow-2xl overflow-hidden"
        style={{ backgroundColor: '#16281d' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-400/25">
          <div>
            <h2 id="nota-modal-title" className="font-display text-xl sm:text-2xl font-bold text-amber-100">
              Buku Nota Tarannum Nahawand
            </h2>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Rujukan ringkas & koleksi fakta khazanah kampung
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup Nota"
            onClick={() => {
              nahawandAudio.stopPhrase();
              onClose();
            }}
            className="w-9 h-9 rounded-lg border border-amber-400/30 flex items-center justify-center text-amber-100 hover:bg-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto kampung-scroll space-y-5">
          {/* Interactive Maqam Scale Audition */}
          <div className="rounded-lg p-4 border border-amber-400/30 bg-emerald-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-amber-200">Tangga Nada Asas Maqam Nahawand</h3>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Dengarkan susunan nada lembut Maqam Nahawand (C · D · Eb · F · G · Ab · B · C&apos;)
              </p>
            </div>
            <button
              type="button"
              onClick={handlePlayScale}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-emerald-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>{playingScale ? 'Sedang Dimainkan...' : 'Dengar Tangga Nada'}</span>
            </button>
          </div>

          {/* Chapters */}
          <div className="space-y-3">
            {NOTA_CHAPTERS.map((chap) => (
              <div
                key={chap.id}
                className="rounded-lg p-4 border border-emerald-700/60 bg-emerald-950/45"
              >
                <h3 className="text-base font-bold text-amber-100 mb-1">{chap.title}</h3>
                <p className="text-sm text-emerald-50/90 leading-relaxed">{chap.body}</p>
                <p className="text-xs text-amber-300 font-semibold mt-2">{chap.highlight}</p>
              </div>
            ))}
          </div>

          {/* Collected Item Facts */}
          <div>
            <h3 className="text-sm font-bold text-amber-200 mb-2.5">
              Fakta Objek Khazanah ({collectedIds.size}/4 Ditemui)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COLLECTIBLE_ITEMS.map((item) => {
                const found = collectedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-lg p-3 border text-xs ${
                      found
                        ? 'border-emerald-500/45 bg-emerald-900/35 text-emerald-50'
                        : 'border-emerald-800/60 bg-emerald-950/30 text-emerald-200/55'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-amber-200 mb-1">
                      {found && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      <span>{item.name}</span>
                    </div>
                    <p className="leading-relaxed">
                      {found ? item.fact : `Petunjuk lokasi: ${item.shortHint}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
