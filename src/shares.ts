import type { Connection, ProfileData } from "./atlas.ts";

type Ratio = { numerator: bigint; denominator: bigint };
const none: Ratio = { numerator: 0n, denominator: 1n };
const whole: Ratio = { numerator: 1n, denominator: 1n };
function reduce(numerator: bigint, denominator: bigint): Ratio {
  let [a, b] = [numerator, denominator];
  while (b) [a, b] = [b, a % b];
  return { numerator: numerator / a, denominator: denominator / a };
}
const times = (a: Ratio, b: Ratio) =>
  reduce(a.numerator * b.numerator, a.denominator * b.denominator);
const plus = (a: Ratio, b: Ratio) =>
  reduce(
    a.numerator * b.denominator + b.numerator * a.denominator,
    a.denominator * b.denominator,
  );

const equal = (a: Ratio, b: Ratio) =>
  a.numerator === b.numerator && a.denominator === b.denominator;
const greater = (a: Ratio, b: Ratio) =>
  a.numerator * b.denominator > b.numerator * a.denominator;

export type Share =
  | {
      state: "berechnet";
      value: Ratio;
      /** What the value can be, given how the published quotes among the inputs are rounded. */
      min: Ratio;
      max: Ratio;
      /** Basis points, rounded once from the exact result. */
      bp: number;
      /** False as soon as a published, already rounded quote is among the inputs. */
      exact: boolean;
      /** The possible values in basis points, if they reach beyond the rounding of bp itself. */
      range: { from: number; to: number } | null;
    }
  | {
      state: "offen" | "nicht erfasst";
      value: null;
      bp: null;
      exact: null;
      range: null;
    };
/** Twenty thousandths, so that half a basis point is a whole number. */
const halves = (r: Ratio) => ({ at: r.numerator * 20000n, of: r.denominator });
function calculated(value: Ratio, min = value, max = value): Share {
  const { at, of } = halves(value);
  const bp = (at + of) / (of * 2n);
  const low = halves(min);
  const high = halves(max);
  const from = Number(low.at / (low.of * 2n));
  const to = Number((high.at + high.of * 2n - 1n) / (high.of * 2n));
  const wider =
    low.at < (bp * 2n - 1n) * low.of || high.at > (bp * 2n + 1n) * high.of;
  return {
    state: "berechnet",
    value,
    min,
    max,
    bp: Number(bp),
    exact: equal(min, max),
    range: wider ? { from, to: Math.min(to, 10000) } : null,
  };
}
/** Half a reporting unit either way, as far as a quote can go. */
function published(bp: number, precision = 1): Share {
  return calculated(
    reduce(BigInt(bp), 10000n),
    reduce(BigInt(Math.max(0, 2 * bp - precision)), 20000n),
    reduce(BigInt(Math.min(20000, 2 * bp + precision)), 20000n),
  );
}
const unknown = { value: null, bp: null, exact: null, range: null };
const open: Share = { state: "offen", ...unknown };
const unrecorded: Share = { state: "nicht erfasst", ...unknown };
/** An open share is never counted as zero: it keeps the whole result open. */
function combine(shares: Share[], start: Ratio, apply: typeof plus): Share {
  let [value, min, max] = [start, start, start];
  for (const share of shares) {
    if (share.state !== "berechnet") return open;
    value = apply(value, share.value);
    min = apply(min, share.min);
    max = apply(max, share.max);
  }
  return calculated(value, min, max);
}
const sum = (shares: Share[]) =>
  shares.length ? combine(shares, none, plus) : unrecorded;
const product = (shares: Share[]) => combine(shares, whole, times);

/** Why a total cannot be stated. */
export type OpenReason =
  | {
      reason:
        | "offene Quote"
        | "Beteiligung nicht belegt"
        | "Quellenkonflikt"
        | "Quellenkonflikt zur Bezugsgröße"
        | "zusammengefasste Quote"
        | "Überschneidung"
        | "Widerspruch zur zusammengefassten Quote";
      connection: string;
    }
  | { reason: "Kreis"; institutions: string[]; connections: string[] };

/** More institutional connections than these are announced, not listed. */
const connectionLimit = 10;

/** Capital shares along chains of Kapitalbeteiligungen at the Stichtag of one validated snapshot. */
export function capitalShares(
  connections: Connection[],
  profile: (
    id: string,
  ) => Pick<ProfileData, "structure" | "capital" | "capitalBasis">,
) {
  /** What the published figure contains besides the holder's own direct stake. */
  const combined = (r: Connection) => r.combined?.value ?? null;
  function measure(r: Connection) {
    const { base } = profile(r.target).structure;
    return r.bp === null
      ? { input: "offen" as const, share: open }
      : r.cents !== null && base !== null
        ? {
            input: "Betrag" as const,
            share: calculated(reduce(r.cents, base)),
          }
        : {
            input: "veröffentlichte Quote" as const,
            share: published(r.bp, r.quotePrecision),
          };
  }
  function openReason(
    r: Connection,
    passedOn: boolean,
  ): Extract<OpenReason, { connection: string }>["reason"] | null {
    const { capital, capitalBasis } = profile(r.target);
    const stated = r.cents !== null || !!r.quote?.evidence.length;
    if (
      r.capital?.conflict ||
      r.quote?.conflict ||
      r.capitalParticipation?.conflict
    )
      return "Quellenkonflikt";
    if (!r.kinds.includes("Kapitalbeteiligung"))
      return "Beteiligung nicht belegt";
    if (r.bp === null)
      return stated && (capital?.conflict || capitalBasis?.conflict)
        ? "Quellenkonflikt zur Bezugsgröße"
        : "offene Quote";
    // Attributed holdings belong to others, so nobody above the holder has a proven part in them.
    return passedOn && combined(r) === "zugerechnete Anteile"
      ? "zusammengefasste Quote"
      : null;
  }
  function path(chain: Connection[]) {
    const steps = chain.map((r, i) => {
      const reason = openReason(r, i > 0);
      const conflicted = reason === "Quellenkonflikt";
      return {
        id: r.id,
        source: r.source,
        target: r.target,
        combined: combined(r),
        ...(conflicted ? { input: "offen" as const, share: open } : measure(r)),
        reason: reason && { reason, connection: r.id },
      };
    });
    return {
      steps,
      share: steps.some((s) => s.reason)
        ? open
        : product(steps.map((s) => s.share)),
    };
  }
  type Path = ReturnType<typeof path>;
  type Step = Path["steps"][number];
  /** The counted combined quote that a chain between the same two institutions may already be part of. */
  function container(steps: Step[], recorded: Path[]) {
    return recorded
      .filter((p) => p.share.state === "berechnet")
      .flatMap((p) => p.steps)
      .find((c) => {
        if (!c.combined || steps.some((s) => s.id === c.id)) return false;
        const from = steps.findIndex((s) => s.source === c.source);
        return (
          from >= 0 && steps.slice(from).some((s) => s.target === c.target)
        );
      });
  }
  /** Whether chains that belong to a combined quote can be left to it. */
  function overlap(c: Step, contained: Path[], recorded: Path[]) {
    const known = (list: Path[]) =>
      sum(list.map((p) => p.share).filter((s) => s.state === "berechnet"));
    const parts = known(contained);
    const all = known(
      recorded.filter((p) => p.steps.some((s) => s.id === c.id)),
    );
    const reason =
      parts.state === "berechnet" &&
      all.state === "berechnet" &&
      greater(parts.min, all.max)
        ? ("Widerspruch zur zusammengefassten Quote" as const)
        : c.combined === "zugerechnete Anteile"
          ? ("Überschneidung" as const)
          : null;
    return reason ? [{ reason, connection: c.id }] : [];
  }
  const holdings = (id: string) => profile(id).structure.rows;
  function chains(
    source: string,
    target: string,
    visited: string[] = [],
  ): Connection[][] {
    return holdings(target).flatMap((r) =>
      r.source === source
        ? [[r]]
        : visited.includes(r.source)
          ? []
          : chains(source, r.source, [...visited, target]).map((chain) => [
              ...chain,
              r,
            ]),
    );
  }
  const stakes = connections.filter((r) => holdings(r.target).includes(r));
  const investments = (id: string) => stakes.filter((r) => r.source === id);
  /** Follow Kapitalbeteiligungen from an institution, itself included, without passing another one. */
  function reach(start: string, next: (id: string) => string[], stop?: string) {
    const ids = new Set([start]);
    for (const id of ids)
      for (const other of next(id)) if (other !== stop) ids.add(other);
    return ids;
  }
  const above = (id: string) => holdings(id).map((r) => r.source);
  const below = (id: string) => investments(id).map((r) => r.target);
  const upstream = (id: string, stop?: string) => reach(id, above, stop);
  /** The institutions connected with this one by a chain of Kapitalbeteiligungen in either direction. */
  function capitalChains(id: string) {
    const list = (next: typeof above) =>
      [...reach(id, next)]
        .filter((other) => other !== id)
        .map((other) => ({
          id: other,
          /** Also or only connected through another Rechtsträger. */
          indirect: next(id).some(
            (neighbor) =>
              neighbor !== other && reach(neighbor, next, id).has(other),
          ),
        }));
    return { holders: list(above), investments: list(below) };
  }
  /** Circles among the institutions between source and target. */
  function circles(source: string, target: string) {
    const holders = new Map(
      [...upstream(target)].map((id) => [id, upstream(id)]),
    );
    const between = [...holders.keys()].filter((id) =>
      holders.get(id)!.has(source),
    );
    const found: string[][] = [];
    for (const id of between) {
      if (found.some((circle) => circle.includes(id))) continue;
      const circle = between.filter(
        (other) => holders.get(id)!.has(other) && holders.get(other)!.has(id),
      );
      if (circle.length > 1) found.push(circle);
    }
    return found;
  }
  /** Shortest first. A chain made up of Kapitalbeteiligungen only is a capital path. */
  function institutional(source: string, target: string) {
    const proven = connections.filter((r) => r.kind);
    const leading = new Set([target]);
    for (const id of leading)
      for (const r of proven) if (r.target === id) leading.add(r.source);
    const paths: Connection[][] = [];
    const queue: Connection[][] = [[]];
    for (const path of queue) {
      const last = path.at(-1)?.target ?? source;
      if (last === target) {
        if (path.every((r) => r.kinds.includes("Kapitalbeteiligung"))) continue;
        if (paths.length === connectionLimit) return { paths, more: true };
        paths.push(path);
        continue;
      }
      for (const r of proven)
        if (
          r.source === last &&
          leading.has(r.target) &&
          r.target !== source &&
          !path.some((visited) => visited.target === r.target)
        )
          queue.push([...path, r]);
    }
    return { paths, more: false };
  }
  /** Published summaries at the target that contain the source or whose members it holds in equal measure. */
  function summaries(
    source: string,
    target: string,
    paths: Path[],
    /** Beside a combined quote of unclear extent a summary has nothing definite to stand in for. */
    replaceable: boolean,
    visited: string[],
  ) {
    const comparable = profile(target).structure.groups.flatMap((g) => {
      if (g.published.value === null) return [];
      const weights: Share[] = g.members.map(({ source: member }) =>
        member === source
          ? calculated(whole)
          : calculate(source, member, visited).total,
      );
      const [weight] = weights;
      const divisible = weights.every(
        (w) =>
          w.state === "berechnet" &&
          weight.state === "berechnet" &&
          equal(w.value, weight.value),
      );
      const members = g.members.map((r) => r.source);
      if (!divisible && !members.includes(source)) return [];
      const last = paths
        .map((p) => p.steps.at(-1)!)
        .filter((s) => members.includes(s.source));
      return [
        {
          id: g.id,
          short: g.short,
          members,
          contradicted: g.contradicted,
          published: g.published,
          breakdown: g.breakdown,
          /** The source's part of the published value, if it can be told. */
          share: divisible
            ? product([weight, published(g.published.value)])
            : null,
          needed:
            replaceable &&
            divisible &&
            !g.contradicted &&
            last.some((s) => s.reason) &&
            last.every(
              (s) =>
                !s.reason ||
                s.reason.reason === "offene Quote" ||
                s.reason.reason === "Beteiligung nicht belegt",
            ),
        },
      ];
    });
    return comparable.map(({ needed, ...g }) => ({
      ...g,
      /** A summary only ever stands in for its members, it is never added to them. */
      use: g.contradicted
        ? ("widerspricht Einzelanteilen" as const)
        : !g.share
          ? ("nicht aufteilbar" as const)
          : needed &&
              !comparable.some(
                (other) =>
                  other.id !== g.id &&
                  other.needed &&
                  other.members.some((id) => g.members.includes(id)),
              )
            ? ("ersetzt Einzelanteile" as const)
            : ("Vergleich" as const),
    }));
  }
  function calculate(source: string, target: string, visited: string[] = []) {
    const recorded = chains(source, target)
      .sort((a, b) => a.length - b.length)
      .map(path);
    const circular = circles(source, target);
    const passed = recorded.flatMap((p) => p.steps);
    /** Where the circle opens on the way to the target, or else where the target itself is part of it. */
    const turning = new Set(
      circular.flatMap((ids) => {
        const leaving = passed.filter((s) => ids.includes(s.source));
        return leaving.length
          ? leaving
          : passed.filter((s) => ids.includes(s.target));
      }),
    );
    const contained = new Map<Path, Step>();
    for (const p of recorded) {
      const c = container(p.steps, recorded);
      if (c) contained.set(p, c);
    }
    const overlaps = [
      ...new Set([...contained.values()].map((c) => c.id)),
    ].flatMap((id) => {
      const parts = [...contained].filter(([, c]) => c.id === id);
      return overlap(
        parts[0][1],
        parts.map(([p]) => p),
        recorded,
      );
    });
    const groups =
      !recorded.length || circular.length || visited.includes(target)
        ? []
        : summaries(source, target, recorded, !contained.size, [
            ...visited,
            target,
          ]);
    const replacing = groups.flatMap((g) =>
      g.use === "ersetzt Einzelanteile" && g.share
        ? [{ members: g.members, share: g.share }]
        : [],
    );
    const paths = recorded.map((p) => ({
      ...p,
      steps: p.steps.map((s) => ({ ...s, circular: turning.has(s) })),
      /** Covered by a published summary that takes its place in the total. */
      replaced: replacing.some((g) =>
        g.members.includes(p.steps.at(-1)!.source),
      ),
      /** The combined quote that already includes this path, or may do so. */
      contained: contained.get(p)?.id ?? null,
    }));
    const counted = paths.filter((p) => !p.replaced && !p.contained);
    const merged = paths.find((p) => p.steps.length === 1)?.steps[0].combined;
    const unresolved = circular.length > 0 || overlaps.length > 0;
    const shares = (list: typeof paths) => list.map((p) => p.share);
    const reasons = new Map(
      counted
        .flatMap((p) => p.steps)
        .flatMap((s) => (s.reason ? [[s.id, s.reason] as const] : [])),
    );
    return {
      source,
      target,
      /** A combined quote does not tell how much of it is held directly. */
      direct: merged
        ? open
        : sum(shares(paths.filter((p) => p.steps.length === 1))),
      indirect:
        unresolved || merged === "mittelbare Anteile"
          ? open
          : sum(
              shares(paths.filter((p) => p.steps.length > 1 && !p.contained)),
            ),
      total: unresolved
        ? open
        : sum([...replacing.map((g) => g.share), ...shares(counted)]),
      /** The proven part of the total. */
      known: sum(
        [...replacing.map((g) => g.share), ...shares(counted)].filter(
          (s) => s.state === "berechnet",
        ),
      ),
      open: [
        ...reasons.values(),
        ...overlaps,
        ...circular.map((institutions) => ({
          reason: "Kreis" as const,
          institutions,
          connections: stakes
            .filter(
              (r) =>
                institutions.includes(r.source) &&
                institutions.includes(r.target),
            )
            .map((r) => r.id),
        })),
      ] satisfies OpenReason[],
      paths,
      summaries: groups,
    };
  }
  function capitalShare(source: string, target: string) {
    if (source === target)
      throw Error("Ausgangs- und Zielinstitution sind identisch: " + source);
    const result = calculate(source, target);
    const holders = new Set(
      result.paths.flatMap((p) => p.steps.map((s) => s.source)),
    );
    const links = institutional(source, target);
    // A trustee's stake one step after the Treuhand on the way to the target.
    const entrusted = new Set(
      links.paths.flatMap((p) =>
        p.filter((_, i) => p[i + 1]?.kinds.includes("Kapitalbeteiligung")),
      ),
    );
    return {
      ...result,
      /** Holders on these paths act for someone else, so the economic attribution is unsettled. */
      trusts: connections.filter(
        (r) =>
          r.kinds.includes("Treuhand") &&
          (holders.has(r.target) || entrusted.has(r)),
      ),
      /** Institutions whose own Kapitalstruktur may still hide further paths. */
      incomplete: [...upstream(target, source)].filter((id) =>
        ["teilweise", "nicht erfasst"].includes(profile(id).structure.status),
      ),
      institutional: links,
    };
  }
  return { capitalShare, capitalChains };
}
export type CapitalShare = ReturnType<
  ReturnType<typeof capitalShares>["capitalShare"]
>;
