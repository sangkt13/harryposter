import type { SpellId } from '../game/types';

export function TitleCrest() {
  return (
    <div className="flex flex-col items-center text-center select-none">
      <svg
        width="108"
        height="84"
        viewBox="0 0 108 84"
        fill="none"
        aria-hidden="true"
        className="mb-3 drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)]"
      >
        {/* Crossed wands silhouette */}
        <path
          d="M18 68 L84 14"
          stroke="#1a120b"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M18 68 L84 14"
          stroke="#d9ad56"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M90 68 L24 14"
          stroke="#1a120b"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M90 68 L24 14"
          stroke="#f0cb75"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Arcane diamond crest */}
        <polygon
          points="54,8 74,40 54,72 34,40"
          fill="#101729"
          stroke="#e5bd6c"
          strokeWidth="2.5"
        />
        <polygon
          points="54,18 66,40 54,62 42,40"
          fill="none"
          stroke="#89c4f4"
          strokeWidth="1.5"
          opacity="0.8"
        />
        {/* Glowing wand core spark */}
        <circle cx="54" cy="40" r="6" fill="#fde68a" />
        <circle cx="54" cy="40" r="2.8" fill="#ffffff" />
      </svg>
      <h1
        className="hud-text-shadow font-bold tracking-wide text-[#f6e8c8]"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(2.35rem, 5vw, 4.15rem)',
          lineHeight: 1.08,
          textWrap: 'balance',
        }}
      >
        Đũa Phép Cổ Tự
      </h1>
      <p className="mt-2 text-sm tracking-[0.22em] text-[#d6b87c] uppercase hud-text-shadow">
        Đấu trường phép thuật 3D
      </p>
    </div>
  );
}

export function SpellIcon({ spell, size = 22 }: { spell: SpellId | 'protego'; size?: number }) {
  if (spell === 'stupefy') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M13 2L4 14h6l-1 8 11-12h-6l-1-8z" fill="#ef4444" stroke="#1b0e10" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12.2 6L7.5 13h4l-.4 4.2" stroke="#fff3c4" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (spell === 'expelliarmus') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 18C7 10 13 6 21 5" stroke="#1f1108" strokeWidth="5.2" strokeLinecap="round" />
        <path d="M3 18C7 10 13 6 21 5" stroke="#f97316" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="19" cy="6" r="3" fill="#fef3c7" stroke="#f97316" strokeWidth="1.2" />
        <path d="M6 19l4-4" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (spell === 'incendio') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2c2.8 4.2 6.5 6.8 6.5 11.4A6.5 6.5 0 0 1 5.5 13.4c0-2.6 1.5-4.8 3.2-6.4.2 2 1.2 3 2.3 3.2C10.5 7.2 10.9 4.5 12 2z"
          fill="#f59e0b"
          stroke="#1f1204"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M12 11c1.3 1.8 2.6 2.9 2.6 4.7a2.6 2.6 0 1 1-5.2 0c0-1.4 1.1-2.8 2.6-4.7z" fill="#fff7d1" />
      </svg>
    );
  }
  if (spell === 'glacius') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <polygon points="12,2 19,12 12,22 5,12" fill="#38bdf8" stroke="#082032" strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="12,6 15.5,12 12,18 8.5,12" fill="#e0f2fe" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L4.5 5.8v5.7c0 4.6 3.1 8.6 7.5 10 4.4-1.4 7.5-5.4 7.5-10V5.8L12 2.5z"
        fill="#38bdf8"
        fillOpacity="0.28"
        stroke="#bae6fd"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 6.5v11M8 10.5l4-2.5 4 2.5" stroke="#e0f2fe" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
