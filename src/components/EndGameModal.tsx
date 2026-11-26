import { useState } from 'react';
import { Check, Copy, Lock, RotateCcw, ShieldCheck, ArrowRight, X } from 'lucide-react';
import {
  BoardEvaluation,
  buildShareableKeycard,
  DIFFICULTY_CONFIGS,
  getLocksmithRank,
  PuzzleDefinition,
} from '../game/puzzleEngine';
import { getWordDefinition } from '../game/dictionary';

interface EndGameModalProps {
  open: boolean;
  won: boolean;
  puzzle: PuzzleDefinition;
  clicksUsed: number;
  evaluation: BoardEvaluation;
  onClose: () => void;
  onRetry: () => void;
  onNextLock: () => void;
}

export function EndGameModal({
  open,
  won,
  puzzle,
  clicksUsed,
  evaluation,
  onClose,
  onRetry,
  onNextLock,
}: EndGameModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const diffConfig = DIFFICULTY_CONFIGS[puzzle.difficulty];
  const rank = getLocksmithRank(won, clicksUsed, puzzle.par, puzzle.rowCount);
  const wordsToShow = puzzle.solutionWords;

  const handleCopyKeycard = async () => {
    const keycard = buildShareableKeycard(puzzle, won, clicksUsed, evaluation);
    try {
      await navigator.clipboard.writeText(keycard);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = keycard;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const accentText = won ? 'text-[#00e676]' : 'text-rose-400';
  const borderAccent = won ? 'border-[#00e676]/35' : 'border-rose-500/35';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endgame-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg max-h-[90vh] overflow-y-auto vault-scroll rounded-xl border ${borderAccent} bg-[#0e1219] text-[#e7eaef] shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                won
                  ? 'border-[#00e676]/40 bg-[#00e676]/12 text-[#00e676]'
                  : 'border-rose-500/40 bg-rose-500/12 text-rose-400'
              }`}
            >
              {won ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-xs text-slate-400">
                <span>{puzzle.label}</span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span>
                  {diffConfig.label} ({puzzle.rowCount}R)
                </span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span>Par {puzzle.par}</span>
              </div>
              <h2
                id="endgame-title"
                className={`mt-0.5 font-display text-xl font-bold tracking-wider ${accentText}`}
              >
                {rank.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">{rank.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Inspect unlocked vault"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151b26] text-slate-400 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-3 divide-x divide-white/10 border-b border-white/10 bg-[#121721]">
          <div className="px-4 py-3 text-center">
            <div className="text-[11px] text-slate-400">Clicks Used</div>
            <div className="mt-0.5 font-mono-tabular text-lg font-bold text-white">
              {clicksUsed} / {puzzle.maxClicks}
            </div>
          </div>
          <div className="px-4 py-3 text-center">
            <div className="text-[11px] text-slate-400">Target Par</div>
            <div className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-300">
              {puzzle.par}
            </div>
          </div>
          <div className="px-4 py-3 text-center">
            <div className="text-[11px] text-slate-400">Master Key</div>
            <div className="mt-0.5 font-mono-tabular text-lg font-bold tracking-widest text-[#00e676]">
              {puzzle.masterKey}
            </div>
          </div>
        </div>

        {/* Solved Word Grid with Definitions (5 or 7 rows) */}
        <div className="px-6 py-4">
          <div className="mb-2.5 flex items-center justify-between text-xs text-slate-400">
            <span>{won ? 'Unlocked Tumbler Alignment' : 'Target Solution Alignment'}</span>
            <span>{puzzle.rowCount} Verified Rows</span>
          </div>

          <div className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#111620]">
            {wordsToShow.map((word, idx) => {
              const isMaster = idx === puzzle.masterRowIndex;
              return (
                <div
                  key={`${word}-${idx}`}
                  className={`flex items-center gap-3.5 px-3.5 py-2 ${
                    isMaster ? 'bg-[#00e676]/8' : ''
                  }`}
                >
                  <span className="w-6 shrink-0 font-mono-tabular text-[11px] text-slate-500">
                    R{idx + 1}
                  </span>
                  <div className="flex shrink-0 gap-1">
                    {word.split('').map((letter, li) => (
                      <span
                        key={li}
                        className={`flex h-7 w-7 items-center justify-center rounded border font-display text-sm font-bold ${
                          isMaster
                            ? 'border-[#00e676]/55 bg-[#00e676]/18 text-[#c9ffe0]'
                            : 'border-[#ffaa00]/40 bg-[#ffaa00]/12 text-[#ffe2a3]'
                        }`}
                      >
                        {letter}
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    {isMaster && (
                      <div className="text-[10px] font-semibold tracking-wider text-[#00e676]">
                        MASTER KEY
                      </div>
                    )}
                    <p className="truncate text-xs text-slate-400" title={getWordDefinition(word)}>
                      {getWordDefinition(word)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={handleCopyKeycard}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#161c28] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#00e676]" />
                <span className="text-[#00e676]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Keycard</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            {!won && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161c28] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry Lock</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNextLock}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#c89d4c] px-4 py-2.5 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-[#dfb562] focus-visible:outline-2 focus-visible:outline-amber-300 whitespace-nowrap"
            >
              <span>Play Next Lock</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
