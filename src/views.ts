// „Einfluss“ und „Vermögen“: wer über Anteile verfügt und wem sie rechnerisch
// gehören (ADR-0009). Gemessen wird wie in shares.ts.
import type { RelationshipKind } from "./atlas.ts";
import {
  basisKinds,
  greater,
  half,
  sum,
  unsettled,
  type CapitalNet,
  type OwnPart,
  type Share,
  type ShareCore,
} from "./shares.ts";

/** One step of the way from the source down to the target. */
export type WayStep = {
  from: string;
  to: string;
  /** Null for a Treuhand, which has no share. */
  share: Share | null;
  /** The relationship behind it. */
  id: string;
};
/** Why a share counts, or does not, by influence. */
export type Reasons = {
  /** Who is controlled on the way, and with how much. */
  held: { at: string; share: Share }[];
  /** The shares in the target that count. */
  counted: { holder: string; share: Share }[];
  /** Where a chain ends for want of a majority. */
  blocked: { at: string; share: Share; noVotingMajority?: boolean }[];
  /** Direct holders of the target reached over an unproven step. */
  openOver: string[];
};
export type ViewStake = {
  source: string;
  target: string;
  /** Open as soon as more than the known part is possible. */
  total: Share;
  /** The proven part. */
  known: Share;
  attributed: boolean;
  /** The direct holders of the target whose shares this line counts. */
  holders: string[];
  /** Whether it runs over others at least in part. */
  indirect: boolean;
  /** Whether every relationship it rests on is proven at the Stichtag. */
  proven: boolean;
  /** What colors the line. */
  kind: RelationshipKind;
  /** Trustees whose holdings count at the Treugeber here. */
  via: string[];
  /** For whom the source itself holds as a trustee. */
  principals: string[];
  /** Ends that stand for the rest of the holder's share. */
  elsewhere: string[];
  /** What institutions on the way hold in themselves by way of circles. */
  own: OwnPart[];
  /** Whether that part runs over the source and is taken off its share. */
  deducted: boolean;
  /** The way down from the source to the target. */
  steps: WayStep[];
  /** Only by influence. */
  reasons?: Reasons;
};
export type NetView = {
  stakes: ViewStake[];
  /** Who stands between and is left out. */
  skipped: CapitalNet["skipped"];
  /** Trägerschaften without a share. A share is open there unless none can exist. */
  supported: { id: string; source: string; target: string; open: boolean }[];
  /** Whether the view shows more than the direct shares. */
  differs: boolean;
};

const unique = <T>(list: T[]) => [...new Set(list)];
/** Works out each answer only once, because dense nets ask thousands of times. */
function remembered<T>(answer: (id: string) => T) {
  const known = new Map<string, T>();
  return (id: string) => {
    if (!known.has(id)) known.set(id, answer(id));
    return known.get(id)!;
  };
}
const proven = (shares: Share[]) =>
  sum(shares.filter((s) => s.state === "berechnet"));

/** The color of whatever is not capital, so that it is not mistaken for capital. */
const colorOf = (kinds: RelationshipKind[]) =>
  kinds.find((kind) => kind !== "Kapitalbeteiligung") ?? "Kapitalbeteiligung";

export function netViews(core: ShareCore) {
  const { capitalNet, calculate, profile, trustees } = core;

  /** For whom an institution holds as a trustee. */
  const principalsOf = (id: string) =>
    trustees.filter((r) => r.target === id).map((r) => r.source);
  /** The one Treugeber of a trustee. Among several, nothing can be divided. */
  function principalOf(id: string) {
    const principals = principalsOf(id);
    return principals.length === 1 ? principals[0] : undefined;
  }
  const isUnit = (id: string) =>
    profile(id).kind === "Unselbstständige Einheit";

  /** Trägerschaften of the institution or by it that no line with a share stands for. */
  function supportedBeside(id: string, known: Set<string>) {
    return core.sponsorships
      .filter(
        (r) =>
          (r.target === id && !known.has(r.source)) ||
          (r.source === id && !known.has(r.target)),
      )
      .map(({ id, source, target }) => ({
        id,
        source,
        target,
        open: !isUnit(target),
      }));
  }

  /* Einfluss */

  const majority = (shares: Share[]) => {
    const { value } = proven(shares);
    return !!value && greater(value, half);
  };

  const distinct = (steps: WayStep[]) => [
    ...new Map(steps.map((s) => [s.from + " " + s.to, s])).values(),
  ];

  /** A holder of a stake. A Treuhand counts like the whole of the trustee. */
  type Holder = {
    id: string;
    source: string;
    share: Share;
    proven: boolean;
    combined: boolean;
    kind: RelationshipKind;
    trustee?: string;
    noVotingMajority?: boolean;
  };
  function holdersOf(id: string): Holder[] {
    const principal = principalOf(id);
    if (principal)
      return [
        {
          id: trustees.find((r) => r.target === id)!.id,
          source: principal,
          share: core.wholeShare,
          proven: true,
          combined: false,
          kind: "Treuhand",
          trustee: id,
        },
      ];
    return core.holdings(id).map((r) => {
      const { share, reason, basis, combined } = core.step(r);
      return {
        id: r.id,
        source: r.source,
        share: reason ? unsettled : share,
        proven: reason !== "Beteiligung nicht belegt",
        combined: combined === "zugerechnete Anteile",
        kind: basisKinds[basis],
        noVotingMajority: r.noVotingMajority?.value === true,
      };
    });
  }

  const knownHolders = remembered(holdersOf);

  /** How the shares in one institution are attributed to those above it. */
  function attribution(end: string, seenFromEnd: boolean) {
    /**
     * Behind a Regionalverband nothing is attributed further up. Only the
     * shares in the Verband itself are, if it stands at the end.
     */
    const above = (at: string) =>
      core.isRegional(at) && at !== end ? [] : knownHolders(at);
    const ancestors = remembered((at) => {
      const ids = new Set([at]);
      for (const one of ids) for (const h of above(one)) ids.add(h.source);
      return ids;
    });
    /** More than half, with what the controlled ones hold as well. */
    function controlled(who: string, among: Set<string>) {
      const held = new Set([who]);
      for (let grown = true; grown;) {
        grown = false;
        for (const at of among) {
          if (held.has(at)) continue;
          const own = above(at).filter((h) => held.has(h.source));
          if (
            !own.some((h) => h.noVotingMajority) &&
            majority(own.map((h) => h.share))
          ) {
            held.add(at);
            grown = true;
          }
        }
      }
      return held;
    }
    const reaches = remembered((at) =>
      remembered((who) => controlled(who, ancestors(at))),
    );
    /** What `who` controls among all that stand above `at`, and `at` itself. */
    const reach = (who: string, at: string) => reaches(at)(who);
    /** Who else controls an institution. */
    const masters = remembered((at) =>
      [...ancestors(at)].filter((a) => a !== at && reach(a, at).has(at)),
    );
    /** Who a direct holder's share counts for: whoever controls it and is not controlled. */
    function top(holder: string) {
      const all = [...ancestors(holder)];
      // Nobody holds shares in itself.
      const rulers = masters(holder).filter((a) => a !== end);
      // In a circle of control nobody stands above the others.
      if (rulers.some((a) => reach(holder, holder).has(a))) return holder;
      const tops = rulers.filter((a) =>
        all.every(
          (other) =>
            !reach(other, holder).has(a) || reach(a, holder).has(other),
        ),
      );
      return tops.toSorted()[0] ?? holder;
    }
    /**
     * The chains from `from` to `at` whose unknown share may add to what `from`
     * has. Seen from its owners, an open share in the end itself always may.
     */
    function openWays(
      from: string,
      at: string,
      open = false,
      seen = new Set<string>(),
    ): WayStep[] {
      return above(at).flatMap((h) => {
        const unknown =
          open || (h.share.state !== "berechnet" && !taken(at, from));
        const share = h.trustee ? null : h.share;
        const step = { from: h.source, to: at, share, id: h.id };
        if (h.source === from) return unknown ? [step] : [];
        if (seen.has(h.source)) return [];
        const before = openWays(
          from,
          h.source,
          unknown,
          new Set([...seen, at]),
        );
        return before.length ? [...before, step] : [];
      });
    }
    /** Whether somebody else controls this institution, so that nothing unknown moves it. */
    const taken = (at: string, from: string) => {
      if (at === end && seenFromEnd) return false;
      return masters(at).some((other) => other !== from);
    };
    /** The institutions below `owner` on the way to a holder, the holder included. */
    function chain(owner: string, holder: string) {
      const held = reach(owner, holder);
      return [...ancestors(holder)].filter((a) => a !== owner && held.has(a));
    }
    function line(
      source: string,
      parts: { holder: string; row: Holder; through: string[] }[],
    ): ViewStake {
      const shares = parts.map((p) => p.row.share);
      const known = proven(shares);
      const through = unique(parts.flatMap((p) => p.through));
      const links = through.flatMap((at) =>
        above(at)
          .filter((h) => h.source === source || through.includes(h.source))
          .map((h) => ({ ...h, at })),
      );
      const via = unique(
        [...links, ...parts.map((p) => p.row)].flatMap((h) =>
          h.trustee ? [h.trustee] : [],
        ),
      );
      const open = openWays(source, end);
      const held = reach(source, end);
      const stepOf = (h: Holder, to: string): WayStep => ({
        from: h.source,
        to,
        share: h.trustee ? null : h.share,
        id: h.id,
      });
      const from = (at: string) => above(at).filter((h) => held.has(h.source));
      return {
        source,
        target: end,
        total:
          open.length && known.state === "berechnet" ? unsettled : sum(shares),
        known,
        attributed: parts.some(
          (p) => p.row.combined && p.row.share.state === "berechnet",
        ),
        holders: unique(parts.map((p) => p.holder)),
        indirect: parts.some((p) => p.holder !== source),
        proven: parts.every((p) => p.row.proven),
        kind: via.length
          ? "Treuhand"
          : colorOf([...parts.map((p) => p.row), ...links].map((h) => h.kind)),
        via,
        principals: principalsOf(source),
        elsewhere: [],
        own: [],
        deducted: false,
        steps: distinct([
          ...links.map((h) => stepOf(h, h.at)),
          ...parts.map((p) => stepOf(p.row, end)),
          ...open,
        ]),
        reasons: {
          held: through
            .filter((at) => !via.includes(at))
            .map((at) => ({
              at,
              share: proven(from(at).map((h) => h.share)),
            })),
          counted: parts.map((p) => ({
            holder: p.holder,
            share: p.row.share,
          })),
          blocked: [...ancestors(end)]
            .filter((at) => at !== end && !held.has(at))
            .map((at) => ({
              at,
              share: proven(from(at).map((h) => h.share)),
              noVotingMajority: from(at).some((h) => h.noVotingMajority),
            }))
            .filter((b) => b.share.state === "berechnet"),
          openOver: unique(
            open
              .filter((s) => s.to === end && s.from !== source)
              .map((s) => s.from),
          ),
        },
      };
    }
    return { above, reach, top, chain, line };
  }

  function influenceNet(id: string): NetView {
    // Owners: each direct share of the institution counts exactly once.
    const owned = new Map<
      string,
      { holder: string; row: Holder; through: string[] }[]
    >();
    const between = new Set<string>();
    const { top, chain, line } = attribution(id, true);
    for (const row of holdersOf(id)) {
      if (row.trustee) continue;
      const owner = core.isRegional(id) ? row.source : top(row.source);
      const through = owner === row.source ? [] : chain(owner, row.source);
      through.forEach((at) => between.add(at));
      (owned.get(owner) ?? owned.set(owner, []).get(owner)!).push({
        holder: row.source,
        row,
        through,
      });
    }
    const stakes = [...owned].map(([owner, parts]) => line(owner, parts));

    // Holdings: what the institution and those it controls hold together.
    const reached = new Set([id]);
    for (const at of reached) {
      core.below(at).forEach((next) => reached.add(next));
      for (const r of trustees) if (r.source === at) reached.add(r.target);
    }
    const passed = new Set<string>();
    const skippedBelow: string[] = [];
    for (const target of reached) {
      if (target === id) continue;
      const { above, reach, chain, line } = attribution(target, false);
      const held = reach(id, target);
      const parts = above(target)
        .filter((row) => !row.trustee && held.has(row.source))
        .map((row) => ({
          holder: row.source,
          row,
          through: row.source === id ? [] : chain(id, row.source),
        }));
      if (!parts.length) continue;
      parts.forEach((p) => p.through.forEach((at) => passed.add(at)));
      // What a controlled link holds stands for it.
      if (held.has(target) && core.isLink(target)) skippedBelow.push(target);
      else stakes.push(line(id, parts));
    }

    const trustLines = new Set(stakes.flatMap((s) => s.via));
    const skipped = {
      above: [...between].filter((at) => !trustLines.has(at)),
      below: skippedBelow.filter((at) => passed.has(at)),
    };
    const known = new Set([
      ...stakes.flatMap((s) => [s.source, s.target, ...s.via]),
      ...between,
      ...skippedBelow,
    ]);
    return {
      stakes,
      skipped,
      supported: supportedBeside(id, known),
      differs:
        skipped.above.length > 0 ||
        skipped.below.length > 0 ||
        stakes.some((s) => s.indirect || s.via.length > 0),
    };
  }

  /* Vermögen */

  type Calculated = ReturnType<typeof calculate>;
  type Part = {
    share: Calculated;
    trustee?: string;
    partial: boolean;
    elsewhere: string[];
    own: OwnPart[];
    deducted: boolean;
    kinds: RelationshipKind[];
  };
  function merge(
    source: string,
    target: string,
    parts: Part[],
    /** Ends of the net that more of the source's share stands with. */
    rest: string[] = [],
  ): ViewStake {
    const shares = parts.map((p) => p.share);
    const known = proven(shares.map((s) => s.known));
    const partial = rest.length > 0 || parts.some((p) => p.partial);
    const paths = shares.flatMap((s) => s.paths);
    const via = unique(parts.flatMap((p) => (p.trustee ? [p.trustee] : [])));
    const own = [
      ...new Map(
        parts.flatMap((p) => p.own).map((o): [string, OwnPart] => [o.at, o]),
      ).values(),
    ];
    const indirect =
      via.length > 0 || own.length > 0 || paths.some((p) => p.steps.length > 1);
    return {
      source,
      target,
      total:
        partial && known.state === "berechnet"
          ? unsettled
          : sum(shares.map((s) => s.total)),
      known,
      attributed: shares.some((s) => s.attributed),
      holders: unique(paths.map((p) => p.steps.at(-1)!.source)),
      indirect,
      proven: paths.every((p) => p.steps.every((s) => core.isProven(s))),
      kind: via.length ? "Treuhand" : colorOf(parts.flatMap((p) => p.kinds)),
      via,
      principals: principalsOf(source),
      elsewhere: unique([...parts.flatMap((p) => p.elsewhere), ...rest]),
      own,
      deducted: parts.some((p) => p.deducted),
      steps: distinct([
        ...via.map((trustee) => ({
          from: source,
          to: trustee,
          share: null,
          id: trustees.find((r) => r.target === trustee)!.id,
        })),
        ...paths.flatMap((p) =>
          p.steps.map((s) => ({
            from: s.source,
            to: s.target,
            share: s.share,
            id: s.id,
          })),
        ),
      ]),
    };
  }
  const kindsOf = (share: Calculated) =>
    share.paths.flatMap((p) => p.steps.map((s) => basisKinds[s.basis]));
  const group = (parts: [string, Part][]) => {
    const groups = new Map<string, Part[]>();
    for (const [key, part] of parts)
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(part);
    return [...groups];
  };

  /** The net of today, only that what a trustee holds counts at the Treugeber. */
  function assetsNet(id: string): NetView {
    const net = capitalNet(id);
    const owners = group(
      net.stakes
        .filter((s) => s.target === id)
        .map((s): [string, Part] => {
          const principal = principalOf(s.source);
          return [
            principal ?? s.source,
            {
              share: s.share,
              trustee: principal && s.source,
              partial: s.partial,
              elsewhere: s.elsewhere,
              own: s.own,
              deducted: s.deducted,
              kinds: kindsOf(s.share),
            },
          ];
        }),
    );
    const held = group(
      [
        undefined,
        ...trustees.filter((r) => r.source === id).map((r) => r.target),
      ]
        .filter((trustee) => !trustee || principalOf(trustee) === id)
        .flatMap((trustee) =>
          capitalNet(trustee ?? id)
            .stakes.filter((s) => s.source === (trustee ?? id))
            .map((s): [string, Part] => [
              s.target,
              {
                share: calculate(trustee ?? id, s.target),
                trustee,
                partial: false,
                elsewhere: [],
                own: s.own,
                deducted: s.deducted,
                kinds: kindsOf(s.share),
              },
            ]),
        ),
    );
    /**
     * The net knows how much of a holder's share stands with another end, but
     * not that a Treugeber and its trustees are one holder.
     */
    const ends = new Set(
      net.stakes.filter((s) => s.target === id).map((s) => s.source),
    );
    const beside = (source: string) =>
      [source, ...trustees.map((r) => r.target)]
        .filter((at) => at === source || principalOf(at) === source)
        .filter((at) => !ends.has(at))
        .flatMap((at) => calculate(at, id).paths)
        .flatMap((p) => p.steps.slice(1).map((s) => s.source))
        .filter((at) => ends.has(at));
    const stakes = [
      ...owners.map(([source, parts]) =>
        merge(source, id, parts, unique(beside(source))),
      ),
      ...held.map(([target, parts]) => merge(id, target, parts)),
    ];
    const known = new Set([
      ...stakes.flatMap((s) => [s.source, s.target, ...s.via]),
      ...net.skipped.above,
      ...net.skipped.below,
    ]);
    return {
      stakes,
      skipped: net.skipped,
      supported: supportedBeside(id, known),
      differs: net.differs || stakes.some((s) => s.via.length > 0),
    };
  }

  return { influenceNet, assetsNet };
}
