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

export function DictateArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-2 160 92)">
        <rect x="46" y="26" width="212" height="128" rx="20" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <rect x="68" y="50" width="128" height="10" rx="5" fill="#1D1B16" />
        <rect x="68" y="72" width="160" height="10" rx="5" fill="#1D1B16" opacity=".78" />
        <rect x="68" y="94" width="98" height="10" rx="5" fill="#1D1B16" opacity=".45" />
        <rect x="68" y="116" width="62" height="10" rx="5" fill="#EF5B2A" />
        <path d="M140 121 h14" stroke="#1D1B16" strokeWidth="3" strokeLinecap="round" opacity=".4" />
      </g>
      <g>
        <circle cx="274" cy="88" r="44" fill="#1D1B16" stroke="#FBF7EE" strokeWidth="3" />
        <rect x="265" y="60" width="18" height="34" rx="9" fill="#FBF7EE" />
        <path d="M256 88 a18 18 0 0 0 36 0" fill="none" stroke="#FBF7EE" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M274 106 v10" stroke="#FBF7EE" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M264 116 h20" stroke="#FBF7EE" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <g transform="translate(294 26) rotate(8)">
        <rect width="46" height="28" rx="14" fill="#F2C84B" stroke="#1D1B16" strokeWidth="2.5" />
        <text x="23" y="20" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="19" fontWeight="700" fill="#1D1B16">
          ,
        </text>
      </g>
      <path d="M34 112 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function IslandArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-3 170 102)">
        <rect x="52" y="52" width="230" height="112" rx="18" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="3" />
        <rect x="72" y="76" width="90" height="9" rx="4.5" fill="#1D1B16" opacity=".42" />
        <rect x="72" y="96" width="150" height="9" rx="4.5" fill="#1D1B16" opacity=".26" />
        <rect x="72" y="116" width="118" height="9" rx="4.5" fill="#1D1B16" opacity=".26" />
        <rect x="72" y="136" width="168" height="9" rx="4.5" fill="#1D1B16" opacity=".18" />
      </g>
      <g transform="rotate(4 258 74)">
        <rect x="204" y="40" width="116" height="62" rx="16" fill="#F4D3C3" stroke="#1D1B16" strokeWidth="3" />
        <rect x="220" y="57" width="58" height="8" rx="4" fill="#1D1B16" opacity=".55" />
        <rect x="220" y="74" width="80" height="8" rx="4" fill="#1D1B16" opacity=".35" />
      </g>
      <g>
        <rect x="38" y="26" width="252" height="54" rx="27" fill="#11100D" stroke="#FBF7EE" strokeWidth="3" />
        <circle cx="68" cy="53" r="6" fill="#EF5B2A" />
        <text x="82" y="62" fontFamily="'Manrope Variable', Arial, sans-serif" fontSize="25" fontWeight="800" letterSpacing="-0.8" fill="#FBF7EE">
          05:00
        </text>
        <circle cx="177" cy="53" r="15" fill="#FBF7EE" />
        <path d="M173 46 l10 7 l-10 7 z" fill="#11100D" />
        <rect x="200" y="44" width="78" height="18" rx="9" fill="rgba(251,247,238,0.14)" stroke="#FBF7EE" strokeOpacity=".35" strokeWidth="1.5" />
        <circle cx="212" cy="53" r="3.5" fill="#F2C84B" />
        <rect x="221" y="50" width="44" height="6" rx="3" fill="#FBF7EE" opacity=".8" />
      </g>
      <path d="M322 122 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function MacroArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-4 104 90)">
        <rect x="34" y="40" width="130" height="44" rx="14" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <circle cx="58" cy="62" r="11" fill="#9CC1DE" stroke="#1D1B16" strokeWidth="2.5" />
        <rect x="78" y="54" width="64" height="7" rx="3.5" fill="#1D1B16" />
        <rect x="78" y="67" width="42" height="6" rx="3" fill="#1D1B16" opacity=".4" />
      </g>
      <g transform="rotate(2 186 94)">
        <rect x="114" y="68" width="134" height="44" rx="14" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <circle cx="138" cy="90" r="11" fill="#F2C84B" stroke="#1D1B16" strokeWidth="2.5" />
        <rect x="158" y="82" width="72" height="7" rx="3.5" fill="#1D1B16" />
        <rect x="158" y="95" width="46" height="6" rx="3" fill="#1D1B16" opacity=".4" />
      </g>
      <g transform="rotate(-2 210 118)">
        <rect x="184" y="96" width="134" height="44" rx="14" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <circle cx="208" cy="118" r="11" fill="#CFE3D6" stroke="#1D1B16" strokeWidth="2.5" />
        <rect x="228" y="110" width="68" height="7" rx="3.5" fill="#1D1B16" />
        <rect x="228" y="123" width="40" height="6" rx="3" fill="#1D1B16" opacity=".4" />
      </g>
      <g>
        <circle cx="300" cy="48" r="26" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="3" />
        <path d="M292 35 l18 13 l-18 13 z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <path d="M40 116 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function GrabTextArt() {
  return (
    <svg viewBox="0 0 360 180" className="art-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-2 168 90)">
        <rect x="46" y="28" width="228" height="126" rx="18" fill="#FFFDF8" stroke="#1D1B16" strokeWidth="3" />
        <rect x="66" y="46" width="82" height="10" rx="5" fill="#1D1B16" />
        <rect x="62" y="72" width="138" height="30" rx="8" fill="#F2C84B" />
        <rect x="72" y="82" width="108" height="10" rx="5" fill="#1D1B16" />
        <rect x="66" y="116" width="166" height="10" rx="5" fill="#1D1B16" opacity=".7" />
        <rect x="66" y="135" width="94" height="10" rx="5" fill="#1D1B16" opacity=".36" />
        <g fill="none" stroke="#EF5B2A" strokeWidth="3.2" strokeLinecap="round">
          <path d="M54 83 V74 a8 8 0 0 1 8 -8 H72" />
          <path d="M208 83 V74 a8 8 0 0 0 -8 -8 H190" />
          <path d="M54 91 V100 a8 8 0 0 0 8 8 H72" />
          <path d="M208 91 V100 a8 8 0 0 1 -8 8 H190" />
        </g>
      </g>
      <g>
        <circle cx="288" cy="126" r="26" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="3" />
        <rect x="274" y="112" width="16" height="20" rx="4" fill="none" stroke="#FBF7EE" strokeWidth="2.6" />
        <rect x="280" y="118" width="16" height="20" rx="4" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" />
      </g>
      <path d="M314 38 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M30 128 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3 l6 -3z" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export const TOOL_ART: Record<ToolId, ReactNode> = {
  dictate: <DictateArt />,
  island: <IslandArt />,
  macros: <MacroArt />,
  'clean-paste': <CleanArt />,
  'desk-dial': <DialArt />,
  'privacy-blur': <BlurArt />,
  'read-to-me': <ReadArt />,
  'drop-chute': <DropArt />,
  'grab-text': <GrabTextArt />,
  snippets: <SnippetArt />,
};
