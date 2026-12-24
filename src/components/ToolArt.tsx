import type { ReactNode } from 'react';
import type { ToolId } from '../tools';

export function CleanArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-5 160 86)">
        <rect x="44" y="30" width="214" height="112" rx="18" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
        <text x="62" y="78" fontFamily="Georgia, 'Times New Roman', serif" fontSize="42" fontWeight="700" fill="#1D1B16">
          “
        </text>
        <rect x="98" y="56" width="108" height="9" rx="4.5" fill="#1D1B16" opacity=".45" />
        <rect x="98" y="76" width="140" height="9" rx="4.5" fill="#1D1B16" opacity=".3" />
        <rect x="66" y="100" width="84" height="9" rx="4.5" fill="#1D1B16" opacity=".45" />
        <path d="M164 103 l8 8" stroke="#1D1B16" strokeWidth="3" strokeLinecap="round" opacity=".4" />
        <circle cx="66" cy="68" r="14" fill="none" stroke="#EF5B2A" strokeWidth="2.5" strokeDasharray="4 4" />
      </g>
      <g transform="rotate(3 190 96)">
        <rect x="92" y="46" width="226" height="114" rx="18" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <rect x="114" y="70" width="124" height="10" rx="5" fill="#1D1B16" />
        <rect x="114" y="92" width="172" height="10" rx="5" fill="#1D1B16" opacity=".82" />
        <rect x="114" y="114" width="98" height="10" rx="5" fill="#1D1B16" opacity=".5" />
        <circle cx="286" cy="68" r="21" fill="#2E5A47" stroke="#1D1B16" strokeWidth="3" />
        <path d="M276 68 l7 7 l13 -14" fill="none" stroke="#FBF7EE" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M318 38 l4 9 l9 4 l-9 4 l-4 9 l-4 -9 l-9 -4 l9 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

const DIAL_TICKS = Array.from({ length: 12 }, (_, index) => {
  const radians = ((index * 30 - 90) * Math.PI) / 180;
  const major = index % 3 === 0;
  const inner = major ? 55 : 59;
  return {
    key: index,
    x1: 182 + Math.cos(radians) * inner,
    y1: 92 + Math.sin(radians) * inner,
    x2: 182 + Math.cos(radians) * 63,
    y2: 92 + Math.sin(radians) * 63,
    major,
  };
});

export function DialArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <circle cx="182" cy="92" r="82" fill="rgba(251,247,238,0.36)" />
      <circle cx="182" cy="92" r="68" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
      {DIAL_TICKS.map((tick) => (
        <line
          key={tick.key}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke="#1D1B16"
          strokeWidth={tick.major ? 2.6 : 1.4}
          strokeLinecap="round"
          opacity={tick.major ? 0.75 : 0.35}
        />
      ))}
      <circle
        cx="182"
        cy="92"
        r="68"
        fill="none"
        stroke="#EF5B2A"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray="178 428"
        transform="rotate(-90 182 92)"
      />
      <text x="182" y="94" textAnchor="middle" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="27" fontWeight="800" fill="#1D1B16">
        25:00
      </text>
      <text x="182" y="114" textAnchor="middle" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="10" fontWeight="800" letterSpacing="1.6" fill="#6C675D">
        FOCUS
      </text>
      <circle cx="216" cy="151" r="14" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="3" />
      <circle cx="216" cy="151" r="5" fill="#FBF7EE" />
      <path d="M302 44 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

const BLUR_BLOCKS = [
  '#2E5A47', '#F2C84B', '#6C8DAA', '#FBF7EE', '#9CC1DE', '#EF5B2A', '#466F7C',
  '#E8D8B9', '#2E5A47', '#F2C84B', '#9CC1DE', '#EF5B2A', '#466F7C', '#FBF7EE',
];

export function BlurArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-3 180 90)">
        <rect x="64" y="24" width="232" height="132" rx="18" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
        <circle cx="98" cy="56" r="16" fill="#9CC1DE" stroke="#1D1B16" strokeWidth="2.5" />
        <rect x="124" y="48" width="90" height="9" rx="4.5" fill="#1D1B16" />
        <rect x="88" y="88" width="184" height="9" rx="4.5" fill="#1D1B16" opacity=".3" />
        <rect x="88" y="108" width="140" height="9" rx="4.5" fill="#1D1B16" opacity=".3" />
        {BLUR_BLOCKS.map((color, index) => (
          <rect
            key={index}
            x={166 + (index % 7) * 18}
            y={74 + Math.floor(index / 7) * 18}
            width="18"
            height="18"
            fill={color}
          />
        ))}
        <rect x="166" y="74" width="126" height="36" fill="none" stroke="#1D1B16" strokeWidth="2.5" />
        <g transform="translate(88 128)">
          <rect width="76" height="22" rx="11" fill="#1D1B16" />
          <text x="38" y="15" textAnchor="middle" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="10.5" fontWeight="800" letterSpacing="1" fill="#FBF7EE">
            HIDDEN
          </text>
        </g>
      </g>
      <path d="M52 46 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function ReadArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-2 160 88)">
        <rect x="42" y="30" width="212" height="118" rx="22" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
        <rect x="66" y="56" width="118" height="10" rx="5" fill="#1D1B16" />
        <rect x="66" y="80" width="82" height="24" rx="8" fill="#F2C84B" stroke="#1D1B16" strokeWidth="2.5" />
        <rect x="158" y="87" width="66" height="10" rx="5" fill="#1D1B16" opacity=".4" />
        <rect x="66" y="118" width="128" height="10" rx="5" fill="#1D1B16" opacity=".45" />
      </g>
      <g stroke="#CFE3D6" strokeWidth="6" strokeLinecap="round">
        <path d="M272 46 v20" />
        <path d="M286 34 v44" />
        <path d="M300 24 v64" />
        <path d="M314 38 v36" />
        <path d="M328 48 v16" />
      </g>
      <circle cx="300" cy="132" r="22" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="3" />
      <path d="M294 122 l15 10 l-15 10 z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function DropArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="chute-art-clip-a">
          <rect x="0" y="0" width="80" height="62" rx="10" />
        </clipPath>
        <clipPath id="chute-art-clip-b">
          <rect x="0" y="0" width="102" height="68" rx="10" />
        </clipPath>
      </defs>
      <g transform="rotate(-4 96 90)">
        <rect x="44" y="34" width="104" height="112" rx="16" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
        <g transform="translate(56 46)" clipPath="url(#chute-art-clip-a)">
          <rect width="80" height="62" fill="#9CC1DE" />
          <circle cx="58" cy="19" r="11" fill="#FBE7A8" />
          <path d="M0 62 L26 32 L46 52 L60 38 L80 62 Z" fill="#2E5A47" />
        </g>
        <rect x="56" y="124" width="56" height="8" rx="4" fill="#1D1B16" opacity=".55" />
      </g>
      <g transform="rotate(4 250 90)">
        <rect x="184" y="28" width="130" height="124" rx="18" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <g transform="translate(198 42)" clipPath="url(#chute-art-clip-b)">
          <rect width="102" height="68" fill="#9CC1DE" />
          <circle cx="74" cy="21" r="13" fill="#FBE7A8" />
          <path d="M0 68 L32 34 L56 56 L76 40 L102 68 Z" fill="#2E5A47" />
        </g>
        <rect x="198" y="124" width="54" height="8" rx="4" fill="#1D1B16" opacity=".55" />
        <g transform="translate(252 112)">
          <rect width="52" height="24" rx="12" fill="#2E5A47" stroke="#1D1B16" strokeWidth="2.5" />
          <text x="26" y="16" textAnchor="middle" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="11" fontWeight="800" fill="#FBF7EE">
            WebP
          </text>
        </g>
      </g>
      <path d="M150 88 h24 m-8 -8 l8 8 l-8 8" fill="none" stroke="#1D1B16" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(276 18) rotate(7)">
        <rect width="64" height="30" rx="15" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="2.5" />
        <text x="32" y="20" textAnchor="middle" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="14" fontWeight="800" fill="#1D1B16">
          −72%
        </text>
      </g>
    </svg>
  );
}

export function SnippetArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-6 150 90)">
        <rect x="72" y="42" width="190" height="108" rx="18" fill="#F2C84B" stroke="#1D1B16" strokeWidth="3" />
      </g>
      <g transform="rotate(5 210 84)">
        <rect x="112" y="28" width="190" height="108" rx="18" fill="#9CC1DE" stroke="#1D1B16" strokeWidth="3" />
      </g>
      <g transform="rotate(-1 186 100)">
        <rect x="96" y="50" width="196" height="108" rx="18" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <rect x="116" y="72" width="84" height="8" rx="4" fill="#1D1B16" opacity=".55" />
        <rect x="116" y="92" width="152" height="10" rx="5" fill="#1D1B16" />
        <rect x="116" y="114" width="118" height="10" rx="5" fill="#1D1B16" opacity=".7" />
        <circle cx="264" cy="76" r="19" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="3" />
        <rect x="254" y="68" width="12" height="14" rx="3" fill="none" stroke="#FBF7EE" strokeWidth="2.6" />
        <rect x="259" y="72" width="12" height="14" rx="3" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2" />
      </g>
      <path d="M322 38 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#1D1B16" />
    </svg>
  );
}

export const TOOL_ART: Record<ToolId, ReactNode> = {
  'clean-paste': <CleanArt />,
  'desk-dial': <DialArt />,
  'privacy-blur': <BlurArt />,
  'read-to-me': <ReadArt />,
  'drop-chute': <DropArt />,
  snippets: <SnippetArt />,
};
