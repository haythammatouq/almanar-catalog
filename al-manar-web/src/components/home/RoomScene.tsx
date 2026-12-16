import type { Ref } from "react";

/**
 * A 2D architectural room drawn in SVG (1600 x 1000). Only the plaster wall takes the
 * chosen colour: the colour is a flat fill clipped to the wall, and every material cue
 * sits above it in blend layers that work on any hue (multiply for shade and occlusion,
 * screen for window light, white/black hairlines for the panel mouldings). Trim, the
 * doorway, floor and furniture are drawn on top and never change.
 * The painted wall is shown through #am-reveal, whose edge the parent moves.
 */
export function RoomScene({ color, edgeRef, rtl, title }: {
  color: string; edgeRef: Ref<SVGGElement>; rtl: boolean; title: string;
}) {
  const relief = (x: number, y: number, w: number, h: number, k: string) => (
    <g key={k} fill="none" strokeWidth="2.2">
      <rect x={x - 1} y={y - 1} width={w} height={h} stroke="rgb(255 255 255 / 0.42)" />
      <rect x={x + 1.4} y={y + 1.4} width={w} height={h} stroke="rgb(0 0 0 / 0.26)" />
      <rect x={x + 13} y={y + 13} width={w - 26} height={h - 26} stroke="rgb(0 0 0 / 0.2)" />
      <rect x={x + 15} y={y + 15} width={w - 26} height={h - 26} stroke="rgb(255 255 255 / 0.32)" />
    </g>
  );
  const bays = [650, 1130];

  return (
    <svg className="room" viewBox="0 0 1600 1000" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice">
      <defs>
        <clipPath id="am-wall" clipPathUnits="userSpaceOnUse">
          <path clipRule="evenodd" d="M0 56H1600V770H0Z M150 770V300A195 195 0 0 1 540 300V770Z" />
        </clipPath>
        <mask id="am-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="1000">
          <g transform={rtl ? "translate(1600 0) scale(-1 1)" : undefined}>
            <g ref={edgeRef} className="room__edge" transform="translate(-140 0)">
              <rect x="-1900" y="0" width="1900" height="1000" fill="#fff" />
              <path className="room__feather" fill="#fff" filter="url(#am-feather)"
                d="M-4 0 C 40 90, 18 170, 52 260 S 30 420, 64 520 S 26 700, 58 790 S 30 920, 44 1000 L -4 1000 Z" />
            </g>
          </g>
        </mask>
        <filter id="am-feather" x="-50%" y="-5%" width="200%" height="110%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="am-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26" /></filter>
        <filter id="am-light" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="55" /></filter>
        <filter id="am-blur8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
        <filter id="am-plaster" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="4" seed="7" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncR type="linear" slope="1.6" intercept="-0.25" /><feFuncG type="linear" slope="1.6" intercept="-0.25" /><feFuncB type="linear" slope="1.6" intercept="-0.25" /></feComponentTransfer>
        </filter>
        <filter id="am-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <linearGradient id="am-light-x" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" /><stop offset="0.55" stopColor="#f1ece6" /><stop offset="1" stopColor="#cfc7be" />
        </linearGradient>
        <linearGradient id="am-light-y" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9d958c" /><stop offset="0.07" stopColor="#ebe6e0" /><stop offset="0.5" stopColor="#fff" />
          <stop offset="0.93" stopColor="#f2eee9" /><stop offset="1" stopColor="#b7afa6" />
        </linearGradient>
        <linearGradient id="am-trim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f2ec" /><stop offset="1" stopColor="#ddd5ca" />
        </linearGradient>
        <linearGradient id="am-trim-x" x1="0" x2="1">
          <stop offset="0" stopColor="#f7f3ed" /><stop offset="1" stopColor="#d9d1c5" />
        </linearGradient>
        <linearGradient id="am-oak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e4c31" /><stop offset="0.45" stopColor="#8c6440" /><stop offset="1" stopColor="#a47a50" />
        </linearGradient>
        <linearGradient id="am-reflect" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.34" /><stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="am-next" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6a6157" /><stop offset="0.7" stopColor="#857a6c" /><stop offset="1" stopColor="#5d554b" />
        </linearGradient>
        <linearGradient id="am-brass" x1="0" x2="1">
          <stop offset="0" stopColor="#8a6d3b" /><stop offset="0.45" stopColor="#e2c98f" /><stop offset="1" stopColor="#7d6234" />
        </linearGradient>
        <linearGradient id="am-stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4441" /><stop offset="0.3" stopColor="#2a2625" /><stop offset="1" stopColor="#1d1a19" />
        </linearGradient>
        <linearGradient id="am-ceramic" x1="0" x2="1">
          <stop offset="0" stopColor="#d8d0c3" /><stop offset="0.35" stopColor="#f7f3ec" /><stop offset="1" stopColor="#bdb3a5" />
        </linearGradient>
        <linearGradient id="am-boucle" x1="0" x2="1">
          <stop offset="0" stopColor="#d9d1c4" /><stop offset="0.4" stopColor="#efe9df" /><stop offset="1" stopColor="#b9b0a2" />
        </linearGradient>
        <radialGradient id="am-vignette" cx="0.42" cy="0.45" r="0.75">
          <stop offset="0.55" stopColor="#fff" /><stop offset="1" stopColor="#bdb4aa" />
        </radialGradient>
      </defs>

      {/* the next room, seen through the arched doorway */}
      <path d="M150 806V300A195 195 0 0 1 540 300V806Z" fill="url(#am-next)" />
      <ellipse cx="380" cy="430" rx="120" ry="220" fill="#efe3cd" opacity="0.35" filter="url(#am-soft)" />
      <path d="M150 806 L240 700 H470 L540 806Z" fill="#9a7552" />
      <path d="M150 806 L240 700 H470 L540 806Z" fill="#000" opacity="0.18" />
      <rect x="512" y="150" width="28" height="656" fill="#000" opacity="0.22" />

      {/* the wall: raw plaster, then the paint, then light and relief */}
      <g clipPath="url(#am-wall)">
        <rect className="room__raw" x="0" y="0" width="1600" height="1000" fill="#B3AB9F" />
        <rect x="0" y="0" width="1600" height="1000" filter="url(#am-plaster)" opacity="0.42" style={{ mixBlendMode: "multiply" }} />
        <g mask="url(#am-reveal)">
          <rect className="room__paint" x="0" y="0" width="1600" height="1000" style={{ fill: color }} />
          <rect x="0" y="0" width="1600" height="1000" filter="url(#am-grain)" opacity="0.07" style={{ mixBlendMode: "multiply" }} />
        </g>
        <rect x="0" y="0" width="1600" height="1000" fill="url(#am-light-x)" style={{ mixBlendMode: "multiply" }} />
        <rect x="0" y="0" width="1600" height="1000" fill="url(#am-light-y)" style={{ mixBlendMode: "multiply" }} />
        <g filter="url(#am-light)" opacity="0.2" style={{ mixBlendMode: "screen" }}>
          <path d="M560 56 L760 56 L1180 770 L960 770Z" fill="#fff" />
          <path d="M800 56 L960 56 L1390 770 L1210 770Z" fill="#fff" />
        </g>
        {/* chair rail and panel mouldings take the wall colour, like real painted boiserie */}
        <g fill="none" strokeWidth="2.4">
          <path d="M0 566H150M540 566H1600" stroke="rgb(255 255 255 / 0.45)" />
          <path d="M0 572H150M540 572H1600" stroke="rgb(0 0 0 / 0.3)" />
          <path d="M0 580H150M540 580H1600" stroke="rgb(255 255 255 / 0.25)" />
        </g>
        {bays.map((x) => relief(x, 150, 400, 380, `u${x}`))}
        {bays.map((x) => relief(x, 612, 400, 124, `l${x}`))}
        {/* cast shadows: artwork and console */}
        <rect x="1232" y="226" width="216" height="276" fill="#000" opacity="0.28" filter="url(#am-blur8)" style={{ mixBlendMode: "multiply" }} />
        <path d="M700 628 H1030 L1050 700 H730Z" fill="#000" opacity="0.2" filter="url(#am-blur8)" style={{ mixBlendMode: "multiply" }} />
        <rect x="0" y="0" width="1600" height="1000" fill="url(#am-vignette)" style={{ mixBlendMode: "multiply" }} />
      </g>

      {/* trim: cornice, architrave, skirting (always white) */}
      <rect x="0" y="0" width="1600" height="56" fill="url(#am-trim)" />
      <path d="M0 20H1600M0 38H1600" stroke="#c9bfb2" strokeWidth="1.5" />
      <path d="M0 22H1600M0 40H1600" stroke="#fff" strokeWidth="1.2" opacity="0.8" />
      <rect x="0" y="54" width="1600" height="3" fill="#a89e91" />
      <path fillRule="evenodd" fill="url(#am-trim-x)" d="M126 806V300A219 219 0 0 1 564 300V806H540V300A195 195 0 0 0 150 300V806Z" />
      <path fill="none" stroke="#c4b9ab" strokeWidth="1.5" d="M138 806V300A207 207 0 0 1 552 300V806" />
      <rect x="0" y="770" width="1600" height="36" fill="url(#am-trim)" />
      <rect x="0" y="770" width="1600" height="2" fill="#fff" opacity="0.9" />
      <rect x="0" y="778" width="1600" height="1.5" fill="#b8ae9f" />

      {/* oak floor with a soft reflection of the wall colour */}
      <rect x="0" y="806" width="1600" height="194" fill="url(#am-oak)" />
      <g stroke="#2e1d10" strokeOpacity="0.28" strokeWidth="1.4">
        {Array.from({ length: 21 }, (_, i) => {
          const x0 = -200 + i * 100;
          return <line key={i} x1={x0} y1="806" x2={800 + (x0 - 800) * 1.12} y2="1000" />;
        })}
        {Array.from({ length: 20 }, (_, i) => (
          <line key={`j${i}`} x1={-150 + i * 100 + (i % 2) * 40} y1={850 + (i % 3) * 46} x2={-90 + i * 100 + (i % 2) * 40} y2={850 + (i % 3) * 46} strokeOpacity="0.2" />
        ))}
      </g>
      <rect x="0" y="806" width="1600" height="120" fill="url(#am-reflect)" />
      <rect x="0" y="806" width="1600" height="194" fill="#000" opacity="0.08" />

      {/* artwork (stays the same on every colour) */}
      <rect x="1216" y="212" width="212" height="272" fill="#b4935c" />
      <rect x="1222" y="218" width="200" height="260" fill="#f4efe7" />
      <rect x="1244" y="240" width="156" height="216" fill="#e7dfd1" />
      <circle cx="1338" cy="318" r="42" fill="#b88a4e" opacity="0.85" />
      <path d="M1262 420 C 1300 360, 1340 450, 1384 380" fill="none" stroke="#2b2b2b" strokeWidth="5" strokeLinecap="round" />

      {/* console table, vase and books */}
      <ellipse cx="860" cy="812" rx="200" ry="10" fill="#000" opacity="0.3" filter="url(#am-blur8)" />
      <rect x="712" y="624" width="5" height="182" fill="url(#am-brass)" />
      <rect x="983" y="624" width="5" height="182" fill="url(#am-brass)" />
      <rect x="712" y="782" width="276" height="4" fill="url(#am-brass)" />
      <rect x="690" y="606" width="320" height="20" fill="url(#am-stone)" />
      <rect x="690" y="606" width="320" height="2" fill="#7a716b" />
      <g fill="none" stroke="#4b3a2c" strokeLinecap="round">
        <path d="M770 505 C 760 440, 730 400, 700 340" strokeWidth="2.6" />
        <path d="M771 505 C 776 430, 800 380, 836 318" strokeWidth="2.4" />
        <path d="M770 505 C 772 450, 760 400, 768 330" strokeWidth="2" />
        <path d="M730 400 C 712 392, 700 380, 690 362" strokeWidth="1.6" />
        <path d="M800 380 C 818 372, 830 360, 846 352" strokeWidth="1.6" />
      </g>
      <g fill="#6d5a45">
        <circle cx="700" cy="340" r="3" /><circle cx="836" cy="318" r="3" /><circle cx="768" cy="330" r="2.6" />
        <circle cx="690" cy="362" r="2.4" /><circle cx="846" cy="352" r="2.4" />
      </g>
      <path d="M752 606 C 742 580, 741 552, 756 532 C 763 522, 763 512, 758 502 L 782 502 C 777 512, 777 522, 784 532 C 799 552, 798 580, 788 606 Z" fill="url(#am-ceramic)" />
      <rect x="880" y="590" width="96" height="16" fill="#1f2f55" />
      <rect x="886" y="574" width="84" height="16" fill="#d9cbb2" />
      <rect x="880" y="590" width="96" height="2" fill="#fff" opacity="0.25" />
      <circle cx="928" cy="563" r="11" fill="url(#am-brass)" />

      {/* boucle stool */}
      <ellipse cx="1330" cy="884" rx="104" ry="14" fill="#000" opacity="0.32" filter="url(#am-blur8)" />
      <path d="M1240 802 V868 C 1240 880, 1420 880, 1420 868 V802Z" fill="url(#am-boucle)" />
      <ellipse cx="1330" cy="802" rx="90" ry="18" fill="#f2ede4" />
    </svg>
  );
}
