import { cn } from "@/lib/utils";

/**
 * 5G / B5G / 6G end-to-end architecture diagram.
 *
 * Six tiers, bottom to top: user equipment (UE) → radio access (gNB) →
 * transport / aggregation → a full-mesh IP backbone → the packet core, drawn as
 * its real network functions — EPC (MME, HSS, S-GW, P-GW) and 5GC (AMF, SMF,
 * UPF, UDM) — feeding the data network (DN). Every gNB is dual-homed into
 * transport, every aggregation router into the backbone; control-plane
 * functions are cyan, user-plane lime.
 *
 * Three sessions carry animated traffic on fixed round-trip routes (pure SVG
 * <animateMotion>, no script). The diagram never moves as a whole and never
 * reacts to the pointer. `prefers-reduced-motion` hides the moving packets and
 * keeps the highlighted routes.
 *
 * Colors come from theme tokens (`--primary` / `--secondary`); link and label
 * color follow the wrapper's text color — set it per placement.
 */

const VIEW_W = 540;
const VIEW_H = 370;

type Pt = { x: number; y: number };
const pt = (x: number, y: number): Pt => ({ x, y });

const Y_UE = 344;
const Y_GNB = 286;
const Y_AGG = 222;
const Y_BB = 150;

const GNBS = [82, 176, 270, 364, 458].map((x) => pt(x, Y_GNB));
const AGGS = [176, 270, 364].map((x) => pt(x, Y_AGG));
const UES = GNBS.flatMap((g) => [pt(g.x - 18, Y_UE), pt(g.x + 18, Y_UE)]);

// Backbone ring — west / north / east / south
const BB_W = pt(200, Y_BB);
const BB_N = pt(270, 132);
const BB_E = pt(340, Y_BB);
const BB_S = pt(270, 168);

// EPC (4G core)
const MME = pt(128, 44);
const HSS = pt(176, 44);
const SGW = pt(128, 76);
const PGW = pt(176, 76);
// 5GC (5G core)
const AMF = pt(300, 44);
const SMF = pt(348, 44);
const UPF = pt(300, 76);
const UDM = pt(348, 76);

const DN = pt(238, 50);

const NF_CONTROL: { p: Pt; label: string }[] = [
  { p: MME, label: "MME" },
  { p: HSS, label: "HSS" },
  { p: AMF, label: "AMF" },
  { p: SMF, label: "SMF" },
  { p: UDM, label: "UDM" },
];
const NF_USER: { p: Pt; label: string }[] = [
  { p: SGW, label: "SGW" },
  { p: PGW, label: "PGW" },
  { p: UPF, label: "UPF" },
];

const nearest = (from: Pt, pool: Pt[], n: number) =>
  [...pool].sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x)).slice(0, n);

const ACCESS: [Pt, Pt][] = GNBS.flatMap((g, i) => [
  [g, UES[i * 2]],
  [g, UES[i * 2 + 1]],
]);
const BACKHAUL: [Pt, Pt][] = GNBS.flatMap((g) => nearest(g, AGGS, 2).map((a) => [g, a] as [Pt, Pt]));
const UPLINK: [Pt, Pt][] = [
  [AGGS[0], BB_W],
  [AGGS[0], BB_S],
  [AGGS[1], BB_W],
  [AGGS[1], BB_E],
  [AGGS[2], BB_E],
  [AGGS[2], BB_S],
];
const BACKBONE: [Pt, Pt][] = [
  [BB_W, BB_N],
  [BB_N, BB_E],
  [BB_E, BB_S],
  [BB_S, BB_W],
  [BB_W, BB_E],
  [BB_N, BB_S],
];
const RING_CORE: [Pt, Pt][] = [
  [BB_N, SGW],
  [BB_N, UPF],
];
const CORE_LINKS: [Pt, Pt][] = [
  [MME, HSS],
  [MME, SGW],
  [SGW, PGW],
  [AMF, SMF],
  [SMF, UPF],
  [AMF, UDM],
];
const INTERWORK: [Pt, Pt][] = [[PGW, UPF]];
const DN_LINKS: [Pt, Pt][] = [
  [PGW, DN],
  [UPF, DN],
];

const FLOWS: { d: string; color: "primary" | "secondary"; dur: number; opacity: number }[] = [
  {
    d: "M100 344 L82 286 L176 222 L270 168 L270 132 L300 76 L238 50 L300 76 L270 132 L270 168 L176 222 L82 286 L100 344",
    color: "primary",
    dur: 12,
    opacity: 0.95,
  },
  {
    d: "M440 344 L458 286 L364 222 L340 150 L270 132 L300 76 L238 50 L300 76 L270 132 L340 150 L364 222 L458 286 L440 344",
    color: "secondary",
    dur: 13,
    opacity: 0.95,
  },
  {
    d: "M252 344 L270 286 L270 222 L270 168 L200 150 L128 76 L176 76 L238 50 L176 76 L128 76 L200 150 L270 168 L270 222 L270 286 L252 344",
    color: "primary",
    dur: 15,
    opacity: 0.6,
  },
];

function Edges({
  links,
  stroke,
  opacity,
  width,
  dash,
}: {
  links: [Pt, Pt][];
  stroke: string;
  opacity: number;
  width: number;
  dash?: string;
}) {
  return (
    <g stroke={stroke} strokeOpacity={opacity} strokeWidth={width} strokeLinecap="round" strokeDasharray={dash}>
      {links.map(([a, b], i) => (
        <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
    </g>
  );
}

function Gnb({ x, y }: Pt) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M-6 9 L6 9 L0 -6 Z"
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.55}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <path
        d="M3 -9 Q7 -6 6.4 -1.6 M-3 -9 Q-7 -6 -6.4 -1.6"
        fill="none"
        stroke="hsl(var(--secondary))"
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <circle cx={0} cy={-6} r={2.6} fill="hsl(var(--primary))" />
    </g>
  );
}

function Router({ x, y, backbone = false }: Pt & { backbone?: boolean }) {
  const s = backbone ? 9.5 : 8;
  const c = backbone ? "hsl(var(--primary))" : "hsl(var(--secondary))";
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={-s}
        y={-s}
        width={s * 2}
        height={s * 2}
        rx={2.5}
        fill={c}
        fillOpacity={backbone ? 0.16 : 0.12}
        stroke={c}
        strokeWidth={1.3}
      />
      <path
        d={`M${-s + 3} -2.4 H${s - 3} M${-s + 3} 2.4 H${s - 3}`}
        stroke={c}
        strokeOpacity={0.75}
        strokeWidth={1}
        strokeLinecap="round"
      />
    </g>
  );
}

function NfBox({ p, label, user }: { p: Pt; label: string; user?: boolean }) {
  const w = 34;
  const h = 17;
  const c = user ? "hsl(var(--primary))" : "hsl(var(--secondary))";
  return (
    <g transform={`translate(${p.x} ${p.y})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={2.5} fill={c} fillOpacity={0.1} stroke={c} strokeWidth={1.2} />
      <text x={0} y={2.1} textAnchor="middle" fontSize={6} letterSpacing="0.03em" fill={c} className="font-mono">
        {label}
      </text>
    </g>
  );
}

function GroupBox({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={5} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeDasharray="3 3" />
      <text
        x={x + w / 2}
        y={y - 4}
        textAnchor="middle"
        fontSize={6}
        letterSpacing="0.16em"
        fill="currentColor"
        fillOpacity={0.55}
        className="font-mono"
      >
        {label}
      </text>
    </g>
  );
}

function LayerLabel({ y, children }: { y: number; children: string }) {
  return (
    <text
      x={58}
      y={y}
      textAnchor="end"
      fontSize={6}
      letterSpacing="0.1em"
      fill="currentColor"
      fillOpacity={0.6}
      className="font-mono"
    >
      {children}
    </text>
  );
}

export function NetworkGraphic({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="presentation"
      aria-hidden
      className={cn("h-auto w-full overflow-visible", className)}
    >
      <style>{`@media (prefers-reduced-motion: reduce){.ng-traffic{display:none}}`}</style>

      {/* Backbone emphasis band */}
      <rect x={170} y={116} width={200} height={68} rx={12} fill="hsl(var(--primary))" fillOpacity={0.04} />

      {/* Links, back to front */}
      <Edges links={ACCESS} stroke="currentColor" opacity={0.2} width={1} dash="1 4" />
      <Edges links={BACKHAUL} stroke="currentColor" opacity={0.3} width={1} />
      <Edges links={UPLINK} stroke="hsl(var(--secondary))" opacity={0.36} width={1.1} />
      <Edges links={CORE_LINKS} stroke="hsl(var(--secondary))" opacity={0.34} width={1} />
      <Edges links={RING_CORE} stroke="hsl(var(--secondary))" opacity={0.36} width={1.1} />
      <Edges links={INTERWORK} stroke="hsl(var(--secondary))" opacity={0.4} width={1} dash="4 3" />
      <Edges links={DN_LINKS} stroke="hsl(var(--secondary))" opacity={0.38} width={1.1} />
      <Edges links={BACKBONE} stroke="hsl(var(--primary))" opacity={0.55} width={1.8} />

      {/* Highlighted end-to-end routes + animated traffic */}
      {FLOWS.map((f, i) => (
        <path
          key={i}
          d={f.d}
          fill="none"
          stroke={`hsl(var(--${f.color}))`}
          strokeOpacity={0.2}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <g className="ng-traffic">
        {FLOWS.flatMap((f, i) =>
          [0, 1, 2, 3].map((k) => (
            <circle key={`${i}-${k}`} r={3} fill={`hsl(var(--${f.color}))`} opacity={f.opacity}>
              <animateMotion
                dur={`${f.dur}s`}
                begin={`${(-(f.dur / 4) * k).toFixed(2)}s`}
                repeatCount="indefinite"
                path={f.d}
              />
            </circle>
          )),
        )}
      </g>

      {/* Nodes */}
      {UES.map((u, i) => (
        <circle key={i} cx={u.x} cy={u.y} r={2.6} fill="hsl(var(--secondary))" />
      ))}
      {GNBS.map((g, i) => (
        <Gnb key={i} x={g.x} y={g.y} />
      ))}
      {AGGS.map((a, i) => (
        <Router key={i} x={a.x} y={a.y} />
      ))}
      {[BB_W, BB_N, BB_E, BB_S].map((b, i) => (
        <Router key={i} x={b.x} y={b.y} backbone />
      ))}

      {/* Packet core */}
      <GroupBox x={104} y={26} w={96} h={70} label="EPC" />
      <GroupBox x={276} y={26} w={96} h={70} label="5GC" />
      {NF_CONTROL.map((n) => (
        <NfBox key={n.label} p={n.p} label={n.label} />
      ))}
      {NF_USER.map((n) => (
        <NfBox key={n.label} p={n.p} label={n.label} user />
      ))}

      {/* Data network */}
      <g transform={`translate(${DN.x} ${DN.y})`} fill="none" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.2}>
        <circle cx={0} cy={0} r={12} />
        <ellipse cx={0} cy={0} rx={4.8} ry={12} />
        <path d="M-12 0 H12 M-9.6 -6.5 H9.6 M-9.6 6.5 H9.6" strokeWidth={1} />
      </g>
      <text
        x={DN.x}
        y={DN.y - 17}
        textAnchor="middle"
        fontSize={6}
        letterSpacing="0.16em"
        fill="currentColor"
        fillOpacity={0.55}
        className="font-mono"
      >
        DN
      </text>

      {/* Tier labels */}
      <LayerLabel y={Y_UE + 3}>UE</LayerLabel>
      <LayerLabel y={Y_GNB + 3}>gNB / RAN</LayerLabel>
      <LayerLabel y={Y_AGG + 3}>TRANSPORT</LayerLabel>
      <LayerLabel y={Y_BB + 3}>IP BACKBONE</LayerLabel>
      <LayerLabel y={60}>CORE</LayerLabel>
    </svg>
  );
}
