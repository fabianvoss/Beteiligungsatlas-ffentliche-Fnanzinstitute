import type { CapitalStructure, Connection } from "./atlas.ts";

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

const equal = (a: { value: Ratio }, b: { value: Ratio }) =>
  a.value.numerator === b.value.numerator &&
  a.value.denominator === b.value.denominator;

export type Share =
  | {
      state: "berechnet";
      value: Ratio;
      /** Basis points, rounded once from the exact result. */
      bp: number;
      /** False as soon as a published, already rounded quote is among the inputs. */
      exact: boolean;
    }
  | { state: "offen" | "nicht erfasst"; value: null; bp: null };
function calculated(value: Ratio, exact: boolean): Share {
  return {
    state: "berechnet",
    value,
    bp: Number(
      (value.numerator * 20000n + value.denominator) / (value.denominator * 2n),
    ),
    exact,
  };
}
const open: Share = { state: "offen", value: null, bp: null };
const unrecorded: Share = { state: "nicht erfasst", value: null, bp: null };
/** An open share is never counted as zero: it keeps the whole sum open. */
function sum(shares: Share[]): Share {
  if (!shares.length) return unrecorded;
  let value = none;
  let exact = true;
  for (const share of shares) {
    if (share.state !== "berechnet") return open;
    value = plus(value, share.value);
    exact &&= share.exact;
  }
  return calculated(value, exact);
}

function product(shares: Share[]): Share {
  let value = whole;
  let exact = true;
  for (const share of shares) {
    if (share.state !== "berechnet") return open;
    value = times(value, share.value);
    exact &&= share.exact;
  }
  return calculated(value, exact);
}

/** Why a total cannot be stated. */
export type OpenReason =
  | {
      reason: "offene Quote" | "Beteiligung nicht belegt" | "Quellenkonflikt";
      connection: string;
    }
  | { reason: "Kreis"; institutions: string[] };

/** More institutional connections than these are announced, not listed. */
const connectionLimit = 10;

/** Capital shares along chains of Kapitalbeteiligungen at the Stichtag of one validated snapshot. */
export function capitalShares(
  connections: Connection[],
  profile: (id: string) => { structure: CapitalStructure },
) {
  function step(r: Connection) {
    const { base } = profile(r.target).structure;
    const known = { id: r.id, source: r.source, target: r.target };
    const reason: OpenReason | null =
      r.capital?.conflict ||
      r.quote?.conflict ||
      r.capitalParticipation?.conflict
        ? { reason: "Quellenkonflikt", connection: r.id }
        : !r.kinds.includes("Kapitalbeteiligung")
          ? { reason: "Beteiligung nicht belegt", connection: r.id }
          : r.bp === null
            ? { reason: "offene Quote", connection: r.id }
            : null;
    if (reason || r.bp === null)
      return { ...known, input: "offen" as const, share: open, reason };
    return r.cents !== null && base !== null
      ? {
          ...known,
          input: "Betrag" as const,
          share: calculated(reduce(r.cents, base), true),
          reason,
        }
      : {
          ...known,
          input: "veröffentlichte Quote" as const,
          share: calculated(reduce(BigInt(r.bp), 10000n), false),
          reason,
        };
  }
  type Step = ReturnType<typeof step>;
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
    paths: { steps: Step[]; share: Share }[],
    visited: string[],
  ) {
    const comparable = profile(target).structure.groups.flatMap((g) => {
      if (g.published.value === null) return [];
      const weights: Share[] = g.members.map(({ source: member }) =>
        member === source
          ? calculated(whole, true)
          : calculate(source, member, visited).total,
      );
      const [weight] = weights;
      const divisible = weights.every(
        (w) =>
          w.state === "berechnet" &&
          weight.state === "berechnet" &&
          equal(w, weight),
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
          published: g.published,
          breakdown: g.breakdown,
          /** The source's part of the published value, if it can be told. */
          share: divisible
            ? product([
                weight,
                calculated(reduce(BigInt(g.published.value), 10000n), false),
              ])
            : null,
          needed:
            divisible &&
            last.some((s) => s.reason) &&
            !last.some((s) => s.reason?.reason === "Quellenkonflikt"),
        },
      ];
    });
    return comparable.map(({ needed, ...g }) => ({
      ...g,
      /** A summary only ever stands in for its members, it is never added to them. */
      use: !g.share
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
      .map((chain) => {
        const steps = chain.map(step);
        return { steps, share: product(steps.map((s) => s.share)) };
      });
    const circular = circles(source, target);
    const groups =
      !recorded.length || circular.length || visited.includes(target)
        ? []
        : summaries(source, target, recorded, [...visited, target]);
    const replacing = groups.flatMap((g) =>
      g.use === "ersetzt Einzelanteile" && g.share
        ? [{ members: g.members, share: g.share }]
        : [],
    );
    const paths = recorded.map((p) => ({
      ...p,
      /** Covered by a published summary that takes its place in the total. */
      replaced: replacing.some((g) =>
        g.members.includes(p.steps.at(-1)!.source),
      ),
    }));
    const counted = paths.filter((p) => !p.replaced);
    const shares = (list: typeof paths) => list.map((p) => p.share);
    const reasons = new Map(
      counted
        .flatMap((p) => p.steps)
        .flatMap((s) => (s.reason ? [[s.id, s.reason] as const] : [])),
    );
    return {
      source,
      target,
      direct: sum(shares(paths.filter((p) => p.steps.length === 1))),
      indirect: circular.length
        ? open
        : sum(shares(paths.filter((p) => p.steps.length > 1))),
      total: circular.length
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
        ...circular.map((institutions) => ({
          reason: "Kreis" as const,
          institutions,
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
    return {
      ...result,
      /** Holders on these paths act for someone else, so the economic attribution may differ. */
      trusts: connections.filter(
        (r) => r.kinds.includes("Treuhand") && holders.has(r.target),
      ),
      /** Institutions whose own Kapitalstruktur may still hide further paths. */
      incomplete: [...upstream(target, source)].filter((id) =>
        ["teilweise", "nicht erfasst"].includes(profile(id).structure.status),
      ),
      institutional: institutional(source, target),
    };
  }
  return { capitalShare, capitalChains };
}
export type CapitalShare = ReturnType<
  ReturnType<typeof capitalShares>["capitalShare"]
>;
