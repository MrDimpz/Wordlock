import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DAILY_COUNT,
  DIFFICULTY_CONFIGS,
  DIFFICULTY_LIST,
  DifficultyId,
  evaluateBoard,
  GameStatus,
  generateUnlimitedPuzzle,
  getDailyPuzzle,
  getTodayDailyNumber,
  PinState,
  PuzzleDefinition,
} from './game/puzzleEngine';
import { soundEngine } from './game/soundEngine';
import { WordlockScene } from './scene/WordlockScene';
import { HowToPlayModal } from './components/HowToPlayModal';
import { EndGameModal } from './components/EndGameModal';

const KEY_UP = ['Q', 'W', 'E', 'R'];
const KEY_DOWN = ['A', 'S', 'D', 'F'];

function pinSymbol(state: PinState): string {
  if (state === 'green') return '✓';
  if (state === 'amber') return '↔';
  return '·';
}

function pinClasses(state: PinState): string {
  if (state === 'green') {
    return 'border-[#00e676]/70 bg-[#00e676]/20 text-[#9effc8]';
  }
  if (state === 'amber') {
    return 'border-[#ffab00]/70 bg-[#ffab00]/20 text-[#ffe099]';
  }
  return 'border-white/12 bg-[#1c212b] text-slate-500';
}

export default function App() {
  const [todayDaily] = useState<number>(() => getTodayDailyNumber());
  const [difficulty, setDifficulty] = useState<DifficultyId>('standard');
  const [puzzle, setPuzzle] = useState<PuzzleDefinition>(() =>
    getDailyPuzzle(todayDaily, 'standard')
  );
  const [unlimitedCounter, setUnlimitedCounter] = useState<number>(1);
  const [wheelSteps, setWheelSteps] = useState<[number, number, number, number]>(() => [
    ...puzzle.startOffsets,
  ]);
  const [clicksUsed, setClicksUsed] = useState<number>(0);
  const [status, setStatus] = useState<GameStatus>('playing');
  const [selectedCol, setSelectedCol] = useState<number>(0);
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(true);
  const [isInitialWelcome, setIsInitialWelcome] = useState<boolean>(true);
  const [showEndModal, setShowEndModal] = useState<boolean>(false);
  const [modeMenuOpen, setModeMenuOpen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<WordlockScene | null>(null);
  const unlockTimerRef = useRef<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const evaluation = useMemo(() => evaluateBoard(puzzle, wheelSteps), [puzzle, wheelSteps]);
  const diffConfig = DIFFICULTY_CONFIGS[puzzle.difficulty];

  // Keep latest state accessible to Three.js event callbacks without recreating WebGL context
  const stateRef = useRef({
    puzzle,
    wheelSteps,
    clicksUsed,
    status,
    evaluation,
  });
  stateRef.current = { puzzle, wheelSteps, clicksUsed, status, evaluation };

  const clearUnlockTimer = useCallback(() => {
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  }, []);

  // Close lock/difficulty popover when tapping outside
  useEffect(() => {
    if (!modeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [modeMenuOpen]);

  const rotateWheel = useCallback(
    (col: number, rawDelta: number) => {
      const cur = stateRef.current;
      if (cur.status !== 'playing') return;
      if (col < 0 || col > 3) return;
      const intDelta = Math.trunc(rawDelta);
      if (intDelta === 0) return;

      const remainingBudget = Math.max(0, cur.puzzle.maxClicks - cur.clicksUsed);
      if (remainingBudget <= 0) return;

      const clampedMagnitude = Math.min(Math.abs(intDelta), remainingBudget);
      const appliedDelta = Math.sign(intDelta) * clampedMagnitude;

      const prevEval = cur.evaluation;
      const nextSteps = [...cur.wheelSteps] as [number, number, number, number];
      nextSteps[col] += appliedDelta;

      const nextClicks = cur.clicksUsed + clampedMagnitude;
      const nextEval = evaluateBoard(cur.puzzle, nextSteps);

      setSelectedCol(col);
      setWheelSteps(nextSteps);
      setClicksUsed(nextClicks);

      // Procedural Web Audio feedback
      soundEngine.playTumblerClick((col - 1.5) * 0.45);

      // Check newly validated non-center rows
      let newlyValidRow = false;
      for (let r = 0; r < cur.puzzle.rowCount; r++) {
        if (r === cur.puzzle.masterRowIndex) continue;
        if (!prevEval.rowValid[r] && nextEval.rowValid[r]) {
          newlyValidRow = true;
          break;
        }
      }
      if (newlyValidRow) {
        soundEngine.playRowValid();
      }

      // Check newly green Master Key pin
      const prevGreens = prevEval.masterKeyPins.filter((p) => p === 'green').length;
      const nextGreens = nextEval.masterKeyPins.filter((p) => p === 'green').length;
      if (nextGreens > prevGreens && !nextEval.isSolved) {
        soundEngine.playPinGreen();
      }

      // Trigger brass lever audio if all rows just became valid
      if (!prevEval.allRowsValid && nextEval.allRowsValid) {
        soundEngine.playLeverPull();
      }

      // Win / Lockout resolution
      if (nextEval.isSolved) {
        setStatus('unlocking');
        soundEngine.playVaultUnlock();
        clearUnlockTimer();
        unlockTimerRef.current = window.setTimeout(() => {
          setStatus('won');
          setShowEndModal(true);
        }, 1450);
      } else if (nextClicks >= cur.puzzle.maxClicks) {
        setStatus('lost');
        soundEngine.playLockout();
        clearUnlockTimer();
        unlockTimerRef.current = window.setTimeout(() => {
          setShowEndModal(true);
        }, 620);
      }
    },
    [clearUnlockTimer]
  );

  const loadedPuzzleIdRef = useRef<string | null>(null);

  // Mount Three.js WebGL scene exactly once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const scene = new WordlockScene(mount, {
        onWheelRotate: (col, delta) => rotateWheel(col, delta),
        onHoverWheelChange: (col) => setHoveredCol(col),
        onDragDetentTick: (col) => soundEngine.playDragTick((col - 1.5) * 0.45),
      });
      sceneRef.current = scene;

      const initial = stateRef.current;
      scene.loadPuzzle(initial.puzzle, initial.wheelSteps, initial.evaluation);
      loadedPuzzleIdRef.current = initial.puzzle.id;
      scene.setMaxDragSteps(initial.puzzle.maxClicks - initial.clicksUsed);
    } catch {
      setWebglError('WebGL rendering is unavailable in this browser session.');
    }

    return () => {
      clearUnlockTimer();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      loadedPuzzleIdRef.current = null;
    };
  }, [rotateWheel, clearUnlockTimer]);

  // Reload 3D vault & tumblers whenever puzzle changes (including 5-row <-> 7-row swaps)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || loadedPuzzleIdRef.current === puzzle.id) return;
    loadedPuzzleIdRef.current = puzzle.id;
    scene.loadPuzzle(puzzle, puzzle.startOffsets, evaluateBoard(puzzle, puzzle.startOffsets));
  }, [puzzle]);

  // Sync live angles, LEDs, Master Key pins, drag budget, brass lever & deadbolt
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const unlocked = status === 'unlocking' || status === 'won';
    scene.syncEvaluationState(wheelSteps, evaluation, unlocked);
    scene.setInteractionLocked(status !== 'playing' || showHelp || showEndModal);
    scene.setMaxDragSteps(Math.max(0, puzzle.maxClicks - clicksUsed));
  }, [wheelSteps, evaluation, status, puzzle.maxClicks, clicksUsed, showHelp, showEndModal]);

  const startPuzzle = useCallback(
    (nextPuzzle: PuzzleDefinition) => {
      clearUnlockTimer();
      setPuzzle(nextPuzzle);
      setWheelSteps([...nextPuzzle.startOffsets]);
      setClicksUsed(0);
      setStatus('playing');
      setShowEndModal(false);
      setModeMenuOpen(false);
    },
    [clearUnlockTimer]
  );

  const handleSelectDifficulty = useCallback(
    (nextDiff: DifficultyId) => {
      setDifficulty(nextDiff);
      if (puzzle.mode === 'daily' && puzzle.dailyIndex !== undefined) {
        startPuzzle(getDailyPuzzle(puzzle.dailyIndex, nextDiff));
      } else {
        const nextNum = unlimitedCounter + 1;
        setUnlimitedCounter(nextNum);
        startPuzzle(generateUnlimitedPuzzle(nextNum, nextDiff));
      }
    },
    [puzzle.mode, puzzle.dailyIndex, unlimitedCounter, startPuzzle]
  );

  const handleSelectDaily = useCallback(
    (dailyNum: number) => {
      startPuzzle(getDailyPuzzle(dailyNum, difficulty));
    },
    [difficulty, startPuzzle]
  );

  const handleNewUnlimited = useCallback(() => {
    const nextNum = unlimitedCounter + (puzzle.mode === 'unlimited' ? 1 : 0);
    setUnlimitedCounter(nextNum);
    startPuzzle(generateUnlimitedPuzzle(nextNum, difficulty));
  }, [puzzle.mode, unlimitedCounter, difficulty, startPuzzle]);

  const handleResetCurrent = useCallback(() => {
    clearUnlockTimer();
    setWheelSteps([...puzzle.startOffsets]);
    setClicksUsed(0);
    setStatus('playing');
    setShowEndModal(false);
  }, [puzzle, clearUnlockTimer]);

  const handleNextLock = useCallback(() => {
    if (puzzle.mode === 'daily' && puzzle.dailyIndex !== undefined) {
      const nextDaily = (puzzle.dailyIndex % DAILY_COUNT) + 1;
      handleSelectDaily(nextDaily);
    } else {
      handleNewUnlimited();
    }
  }, [puzzle, handleSelectDaily, handleNewUnlimited]);

  const handleToggleMute = useCallback(() => {
    const nowMuted = soundEngine.toggleMute();
    setMuted(nowMuted);
  }, []);

  // Keyboard shortcuts: Q/W/E/R (up), A/S/D/F (down), 1-4 + Up/Down, H (toggle dock), ? (help)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        setShowHelp(false);
        setIsInitialWelcome(false);
        setModeMenuOpen(false);
        setShowEndModal(false);
        return;
      }

      if (showHelp || showEndModal) return;

      const lower = e.key.toLowerCase();
      if (lower === 'h') {
        setDockCollapsed((prev) => !prev);
        return;
      }
      if (e.key === '?') {
        setShowHelp(true);
        return;
      }

      if (e.key >= '1' && e.key <= '4') {
        setSelectedCol(Number(e.key) - 1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedCol((c) => (c + 3) % 4);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedCol((c) => (c + 1) % 4);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        rotateWheel(selectedCol, 1);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        rotateWheel(selectedCol, -1);
        return;
      }

      const upIdx = ['q', 'w', 'e', 'r'].indexOf(lower);
      if (upIdx !== -1) {
        rotateWheel(upIdx, 1);
        return;
      }

      const downIdx = ['a', 's', 'd', 'f'].indexOf(lower);
      if (downIdx !== -1) {
        rotateWheel(downIdx, -1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rotateWheel, selectedCol, showHelp, showEndModal]);

  const clicksRemaining = Math.max(0, puzzle.maxClicks - clicksUsed);
  const isDangerClicks = clicksRemaining <= 3;

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#090c11] text-[#e7eaef] select-none">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 h-full w-full"
        aria-label="3D WORDLOCK mechanical combination conveyor vault"
      />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#0b0e14] p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#121722] p-6">
            <h2 className="font-display text-lg font-bold text-amber-300">
              3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-sm text-slate-400">{webglError}</p>
          </div>
        </div>
      )}

      {/* TOP BAR HUD (compact single-row on both mobile & desktop) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 sm:gap-4 border-b border-white/8 bg-[#0b0e14]/90 px-3 py-2 sm:px-6 sm:py-2.5">
        {/* Left: Engraved Title & Clean Unboxed Mode / Difficulty / Par Metadata */}
        <div className="pointer-events-auto flex items-baseline gap-2.5 sm:gap-3 min-w-0">
          <h1 className="font-display text-base font-bold tracking-[0.16em] text-[#f3e1be] sm:text-xl whitespace-nowrap shrink-0">
            WORDLOCK
          </h1>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
            <span className="font-medium text-amber-300/90">{puzzle.label}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">
              {diffConfig.label} ({puzzle.rowCount}R)
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular text-slate-300">PAR {puzzle.par}</span>
          </div>
        </div>

        {/* Center: Clicks Remaining Counter + Machined Segmented LED Pips */}
        <div
          className="pointer-events-auto flex items-center gap-2 sm:gap-3"
          aria-live="polite"
          aria-label={`${clicksRemaining} of ${puzzle.maxClicks} clicks remaining`}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-[11px] font-medium text-slate-400 hidden lg:inline">
                Clicks
              </span>
              <span
                className={`font-mono-tabular text-sm font-bold ${
                  isDangerClicks ? 'text-rose-400' : 'text-[#f3e1be]'
                }`}
              >
                {clicksRemaining}
              </span>
              <span className="font-mono-tabular text-xs text-slate-500">
                /{puzzle.maxClicks}
              </span>
            </div>

            {/* Segmented LED Pips (compact on mobile, wider on desktop) */}
            <div className="hidden min-[400px]:flex items-center gap-0.5 sm:gap-1" aria-hidden="true">
              {Array.from({ length: puzzle.maxClicks }).map((_, idx) => {
                const active = idx < clicksRemaining;
                const criticalPip = active && isDangerClicks;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 ${
                      puzzle.maxClicks > 13 ? 'w-1 sm:w-1.5' : 'w-1.5 sm:w-2'
                    } rounded-[2px] border transition-colors duration-150 ${
                      criticalPip
                        ? 'border-rose-400/80 bg-rose-500'
                        : active
                          ? 'border-amber-300/70 bg-[#e6b355]'
                          : 'border-white/10 bg-[#1a202c]'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Lock & Difficulty Selector, New Lock, Audio Mute, Help */}
        <div
          ref={menuContainerRef}
          className="pointer-events-auto relative flex items-center gap-1.5 sm:gap-2 shrink-0"
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setModeMenuOpen((v) => !v)}
              aria-expanded={modeMenuOpen}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#141923] px-2.5 sm:px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="sm:hidden">
                {diffConfig.shortLabel} · {puzzle.rowCount}R
              </span>
              <span className="hidden sm:inline">
                {puzzle.mode === 'daily' ? `Daily #${puzzle.dailyIndex}` : 'Unlimited'} ·{' '}
                {diffConfig.shortLabel}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>

            {modeMenuOpen && (
              <div className="absolute right-0 mt-2 w-[min(300px,92vw)] rounded-xl border border-white/12 bg-[#0e1219] p-3.5 shadow-2xl z-40">
                {/* Difficulty Section */}
                <div className="mb-3">
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Vault Difficulty
                    </span>
                    <span className="font-mono-tabular text-[11px] text-amber-300/90">
                      {diffConfig.rowCount} Rows · {diffConfig.maxClicks} Clicks
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#151b26] p-1">
                    {DIFFICULTY_LIST.map((item) => {
                      const active = difficulty === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectDifficulty(item.id)}
                          className={`flex flex-col items-center rounded-md py-1.5 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#c89d4c] text-[#0b0e14]'
                              : 'text-slate-300 hover:bg-white/6 hover:text-white'
                          }`}
                        >
                          <span>{item.shortLabel}</span>
                          <span
                            className={`font-mono-tabular text-[9px] font-medium ${
                              active ? 'text-[#0b0e14]/80' : 'text-slate-500'
                            }`}
                          >
                            {item.rowCount}R
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 px-0.5 text-[11px] text-slate-400">
                    {diffConfig.description}
                  </p>
                </div>

                {/* Daily Showcase Locks */}
                <div className="border-t border-white/10 pt-3">
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-semibold text-slate-400">
                      Daily Showcase Locks
                    </span>
                    <span className="font-mono-tabular text-[11px] text-amber-300/80">
                      Today #{todayDaily}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {Array.from({ length: DAILY_COUNT }).map((_, i) => {
                      const num = i + 1;
                      const isCurrent = puzzle.mode === 'daily' && puzzle.dailyIndex === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleSelectDaily(num)}
                          className={`h-8 rounded-md border font-mono-tabular text-xs font-semibold transition-colors ${
                            isCurrent
                              ? 'border-amber-400/80 bg-amber-400/20 text-amber-200'
                              : 'border-white/10 bg-[#161c28] text-slate-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          #{num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Unlimited Generator */}
                <div className="mt-3 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={handleNewUnlimited}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#c89d4c] px-3 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-[#dfb562] whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>New {diffConfig.label} Lock</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleNewUnlimited}
            title={`Generate fresh ${diffConfig.label} Unlimited lock`}
            className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#141923] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
            <span>New Lock</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute mechanical audio' : 'Mute mechanical audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#141923] text-slate-300 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            aria-label="How to play"
            title="How to play (?)"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#141923] text-slate-300 transition-colors hover:border-amber-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* BOTTOM COLLAPSIBLE TACTILE CONTROL DOCK */}
      <div
        className={`fixed bottom-0 left-1/2 z-20 w-[min(650px,96vw)] -translate-x-1/2 transition-transform duration-300 ease-out ${
          dockCollapsed
            ? 'translate-y-[calc(100%-36px)]'
            : 'translate-y-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-4'
        }`}
      >
        {/* Collapse / Expand Handle + Mobile Context Hint */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex h-9 sm:h-8 items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0e121a]/94 px-4 text-[11px] font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-amber-400" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Body */}
        <div className="rounded-xl border border-white/12 bg-[#0d1118]/94 px-2.5 py-2 shadow-2xl sm:px-4 sm:py-3">
          {/* Mobile subtle unboxed metadata line: Puzzle · Par · Drag hint */}
          <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-400 md:hidden">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-medium text-amber-300/90">{puzzle.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-slate-300">PAR {puzzle.par}</span>
            </div>
            <span className="text-[10px] text-slate-400 whitespace-nowrap">
              Drag wheels ↑↓ or tap buttons
            </span>
          </div>

          {/* Compact Row Summary Strip for viewports narrower than xl (supports 5 or 7 rows) */}
          <div
            className={`mb-2 grid gap-1 border-b border-white/8 pb-2 xl:hidden ${
              puzzle.rowCount === 7 ? 'grid-cols-7' : 'grid-cols-5'
            }`}
          >
            {evaluation.rows.map((word, idx) => {
              const isMaster = idx === puzzle.masterRowIndex;
              const valid = evaluation.rowValid[idx];
              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center rounded border px-1 py-0.5 sm:px-2 sm:py-1 ${
                    isMaster
                      ? evaluation.isMasterKeyMatched
                        ? 'border-[#00e676]/60 bg-[#00e676]/12'
                        : 'border-[#c8a052]/50 bg-[#171d29]'
                      : valid
                        ? 'border-[#ffaa00]/50 bg-[#ffaa00]/12'
                        : 'border-white/8 bg-[#121620]'
                  }`}
                >
                  <span className="font-mono-tabular text-[8px] sm:text-[9px] text-slate-400">
                    {isMaster ? 'KEY' : `R${idx + 1}`}
                  </span>
                  <span
                    className={`font-display font-bold ${
                      puzzle.rowCount === 7
                        ? 'text-[10px] sm:text-xs tracking-wider'
                        : 'text-[11px] sm:text-xs tracking-widest'
                    } ${
                      isMaster
                        ? evaluation.isMasterKeyMatched
                          ? 'text-[#00e676]'
                          : 'text-[#f3e1be]'
                        : valid
                          ? 'text-[#ffaa00]'
                          : 'text-slate-300'
                    }`}
                  >
                    {word}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 4 Column Tactile Rocker Controls + Reset / Keycard Action */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-3">
            <div className="grid flex-1 grid-cols-4 gap-1.5 sm:gap-2.5">
              {[0, 1, 2, 3].map((col) => {
                const centerLetter = evaluation.rows[puzzle.masterRowIndex][col];
                const pin = evaluation.masterKeyPins[col];
                const isFocused = hoveredCol === col || selectedCol === col;

                return (
                  <div
                    key={col}
                    className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 py-1 sm:px-2 sm:py-1.5 transition-colors ${
                      isFocused
                        ? 'border-[#c8a052]/55 bg-[#151b26]'
                        : 'border-white/10 bg-[#121721]'
                    }`}
                  >
                    <div className="flex flex-col items-start min-w-0">
                      <span className="hidden sm:inline font-mono-tabular text-[10px] text-slate-500">
                        W{col + 1} · {KEY_UP[col]}/{KEY_DOWN[col]}
                      </span>
                      <span className="sm:hidden font-mono-tabular text-[9px] text-slate-500">
                        W{col + 1}
                      </span>
                      <div className="mt-0.5 flex items-center gap-1 sm:gap-1.5">
                        <span className="font-display text-sm sm:text-base font-bold text-[#f3e1be]">
                          {centerLetter}
                        </span>
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border font-mono-tabular text-[9px] font-bold ${pinClasses(
                            pin
                          )}`}
                          title={
                            pin === 'green'
                              ? 'Exact position match'
                              : pin === 'amber'
                                ? 'In Master Key, wrong wheel'
                                : 'Not in Master Key'
                          }
                        >
                          {pinSymbol(pin)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={status !== 'playing'}
                        onClick={() => rotateWheel(col, 1)}
                        aria-label={`Rotate wheel ${col + 1} up`}
                        className="flex h-7 w-8 sm:h-6 sm:w-7 items-center justify-center rounded border border-white/12 bg-[#1a2130] text-slate-200 transition-colors active:scale-95 hover:border-amber-400/60 hover:bg-[#232c3f] hover:text-amber-200 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <ChevronUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={status !== 'playing'}
                        onClick={() => rotateWheel(col, -1)}
                        aria-label={`Rotate wheel ${col + 1} down`}
                        className="flex h-7 w-8 sm:h-6 sm:w-7 items-center justify-center rounded border border-white/12 bg-[#1a2130] text-slate-200 transition-colors active:scale-95 hover:border-amber-400/60 hover:bg-[#232c3f] hover:text-amber-200 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400"
                      >
                        <ChevronDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reset or Summary Button */}
            <div className="flex flex-col gap-1.5 shrink-0">
              {status === 'won' || status === 'lost' ? (
                <button
                  type="button"
                  onClick={() => setShowEndModal(true)}
                  className="h-14 sm:h-12 rounded-lg bg-[#c89d4c] px-2.5 sm:px-3 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-[#dfb562] whitespace-nowrap"
                >
                  Keycard
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleResetCurrent}
                  disabled={clicksUsed === 0 || status !== 'playing'}
                  title="Reset current lock to starting position"
                  aria-label="Reset current lock"
                  className="flex h-14 sm:h-12 w-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-white/12 bg-[#141923] text-slate-300 transition-colors hover:border-amber-400/50 hover:text-white disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="text-[10px]">Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <HowToPlayModal
        open={showHelp}
        isWelcome={isInitialWelcome}
        onClose={() => {
          setShowHelp(false);
          setIsInitialWelcome(false);
        }}
      />

      <EndGameModal
        open={showEndModal}
        won={status === 'won'}
        puzzle={puzzle}
        clicksUsed={clicksUsed}
        evaluation={evaluation}
        onClose={() => setShowEndModal(false)}
        onRetry={handleResetCurrent}
        onNextLock={handleNextLock}
      />
    </div>
  );
}
