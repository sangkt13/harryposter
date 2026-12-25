import type { RunSummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060912]/72 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tạm dừng trò chơi"
        className="hud-panel flex w-full max-w-sm flex-col items-center rounded-md p-6 text-center"
      >
        <h2
          className="text-2xl font-bold text-[#f6e8c8]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Tạm dừng
        </h2>
        <p className="mt-1 text-sm text-[#c7beaa]">Trận đấu pháp đang được giữ nguyên.</p>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="cursor-pointer rounded-md border border-[#f2cf7e] bg-[#b8872e] py-2.5 text-sm font-semibold text-[#0f1119] hover:bg-[#cfa047]"
          >
            Tiếp tục
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="hud-btn cursor-pointer rounded-md py-2.5 text-sm font-medium text-[#f2e8d4]"
          >
            Chơi lại
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer rounded-md py-2 text-xs font-medium text-[#b5aa94] hover:text-[#f2e8d4]"
          >
            Về màn hình chính
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  summary: RunSummary;
  onRestart: () => void;
  onTitle: () => void;
}

export function ResultModal({ summary, onRestart, onTitle }: ResultModalProps) {
  const isWin = summary.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060912]/78 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isWin ? 'Chiến thắng trận đấu pháp' : 'Kết thúc trận đấu pháp'}
        className="hud-panel flex w-full max-w-md flex-col items-center rounded-md p-6 text-center"
      >
        <h2
          className="text-3xl font-bold"
          style={{
            fontFamily: 'var(--font-display)',
            color: isWin ? '#fde68a' : '#fca5a5',
          }}
        >
          {isWin ? 'Đại Thắng!' : 'Thất Bại'}
        </h2>
        <p className="mt-1 text-sm text-[#c7beaa]">
          {isWin
            ? 'Bạn đã thanh tẩy toàn bộ hắc ám trong Đại Sảnh.'
            : `Gục ngã tại Đợt ${summary.waveReached}/${summary.totalWaves}.`}
        </p>

        <div className="mt-5 grid w-full grid-cols-3 gap-2.5 border-y border-[#d6b87c]/20 py-4">
          <div>
            <div className="text-[10px] tracking-widest text-[#d6b87c] uppercase">Điểm số</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#f8efe0] tabular-nums">
              {summary.score}
            </div>
            <div className="text-[10px] text-[#9fa7b8] tabular-nums">
              Kỷ lục {summary.bestScore}
            </div>
          </div>

          <div>
            <div className="text-[10px] tracking-widest text-[#d6b87c] uppercase">
              {isWin ? 'Thời gian' : 'Đợt đạt'}
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#f8efe0] tabular-nums">
              {isWin
                ? `${Math.floor(summary.elapsedTime)}s`
                : `${summary.waveReached}/${summary.totalWaves}`}
            </div>
            <div className="text-[10px] text-[#9fa7b8] tabular-nums">
              {isWin ? `Chính xác ${summary.accuracy}%` : `Máu địch còn ${summary.remainingBossHp}`}
            </div>
          </div>

          <div>
            <div className="text-[10px] tracking-widest text-[#d6b87c] uppercase">Phản đòn</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#fde68a] tabular-nums">
              {summary.parryCount}
            </div>
            <div className="text-[10px] text-[#9fa7b8] tabular-nums">
              Mất {summary.damageTaken} HP
            </div>
          </div>
        </div>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="cursor-pointer rounded-md border border-[#f2cf7e] bg-[#b8872e] py-2.5 text-sm font-semibold text-[#0f1119] hover:bg-[#cfa047]"
          >
            {isWin ? 'Đấu ván mới' : 'Thử lại'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="hud-btn cursor-pointer rounded-md py-2 text-xs font-medium text-[#e8dcc6]"
          >
            Về màn hình chính
          </button>
        </div>
      </div>
    </div>
  );
}
