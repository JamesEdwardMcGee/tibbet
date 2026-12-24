export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="Tibbet"
    >
      <rect width="512" height="512" rx="118" fill="#1E3B30" />
      <g transform="translate(256 260) scale(0.88)">
        <g transform="rotate(-17) translate(-8 6)">
          <rect x="-102" y="-140" width="204" height="276" rx="32" fill="#F2C84B" stroke="#1D1B16" strokeWidth="10" />
        </g>
        <g transform="rotate(13) translate(6 4)">
          <rect x="-102" y="-140" width="204" height="276" rx="32" fill="#EF5B2A" stroke="#1D1B16" strokeWidth="10" />
        </g>
        <rect x="-102" y="-140" width="204" height="276" rx="32" fill="#FBF7EE" stroke="#1D1B16" strokeWidth="10" />
        <circle cx="-46" cy="-70" r="25" fill="#EF5B2A" />
        <rect x="-46" y="-6" width="112" height="17" rx="8.5" fill="#1D1B16" />
        <rect x="-46" y="32" width="84" height="17" rx="8.5" fill="#1D1B16" />
        <rect x="-46" y="70" width="52" height="17" rx="8.5" fill="#1D1B16" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      tibbet<span className="wordmark-dot">.</span>
    </span>
  );
}
