"use client";

/**
 * A paint-tin lid that drops over the results when the category changes, twists a quarter turn and lifts
 * off to show the new shelf. Decorative; it is keyed by the parent so each change plays it once.
 */
export function Lid({ onDone }: { onDone(): void }) {
  return (
    <div className="fx-lid" aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) onDone(); }}>
      <div className="fx-lid__disc">
        <svg viewBox="0 0 200 200">
          <defs>
            <radialGradient id="fx-lid-metal" cx="38%" cy="32%" r="75%">
              <stop offset="0" stopColor="#fdf6ea" />
              <stop offset="0.35" stopColor="#c9c2b8" />
              <stop offset="0.7" stopColor="#8d867d" />
              <stop offset="1" stopColor="#4a453f" />
            </radialGradient>
            <linearGradient id="fx-lid-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="0.5" stopColor="#e9a23b" />
              <stop offset="1" stopColor="#7a4a10" />
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r="98" fill="url(#fx-lid-rim)" />
          <circle cx="100" cy="100" r="88" fill="url(#fx-lid-metal)" />
          <circle cx="100" cy="100" r="80" fill="none" stroke="rgb(0 0 0 / 0.28)" strokeWidth="3" />
          <circle cx="100" cy="100" r="77" fill="none" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="52" fill="none" stroke="rgb(0 0 0 / 0.16)" strokeWidth="1.2" />
          <circle cx="100" cy="100" r="50" fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1" />
          <circle cx="100" cy="100" r="7" fill="#e9a23b" />
          <path d="M40 60A70 70 0 0 1 90 32" fill="none" stroke="rgb(255 255 255 / 0.7)" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
      <span className="fx-lid__shadow" />
    </div>
  );
}
