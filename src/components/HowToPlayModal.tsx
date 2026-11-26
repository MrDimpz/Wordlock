import { X } from 'lucide-react';
import { DIFFICULTY_LIST } from '../game/puzzleEngine';

interface HowToPlayModalProps {
  open: boolean;
  isWelcome?: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ open, isWelcome = false, onClose }: HowToPlayModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] overflow-y-auto vault-scroll rounded-xl border border-[#c8a052]/30 bg-[#0e1219] text-[#e7eaef] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2
              id="how-to-play-title"
              className="font-display text-lg font-bold tracking-wider text-[#f2dfba]"
            >
              HOW TO CRACK WORDLOCK
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Spatial word deduction on an interconnected 4-track mechanical conveyor vault
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#151b26] text-slate-300 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5 text-sm leading-relaxed text-slate-300">
          <section className="space-y-1.5">
            <h3 className="font-display text-xs font-semibold tracking-widest text-amber-400">
              1. THE OBJECTIVE
            </h3>
            <p>
              Each of the 4 vertical conveyor tracks carries 5 or 7 linked metal letter plates on a
              continuous sprocket belt. Slide any belt up or down so that{' '}
              <strong className="text-white">all visible rows</strong> simultaneously spell valid
              4-letter English words while the center magnifying bezel spells the hidden{' '}
              <strong className="text-emerald-400">Master Key</strong>.
            </p>
          </section>

          <section className="space-y-2.5 border-t border-white/10 pt-4">
            <h3 className="font-display text-xs font-semibold tracking-widest text-amber-400">
              2. LIVE MECHANICAL FEEDBACK
            </h3>
            <div className="grid gap-2.5 text-xs">
              <div className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#131822] p-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#ffaa00]/20 font-mono-tabular text-[11px] font-bold text-[#ffaa00] border border-[#ffaa00]/50">
                  V
                </span>
                <div>
                  <div className="font-semibold text-[#ffaa00]">Amber Row Strips</div>
                  <p className="mt-0.5 text-slate-400">
                    Illuminates warm amber whenever that row forms a recognized 4-letter English
                    word. When every visible row turns valid, the right-side brass lever pulls down.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#131822] p-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#00e676]/20 font-mono-tabular text-[11px] font-bold text-[#00e676] border border-[#00e676]/50">
                  ✓
                </span>
                <div>
                  <div className="font-semibold text-[#00e676]">Emerald Master Key Pin</div>
                  <p className="mt-0.5 text-slate-400">
                    Center-row letter is in the secret Master Key and on the exact correct track.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#131822] p-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#ffab00]/20 font-mono-tabular text-[11px] font-bold text-[#ffab00] border border-[#ffab00]/50">
                  ↔
                </span>
                <div>
                  <div className="font-semibold text-[#ffab00]">Amber Master Key Pin</div>
                  <p className="mt-0.5 text-slate-400">
                    Letter exists in the secret Master Key, but belongs on a different track.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-white/10 bg-[#131822] p-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#2a2e35] font-mono-tabular text-[11px] font-bold text-slate-400 border border-white/15">
                  ·
                </span>
                <div>
                  <div className="font-semibold text-slate-300">Dim Slate Pin</div>
                  <p className="mt-0.5 text-slate-400">Letter is not in the Master Key.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-4">
            <h3 className="font-display text-xs font-semibold tracking-widest text-amber-400">
              3. DIFFICULTY TIERS &amp; EXTRA ROWS
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {DIFFICULTY_LIST.map((tier) => (
                <div
                  key={tier.id}
                  className="rounded-lg border border-white/10 bg-[#131822] px-3 py-2"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold text-[#f3e1be]">{tier.label}</span>
                    <span className="font-mono-tabular text-[11px] text-amber-300/90">
                      {tier.rowCount} Rows · {tier.maxClicks} Clicks
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">{tier.description}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Unlock any vault at or under <strong className="text-amber-300">Par</strong> to earn
              the <strong className="text-emerald-400">MASTER LOCKSMITH</strong> rank.
            </p>
          </section>

          <section className="space-y-1.5 border-t border-white/10 pt-4">
            <h3 className="font-display text-xs font-semibold tracking-widest text-amber-400">
              4. CONTROLS
            </h3>
            <ul className="space-y-1 text-xs text-slate-300">
              <li>
                <strong className="text-white">Touch / Mouse Drag:</strong> Press and drag any 3D
                conveyor track smoothly up or down across one or more detents, then release to lock
                it in.
              </li>
              <li>
                <strong className="text-white">3D Tap / Click:</strong> Tap the upper or lower half
                of any wheel (or the brass ▲ / ▼ chevrons) to step one detent.
              </li>
              <li>
                <strong className="text-white">Scroll, Keyboard &amp; Dock:</strong> Hover and
                scroll, use the bottom rocker buttons, press{' '}
                <span className="font-mono-tabular text-amber-300">Q W E R</span> (up) /{' '}
                <span className="font-mono-tabular text-amber-300">A S D F</span> (down), or{' '}
                <span className="font-mono-tabular text-amber-300">1–4</span> +{' '}
                <span className="font-mono-tabular text-amber-300">↑ / ↓</span>. Press{' '}
                <span className="font-mono-tabular text-amber-300">H</span> to hide/show controls.
              </li>
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-white/10 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#c89d4c] px-5 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-[#dfb562] focus-visible:outline-2 focus-visible:outline-amber-300 whitespace-nowrap"
          >
            {isWelcome ? 'Start Playing' : 'Return to Vault'}
          </button>
        </div>
      </div>
    </div>
  );
}
