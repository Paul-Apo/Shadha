import {
  AA_MINIMUM,
  COLOR_ROLES,
  CONTRAST_PAIRS,
  MOTION,
  PALETTE_IDS,
  PALETTE_NAMES,
  PALETTES,
  RADII,
  SPACE_STEPS,
  GRID,
  Z,
  contrastRatio,
  cx,
} from "@shada/ui";

function Swatches() {
  return (
    <div className="grid grid-cols-2 gap-8">
      {PALETTE_IDS.map((id) => (
        <div key={id} className="flex flex-col gap-3">
          <p className="type-h3 text-ink">{PALETTE_NAMES[id]}</p>
          <div className="grid grid-cols-4 gap-2">
            {COLOR_ROLES.map((role) => (
              <div key={role} className="flex flex-col gap-1">
                <span
                  className="h-10 hairline border-line"
                  style={{ backgroundColor: PALETTES[id][role] }}
                />
                <span className="type-body-strong text-ink">{role}</span>
                <span className="type-caption text-ink-muted">{PALETTES[id][role]}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ContrastTable() {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="hairline-b border-gold">
          {["Text / control", "On", "Used for", "Needs", "Ivory", "Dune"].map((head) => (
            <th key={head} className="px-2 py-1.5 text-start type-label text-ink-muted">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {CONTRAST_PAIRS.map((pair) => (
          <tr key={`${pair.text}-${pair.on}`} className="hairline-b border-line">
            <td className="px-2 py-1.5 type-body-strong text-ink">{pair.text}</td>
            <td className="px-2 py-1.5 type-body text-ink">{pair.on}</td>
            <td className="px-2 py-1.5 type-caption text-ink-muted">{pair.where}</td>
            <td className="px-2 py-1.5 type-caption text-ink-muted">
              {pair.use === "decorative" ? "decorative" : `${AA_MINIMUM[pair.use]}:1 (${pair.use})`}
            </td>
            {PALETTE_IDS.map((id) => {
              const ratio = contrastRatio(PALETTES[id][pair.text], PALETTES[id][pair.on]);
              const pass = ratio >= AA_MINIMUM[pair.use];
              return (
                <td
                  key={id}
                  className={cx("px-2 py-1.5 type-body-strong", pass ? "text-ink" : "text-alert")}
                >
                  {ratio.toFixed(2)}:1{" "}
                  {pair.use === "decorative" ? "· line only" : pass ? "· AA" : "· fails"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Scale() {
  return (
    <div className="grid grid-cols-3 gap-12">
      <div className="flex flex-col gap-2">
        <p className="type-h3 text-ink">Spacing · {GRID} px grid</p>
        {SPACE_STEPS.filter((step) => step > 0).map((step) => (
          <div key={step} className="flex items-center gap-3">
            <span className="w-12 type-caption text-ink-muted">
              {step} · {step * GRID} px
            </span>
            <span className="h-1 bg-bronze" style={{ width: step * GRID }} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        <p className="type-h3 text-ink">Radii and lines</p>
        <div className="flex flex-wrap gap-4">
          {Object.entries(RADII).map(([name, value]) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <span
                className="size-10 hairline border-bronze bg-surface"
                style={{ borderRadius: value }}
              />
              <span className="type-caption text-ink-muted">
                {name} · {value}
              </span>
            </div>
          ))}
        </div>
        <p className="type-caption text-ink-muted">
          Hairlines are 1 px: gold for ornament, line for structure.
        </p>
        <div className="flex flex-col gap-2">
          <span className="h-px bg-gold" />
          <span className="h-px bg-line" />
        </div>
        <p className="type-caption text-ink-muted">One shadow only, for floating things:</p>
        <span className="h-10 rounded-card bg-surface shadow-lift" />
      </div>
      <div className="flex flex-col gap-4">
        <p className="type-h3 text-ink">Motion</p>
        {Object.entries(MOTION.duration).map(([name, value]) => (
          <div key={name} className="group flex items-center gap-3">
            <span className="w-16 type-caption text-ink-muted">
              motion-{name} · {value}
            </span>
            <span className="relative h-1 flex-1 bg-sunken">
              <span
                className="absolute inset-y-0 start-0 w-0 bg-bronze transition-all group-hover:w-full"
                style={{ transitionDuration: value, transitionTimingFunction: MOTION.ease.out }}
              />
            </span>
          </div>
        ))}
        <p className="type-caption text-ink-muted">
          Hover a row to see it. Eases: out {MOTION.ease.out}; in-out {MOTION.ease["in-out"]}.
        </p>
        <p className="type-h3 text-ink">Layers</p>
        <p className="type-caption text-ink-muted">
          {Object.entries(Z)
            .map(([name, value]) => `${name} ${value}`)
            .join(" · ")}
        </p>
      </div>
    </div>
  );
}

export function Tokens() {
  return (
    <div className="flex flex-col gap-12">
      <Swatches />
      <ContrastTable />
      <Scale />
    </div>
  );
}
