import type { Connection, ProfileData, RelationshipKind } from "./atlas.ts";
import { associationOwners } from "./association-endpoints.ts";
import { classesOnPath } from "./capital-classes.ts";
import type {
  Band,
  partitionCapitalClasses,
  partitionEndpoint,
} from "./owner-partition.ts";

/** What the stakes in an institution are measured by, and the Beziehungsart that carries it. */
export const basisKinds = {
  Kapitalquote: "Kapitalbeteiligung",
  Verbandsanteil: "Mitgliedschaft",
  "Alleinige Trägerschaft": "Trägerschaft",
} as const satisfies Record<string, RelationshipKind>;
export type Basis = keyof typeof basisKinds;

type Ratio = { numerator: bigint; denominator: bigint };
const none: Ratio = { numerator: 0n, denominator: 1n };
export const whole: Ratio = { numerator: 1n, denominator: 1n };
export const half: Ratio = { numerator: 1n, denominator: 2n };
export function reduce(numerator: bigint, denominator: bigint): Ratio {
  let [a, b] = [numerator, denominator];
  while (b) [a, b] = [b, a % b];
  return { numerator: numerator / a, denominator: denominator / a };
}
/** Equal denominators first, because shortening every step is slow with many paths. */
export function add(ratios: Ratio[]) {
  const parts = new Map<bigint, bigint>();
  for (const { numerator, denominator } of ratios)
    parts.set(denominator, (parts.get(denominator) ?? 0n) + numerator);
  return [...parts].reduce(
    (total, [denominator, numerator]) =>
      reduce(
        total.numerator * denominator + numerator * total.denominator,
        total.denominator * denominator,
      ),
    none,
  );
}
const multiply = (ratios: Ratio[]) =>
  reduce(
    ratios.reduce((all, r) => all * r.numerator, 1n),
    ratios.reduce((all, r) => all * r.denominator, 1n),
  );

export const equal = (a: Ratio, b: Ratio) =>
  a.numerator === b.numerator && a.denominator === b.denominator;
export const greater = (a: Ratio, b: Ratio) =>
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
      /** The possible values in basis points, if they are far enough apart to matter. */
      range: { from: number; to: number } | null;
    }
  | {
      state: "offen" | "nicht erfasst";
      value: null;
      bp: null;
      exact: null;
      range: null;
    };
/** Published legal aggregate, not a row of economically owned shares. */
export type NonDivisibleAttributed = {
  id: string;
  source: string;
  target: string;
  aggregate: Share;
  capitalCents: bigint;
  economicOwn: Share;
  possibleOverlap: true;
};
/** Explicit source-backed election for a named legal vote or group proxy. */
export type InfluenceAttributionApproval = {
  id: string;
  kind: "statutory-voting" | "group-capital-proxy";
  evidence: readonly { source: string; location: string }[];
};
export type InfluenceAttribution = InfluenceAttributionApproval & {
  source: string;
  target: string;
  reported: Share;
  directVoting: boolean;
  directEconomic: "offen";
};
/** Reported group quote, not an immediate legal or economic owner share.
 * Kept at its original source/target; never projected or added to known economic holdings. */
export type UnallocatedReportApproval = {
  id: string;
  kind: "reported-indirect" | "reported-trust";
  evidence: InfluenceAttributionApproval["evidence"];
};
export type ReportedAggregate = {
  id: string;
  source: string;
  target: string;
  reported: Share;
  evidence: InfluenceAttributionApproval["evidence"];
  directEconomic: "offen";
  economicOwn: Share;
  possibleOverlap: true;
} & (
  | { kind: "reported-group"; voting?: never; beneficiary?: never }
  | { kind: "reported-indirect"; voting: "offen"; beneficiary?: never }
  | { kind: "reported-trust"; voting: "offen"; beneficiary: "offen" }
);
/** Twenty thousandths, so that half a basis point is a whole number. */
const halves = (r: Ratio) => ({ at: r.numerator * 20000n, of: r.denominator });
function calculated(value: Ratio, min = value, max = value): Share {
  const { at, of } = halves(value);
  const bp = (at + of) / (of * 2n);
  const low = halves(min);
  const high = halves(max);
  const from = Number(low.at / (low.of * 2n));
  const to = Number((high.at + high.of * 2n - 1n) / (high.of * 2n));
  // Ten half basis points, that is 0,05 percentage points.
  const wider = high.at * low.of - low.at * high.of > 10n * high.of * low.of;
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
/** Half a reporting unit either way, as far as a quote can go, in twenty thousandths. */
export const rounded = (bp: number, precision: number) => ({
  min: BigInt(Math.max(0, 2 * bp - precision)),
  max: BigInt(Math.min(20000, 2 * bp + precision)),
});
function published(bp: number, precision: number): Share {
  const { min, max } = rounded(bp, precision);
  return calculated(
    reduce(BigInt(bp), 10000n),
    reduce(min, 20000n),
    reduce(max, 20000n),
  );
}
const unknown = { value: null, bp: null, exact: null, range: null };
const open: Share = { state: "offen", ...unknown };
/** A share of which nothing can be stated. */
export const unsettled = open;
const unrecorded: Share = { state: "nicht erfasst", ...unknown };
/** An open share is never counted as zero: it keeps the whole result open. */
function combine(shares: Share[], apply: typeof add): Share {
  const known = shares.filter((s) => s.state === "berechnet");
  if (known.length < shares.length) return open;
  return calculated(
    apply(known.map((s) => s.value)),
    apply(known.map((s) => s.min)),
    apply(known.map((s) => s.max)),
  );
}
export const sum = (shares: Share[]) =>
  shares.length ? combine(shares, add) : unrecorded;
const product = (shares: Share[]) => combine(shares, multiply);
const minus = (a: Ratio, b: Ratio) =>
  add([a, { numerator: -b.numerator, denominator: b.denominator }]);
const over = (a: Ratio, b: Ratio) =>
  reduce(a.numerator * b.denominator, a.denominator * b.numerator);
/** What is left of the whole. */
const rest = (share: Share) =>
  share.state === "berechnet"
    ? calculated(
        minus(whole, share.value),
        minus(whole, share.max),
        minus(whole, share.min),
      )
    : open;
/** What the shares of all others grow by if this part belongs to nobody but the circle. */
const growth = (own: Share) =>
  own.state === "berechnet"
    ? calculated(
        over(whole, minus(whole, own.value)),
        over(whole, minus(whole, own.min)),
        over(whole, minus(whole, own.max)),
      )
    : open;
const nothing = calculated(none);
const wholly = calculated(whole);

/**
 * How much of the first institution comes back to it, following the shares up
 * without end. Each other one is taken out in turn and its holders put in its
 * place. Null if a circle has nobody outside, so that the chain never ends.
 */
function returning(ids: string[], held: Map<string, Ratio>) {
  const at = new Map(held);
  const part = (target: string, source: string) =>
    at.get(target + " " + source) ?? none;
  const [first, ...others] = ids;
  const left = new Set(ids);
  for (const id of others) {
    const out = minus(whole, part(id, id));
    if (out.numerator <= 0n) return null;
    left.delete(id);
    for (const target of left)
      for (const source of left)
        at.set(
          target + " " + source,
          add([
            part(target, source),
            over(multiply([part(target, id), part(id, source)]), out),
          ]),
        );
  }
  const own = part(first, first);
  return greater(whole, own) ? own : null;
}

/** Why a total cannot be stated. */
export type OpenReason =
  | {
      reason:
        | "offene Quote"
        | "Beteiligung nicht belegt"
        | "Quellenkonflikt"
        | "Quellenkonflikt zur Bezugsgröße"
        | "Kapitalklassenzuordnung offen"
        | "zusammengefasste Quote"
        | "Überschneidung";
      connection: string;
    }
  /** Only where the circle cannot be worked out to the end. */
  | { reason: "Kreis"; institutions: string[]; connections: string[] };

/** The part of an institution that it holds in itself, by way of a circle. */
export type OwnPart = {
  at: string;
  /** Who stands between, from the institution down to itself. */
  through: string[];
  share: Share;
  /** Whom the path has passed before, so that ways over them count there. */
  except: string[];
  /** Whether more than the stated part is possible. */
  open: boolean;
};

type ClassRemainder = ReturnType<typeof partitionCapitalClasses>["components"];

/** Whether a circle changes anything, given what is proven. */
export const hasOwn = ({ share }: OwnPart) =>
  share.state === "berechnet" && share.value.numerator > 0n;

/**
 * The same answer again without working it out twice. Only for use within one
 * calculation, never at the top of a module: The answers depend on its snapshot,
 * its ends, and are to go with them.
 */
export function remember<T>(find: (id: string) => T) {
  const known = new Map<string, T>();
  return (id: string) => {
    if (!known.has(id)) known.set(id, find(id));
    return known.get(id)!;
  };
}

function indexBy(end: "source" | "target", connections: Connection[]) {
  const index = new Map<string, Connection[]>();
  for (const r of connections) {
    const list = index.get(r[end]);
    if (list) list.push(r);
    else index.set(r[end], [r]);
  }
  return index;
}

/** More institutional connections than these are announced, not listed. */
const connectionLimit = 10;

/**
 * Shares along chains of Kapitalquoten, Verbandsanteile and alleinige Trägerschaften
 * at the Stichtag of one validated snapshot.
 */
export function capitalShares(
  connections: Connection[],
  profile: (
    id: string,
  ) => Pick<
    ProfileData,
    | "id"
    | "holders"
    | "kind"
    | "type"
    | "structure"
    | "capital"
    | "capitalBasis"
    | "capitalClasses"
    | "association"
    | "stakes"
    | "collective"
  >,
  /** Institutions whose own holders do not count. */
  ends: Set<string> = new Set(),
  /** Rules for association holdings; earlier snapshots keep their original result. */
  endpointMode?: {
    partition: typeof partitionEndpoint;
    partitionCapitalClasses: typeof partitionCapitalClasses;
    cycles?: boolean;
    influenceCycles?: boolean;
    nonDivisibleAttributed?: readonly string[];
    influenceAttributions?: readonly InfluenceAttributionApproval[];
    reportedAggregates?: readonly string[];
    unallocatedReports?: readonly UnallocatedReportApproval[];
  },
  /** Internal upward solver prunes only the already validated rows. */
  rowAllowed?: (row: Connection) => boolean,
  guardedCycles = false,
) {
  /** What the published figure contains besides the holder's own direct stake. */
  const combined = (r: Connection) => r.combined?.value ?? null;
  const basisOf = (r: Connection) => profile(r.target).stakes.basis;
  const bandOf = (b: Band) => calculated(b.value, b.min, b.max);
  const measuredClasses = (weighted?: Band | null) =>
    weighted
      ? { input: "veröffentlichte Quote" as const, share: bandOf(weighted) }
      : { input: "offen" as const, share: open };
  function measure(r: Connection) {
    if (r.classStake) return measuredClasses(r.classStake.weighted);
    const basis = basisOf(r);
    if (basis !== "Kapitalquote") {
      const value =
        basis === "Verbandsanteil" ? r.associationShare?.value : whole;
      const printed = basis === "Verbandsanteil" && r.roundedShare;
      return value
        ? {
            input: "festgelegt" as const,
            share:
              printed && r.associationBp != null
                ? published(r.associationBp, r.quotePrecision)
                : calculated(value),
          }
        : { input: "offen" as const, share: open };
    }
    const { base, status, rows } = profile(r.target).structure;
    /** Nobody else can hold a share, so the published 100 % are not rounded. */
    const sole =
      r.bp === 10000 && status === "vollständig" && rows.length === 1;
    return r.bp === null
      ? { input: "offen" as const, share: open }
      : r.cents !== null && base !== null
        ? {
            input: "Betrag" as const,
            share: calculated(reduce(r.cents, base)),
          }
        : {
            input: "veröffentlichte Quote" as const,
            share: sole ? calculated(whole) : published(r.bp, r.quotePrecision),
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
      r.capitalParticipation?.conflict ||
      r.associationShare?.conflict
    )
      return "Quellenkonflikt";
    const basis = basisOf(r);
    if (!r.kinds.includes(basisKinds[basis])) return "Beteiligung nicht belegt";
    if (basis !== "Kapitalquote")
      return measure(r).input === "offen" ? "offene Quote" : null;
    if (r.bp === null)
      return stated && (capital?.conflict || capitalBasis?.conflict)
        ? "Quellenkonflikt zur Bezugsgröße"
        : "offene Quote";
    // Attributed holdings belong to others, so nobody above the holder has a proven part in them.
    return passedOn && combined(r) === "zugerechnete Anteile"
      ? "zusammengefasste Quote"
      : null;
  }
  /** Everybody in a circle with this institution, itself included. */
  const circleOf = remember(
    (id): ReadonlySet<string> =>
      new Set([...sourcesOf(id)].filter((other) => sourcesOf(other).has(id))),
  );
  /** Whether a quote may already include another way of its holder, over the given institution if any. */
  const mayRepeat = (r: Connection, over?: string) =>
    !!combined(r) &&
    investments(r.source).some((other) => {
      if (other === r) return false;
      const reached = reach(other.target, below, r.source);
      return (
        reached.has(r.target) &&
        (!over ||
          (reached.has(over) && reach(over, below, r.source).has(r.target)))
      );
    });
  /**
   * What an institution holds in itself, not counting the ways over those left
   * out. A share that is unknown or may be counted twice adds nothing, so what
   * is stated is the least.
   */
  function ownPart(
    at: string,
    source: string | undefined,
    passed: string[],
  ): OwnPart | null {
    const circle = new Set(circleOf(at));
    const except = passed.filter((id) => circle.delete(id));
    if (source !== undefined) circle.delete(source);
    if (circle.size < 2) return null;
    const within = (next: Neighbors) => (id: string) =>
      next(id).filter((other) => circle.has(other));
    const up = reach(at, within(above));
    const ids = [...reach(at, within(below))].filter((id) => up.has(id));
    if (ids.length < 2) return null;
    const among = stakes.filter(
      (r) => ids.includes(r.source) && ids.includes(r.target),
    );
    const isCertain = (r: Connection) =>
      !r.classStake && !openReason(r, true) && !mayRepeat(r);
    const certain = among.filter(isCertain);
    const back = (bound: "value" | "min" | "max") =>
      returning(
        ids,
        new Map(
          certain.map((r) => [
            r.target + " " + r.source,
            measure(r).share[bound as "value"] ?? none,
          ]),
        ),
      );
    const [value, min, max] = [back("value"), back("min"), back("max")];
    const settled = value && min && max;
    return {
      at,
      through: ids.slice(1),
      except,
      share: settled ? calculated(value, min, max) : nothing,
      open: !settled || certain.length < among.length,
    };
  }
  function path(
    chain: Connection[],
    /** A quote may include some of the ways already, so what circles add is left out. */
    repeated = false,
    residualSource = false,
    classRemainder?: ClassRemainder,
  ) {
    const remainder = classRemainder && classesOnPath(chain, 0, classRemainder);
    const steps = chain.map((r, i) => {
      const classes =
        r.classStake &&
        (i + 1 === chain.length
          ? r.classStake
          : classesOnPath(chain, i + 1, r.classStake.components));
      const reason =
        (i === 0 && classRemainder && !remainder) ||
        (r.classStake && i + 1 < chain.length && !classes)
          ? ("Kapitalklassenzuordnung offen" as const)
          : r.classStake
            ? classes?.weighted
              ? null
              : ("offene Quote" as const)
            : openReason(r, i > 0);
      const measured = r.classStake
        ? measuredClasses(classes?.weighted)
        : measure(r);
      return {
        id: r.id,
        source: r.source,
        target: r.target,
        basis: basisOf(r),
        combined: combined(r),
        ...(reason === "Quellenkonflikt"
          ? { input: "offen" as const, share: open }
          : measured),
        ...(classes && {
          classes: classes.components.map(({ id, name, share, weight }) => ({
            id,
            name,
            share: share ? bandOf(share) : open,
            ...(share?.printed && { printed: share.printed }),
            weight: calculated(weight),
          })),
          ...(i + 1 < chain.length &&
            "evidence" in classes && {
              classAllocationEvidence: classes.evidence,
            }),
        }),
        reason: reason && { reason, connection: r.id },
      };
    });
    /**
     * Going up from the target, each circle is worked out where the path first
     * meets it. The ways back over those already passed are counted there.
     */
    // A residual is an external owner arriving at the Verband, not the Verband's
    // own legal interest. Account for the entry into its circle without inventing
    // a graph relationship or source ID; the residual factor is applied later.
    const source = residualSource ? undefined : chain[0].source;
    const entry = residualSource
      ? ownPart(
          chain[0].source,
          undefined,
          chain.map((r) => r.target),
        )
      : null;
    const own = [
      ...(entry ? [entry] : []),
      ...chain.flatMap((r, i) => {
        const part = ownPart(
          r.target,
          source,
          chain.slice(i + 1).map((later) => later.target),
        );
        if (!part) return [];
        return repeated ? { ...part, share: nothing, open: true } : part;
      }),
    ];
    if (
      (guardedCycles || endpointMode?.cycles) &&
      own.some(
        (o) =>
          o.open ||
          o.share.state !== "berechnet" ||
          !greater(whole, o.share.max),
      )
    )
      throw Error("#190: offener oder geschlossener Kreis nicht freigegeben");
    /** The product of the steps alone. */
    const plain =
      steps.some((s) => s.reason) ||
      chain.slice(1).some((r) => mayRepeat(r, chain[0].source))
        ? open
        : product([
            ...steps.map((s) => s.share),
            ...(remainder?.weighted ? [bandOf(remainder.weighted)] : []),
          ]);
    return {
      steps,
      own,
      ...(remainder?.weighted && {
        classRemainder: remainder.weighted,
        remainderClasses: remainder.components.map(({ id, name, share }) => ({
          id,
          name,
          share: share ? bandOf(share) : open,
        })),
      }),
      plain,
      share: own.length
        ? product([plain, ...own.map((o) => growth(o.share))])
        : plain,
    };
  }
  type Path = ReturnType<typeof path>;
  /** What the circles add to the product of the steps. */
  function surplus({ share, plain }: Path) {
    if (share.state !== "berechnet" || plain.state !== "berechnet") return open;
    return calculated(
      minus(share.value, plain.value),
      minus(share.min, plain.min),
      minus(share.max, plain.max),
    );
  }
  const attributed = (p: Path) =>
    p.steps.some((s) => s.combined === "zugerechnete Anteile");
  type Step = Path["steps"][number];
  /** Whether the path takes a detour between the same two institutions, which the quote may already include. */
  function within(p: Path, c: Step) {
    if (p.steps.some((s) => s.id === c.id)) return false;
    const from = p.steps.findIndex((s) => s.source === c.source);
    return from >= 0 && p.steps.slice(from).some((s) => s.target === c.target);
  }
  /** Quotes beside paths that they may already include. */
  function overlapping(recorded: Path[]) {
    const quotes = new Map(
      recorded
        .filter((p) => p.share.state === "berechnet")
        .flatMap((p) => p.steps.filter((s) => s.combined))
        .map((s) => [s.id, s]),
    );
    return [...quotes.values()].flatMap((c) => {
      const parts = new Set(recorded.filter((p) => within(p, c)));
      return parts.size
        ? [
            {
              id: c.id,
              through: recorded.filter((p) =>
                p.steps.some((s) => s.id === c.id),
              ),
              parts,
            },
          ]
        : [];
    });
  }
  type Overlap = ReturnType<typeof overlapping>[number];
  /** The proven minimum counts each of these quotes or else the paths beside it, whichever proves more. */
  function uncounted(overlaps: Overlap[]) {
    const known = (paths: Iterable<Path>) =>
      sum([...paths].map((p) => p.share).filter((s) => s.state === "berechnet"))
        .value ?? none;
    const kept: Overlap[] = [];
    for (const o of overlaps)
      if (
        greater(known(o.through), known(o.parts)) &&
        // Two quotes that may include the same path would count it twice.
        !kept.some((other) => [...o.parts].some((p) => other.parts.has(p)))
      )
        kept.push(o);
    return new Set(
      overlaps.flatMap((o) => [...(kept.includes(o) ? o.parts : o.through)]),
    );
  }
  function holdings(id: string) {
    const { rows } = profile(id).stakes;
    return ends.has(id) ? [] : rowAllowed ? rows.filter(rowAllowed) : rows;
  }
  function chains(
    source: string,
    target: string,
    visited: string[] = [],
  ): Connection[][] {
    // Only where the source stands above, so that no chain is followed in vain.
    if (!sourcesOf(target).has(source)) return [];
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
  const bySource = indexBy("source", stakes);
  const investments = (id: string) => bySource.get(id) ?? [];
  /** Follow the stakes from an institution, itself included, without passing another one. */
  function reach(
    start: string,
    next: Neighbors,
    ...stops: (string | undefined)[]
  ) {
    const ids = new Set([start]);
    for (const id of ids)
      for (const other of next(id)) if (!stops.includes(other)) ids.add(other);
    return ids;
  }
  type Neighbors = (id: string) => readonly string[];
  const above: Neighbors = remember((id) => holdings(id).map((r) => r.source));
  const below: Neighbors = remember((id) =>
    investments(id).map((r) => r.target),
  );
  /** Everybody above an institution, itself included. */
  const sourcesOf = remember((id): ReadonlySet<string> => reach(id, above));
  /** The institutions connected with this one by a chain of stakes in either direction. */
  function capitalChains(id: string) {
    const list = (next: Neighbors) => {
      const behind = next(id).map((neighbor) => ({
        neighbor,
        others: reach(neighbor, next, id),
      }));
      return [...reach(id, next)]
        .filter((other) => other !== id)
        .map((other) => ({
          id: other,
          /** Also or only connected through another Rechtsträger. */
          indirect: behind.some(
            ({ neighbor, others }) => neighbor !== other && others.has(other),
          ),
        }));
    };
    return { holders: list(above), investments: list(below) };
  }
  /** Circles among the institutions between source and target. */
  function circles(source: string, target: string) {
    const between = [...sourcesOf(target)].filter((id) =>
      sourcesOf(id).has(source),
    );
    const found: string[][] = [];
    for (const id of between) {
      if (found.some((circle) => circle.includes(id))) continue;
      const circle = between.filter((other) => circleOf(id).has(other));
      if (circle.length > 1) found.push(circle);
    }
    return found;
  }
  const stakeIds = new Set(stakes.map((r) => r.id));
  /** Whether a proven relationship is one that shares are calculated along. */
  const counts = (r: Connection) =>
    r.kinds.includes("Kapitalbeteiligung") ||
    (stakeIds.has(r.id) && r.kinds.includes(basisKinds[basisOf(r)]));
  const proven = connections.filter((r) => r.kind);
  const outgoing = indexBy("source", proven);
  const incoming = indexBy("target", proven);
  const next = (id: string) => (outgoing.get(id) ?? []).map((r) => r.target);
  const previous = (id: string) =>
    (incoming.get(id) ?? []).map((r) => r.source);
  /** From where proven relationships of any kind lead to an institution. */
  const leadingTo = remember((id): ReadonlySet<string> => reach(id, previous));
  const trustees = proven.filter((r) => r.kinds.includes("Treuhand"));
  // Explicit per-relation policy, only for a proved legal aggregate of the
  // selected kind. No other combined quote changes behavior. In particular
  // do not subtract a supposed own portion or assimilate it to a Verband rest.
  const selectedAttributions = endpointMode?.nonDivisibleAttributed ?? [];
  if (new Set(selectedAttributions).size !== selectedAttributions.length)
    throw Error("#190: doppelte Zurechnung in Freigabe");
  const attributionRows: NonDivisibleAttributed[] = selectedAttributions.map(
    (id) => {
      const r = connections.find((r) => r.id === id);
      if (
        !r ||
        combined(r) !== "zugerechnete Anteile" ||
        !r.combined?.evidence.length ||
        profile(r.source).kind !== "Verband" ||
        profile(r.target).kind === "Verband" ||
        basisOf(r) !== "Kapitalquote" ||
        !r.kinds.includes("Trägerschaft") ||
        r.cents === null ||
        !r.capital?.evidence.length ||
        openReason(r, false) ||
        !holdings(r.target).includes(r) ||
        circleOf(r.target).has(r.source) ||
        profile(r.target).structure.groups.some((g) =>
          g.members.some((m) => m.id === id),
        ) ||
        trustees.some(
          (t) =>
            [r.source, r.target].includes(t.source) ||
            [r.source, r.target].includes(t.target),
        )
      )
        throw Error(
          "#190: nicht belegte oder komplexe nicht aufteilbare Zurechnung",
        );
      const aggregate = measure(r).share;
      if (
        aggregate.state !== "berechnet" ||
        !aggregate.exact ||
        !greater(aggregate.value, none) ||
        greater(aggregate.value, whole)
      )
        throw Error("#190: unbelegte nicht aufteilbare Zurechnung");
      return {
        id,
        source: r.source,
        target: r.target,
        aggregate,
        capitalCents: r.cents,
        economicOwn: unsettled,
        possibleOverlap: true,
      };
    },
  );
  const selectedInfluence = endpointMode?.influenceAttributions ?? [];
  if (
    new Set(selectedInfluence.map((p) => p.id)).size !==
    selectedInfluence.length
  )
    throw Error("#190: doppelte Einflusszurechnung in Freigabe");
  const influenceProofs = new Map(
    selectedInfluence.map((p) => {
      const r = connections.find((r) => r.id === p.id);
      if (
        !r ||
        !combined(r) ||
        !r.combined?.evidence.length ||
        !p.evidence.length ||
        p.evidence.some(
          (e) =>
            !e.location.trim() ||
            ![
              ...(r.combined?.evidence ?? []),
              ...(r.capital?.evidence ?? []),
              ...(r.quote?.evidence ?? []),
            ].some((f) => f.source === e.source),
        ) ||
        basisOf(r) !== "Kapitalquote" ||
        profile(r.target).kind === "Verband" ||
        openReason(r, false) ||
        !holdings(r.target).includes(r) ||
        circleOf(r.target).size > 1 ||
        profile(r.target).structure.groups.some((g) =>
          g.members.some((m) => m.id === r.id),
        ) ||
        trustees.some(
          (t) =>
            [r.source, r.target].includes(t.source) ||
            [r.source, r.target].includes(t.target),
        )
      )
        throw Error("#190: nicht belegte oder komplexe Einflusszurechnung");
      const reported = measure(r).share;
      if (
        reported.state !== "berechnet" ||
        !greater(reported.value, none) ||
        greater(reported.value, whole)
      )
        throw Error("#190: unbelegte Einflusszurechnung");
      if (p.kind === "statutory-voting") {
        if (!attributionRows.some((a) => a.id === r.id) || !reported.exact)
          throw Error(
            "#190: gesetzliche Einflusszurechnung ohne belegtes Trägeraggregat",
          );
      } else if (
        p.kind !== "group-capital-proxy" ||
        profile(r.source).kind === "Verband" ||
        !r.quote?.evidence.length
      ) {
        throw Error("#190: nicht belegte Konzern-Einflusszurechnung");
      }
      const proof: InfluenceAttribution = {
        ...p,
        source: r.source,
        target: r.target,
        reported,
        directVoting: p.kind === "statutory-voting",
        directEconomic: "offen",
      };
      return [p.id, proof] as const;
    }),
  );
  // The explicitly approved report must be the same validated dependent-group
  // source used for influence. Legal/voting input stays unchanged.
  const selectedReports = endpointMode?.reportedAggregates ?? [];
  if (new Set(selectedReports).size !== selectedReports.length)
    throw Error("#190: doppelte Konzernangabe in Freigabe");
  const reportedRows: ReportedAggregate[] = selectedReports.map((id) => {
    const proof = influenceProofs.get(id);
    if (!proof || proof.kind !== "group-capital-proxy")
      throw Error(
        "#190: unbelegte wirtschaftlich nicht aufteilbare Konzernangabe",
      );
    return {
      id,
      kind: "reported-group",
      source: proof.source,
      target: proof.target,
      reported: proof.reported,
      evidence: proof.evidence,
      directEconomic: "offen",
      economicOwn: unsettled,
      possibleOverlap: true,
    };
  });
  // A reported indirect or held-in-trust quota establishes the report, not
  // a direct legal owner, own economic capital, voting power or beneficiary.
  // An explicit approval identifies the exact primary evidence and its
  // classification. Neither unknown allocation is a group-control proxy.
  const unallocatedApprovals = endpointMode?.unallocatedReports ?? [];
  if (
    new Set(unallocatedApprovals.map((p) => p.id)).size !==
    unallocatedApprovals.length
  )
    throw Error("#190: doppelte ungeklärte Zurechnung");
  const unallocatedRows: ReportedAggregate[] = unallocatedApprovals.map((p) => {
    const r = connections.find((r) => r.id === p.id);
    const label =
      p.kind === "reported-indirect"
        ? /\bindirekt\b/i
        : p.kind === "reported-trust"
          ? /treuhänderisch gehalten/i
          : null;
    if (
      !r ||
      !label ||
      influenceProofs.has(p.id) ||
      selectedAttributions.includes(p.id) ||
      combined(r) !== "zugerechnete Anteile" ||
      !r.quote?.evidence.length ||
      !r.combined?.evidence.length ||
      !p.evidence.length ||
      p.evidence.some(
        (e) =>
          !e.location.trim() ||
          !r.quote!.evidence.some(
            (f) => f.source === e.source && f.location === e.location,
          ) ||
          !r.combined!.evidence.some(
            (f) =>
              f.source === e.source &&
              (f.location === e.location || label.test(f.extract ?? "")),
          ),
      ) ||
      !r.combined.evidence.some(
        (f) =>
          p.evidence.some((e) => e.source === f.source) &&
          label.test(f.extract ?? ""),
      ) ||
      basisOf(r) !== "Kapitalquote" ||
      profile(r.target).kind === "Verband" ||
      openReason(r, false) ||
      !holdings(r.target).includes(r) ||
      circleOf(r.target).size > 1 ||
      profile(r.target).structure.groups.some((g) =>
        g.members.some((m) => m.id === p.id),
      ) ||
      trustees.some(
        (t) =>
          [r.source, r.target].includes(t.source) ||
          [r.source, r.target].includes(t.target),
      )
    )
      throw Error("#190: unbelegte oder komplexe ungeklärte Zurechnung");
    const reported = measure(r).share;
    if (
      reported.state !== "berechnet" ||
      !greater(reported.value, none) ||
      greater(reported.value, whole)
    )
      throw Error("#190: unbelegte ungeklärte Quote");
    return {
      id: p.id,
      source: r.source,
      target: r.target,
      reported,
      evidence: p.evidence,
      directEconomic: "offen",
      economicOwn: unsettled,
      possibleOverlap: true,
      voting: "offen",
      ...(p.kind === "reported-trust"
        ? { kind: p.kind, beneficiary: "offen" as const }
        : { kind: p.kind }),
    };
  });
  const unallocatedById = new Map(unallocatedRows.map((r) => [r.id, r]));
  const allReportedRows = [...reportedRows, ...unallocatedRows];
  const excludedAttributions = new Set([
    ...attributionRows.map((r) => r.id),
    ...allReportedRows.map((r) => r.id),
  ]);
  const economicRow = (r: Connection) => !excludedAttributions.has(r.id);
  const economicAbove: Neighbors = (id) =>
    holdings(id)
      .filter(economicRow)
      .map((r) => r.source);
  const mayIncludeAttributed = (result: ReturnType<typeof calculate>) =>
    result.paths.some((p) =>
      p.steps.some((s) => excludedAttributions.has(s.id)),
    );
  // A separately proved contribution into the same target may be covered by
  // the reported group. This does not invalidate its proved economic minimum,
  // but no group amount is added and the aggregate allocation remains open.
  const reportedDescendants = remember((id) => reach(id, below));
  const possibleReportedOverlap = (result: ReturnType<typeof calculate>) =>
    allReportedRows
      .filter((r) =>
        result.paths.some((p) =>
          p.steps.some(
            (step) =>
              step.id === r.id ||
              (step.target === r.target &&
                reportedDescendants(r.source).has(step.source)),
          ),
        ),
      )
      .map((r) => r.id);
  /** Trustees whose own stake lies on a proven way from source to target, right after the Treuhand. */
  function trusteesBetween(source: string, target: string) {
    const leading = leadingTo(target);
    return trustees.filter((r) => {
      if (!leading.has(r.target) || r.target === source) return false;
      if (r.source === target || r.target === target) return false;
      const rest = reach(target, previous, source, r.source, r.target);
      return (
        investments(r.target).some((s) => counts(s) && rest.has(s.target)) &&
        reach(source, next, r.target, target).has(r.source)
      );
    });
  }
  /** Shortest first. A chain that shares are calculated along is a path of its own. */
  function institutional(source: string, target: string) {
    const leading = leadingTo(target);
    const paths: Connection[][] = [];
    const queue: Connection[][] = [[]];
    for (const path of queue) {
      const last = path.at(-1)?.target ?? source;
      if (last === target) {
        if (path.every(counts)) continue;
        if (paths.length === connectionLimit) return { paths, more: true };
        paths.push(path);
        continue;
      }
      for (const r of outgoing.get(last) ?? [])
        if (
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
      const held: { total: Share; attributed: boolean }[] = g.members.map(
        ({ source: member }) =>
          member === source
            ? { total: calculated(whole), attributed: false }
            : calculate(source, member, visited),
      );
      const weights = held.map((h) => h.total);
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
          quotePrecision: g.quotePrecision,
          breakdown: g.breakdown,
          /** The source's part of the published value, if it can be told. */
          share: divisible
            ? product([weight, published(g.published.value, g.quotePrecision)])
            : null,
          attributed: held.some((h) => h.attributed),
          needed:
            replaceable &&
            divisible &&
            !g.contradicted &&
            last.some((s) => s.reason) &&
            last.every(
              (s) =>
                !s.combined &&
                (!s.reason ||
                  s.reason.reason === "offene Quote" ||
                  s.reason.reason === "Beteiligung nicht belegt"),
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
  function calculate(
    source: string,
    target: string,
    visited: string[] = [],
    residualSource = false,
    classRemainder?: ClassRemainder,
  ) {
    const ways = chains(source, target).sort((a, b) => a.length - b.length);
    const repeated = ways.some((chain) => chain.some((r) => mayRepeat(r)));
    const recorded = ways.map((chain) =>
      path(chain, repeated, residualSource, classRemainder),
    );
    const mutual = circles(source, target);
    const openParts = recorded.flatMap((p) => p.own.filter((o) => o.open));
    const circular = mutual.filter(
      (ids) => repeated || openParts.some((o) => ids.includes(o.at)),
    );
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
    const overlaps = overlapping(recorded);
    const dropped = uncounted(overlaps);
    const groups =
      !recorded.length ||
      circular.length ||
      isCircular(target) ||
      visited.includes(target)
        ? []
        : summaries(source, target, recorded, !overlaps.length, [
            ...visited,
            target,
          ]);
    const replacing = groups.flatMap((g) =>
      g.use === "ersetzt Einzelanteile" && g.share
        ? [{ members: g.members, share: g.share, attributed: g.attributed }]
        : [],
    );
    const replaced = (p: Path) =>
      replacing.some((g) => g.members.includes(p.steps.at(-1)!.source));
    const paths = recorded.map((p) => ({
      ...p,
      steps: p.steps.map((s) => ({ ...s, circular: turning.has(s) })),
      /** Covered by a published summary that takes its place in the total. */
      replaced: replaced(p),
      /** The quote that may already include this path. */
      contained: overlaps.find((o) => o.parts.has(p))?.id ?? null,
      counted: !dropped.has(p) && !replaced(p),
    }));
    const counted = paths.filter((p) => p.counted);
    const unclear = new Set(overlaps.flatMap((o) => o.through));
    const shares = (list: Path[], of: (p: Path) => Share) =>
      list.map((p) => (unclear.has(p) ? open : of(p)));
    const direct = recorded.filter((p) => p.steps.length === 1);
    const indirect = recorded.filter((p) => p.steps.length > 1);
    const parts = [
      ...replacing.map((g) => g.share),
      ...counted.map((p) => p.share),
    ];
    const reasons = new Map(
      paths
        .filter((p) => !p.replaced && !p.contained)
        .flatMap((p) => p.steps)
        .flatMap((s) => (s.reason ? [[s.id, s.reason] as const] : [])),
    );
    return {
      source,
      target,
      /** An attributed quote does not tell how much of it is held directly. */
      direct: direct.some(attributed)
        ? open
        : sum(shares(direct, (p) => p.plain)),
      /** Also what comes to a direct holder over a circle. */
      indirect: circular.length
        ? open
        : sum([
            ...shares(indirect, (p) => p.share),
            ...shares(
              direct.filter((p) => p.own.length),
              surplus,
            ),
          ]),
      total: circular.length || overlaps.length ? open : sum(parts),
      /** The proven part of the total. */
      known: sum(parts.filter((s) => s.state === "berechnet")),
      /** Whether any of these figures includes shares that belong to others and are only attributed. */
      attributed:
        replacing.some((g) => g.attributed) ||
        paths.some((p) => p.share.state === "berechnet" && attributed(p)),
      open: [
        ...reasons.values(),
        ...overlaps.map((o) => ({
          reason: "Überschneidung" as const,
          connection: o.id,
        })),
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
  /** All that counts here is known, even though no Kapitalstruktur is recorded. */
  function isSettled(id: string) {
    const { kind, association, stakes } = profile(id);
    return (
      kind === "Kommune" ||
      !!association?.complete ||
      (stakes.basis === "Alleinige Trägerschaft" && stakes.rows.length > 0)
    );
  }
  function capitalShare(source: string, target: string) {
    if (source === target)
      throw Error("Ausgangs- und Zielinstitution sind identisch: " + source);
    const result = calculate(source, target);
    const holders = new Set(
      result.paths.flatMap((p) => p.steps.map((s) => s.source)),
    );
    const trusts = new Set([
      ...trustees.filter((r) => holders.has(r.target)),
      ...trusteesBetween(source, target),
    ]);
    /** A trustee beside the holder's own capital says nothing about that capital. */
    const beside = (r: Connection) =>
      result.paths.length > 0 && !holders.has(r.target);
    return {
      ...result,
      /** Holders on these paths act for someone else, so the economic attribution is unsettled. */
      trusts: [...trusts].filter((r) => !beside(r)),
      /** Institutions whose own holders may still hide further paths. */
      incomplete: [...reach(target, above, source)].filter(
        (id) =>
          !isSettled(id) &&
          ["teilweise", "nicht erfasst"].includes(profile(id).structure.status),
      ),
      institutional: {
        ...institutional(source, target),
        trusts: [...trusts].filter(beside),
      },
    };
  }
  /** Trustees that hold a stake in the target on behalf of the source, beside and never within its own. */
  const entrusted = (source: string, target: string) =>
    trustees
      .filter((r) => r.source === source && r.target !== target)
      .map((r) => r.target)
      .filter((trustee) => reach(trustee, below).has(target));

  const isCircular = (id: string) => circleOf(id).size > 1;
  const isRegional = (id: string) => {
    const { kind, type } = profile(id);
    return kind === "Verband" && type !== "Sparkassenzweckverband";
  };
  /**
   * Whether the chain of holders ends here, because nobody is recorded behind or not everybody.
   * Verbandsanteile that make up the whole leave nobody out, whatever the state of research.
   */
  function isEnd(id: string) {
    const { structure, stakes, association } = profile(id);
    return (
      !holdings(id).length ||
      isRegional(id) ||
      (stakes.basis === "Kapitalquote"
        ? structure.status !== "vollständig"
        : structure.status === "teilweise" && !association?.complete) ||
      isCircular(id)
    );
  }
  /** Whether an institution only passes on what is held through it. */
  function isLink(id: string) {
    const { kind, type } = profile(id);
    return (
      (kind === "Gesellschaft" || type === "Sparkassenzweckverband") &&
      below(id).length > 0 &&
      !isCircular(id)
    );
  }
  /** Verify that the association rules cover the path to be calculated. */
  function requireSupportedNet(id: string, influenceCycle = false) {
    if (!endpointMode) return;
    const scope = new Set([...reach(id, above), ...reach(id, below)]);
    // Ownership-only cycles outside the influence target's ancestor cone do
    // not participate in its Control/openWays proof. The actual voting cone
    // (including supported trustee links) is validated in the view solver.
    const circleScope = influenceCycle ? reach(id, above) : scope;
    if (
      !endpointMode.cycles &&
      !influenceCycle &&
      [...circleScope].some(isCircular)
    )
      throw Error("#190: Kreis nicht freigegeben");
    if (
      (endpointMode.cycles || influenceCycle) &&
      [...circleScope].some(
        (at) =>
          isCircular(at) &&
          holdings(at).some(
            (r) =>
              circleOf(at).has(r.source) &&
              (openReason(r, true) || (influenceCycle && combined(r))),
          ),
      )
    )
      throw Error("#190: unbelegter Kreis nicht freigegeben");
    // ADR-0009: attribution stays at the upper end of a trust. The trust
    // itself is never part of the ownership graph or the association partition.
    const trustEnds = new Set(
      trustees
        .filter((r) => scope.has(r.source) || scope.has(r.target))
        .flatMap((r) => [r.source, r.target]),
    );
    const trustRows = trustees.filter(
      (r) => trustEnds.has(r.source) || trustEnds.has(r.target),
    );
    if (
      trustRows.some(
        (r) =>
          profile(r.target).kind === "Verband" ||
          profile(r.source).stakes.rows.length > 0 ||
          profile(r.target).stakes.rows.length > 0 ||
          trustees.some(
            (other) => other.target === r.source || other.source === r.target,
          ),
      )
    )
      throw Error("#190: Treuhand nicht freigegeben");
    // A Verband's own remainder and its entrusted interest might meet at
    // the same target. Reject both directions until the Part-level residual
    // attribution is unambiguous (the view's merge guard also rejects it).
    if (
      trustRows.some((r) => {
        if (profile(r.source).kind !== "Verband") return false;
        const entrustedTargets = reach(r.target, below);
        return [...reach(r.source, below)].some(
          (at) => at !== r.source && entrustedTargets.has(at),
        );
      })
    )
      throw Error("#190: nicht eindeutige Restzuordnung");
    if (
      [...scope].some(
        (at) =>
          profile(at).kind === "Verband" &&
          (profile(at).structure.groups.length ||
            holdings(at).some((r) => combined(r))),
      )
    )
      throw Error("#190: Zusammenfassung oder Zurechnung nicht freigegeben");
    return scope;
  }
  const partitionOf = remember((id: string) => {
    const p = profile(id);
    if (!endpointMode || p.kind !== "Verband") return undefined;
    if (p.capitalClasses) {
      const partition = endpointMode.partitionCapitalClasses(
        p,
        bandOf,
        (r) => r.kinds.includes("Kapitalbeteiligung") && !combined(r),
      );
      return {
        ids: partition.holders,
        residual: partition.residual,
        classes: partition.components,
      };
    }
    const partition = endpointMode.partition(p, (r) => ({
      share: measure(r).share,
      proven: !openReason(r, true) && !combined(r),
    }));
    if (partition.status !== "partitioned")
      throw Error("#190: ungeklärte Rundung");
    return {
      ids: new Set(partition.forward.map((r) => r.id)),
      residual: partition.terminal?.factor ?? null,
    };
  });
  const throughAssociation = (row: Connection) =>
    partitionOf(row.target)?.ids.has(row.id) ?? true;
  const classesOf = (id: string) =>
    profile(id).capitalClasses ? partitionOf(id)?.classes : undefined;
  const lacksClassProof = (share: ReturnType<typeof calculate>) =>
    share.known.state !== "berechnet" &&
    share.paths.length > 0 &&
    share.paths.every((path) =>
      path.steps.some(
        (step, index) =>
          step.reason?.reason === "Kapitalklassenzuordnung offen" ||
          (index < path.steps.length - 1 &&
            !!step.classes &&
            step.share.state !== "berechnet"),
      ),
    );
  function scaleResult(share: ReturnType<typeof calculate>, factor: Band) {
    const f = bandOf(factor);
    const by = (s: Share) => (s.state === "berechnet" ? product([s, f]) : s);
    return {
      ...share,
      known: by(share.known),
      total: by(share.total),
      direct: by(share.direct),
      indirect: by(share.indirect),
      paths: share.paths.map((p) => ({
        ...p,
        share: by(p.share),
        plain: by(p.plain),
      })),
    };
  }
  /**
   * The holders at the end of every chain above an institution and those between, nearest first.
   * A Regionalverband keeps its own holders, behind them would stand dozens of small shares.
   */
  function owners(id: string) {
    if (isRegional(id))
      return { last: new Set(above(id)), between: new Set<string>() };
    const last = new Set<string>();
    // The institution itself comes first, so that the walk starts there.
    const between = new Set([id]);
    for (const at of between)
      for (const holder of above(at))
        if (holder !== id) (isEnd(holder) ? last : between).add(holder);
    between.delete(id);
    return { last, between };
  }
  /**
   * What the net shows below an institution. Behind a Regionalverband only what it holds
   * itself: everything further on would crowd the net with tiny shares.
   */
  function holdingsInNet(id: string) {
    const reached = new Set<string>();
    const open = new Set([id]);
    for (const at of open)
      for (const held of endpointMode
        ? investments(at)
            .filter(economicRow)
            .filter(throughAssociation)
            .map((r) => r.target)
        : below(at)) {
        reached.add(held);
        if (endpointMode || !isRegional(held)) {
          open.add(held);
          continue;
        }
        // A company in between only passes on what the Verband holds.
        const direct = new Set(below(held));
        for (const other of direct) {
          reached.add(other);
          if (isLink(other)) below(other).forEach((next) => direct.add(next));
        }
      }
    reached.delete(id);
    return [...reached];
  }
  /** What institutions on these paths hold in themselves, each named once. */
  const firstOwn = (paths: Path[]) => [
    ...new Map(
      paths
        .filter((p) => p.share.state === "berechnet")
        .flatMap((p) => p.own)
        .filter((o) => !o.except.length && hasOwn(o))
        .map((o) => [o.at, o]),
    ).values(),
  ];
  /**
   * The owners of an institution, together never more than the whole. What it
   * holds in itself comes back over owners in the same circle. That part is
   * nobody's: It leaves their shares, and all grow in proportion.
   */
  function ownersOf(
    id: string,
    shares: ReturnType<typeof calculate>[],
    external = new Set<string>(),
  ) {
    const circle = circleOf(id);
    const backs = new Map(
      shares
        .filter((s) => circle.has(s.source) && !external.has(s.source))
        .map((s) => {
          const back = calculate(id, s.source);
          if (!back.attributed) return [s.source, back];
          /** Attributed shares belong to others, so they do not surely come back. */
          const certain = back.paths
            .filter((p) => p.counted && !attributed(p))
            .map((p) => p.share)
            .filter((share) => share.state === "berechnet");
          return [s.source, { known: sum(certain), total: open }];
        }),
    );
    /** From these shares, not from the circle: So all of them add up to the whole. */
    const own = sum(
      shares.flatMap((s) => {
        const back = backs.get(s.source);
        return back?.known.state === "berechnet" &&
          s.known.state === "berechnet"
          ? [product([s.known, back.known])]
          : [];
      }),
    );
    if (!backs.size)
      return shares.map((share) => ({
        share,
        own: [] as OwnPart[],
        deducted: false,
        isOpen: false,
      }));
    /** Nobody outside the circle is known to own anything. */
    const closed =
      own.state === "berechnet" &&
      (!greater(whole, own.value) || !greater(whole, own.max));
    const grown = own.state === "berechnet" && !closed ? growth(own) : wholly;
    /** If only the range of a rounded quote reaches the whole, nothing is said. */
    const part: OwnPart[] =
      own.state === "berechnet" &&
      own.value.numerator > 0n &&
      (!closed || !greater(whole, own.value))
        ? [
            {
              at: id,
              through: [...reach(id, below)].filter(
                (other) => other !== id && circle.has(other),
              ),
              share: closed ? wholly : own,
              except: [],
              open:
                !closed &&
                [...backs.values()].some(
                  (back) => back.total.state !== "berechnet",
                ),
            },
          ]
        : [];
    return shares.map((share) => {
      const back = backs.get(share.source);
      const isOpen = !!back && (closed || back.total.state !== "berechnet");
      /** Of an owner in the circle only what does not come back. */
      const kept = !back
        ? wholly
        : closed
          ? unrecorded
          : isOpen
            ? outside(share.source, id)
            : rest(back.total);
      const settle = (s: Share) =>
        s.state !== "berechnet"
          ? s
          : kept.state === "berechnet"
            ? product([s, kept, grown])
            : kept;
      const [total, known] = [share.total, share.known].map(settle);
      return {
        share: { ...share, total: isOpen ? unsettled : total, known },
        own: part,
        deducted: !!back && part.length > 0,
        isOpen,
      };
    });
  }
  /** What is certain to belong to others than this institution. */
  const outside = (id: string, other: string) =>
    sum(
      holdings(id)
        .filter((r) => !openReason(r, true) && !sourcesOf(r.source).has(other))
        .map((r) => measure(r).share),
    );
  /**
   * An institution between the owners at the end of the chain and all that it holds.
   * Links between them are skipped, their part remains in the shares.
   */
  function capitalNet(id: string) {
    const scope = requireSupportedNet(id);
    const allowed =
      scope &&
      ((row: Connection) =>
        economicRow(row) &&
        (!scope.has(row.target) || throughAssociation(row)));
    const partition = endpointMode
      ? associationOwners(id, economicAbove, isEnd, (at) => {
          const found = partitionOf(at);
          return (
            found && {
              holders: holdings(at)
                .filter(throughAssociation)
                .map((r) => r.source),
              residual: found.residual,
              ...(found.classes && { retain: true }),
            }
          );
        })
      : undefined;
    const { last, between } = partition ?? owners(id);
    const upwards = capitalShares(
      connections,
      profile,
      partition?.hard ?? last,
      undefined,
      allowed,
      !!endpointMode?.cycles,
    );
    if (
      endpointMode?.cycles &&
      partition &&
      [...reach(id, above)].some(
        (at) =>
          upwards.circleAt(at).size > 1 &&
          [...circleOf(at)].some((other) => partition.hard.has(other)),
      )
    )
      throw Error(
        "#190: gemischter Kreis mit hartem Endpunkt nicht freigegeben",
      );
    const retainedReturn =
      endpointMode?.cycles && partition ? upwards.ownerReturn(id) : null;
    if (
      retainedReturn &&
      (retainedReturn.open ||
        retainedReturn.share.state !== "berechnet" ||
        !greater(whole, retainedReturn.share.max))
    )
      throw Error("#190: offener oder geschlossener Kreis nicht freigegeben");
    const downwards = allowed
      ? capitalShares(
          connections,
          profile,
          new Set(),
          undefined,
          allowed,
          !!endpointMode?.cycles,
        ).calculate
      : calculate;
    // Prove ordinary combined/group results unchanged by the association-row
    // filter, using the same solver, hard ends and cycle setting. No second
    // calculation model or inferred allocation; compare exact provenance too.
    const comparison = (hard: Set<string>) =>
      capitalShares(
        connections,
        profile,
        hard,
        undefined,
        excludedAttributions.size ? economicRow : undefined,
        !!endpointMode?.cycles,
      ).calculate;
    const beforeUp = partition ? comparison(partition.hard) : undefined;
    const beforeDown = partition ? comparison(new Set()) : undefined;
    const hasComplex = (result: ReturnType<typeof calculate>) =>
      result.summaries.length > 0 ||
      result.paths.some(
        (p) => p.replaced || p.contained || p.steps.some((s) => s.combined),
      );
    const exact = (result: ReturnType<typeof calculate>) =>
      JSON.stringify(result, (_key, value) =>
        typeof value === "bigint" ? `${value}n` : value,
      );
    function verifyComplex(
      after: ReturnType<typeof calculate>,
      before: ReturnType<typeof calculate>,
      residual = false,
    ) {
      if (!hasComplex(after) && !hasComplex(before)) return;
      if (
        residual &&
        [after, before].some(
          (result) =>
            result.paths.some((p) => p.steps.some((s) => s.combined)) ||
            result.summaries.some((s) => s.use === "ersetzt Einzelanteile"),
        )
      )
        throw Error(
          "#190: Rest mit Zusammenfassung oder Zurechnung nicht freigegeben",
        );
      if (exact(after) !== exact(before))
        throw Error(
          "#190: geänderte Zusammenfassung oder Zurechnung nicht freigegeben",
        );
    }
    // Removing the authorized aggregate is not permission to change another
    // combined quote or summary's overlap/weights. If it shares a legal path
    // computation with any other complex amount, keep that scope unsupported.
    function verifyPolicyInteractions(legal: ReturnType<typeof calculate>) {
      if (
        mayIncludeAttributed(legal) &&
        (legal.summaries.length ||
          legal.paths.some((p) =>
            p.steps.some((s) => s.combined && !excludedAttributions.has(s.id)),
          ))
      )
        throw Error(
          "#190: weitere Zusammenfassung oder Zurechnung neben nicht aufteilbarer Zurechnung nicht freigegeben",
        );
    }
    const reached = holdingsInNet(id);
    const skipped = { above: [...between], below: reached.filter(isLink) };
    const isIndirect = ({ paths }: ReturnType<typeof calculate>) =>
      paths.some((p) => p.steps.length > 1 || p.own.length > 0);
    const divided = ownersOf(
      id,
      [...last].map((source) => {
        const classRemainder = classesOf(source);
        const factor = classRemainder
          ? undefined
          : partition?.residual.get(source);
        const external = !!((factor || classRemainder) && endpointMode?.cycles);
        const measured = upwards.calculate(
          source,
          id,
          [],
          external,
          classRemainder,
        );
        if (beforeUp) {
          const baseline = beforeUp(source, id, [], external, classRemainder);
          verifyComplex(measured, baseline, !!(factor || classRemainder));
          // A hard endpoint itself can hide the alternate leg of an overlapping
          // combined quote. Compare the uncut graph as well; do not make a
          // formerly overlapping figure definite by distributing its owners.
          const uncut = beforeDown!(source, id, [], external, classRemainder);
          verifyComplex(baseline, uncut, !!(factor || classRemainder));
          if (excludedAttributions.size)
            verifyPolicyInteractions(calculate(source, id));
        }
        return factor ? scaleResult(measured, factor) : measured;
      }),
      endpointMode?.cycles && partition
        ? new Set(
            [...last].filter(
              (source) => partition.residual.has(source) || classesOf(source),
            ),
          )
        : undefined,
    );
    if (endpointMode?.cycles && divided.some((s) => s.isOpen))
      throw Error("#190: offener oder geschlossener Kreis nicht freigegeben");
    const hardReturn = endpointMode?.cycles
      ? divided.flatMap((s) => s.own).find((o) => o.at === id)
      : undefined;
    if (retainedReturn && hardReturn)
      throw Error("#190: gemischter Kreis nicht freigegeben");
    if (
      hardReturn &&
      (hardReturn.open ||
        hardReturn.share.state !== "berechnet" ||
        !greater(whole, hardReturn.share.max))
    )
      throw Error("#190: offener oder geschlossener Kreis nicht freigegeben");
    const returnPart = retainedReturn ?? hardReturn;
    const ownResidual =
      partition?.ownResidual &&
      (returnPart
        ? product([bandOf(partition.ownResidual), growth(returnPart.share)])
        : bandOf(partition.ownResidual));
    if (retainedReturn && !last.size && !ownResidual)
      throw Error("#190: geschlossener Kreis nicht freigegeben");
    const stakes: {
      source: string;
      target: string;
      share: ReturnType<typeof calculate>;
      own: OwnPart[];
      deducted: boolean;
      indirect: boolean;
      partial: boolean;
      elsewhere: string[];
      unknownHolders?: Share;
      unknownHolderFactor?: Share;
      unknownHolderClasses?: { name: string; share: Share }[];
      openClassAllocation?: boolean;
      possibleReportedOverlap?: string[];
    }[] = [
      ...divided
        .filter(
          ({ share }) => classesOf(share.source) || !lacksClassProof(share),
        )
        .filter(
          ({ share }) =>
            !endpointMode?.cycles ||
            share.known.state !== "berechnet" ||
            share.known.max.numerator !== 0n ||
            share.total.state !== "berechnet" ||
            share.total.max.numerator !== 0n,
        )
        .map(({ share, own: dividedOwn, deducted, isOpen }) => {
          const { source } = share;
          const classRemainder = classesOf(source);
          const factor = classRemainder
            ? share.paths.length === 1
              ? share.paths[0].classRemainder
              : undefined
            : partition?.residual.get(source);
          const own = endpointMode?.cycles
            ? [
                ...new Map(
                  [...dividedOwn, ...firstOwn(share.paths)].map((o) => [
                    o.at,
                    o,
                  ]),
                ).values(),
              ]
            : dividedOwn;
          const all = calculate(source, id);
          const overlapsReported = possibleReportedOverlap(all);
          const retainedClasses = classRemainder && [
            ...new Map(
              share.paths
                .flatMap((p) => p.remainderClasses ?? [])
                .map((part) => [part.id, part]),
            ).values(),
          ];
          return {
            source,
            target: id,
            share,
            ...(overlapsReported.length && {
              possibleReportedOverlap: overlapsReported,
            }),
            ...((factor ||
              (classRemainder && share.known.state === "berechnet")) && {
              unknownHolders: share.known,
              ...(factor && { unknownHolderFactor: bandOf(factor) }),
            }),
            ...(classRemainder &&
              share.open.some(
                (item) => item.reason === "Kapitalklassenzuordnung offen",
              ) && {
                openClassAllocation: true,
              }),
            ...(retainedClasses?.length && {
              unknownHolderClasses: retainedClasses,
            }),
            own,
            deducted,
            indirect: isIndirect(share) || own.length > 0,
            /** The holder has more or unsettled shares behind other ends. */
            partial:
              isOpen ||
              (share.total.state === "berechnet" &&
                (all.paths.length > share.paths.length ||
                  all.total.state === "offen" ||
                  mayIncludeAttributed(all) ||
                  overlapsReported.length > 0)),
            /** The ends that stand for the rest. */
            elsewhere: [
              ...new Set(
                all.paths
                  .filter(
                    (p) =>
                      !partition ||
                      !share.paths.some(
                        (kept) =>
                          kept.steps.length === p.steps.length &&
                          kept.steps.every(
                            (step, i) => step.id === p.steps[i].id,
                          ),
                      ),
                  )
                  .flatMap((p) =>
                    p.steps
                      .slice(1)
                      .map((s) => s.source)
                      .filter((other) => last.has(other)),
                  ),
              ),
            ],
          };
        }),
      ...reached
        .filter((other) => !isLink(other))
        .map((target) => {
          const reachedShare = downwards(id, target);
          if (beforeDown) verifyComplex(reachedShare, beforeDown(id, target));
          // An unproved association path does not get its own holding line,
          // but cannot make a second, known path a complete economic interest.
          const all = partition ? calculate(id, target) : reachedShare;
          if (excludedAttributions.size) verifyPolicyInteractions(all);
          const overlapsReported = possibleReportedOverlap(all);
          const share =
            reachedShare.total.state === "berechnet" &&
            (all.total.state === "offen" ||
              mayIncludeAttributed(all) ||
              overlapsReported.length > 0)
              ? { ...reachedShare, total: unsettled, open: all.open }
              : reachedShare;
          return {
            source: id,
            target,
            share,
            ...(overlapsReported.length && {
              possibleReportedOverlap: overlapsReported,
            }),
            own: firstOwn(share.paths),
            deducted: false,
            indirect: isIndirect(share),
            partial: false,
            elsewhere: [] as string[],
          };
        })
        .filter(({ share }) => !lacksClassProof(share)),
    ];
    const nonDivisibleAttributed = attributionRows.filter(
      (r) => scope?.has(r.source) && scope.has(r.target),
    );
    const reportedAggregates = allReportedRows.filter(
      (r) =>
        (scope?.has(r.source) && scope.has(r.target)) ||
        stakes.some((s) => s.possibleReportedOverlap?.includes(r.id)),
    );
    const ownClasses = classesOf(id);
    return {
      stakes,
      ...(reportedAggregates.length && { reportedAggregates }),
      ...(nonDivisibleAttributed.length && { nonDivisibleAttributed }),
      ...(ownResidual && { unknownOwners: ownResidual }),
      ...(ownResidual &&
        ownClasses && {
          unknownOwnerClasses: ownClasses.map(({ name, share }) => ({
            name,
            share: share ? bandOf(share) : open,
          })),
        }),
      /** Whether anything is indirect, so that the net shows more than the direct shares. */
      differs:
        between.size > 0 ||
        skipped.below.length > 0 ||
        !!partition?.residual.size ||
        !!partition?.ownResidual ||
        nonDivisibleAttributed.length > 0 ||
        reportedAggregates.length > 0 ||
        stakes.some((s) => s.indirect || s.openClassAllocation),
      skipped,
    };
  }
  /** What the views on top of the calculation build on. */
  const core = {
    profile,
    holdings,
    below,
    isRegional,
    isLink,
    trustees,
    calculate,
    capitalNet,
    ...(endpointMode && {
      associationEndpoints: true as const,
      ...(endpointMode.influenceCycles && { influenceCycles: true as const }),
      ...(influenceProofs.size && {
        influenceAttribution: (id: string) => influenceProofs.get(id),
      }),
      ...(unallocatedRows.length && {
        unallocatedReport: (id: string) => unallocatedById.get(id),
        unallocatedReportContext(
          id: string,
          reached: ReadonlySet<string>,
          steps: ReadonlySet<string>,
        ) {
          const scope = new Set([...reach(id, above), ...reached]);
          return unallocatedRows.filter(
            (r) =>
              (scope.has(r.source) && scope.has(r.target)) || steps.has(r.id),
          );
        },
      }),
      requireAcyclicNet(id: string) {
        // The earlier Vermögen cycle option remains independent. Only the
        // separate influence proof flag can admit a voting ancestor cone.
        if (endpointMode.cycles && !endpointMode.influenceCycles)
          throw Error("#190: Einfluss bei Kreis-Opt-in nicht freigegeben");
        requireSupportedNet(id, endpointMode.influenceCycles);
      },
      associationResidual(id: string) {
        const residual = partitionOf(id)?.residual;
        return residual ? bandOf(residual) : undefined;
      },
    }),
    wholeShare: wholly,
    sponsorships: connections.filter((r) => r.kinds.includes("Trägerschaft")),
    /** One step from a holder to its target. */
    step(r: Connection) {
      const reason = openReason(r, false);
      return {
        share: measure(r).share,
        reason,
        basis: basisOf(r),
        combined: combined(r),
      };
    },
    isProven: (step: { id: string; basis: Basis }) =>
      connections
        .find((r) => r.id === step.id)!
        .kinds.includes(basisKinds[step.basis]),
  };
  return {
    capitalShare,
    capitalChains,
    capitalNet,
    circleAt: circleOf,
    ownerReturn: (id: string) => ownPart(id, undefined, []),
    entrusted,
    calculate,
    core,
  };
}
export type ShareCore = ReturnType<typeof capitalShares>["core"];
export type CapitalShare = ReturnType<
  ReturnType<typeof capitalShares>["capitalShare"]
>;
export type CapitalNet = ReturnType<
  ReturnType<typeof capitalShares>["capitalNet"]
>;
