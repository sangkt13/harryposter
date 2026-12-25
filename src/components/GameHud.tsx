import { Eye, Gamepad2, Pause, RotateCcw, Volume2, VolumeX, Crosshair } from 'lucide-react';
import { SPELLS, SPELL_ORDER } from '../game/rules';
import type { HudSnapshot, SpellId } from '../game/types';
import { SpellIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onSelectSpell: (spell: SpellId) => void;
  onCastSpell: (spell?: SpellId) => void;
  onShieldChange: (active: boolean) => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onConnectJoyCon: () => void;
  onRecenter: () => void;
}

export function GameHud({
  hud,
  onSelectSpell,
  onCastSpell,
  onShieldChange,
  onToggleCamera,
  onToggleMute,
  onPause,
  onRestart,
  onConnectJoyCon,
  onRecenter,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / hud.maxMana) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shieldEnergy / hud.maxShieldEnergy) * 100));

  // Map wand aim NDC (-1..1) to viewport % for crosshair tracking
  const reticleLeft = `${(hud.pointerX * 0.5 + 0.5) * 100}%`;
  const reticleTop = `${(-hud.pointerY * 0.5 + 0.5) * 100}%`;
  const activeSpell = SPELLS[hud.selectedSpell];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Low HP peripheral red vignette */}
      {hud.hp <= 30 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 120px rgba(185, 28, 28, 0.52)',
          }}
        />
      )}

      {/* Wand Aim Reticle */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 transition-opacity duration-100"
        style={{ left: reticleLeft, top: reticleTop }}
      >
        <div
          className="relative flex h-9 w-9 items-center justify-center rounded-full"
          style={{
            border: `2px solid ${hud.shieldActive ? '#bae6fd' : activeSpell.color}`,
            boxShadow: `0 0 12px ${hud.shieldActive ? 'rgba(125,211,252,0.55)' : 'rgba(245,190,92,0.35)'}`,
          }}
        >
          <div
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: hud.shieldActive ? '#e0f2fe' : activeSpell.coreColor }}
          />
        </div>
      </div>

      {/* Top Row: Compact Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Vitality, Mana, Protego */}
        <div className="hud-panel flex min-w-0 w-[158px] sm:w-auto sm:min-w-[230px] flex-col gap-1.5 sm:gap-2 rounded-md px-2.5 sm:px-3.5 py-2 sm:py-2.5">
          {/* HP Bar with delayed ghost trail */}
          <div className="flex flex-col gap-0.5 sm:gap-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[9px] sm:text-[10px] font-semibold tracking-widest text-[#e5cfa1] uppercase">
                Sinh lực
              </span>
              <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums text-[#f8efe0]">
                {hud.hp}
                <span className="hidden sm:inline text-xs text-[#9fa7b8]">/{hud.maxHp}</span>
              </span>
            </div>
            <div className="relative h-2 sm:h-2.5 w-full overflow-hidden rounded-sm bg-[#090c14]">
              <div
                className="h-full bg-[#fca5a5]/70 transition-all duration-300"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#dc2626]"
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Mana & Shield split bars */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
            <div>
              <div className="mb-0.5 flex justify-between text-[8px] sm:text-[9px] tracking-wider text-[#93c5fd] uppercase">
                <span>Mana</span>
                <span className="font-mono tabular-nums">{hud.mana}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-sm bg-[#090c14]">
                <div className="h-full bg-[#3b82f6]" style={{ width: `${manaPct}%` }} />
              </div>
            </div>
            <div>
              <div className="mb-0.5 flex justify-between text-[8px] sm:text-[9px] tracking-wider text-[#bae6fd] uppercase">
                <span>Khiên</span>
                <span className="font-mono tabular-nums">{hud.shieldEnergy}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-sm bg-[#090c14]">
                <div
                  className="h-full transition-colors duration-100"
                  style={{
                    width: `${shieldPct}%`,
                    backgroundColor: hud.shieldActive ? '#fde68a' : '#7dd3fc',
                  }}
                />
              </div>
            </div>
          </div>

          {hud.joyconConnected && (
            <div className="flex items-center justify-between pt-0.5 text-[10px] text-[#d7c6a2]">
              <span className="truncate">{hud.joyconName}</span>
              {hud.joyconBattery !== null && (
                <span className="font-mono tabular-nums">{hud.joyconBattery}%</span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Wave / Score / Utility Buttons */}
        <div className="flex min-w-0 flex-col items-end gap-1.5 sm:gap-2">
          <div className="hud-panel flex items-center gap-2 sm:gap-4 rounded-md px-2.5 sm:px-3.5 py-1.5 sm:py-2">
            <div className="text-right">
              <div className="text-[9px] sm:text-[10px] tracking-widest text-[#d6b87c] uppercase whitespace-nowrap">
                Đợt {hud.wave}/{hud.totalWaves}
              </div>
              <div className="text-[10px] sm:text-xs font-medium text-[#e8dcc6] tabular-nums whitespace-nowrap">
                Còn {hud.enemiesRemaining}
              </div>
            </div>
            <div className="h-6 sm:h-7 w-px bg-[#d6b87c]/25" />
            <div className="text-right">
              <div className="text-[9px] sm:text-[10px] tracking-widest text-[#d6b87c] uppercase">Điểm</div>
              <div
                className="font-mono text-base sm:text-xl font-bold leading-none text-[#f8efe0] tabular-nums"
                data-testid="hud-score"
              >
                {hud.score}
              </div>
            </div>
            {hud.combo > 1 && (
              <>
                <div className="hidden sm:block h-7 w-px bg-[#d6b87c]/25" />
                <div className="hidden sm:block text-right">
                  <div className="text-[10px] tracking-widest text-[#fbbf24] uppercase">Chuỗi</div>
                  <div className="font-mono text-lg font-bold leading-none text-[#fde68a] tabular-nums">
                    x{hud.combo}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.cameraMode === 'first' ? 'Đổi sang góc nhìn thứ ba' : 'Đổi sang góc nhìn thứ nhất'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              className="hud-btn cursor-pointer flex h-8 sm:h-9 items-center gap-1 rounded-md px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium text-[#f2e8d4] whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5 text-[#e8bf6a]" />
              <span>{hud.cameraMode === 'first' ? '1P' : '3P'}</span>
              <span className="hidden sm:inline">[V]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Kết nối tay cầm Joy-Con"
              onClick={(e) => {
                e.currentTarget.blur();
                onConnectJoyCon();
              }}
              className="hud-btn cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md text-[#f2e8d4]"
              title="Kết nối Joy-Con (WebHID)"
            >
              <Gamepad2 className={`h-4 w-4 ${hud.joyconConnected ? 'text-[#86efac]' : 'text-[#e8bf6a]'}`} />
            </button>

            {hud.joyconConnected && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Cân chỉnh tâm đũa phép"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRecenter();
                }}
                className="hud-btn cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md text-[#f2e8d4]"
                title="Cân chỉnh tâm đũa [C]"
              >
                <Crosshair className="h-4 w-4 text-[#e8bf6a]" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hud-btn cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md text-[#f2e8d4]"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 text-[#9fa7b8]" /> : <Volume2 className="h-4 w-4 text-[#e8bf6a]" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Chơi lại từ đầu"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="hud-btn cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md text-[#f2e8d4]"
            >
              <RotateCcw className="h-4 w-4 text-[#e8bf6a]" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Tạm dừng trò chơi"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="hud-btn cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-md text-[#f2e8d4]"
            >
              <Pause className="h-4 w-4 text-[#e8bf6a]" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Wave / Gesture Banner (sits below top HUD on mobile, upper-center on desktop) */}
      <div className="pointer-events-none fixed inset-x-0 top-28 sm:top-5 flex flex-col items-center justify-center px-3">
        {hud.bannerText && (
          <div className="hud-panel rounded-md px-4 sm:px-5 py-1 sm:py-1.5 text-center">
            <p
              className="text-xs sm:text-lg font-bold tracking-wide text-[#f6e8c8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {hud.bannerText}
            </p>
          </div>
        )}
        {hud.lastGesture && !hud.bannerText && (
          <p className="hud-text-shadow mt-1 text-xs font-medium tracking-wider text-[#fde68a]/90">
            {hud.lastGesture}
          </p>
        )}
      </div>

      {/* Bottom Dock: 4 Spells + Protego Shield */}
      <div className="flex w-full flex-col items-center gap-1.5">
        <div className="pointer-events-auto hud-panel flex max-w-full items-center gap-1 sm:gap-2 rounded-md p-1 sm:p-1.5">
          {SPELL_ORDER.map((id) => {
            const spell = SPELLS[id];
            const selected = hud.selectedSpell === id;
            const cd = hud.spellCooldowns[id];
            const lowMana = hud.mana < spell.manaCost;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                aria-label={`${spell.latin} - ${spell.label} (${spell.effect})`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSpell(id);
                  onCastSpell(id);
                }}
                className={`cursor-pointer relative flex min-w-0 flex-1 sm:flex-none sm:min-w-[116px] flex-col items-center sm:items-start rounded-sm border px-1.5 sm:px-2.5 py-1.5 text-left transition-colors ${
                  selected
                    ? 'border-[#f0cb75] bg-[#2a2330]'
                    : 'border-white/10 bg-[#0d1220]/70 hover:border-[#d6b87c]/50'
                } ${lowMana ? 'opacity-55' : ''}`}
              >
                <div className="flex w-full items-center justify-center sm:justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    <SpellIcon spell={id} size={17} />
                    <span className="hidden sm:inline text-xs font-semibold text-[#f8efe0] whitespace-nowrap">
                      {spell.latin}
                    </span>
                  </div>
                  <span className="hidden sm:inline font-mono text-[10px] font-semibold text-[#d6b87c]">
                    {spell.key}
                  </span>
                </div>
                <span className="hidden sm:block mt-0.5 text-[10px] text-[#c7beaa] truncate w-full">
                  {spell.label} · {spell.gestureLabel}
                </span>
                <span className="sm:hidden mt-0.5 text-[9px] text-[#e8dcc6] whitespace-nowrap">
                  {spell.key}
                </span>
                {cd > 0.01 && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#f0cb75]/85 rounded-b-sm"
                    style={{
                      width: `${Math.min(100, (cd / spell.cooldown) * 100)}%`,
                    }}
                  />
                )}
              </button>
            );
          })}

          <div className="mx-0.5 h-8 sm:h-10 w-px bg-[#d6b87c]/25 shrink-0" />

          <button
            type="button"
            tabIndex={-1}
            aria-label="Giữ khiên bảo hộ Protego"
            onPointerDown={() => onShieldChange(true)}
            onPointerUp={() => onShieldChange(false)}
            onPointerLeave={() => onShieldChange(false)}
            className={`cursor-pointer flex min-w-[54px] sm:min-w-[84px] flex-col items-center justify-center rounded-sm border px-1.5 sm:px-2 py-1.5 transition-colors shrink-0 ${
              hud.shieldActive
                ? 'border-[#bae6fd] bg-[#16364d]'
                : 'border-white/10 bg-[#0d1220]/70 hover:border-[#7dd3fc]/60'
            }`}
          >
            <div className="flex items-center gap-1">
              <SpellIcon spell="protego" size={17} />
              <span className="hidden sm:inline font-mono text-[10px] font-semibold text-[#bae6fd]">E</span>
            </div>
            <span className="mt-0.5 text-[9px] sm:text-[10px] text-[#dceef9] whitespace-nowrap">Khiên</span>
          </button>
        </div>
      </div>
    </div>
  );
}
