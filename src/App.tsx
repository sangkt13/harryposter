import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal, ResultModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { ArcaneGameEngine } from './game/engine';
import {
  PLAYER_MAX_HP,
  PLAYER_MAX_MANA,
  SHIELD_MAX_ENERGY,
  TOTAL_WAVES,
  loadBestScore,
} from './game/rules';
import type { HudSnapshot, RunSummary } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  cameraMode: 'first',
  hp: PLAYER_MAX_HP,
  maxHp: PLAYER_MAX_HP,
  ghostHp: PLAYER_MAX_HP,
  mana: PLAYER_MAX_MANA,
  maxMana: PLAYER_MAX_MANA,
  shieldActive: false,
  shieldEnergy: SHIELD_MAX_ENERGY,
  maxShieldEnergy: SHIELD_MAX_ENERGY,
  shieldParryReady: false,
  selectedSpell: 'stupefy',
  spellCooldowns: { stupefy: 0, expelliarmus: 0, incendio: 0, glacius: 0 },
  wave: 1,
  totalWaves: TOTAL_WAVES,
  waveTitle: 'Đợt 1 · Khởi Đầu Sàn Đấu',
  enemiesRemaining: 2,
  score: 0,
  bestScore: loadBestScore(),
  combo: 0,
  comboTimer: 0,
  parryCount: 0,
  castsCount: 0,
  hitsCount: 0,
  damageTaken: 0,
  elapsedTime: 0,
  motionSource: 'pointer',
  joyconConnected: false,
  joyconName: '',
  joyconBattery: null,
  lastGesture: '',
  lastSpellFlash: '',
  bannerText: '',
  muted: false,
  pointerX: 0,
  pointerY: 0.08,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArcaneGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [toast, setToast] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const showToast = (msg: string) => {
      setToast(msg);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
    };

    const engine = new ArcaneGameEngine({
      container,
      autostart,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRunEnd: (runSummary) => setSummary(runSummary),
      onToast: showToast,
    });
    engineRef.current = engine;

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setSummary(null);
    engineRef.current?.startGame();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b0e18]">
      {/* Isolated WebGL canvas container so React HUD re-renders never reset the 3D scene */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Sàn đấu phép thuật 3D"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          joyconConnected={hud.joyconConnected}
          joyconName={hud.joyconName}
          onStart={handleStart}
          onConnectJoyCon={() => void engineRef.current?.connectJoyCon()}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onSelectSpell={(sp) => engineRef.current?.selectSpell(sp)}
          onCastSpell={(sp) => engineRef.current?.triggerSpellCast(sp)}
          onShieldChange={(active) => engineRef.current?.setShieldHeld(active)}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseGame()}
          onRestart={handleStart}
          onConnectJoyCon={() => void engineRef.current?.connectJoyCon()}
          onRecenter={() => engineRef.current?.recenterWand()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handleStart}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {(hud.phase === 'victory' || hud.phase === 'defeat') && summary && (
        <ResultModal
          summary={summary}
          onRestart={handleStart}
          onTitle={() => {
            setSummary(null);
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-20 z-40 -translate-x-1/2 hud-panel rounded-md px-4 py-1.5 text-xs font-medium text-[#f8efe0]"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
