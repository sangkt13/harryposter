import { Gamepad2 } from 'lucide-react';
import { TitleCrest } from './Icons';

interface TitleOverlayProps {
  bestScore: number;
  joyconConnected: boolean;
  joyconName: string;
  onStart: () => void;
  onConnectJoyCon: () => void;
}

export function TitleOverlay({
  bestScore,
  joyconConnected,
  joyconName,
  onStart,
  onConnectJoyCon,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Subtle upper scrim so typography reads clearly without hiding the 3D hall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[52%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,11,22,0.72) 0%, rgba(8,11,22,0.34) 62%, rgba(8,11,22,0) 100%)',
        }}
      />

      <div className="relative z-10 flex w-full flex-col items-center pt-1 md:pt-3">
        <TitleCrest />

        <div className="pointer-events-auto mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="cursor-pointer rounded-md border border-[#f2cf7e] bg-[#b8872e] px-8 py-2.5 text-base font-semibold tracking-wide text-[#0f1119] shadow-[0_10px_28px_rgba(0,0,0,0.5)] transition-transform duration-150 hover:bg-[#cfa047] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde68a] whitespace-nowrap"
          >
            Bắt đầu đấu pháp
          </button>

          <button
            type="button"
            onClick={onConnectJoyCon}
            className="hud-btn cursor-pointer flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium text-[#f2e8d4] whitespace-nowrap"
          >
            <Gamepad2 className="h-4 w-4 text-[#e8bf6a]" />
            <span>{joyconConnected ? `Đã nối: ${joyconName}` : 'Kết nối Joy-Con'}</span>
          </button>
        </div>

        {bestScore > 0 && (
          <p className="mt-4 text-xs tracking-widest text-[#d7c6a2] uppercase tabular-nums hud-text-shadow">
            Kỷ lục cao nhất · {Math.round(bestScore)}
          </p>
        )}
      </div>

      {/* Single flat borderless control hint line in bottom safe margin */}
      <div className="relative z-10 flex flex-col items-center gap-2 pb-1 text-center">
        <p className="hud-text-shadow text-xs md:text-sm text-[#e8dcc6]/90">
          Chuột / Joy-Con Vẩy đũa · Chạm / Space Bắn phép · Giữ Phải / E Khiên · A/D Né · V Đổi góc nhìn · Esc Tạm dừng
        </p>
      </div>
    </div>
  );
}
