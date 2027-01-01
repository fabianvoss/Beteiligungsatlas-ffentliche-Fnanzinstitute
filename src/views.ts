// „Einfluss“ und „Vermögen“: wer über Anteile verfügt und wem sie rechnerisch
// gehören (ADR-0009). Gemessen wird wie in shares.ts.
import type { RelationshipKind } from "./atlas.ts";
import {
  basisKinds,
  greater,
  half,
  remember,
  sum,
  unsettled,
  type CapitalNet,
  type InfluenceAttribution,
  type NonDivisibleAttributed,
  type ReportedAggregate,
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
  /** Original reported group proxy or statutory voting attribution, not an ordinary direct vote. */
  influenceAttribution?: InfluenceAttribution;
  /** A reported unallocated relation is merely a possible route, not a counted vote. */
  unallocatedReport?: string;
  /** The direct dependent row is context, not added to the group aggregate. */
  containedInGroup?: string;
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
  /** The part of this interest retained because the Verband's holders are unknown (#190 opt-in). */
  unknownHolders?: Share;
  unknownHolderFactor?: Share;
  unknownHolderClasses?: { name: string; share: Share }[];
  openClassAllocation?: boolean;
  attributed: boolean;
  /** Named reported attribution and actual included/potentially overlapping relation IDs. */
  influenceAttributions?: {
    proof: InfluenceAttribution;
    contained: string[];
    possibleOverlap: string[];
    countedAtTarget: boolean;
  }[];
  /** This known individual vote must not be added to these potentially covering group reports. */
  nonAdditiveWithGroups?: string[];
  /** Separate group report may cover this proved economic contribution, never add that report. */
  possibleReportedOverlap?: string[];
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
  /** Unknown holders of the selected Verband itself, not a self-relation. */
  unknownOwners?: Share;
  unknownOwnerClasses?: { name: string; share: Share }[];
  /** Legal aggregate disclosed separately; never included in economic owner stakes. */
  nonDivisibleAttributed?: NonDivisibleAttributed[];
  /** Reported group context at original source/target; never economic owner rows. */
  reportedAggregates?: ReportedAggregate[];
  /** A named influence proof of a skipped controlled link, informational only: never an extra counted stake. */
  skippedInfluenceAttributions?: ViewStake[];
  /** Who stands between and is left out. */
  skipped: CapitalNet["skipped"];
  /** Trägerschaften without a share. A share is open there unless none can exist. */
  supported: { id: string; source: string; target: string; open: boolean }[];
  /** Whether the view shows more than the direct shares. */
  differs: boolean;
};

const unique = <T>(list: T[]) => [...new Set(list)];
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
  /** Those who hold for an institution as trustees. */
  const trusteesOf = (id: string) =>
    trustees.filter((r) => r.source === id).map((r) => r.target);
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
    /** Any published quote of uncertain/attributed extent, not only attribution. */
    complex?: boolean;
    influenceAttribution?: InfluenceAttribution;
    unallocatedReport?: string;
    kind: RelationshipKind;
    member?: boolean;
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
      const unallocated = core.unallocatedReport?.(r.id);
      return {
        id: r.id,
        source: r.source,
        share: reason || unallocated ? unsettled : share,
        proven: reason !== "Beteiligung nicht belegt",
        combined: !unallocated && combined === "zugerechnete Anteile",
        complex: !unallocated && !!combined,
        ...(unallocated && { unallocatedReport: r.id }),
        ...(core.influenceAttribution?.(r.id) && {
          influenceAttribution: core.influenceAttribution(r.id),
        }),
        kind: basisKinds[basis],
        member: r.kinds.includes("Mitgliedschaft"),
        noVotingMajority: r.noVotingMajority?.value === true,
      };
    });
  }

  const knownHolders = remember(holdersOf);
  // The explicitly named group report already represents shares of dependent
  // institutions. An actual alternative path may be contained: never add its
  // direct row to the same group aggregate. Unproved dependency remains an
  // explicit open overlap in the explanation, not an invented separate vote.
  const groupReport = (h: Holder) =>
    h.influenceAttribution?.kind === "group-capital-proxy";
  function effectiveRows(
    rows: Holder[],
    ancestors: (id: string) => ReadonlySet<string>,
  ) {
    const contained = new Map<string, string>();
    for (const g of rows.filter(groupReport)) {
      const covered = rows.filter(
        (h) => h.id !== g.id && ancestors(h.source).has(g.source),
      );
      if (
        covered.some(
          (h) =>
            groupReport(h) ||
            (h.complex && !h.influenceAttribution) ||
            contained.has(h.id),
        )
      )
        throw Error("#190: mehrdeutige Überschneidung der Einflusszurechnung");
      const subtotal = proven(covered.map((h) => h.share));
      if (
        subtotal.state === "berechnet" &&
        g.share.state === "berechnet" &&
        greater(subtotal.value, g.share.value)
      )
        throw Error(
          "#190: abgedeckte Einzelanteile übersteigen Konzern-Einflusszurechnung",
        );
      for (const h of covered) contained.set(h.id, g.id);
    }
    return {
      rows: contained.size ? rows.filter((h) => !contained.has(h.id)) : rows,
      contained,
    };
  }

  /** Who stands above whom, and who controls whom with more than half. */
  type Control = {
    /** The holders whose shares count here. */
    above(at: string): Holder[];
    /** Everybody above an institution, itself included. */
    ancestors(at: string): ReadonlySet<string>;
    /** Everything that `who` controls anywhere, itself included. */
    controls(who: string): ReadonlySet<string>;
    /** Who else controls an institution. */
    masters(at: string): readonly string[];
    /** Existing maximal-controller rule, with an optional selected self excluded. */
    topCandidates(
      at: string,
      exclude?: string,
    ): { rulers: string[]; mutual: boolean; tops: string[] };
  };
  /**
   * Worked out once and the same for every institution. Only a Regionalverband
   * at the end has a Control of its own: Its holders count there and nowhere
   * else, because behind a Regionalverband nothing is attributed further up.
   * In the earlier opted-in #190 the exception is disabled and the key is empty.
   * For the staged influence-cycle proof use the actual target's ancestor cone.
   */
  const control = remember((regionalEnd: string): Control => {
    const above = (at: string) =>
      !core.associationEndpoints && core.isRegional(at) && at !== regionalEnd
        ? []
        : knownHolders(at);
    const ancestors = remember((at) => {
      const ids = new Set([at]);
      for (const one of ids) for (const h of above(one)) ids.add(h.source);
      return ids;
    });
    // Every intermediate able to contribute control to this target has a
    // real directed holder/trust path to it, hence belongs to its ancestor
    // cone. An unrelated descendant cannot change this proof. Preserve the
    // same incremental Control algorithm and all guards on relevant rows.
    const cone = core.influenceCycles ? ancestors(regionalEnd) : undefined;
    const controls = remember((who) => {
      const held = new Set([who]);
      // Whatever is added may tip what it holds itself, so the walk goes on there.
      // Whoever has no votes for its majority has more than half (atlas.ts), so
      // that nobody else can control there, whatever order the walk takes.
      for (const one of held)
        for (const at of [...core.below(one), ...trusteesOf(one)]) {
          if (held.has(at) || (cone && !cone.has(at))) continue;
          const own = above(at).filter((h) => held.has(h.source));
          const counted = effectiveRows(own, ancestors).rows;
          if (
            !own.some((h) => h.noVotingMajority) &&
            majority(counted.map((h) => h.share))
          ) {
            if (core.associationEndpoints) {
              // Do not turn an attributed or ambiguously combined quote into
              // proof of voting control. The existing strict majority must
              // already be supported by ordinary individual rows alone.
              if (
                counted.some((h) => h.complex && !groupReport(h)) &&
                !majority(
                  counted
                    .filter((h) => !h.complex || groupReport(h))
                    .map((h) => h.share),
                )
              )
                throw Error(
                  "#190: Zurechnung als Einflussmehrheit nicht freigegeben" +
                    (core.influenceCycles ? ` (${who} → ${at})` : ""),
                );
              const groups = profile(at).structure.groups;
              if (
                groups.some((g) =>
                  own.some(
                    (h) =>
                      g.members.some((r) => r.source === h.source) &&
                      h.source !== who &&
                      (principalOf(h.source) ||
                        [...ancestors(h.source)].some(
                          (a) => held.has(a) && core.isRegional(a),
                        )),
                  ),
                )
              )
                throw Error(
                  "#190: Zusammenfassung bei neuem Verbands- oder Treuhand-Einfluss nicht freigegeben",
                );
            }
            held.add(at);
          }
        }
      return held;
    });
    const masters = remember((at) =>
      [...ancestors(at)].filter((a) => a !== at && controls(a).has(at)),
    );
    function topCandidates(holder: string, exclude?: string) {
      const all = [...ancestors(holder)];
      const rulers = masters(holder).filter((a) => a !== exclude);
      const mutual = rulers.some((a) => controls(holder).has(a));
      const tops = mutual
        ? []
        : rulers.filter((a) =>
            all.every(
              (other) => !controls(other).has(a) || controls(a).has(other),
            ),
          );
      return { rulers, mutual, tops };
    }
    return { above, ancestors, controls, masters, topCandidates };
  });
  // Use exactly the existing Control closure and maximal-controller rule for
  // every relevant owner, including upper-end trusts. Do not interpret an
  // equity SCC as voting mutuality, or pick an ambiguous maximum by sorting.
  const verifyInfluenceCone = remember((end: string) => {
    if (!core.influenceCycles) return true;
    const context = control(end);
    for (const at of context.ancestors(end)) {
      const { rulers, mutual, tops } = context.topCandidates(at);
      if (mutual)
        throw Error(
          `#190: gegenseitige Kontrolle im Einfluss nicht freigegeben (${at})`,
        );
      if (rulers.length && tops.length !== 1)
        throw Error(
          `#190: mehrdeutige Kontrolle im Einfluss nicht freigegeben (${at})`,
        );
    }
    return true;
  });

  /** How the shares in one institution are attributed to those above it. */
  function attribution(end: string, seenFromEnd: boolean) {
    const { above, ancestors, controls, masters, topCandidates } = control(
      core.influenceCycles ||
        (!core.associationEndpoints && core.isRegional(end))
        ? end
        : "",
    );
    /** Who a direct holder's share counts for: whoever controls it and is not controlled. */
    function top(holder: string) {
      // Nobody holds shares in itself. In the previous modes the existing
      // mutual-control and alphabetic tie rules remain exactly as before.
      const { mutual, tops } = topCandidates(holder, end);
      if (mutual) return holder;
      if (core.influenceCycles && tops.length > 1)
        throw Error(
          "#190: mehrdeutige Kontrolle im Einfluss nicht freigegeben",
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
        // Another proved controller can close an ordinary uncertain route,
        // but cannot resolve the allocation of an explicitly unallocated
        // report. Keep that original possible path open in both directions;
        // it remains excluded from counted rows and voting control.
        const unknown =
          open ||
          !!h.unallocatedReport ||
          (h.share.state !== "berechnet" && !taken(at, from));
        const share = h.trustee ? null : h.share;
        const step = {
          from: h.source,
          to: at,
          share,
          id: h.id,
          ...(h.influenceAttribution && {
            influenceAttribution: h.influenceAttribution,
          }),
          ...(h.unallocatedReport && {
            unallocatedReport: h.unallocatedReport,
          }),
        };
        if (h.source === from) return unknown ? [step] : [];
        // Only where `from` stands above, so that no chain is followed in vain.
        if (seen.has(h.source) || !ancestors(h.source).has(from)) return [];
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
      const held = controls(owner);
      return [...ancestors(holder)].filter((a) => a !== owner && held.has(a));
    }
    function line(
      source: string,
      parts: { holder: string; row: Holder; through: string[] }[],
    ): ViewStake {
      const effective = effectiveRows(
        parts.map((p) => p.row),
        ancestors,
      );
      const countedParts = parts.filter(
        (p) => !effective.contained.has(p.row.id),
      );
      const shares = countedParts.map((p) => p.row.share);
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
      if (core.associationEndpoints) {
        // A disjoint ordinary published direct combined quote can retain its
        // old display semantics. It must not be forwarded through a controller
        // or treated as a legally/economically owned Verband share. Check the
        // existing exact path/overlap calculation, not an inferred split.
        const statutoryParts = parts.filter(
          (p) => p.row.influenceAttribution?.kind === "statutory-voting",
        );
        if (
          links.some(
            (h) => h.influenceAttribution?.kind === "statutory-voting",
          ) ||
          statutoryParts.some(
            (p) =>
              p.row.source !== source ||
              p.through.length ||
              via.length ||
              parts.length !== 1,
          )
        )
          throw Error(
            "#190: gesetzliche Einflusszurechnung nur unmittelbar freigegeben",
          );
        const complexParts = parts.filter(
          (p) => p.row.complex && !p.row.influenceAttribution,
        );
        const paths = core.calculate(source, end);
        if (
          statutoryParts.length &&
          (paths.paths.length !== 1 ||
            paths.paths[0].steps.length !== 1 ||
            paths.paths[0].steps[0].id !== statutoryParts[0].row.id ||
            !paths.paths[0].counted ||
            paths.paths[0].contained ||
            paths.paths[0].replaced)
        )
          throw Error(
            "#190: gesetzliche Einflusszurechnung mit weiterem Weg nicht freigegeben",
          );
        const combinedPaths = paths.paths.filter((p) =>
          p.steps.some(
            (s) =>
              s.combined &&
              !core.influenceAttribution?.(s.id) &&
              !core.unallocatedReport?.(s.id),
          ),
        );
        if (
          links.some((h) => h.complex && !h.influenceAttribution) ||
          combinedPaths.length ||
          complexParts.length
        ) {
          const direct =
            complexParts.length === 1 &&
            parts.length === 1 &&
            complexParts[0].row.source === source &&
            !through.length &&
            !via.length &&
            !core.isRegional(source) &&
            profile(source).kind !== "Verband" &&
            paths.paths.length === 1 &&
            combinedPaths.length === 1 &&
            combinedPaths[0].steps.length === 1 &&
            combinedPaths[0].counted &&
            !combinedPaths[0].contained &&
            !combinedPaths[0].replaced;
          if (!direct)
            throw Error("#190: Zurechnung im Einflussweg nicht freigegeben");
        }
        if (
          profile(end).structure.groups.some((g) =>
            parts.some(
              (p) =>
                g.members.some((r) => r.source === p.holder) &&
                (p.through.some(core.isRegional) ||
                  p.through.some((at) => !!principalOf(at)) ||
                  !!p.row.trustee ||
                  !!principalOf(p.holder)),
            ),
          )
        )
          throw Error(
            "#190: Zusammenfassung bei neuem Verbands- oder Treuhand-Einfluss nicht freigegeben",
          );
      }
      const held = controls(source);
      const proofs = unique(
        [...links, ...parts.map((p) => p.row)].flatMap((h) =>
          h.influenceAttribution ? [h.influenceAttribution] : [],
        ),
      );
      const influenceAttributions = proofs.map((proof) => {
        const coverage =
          proof.kind === "group-capital-proxy"
            ? effectiveRows(above(proof.target), ancestors).contained
            : new Map<string, string>();
        const potential = [...coverage]
          .filter(([, gid]) => gid === proof.id)
          .map(([id]) => id);
        const covered = above(proof.target).filter((h) =>
          potential.includes(h.id),
        );
        const contained = covered
          .filter((h) => controls(proof.source).has(h.source))
          .map((h) => h.id);
        const possibleOverlap = covered
          .filter((h) => !contained.includes(h.id))
          .map((h) => h.id);
        return {
          proof,
          contained,
          possibleOverlap,
          countedAtTarget:
            proof.target === end &&
            countedParts.some((p) => p.row.id === proof.id),
        };
      });
      const targetCoverage = effectiveRows(above(end), ancestors).contained;
      const overlapRows = countedParts.flatMap((p) => {
        const gid = targetCoverage.get(p.row.id);
        if (!gid) return [];
        const group = above(end).find((h) => h.id === gid)!;
        return [{ gid, potential: !controls(group.source).has(p.row.source) }];
      });
      const nonAdditiveWithGroups = unique(overlapRows.map((r) => r.gid));
      const potentialOverlap =
        influenceAttributions.some(
          (a) => a.countedAtTarget && a.possibleOverlap.length,
        ) || overlapRows.some((r) => r.potential);
      const stepOf = (h: Holder, to: string): WayStep => ({
        from: h.source,
        to,
        share: h.trustee ? null : h.share,
        id: h.id,
        ...(h.influenceAttribution && {
          influenceAttribution: h.influenceAttribution,
        }),
        ...(h.unallocatedReport && { unallocatedReport: h.unallocatedReport }),
        ...(effective.contained.has(h.id) && {
          containedInGroup: effective.contained.get(h.id),
        }),
      });
      const allFrom = (at: string) =>
        above(at).filter((h) => held.has(h.source));
      const from = (at: string) => effectiveRows(allFrom(at), ancestors).rows;
      return {
        source,
        target: end,
        total:
          (open.length || potentialOverlap) && known.state === "berechnet"
            ? unsettled
            : sum(shares),
        known,
        attributed: countedParts.some(
          (p) =>
            (p.row.combined || p.row.influenceAttribution) &&
            p.row.share.state === "berechnet",
        ),
        ...(influenceAttributions.length && { influenceAttributions }),
        ...(nonAdditiveWithGroups.length && { nonAdditiveWithGroups }),
        holders: unique(countedParts.map((p) => p.holder)),
        indirect: parts.some((p) => p.holder !== source),
        proven: countedParts.every((p) => p.row.proven),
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
          ...open.map((s) =>
            effective.contained.has(s.id)
              ? { ...s, containedInGroup: effective.contained.get(s.id) }
              : s,
          ),
        ]),
        reasons: {
          held: through
            .filter((at) => !via.includes(at))
            .map((at) => ({
              at,
              share: proven(from(at).map((h) => h.share)),
            })),
          counted: countedParts.map((p) => ({
            holder: p.holder,
            share: p.row.share,
          })),
          blocked: [...ancestors(end)]
            .filter((at) => at !== end && !held.has(at))
            .map((at) => ({
              at,
              share: proven(from(at).map((h) => h.share)),
              noVotingMajority: allFrom(at).some((h) => h.noVotingMajority),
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
    return { above, controls, top, chain, line };
  }

  function influenceNet(id: string): NetView {
    core.requireAcyclicNet?.(id);
    verifyInfluenceCone(id);
    // Keep unknown members in Control/openWays as evidence, not as separate
    // displayed holdings of a Verband. The residual is not a voting share.
    const shown = (row: Holder, target: string) =>
      !row.unallocatedReport &&
      (!core.associationEndpoints ||
        profile(target).kind !== "Verband" ||
        !row.member ||
        row.share.state === "berechnet");
    // Owners: each direct share of the institution counts exactly once.
    const owned = new Map<
      string,
      { holder: string; row: Holder; through: string[] }[]
    >();
    const between = new Set<string>();
    const { top, chain, line } = attribution(id, true);
    for (const row of holdersOf(id)) {
      if (row.trustee || !shown(row, id)) continue;
      const owner =
        !core.associationEndpoints && core.isRegional(id)
          ? row.source
          : top(row.source);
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
      trusteesOf(at).forEach((trustee) => reached.add(trustee));
    }
    const passed = new Set<string>();
    const skippedBelow: string[] = [];
    const skippedInfluenceAttributions: ViewStake[] = [];
    for (const target of reached) {
      if (target === id) continue;
      const { above, controls, chain, line } = attribution(target, false);
      const held = controls(id);
      const parts = above(target)
        .filter(
          (row) => !row.trustee && held.has(row.source) && shown(row, target),
        )
        .map((row) => ({
          holder: row.source,
          row,
          through: row.source === id ? [] : chain(id, row.source),
        }));
      if (!parts.length) continue;
      // Other holders of a reached target can affect the explanation of control.
      // Keep the entire returned opt-in target unsupported if its net is complex.
      core.requireAcyclicNet?.(target);
      verifyInfluenceCone(target);
      parts.forEach((p) => p.through.forEach((at) => passed.add(at)));
      // What a controlled link holds stands for it.
      if (held.has(target) && core.isLink(target)) {
        skippedBelow.push(target);
        // Preserve the actual named group proof in both directions, even when
        // its controlled Gesellschaft is skipped in favor of its holdings.
        // This is an informational proof of the original link, not an extra
        // stake to add to that institution's downstream holdings.
        if (parts.some((p) => p.row.influenceAttribution))
          skippedInfluenceAttributions.push(line(id, parts));
      } else stakes.push(line(id, parts));
    }

    const trustLines = new Set(stakes.flatMap((s) => s.via));
    const skipped = {
      above: [...between].filter((at) => !trustLines.has(at)),
      below: skippedBelow.filter((at) => passed.has(at)),
    };
    const reportedAggregates = core.unallocatedReportContext?.(
      id,
      reached,
      new Set(
        [...stakes, ...skippedInfluenceAttributions].flatMap((s) =>
          s.steps.map((p) => p.id),
        ),
      ),
    );
    const known = new Set([
      ...stakes.flatMap((s) => [s.source, s.target, ...s.via]),
      ...between,
      ...skippedBelow,
      ...(reportedAggregates ?? []).flatMap((r) => [r.source, r.target]),
    ]);
    const unknownOwners = core.associationResidual?.(id);
    return {
      stakes,
      skipped,
      ...(reportedAggregates?.length && { reportedAggregates }),
      ...(unknownOwners && { unknownOwners }),
      ...(skippedInfluenceAttributions.length && {
        skippedInfluenceAttributions,
      }),
      supported: supportedBeside(id, known),
      differs:
        skipped.above.length > 0 ||
        skipped.below.length > 0 ||
        !!reportedAggregates?.length ||
        stakes.some((s) => s.indirect || s.via.length > 0),
    };
  }

  /* Vermögen */

  type Calculated = ReturnType<typeof calculate>;
  type Part = {
    possibleReportedOverlap?: string[];
    share: Calculated;
    trustee?: string;
    partial: boolean;
    elsewhere: string[];
    own: OwnPart[];
    deducted: boolean;
    kinds: RelationshipKind[];
    unknownHolders?: Share;
    unknownHolderFactor?: Share;
    unknownHolderClasses?: { name: string; share: Share }[];
    openClassAllocation?: boolean;
  };
  function merge(
    source: string,
    target: string,
    parts: Part[],
    /** Ends of the net that more of the source's share stands with. */
    rest: string[] = [],
  ): ViewStake {
    const shares = parts.map((p) => p.share);
    const residual = parts.filter((p) => p.unknownHolders !== undefined);
    if (residual.length && parts.length !== 1)
      throw Error("#190: nicht eindeutige Restzuordnung");
    const known = proven(shares.map((s) => s.known));
    const partial = rest.length > 0 || parts.some((p) => p.partial);
    const paths = shares.flatMap((s) => s.paths);
    const via = unique(parts.flatMap((p) => (p.trustee ? [p.trustee] : [])));
    const own = [
      ...new Map(
        parts.flatMap((p) => p.own).map((o): [string, OwnPart] => [o.at, o]),
      ).values(),
    ];
    const reportedOverlap = unique(
      parts.flatMap((p) => p.possibleReportedOverlap ?? []),
    );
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
      ...(reportedOverlap.length && {
        possibleReportedOverlap: reportedOverlap,
      }),
      ...(residual[0] && {
        unknownHolders: residual[0].unknownHolders,
        unknownHolderFactor: residual[0].unknownHolderFactor,
        ...(residual[0].unknownHolderClasses && {
          unknownHolderClasses: residual[0].unknownHolderClasses,
        }),
      }),
      ...(parts.some((p) => p.openClassAllocation) && {
        openClassAllocation: true,
      }),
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
              ...(s.possibleReportedOverlap && {
                possibleReportedOverlap: s.possibleReportedOverlap,
              }),
              ...(s.unknownHolders && {
                unknownHolders: s.unknownHolders,
                unknownHolderFactor: s.unknownHolderFactor,
                ...(s.unknownHolderClasses && {
                  unknownHolderClasses: s.unknownHolderClasses,
                }),
              }),
              ...(s.openClassAllocation && { openClassAllocation: true }),
            },
          ];
        }),
    );
    // A supported trustee contributes proved holdings at the upper end.
    // Carry the report context as the original nonnumeric disclosure too;
    // never attach a new reported quota to the principal.
    const holdingNets = [undefined, ...trusteesOf(id)]
      .filter((trustee) => !trustee || principalOf(trustee) === id)
      .map((trustee) => ({
        trustee,
        net: trustee ? capitalNet(trustee) : net,
      }));
    const reportedAggregates = [
      ...new Map(
        holdingNets
          .flatMap(({ net }) => net.reportedAggregates ?? [])
          .map((r) => [r.id, r]),
      ).values(),
    ];
    const held = group(
      holdingNets.flatMap(({ trustee, net: holderNet }) =>
        holderNet.stakes
          .filter((s) => s.source === (trustee ?? id))
          .map((s): [string, Part] => [
            s.target,
            {
              share: core.associationEndpoints
                ? s.share
                : calculate(trustee ?? id, s.target),
              trustee,
              partial: false,
              elsewhere: [],
              own: s.own,
              deducted: s.deducted,
              kinds: kindsOf(s.share),
              ...(s.possibleReportedOverlap && {
                possibleReportedOverlap: s.possibleReportedOverlap,
              }),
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
      ...reportedAggregates.flatMap((r) => [r.source, r.target]),
      ...(net.nonDivisibleAttributed ?? []).flatMap((r) => [
        r.source,
        r.target,
      ]),
    ]);
    return {
      stakes,
      skipped: net.skipped,
      ...(reportedAggregates.length && { reportedAggregates }),
      ...(net.nonDivisibleAttributed && {
        nonDivisibleAttributed: net.nonDivisibleAttributed,
      }),
      ...(net.unknownOwners && { unknownOwners: net.unknownOwners }),
      ...(net.unknownOwnerClasses && {
        unknownOwnerClasses: net.unknownOwnerClasses,
      }),
      supported: supportedBeside(id, known),
      differs:
        net.differs ||
        reportedAggregates.length > 0 ||
        stakes.some((s) => s.via.length > 0),
    };
  }

  return { influenceNet, assetsNet };
}
