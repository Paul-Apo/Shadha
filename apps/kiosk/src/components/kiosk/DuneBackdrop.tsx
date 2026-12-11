/** Sun over layered dunes: the camel's stage. Symmetric enough to read the same in RTL. */
export function DuneBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 900 1000"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
    >
      <rect width="900" height="1000" fill="var(--aged-paper)" />
      <g opacity="0.5">
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x="447"
            y="140"
            width="6"
            height="70"
            fill="var(--desert-ochre)"
            transform={`rotate(${i * 30} 450 300)`}
          />
        ))}
      </g>
      <circle cx="450" cy="300" r="110" fill="var(--desert-ochre)" />
      <circle
        cx="450"
        cy="300"
        r="110"
        fill="none"
        stroke="var(--sadu-red)"
        strokeWidth="3"
        opacity="0.4"
      />
      <path
        d="M0 640 C 180 540, 360 560, 520 620 S 800 600, 900 560 V1000 H0 Z"
        fill="var(--dune-sand)"
        opacity="0.55"
      />
      <path
        d="M0 740 C 220 640, 420 700, 600 720 S 820 680, 900 700 V1000 H0 Z"
        fill="var(--dune-sand)"
      />
      <path
        d="M0 860 C 260 790, 520 820, 900 800 V1000 H0 Z"
        fill="var(--desert-ochre)"
        opacity="0.55"
      />
    </svg>
  );
}
