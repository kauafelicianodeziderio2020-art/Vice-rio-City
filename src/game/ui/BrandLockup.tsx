interface BrandLockupProps {
  className?: string;
}

/**
 * Shared bespoke inline SVG poster lockup for "City Stories: Vice Rio City"
 * pairing a tropical golden sun-disc crest with the iconic Copacabana stone wave.
 */
export function BrandLockup({ className = 'w-[290px] sm:w-[410px] h-auto' }: BrandLockupProps) {
  return (
    <svg
      viewBox="0 0 490 202"
      className={`${className} overflow-visible`}
      role="img"
      aria-label="City Stories: Vice Rio City"
    >
      {/* Sun-disc crest behind top-right of lettering */}
      <circle cx="408" cy="60" r="38" fill="#f5b841" />
      <rect x="364" y="62" width="88" height="5" fill="#181411" opacity="0.28" />
      <rect x="364" y="72" width="88" height="5" fill="#181411" opacity="0.34" />
      <rect x="364" y="82" width="88" height="5" fill="#181411" opacity="0.4" />

      <text
        x="4"
        y="50"
        fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
        fontWeight="700"
        fontSize="38"
        letterSpacing="5"
        fill="#fff7ea"
        stroke="#191512"
        strokeWidth="6"
        paintOrder="stroke fill"
      >
        CITY STORIES
      </text>

      <text
        x="2"
        y="146"
        fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
        fontWeight="800"
        fontSize="96"
        letterSpacing="1.5"
        fill="#f5b841"
        stroke="#191512"
        strokeWidth="12"
        paintOrder="stroke fill"
      >
        VICE RIO CITY
      </text>

      {/* Iconic Copacabana undulating stone stripe motif */}
      <g transform="translate(4, 168)">
        <rect
          x="0"
          y="0"
          width="426"
          height="18"
          rx="1"
          fill="#f3ebdc"
          stroke="#191512"
          strokeWidth="2.5"
        />
        <path
          d="M2,9 Q22,1 42,9 T82,9 T122,9 T162,9 T202,9 T242,9 T282,9 T322,9 T362,9 T402,9 T424,9"
          fill="none"
          stroke="#1d1f22"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
