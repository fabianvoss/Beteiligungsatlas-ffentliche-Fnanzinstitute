# #190: reported VKB group quotes, economic exclusion (local preparation)

Base `9c98c2a4cda6064c49a3d12ea7b9fab331a74d68` (named influence).
No production activation, no UI/model/source edits. User's 30.12 08:46 Berlin
simplified majority proxy clarification and existing explicit distinction
between group influence and own economic ownership apply to exactly
`vkb-consal` and `vkb-vkb-pensionskasse`. Primary VKB AöR GB 2025,
Anteilsbesitz, PDF pp. 55–56, * column heading and footnote:
[official submitted annual report](https://www.lobbyregister.bundestag.de/media/c7/96/784035/VKB_GB25_VKB_AoeR.pdf#page=55).
The reported group column takes holdings of dependent companies fully into
account. It is not a direct economic stake or a separately proved legal owner.
Other ambiguous reports are not included.

## Seam and constraints

- Opt-in `reportedAggregates: ["vkb-consal","vkb-vkb-pensionskasse"]` only with
  the already validated named `group-capital-proxy` evidence. Original legal
  graph, direct profile, capitalShare, existing voting Control and prior
  LBBW statutory attribution independent and unchanged.
- `NetView.reportedAggregates` holds the original source/target, report ID,
  exact nominal/band and source evidence, with economicOwn/directEconomic open
  and possibleOverlap. It is distinct from the LBBW statutory legal aggregate.
  No calculation treats the reported group percentage as economic own, projects
  it to a downstream group or member, adds it to economic owners, or manufactures
  zero owners. A group with 100% report and no proved economic allocation has
  an open distribution, not a proved lack of economic interests.
- Existing economic solver excludes the two selected row IDs before the
  Verband partition and normal economic calculation. The independently proved
  routes remain. `possibleReportedOverlap` carries a source report ID when a
  legal route may meet the report or a directly proved contribution may be
  covered by the same group; known retains independently proved minimum,
  total remains open. The report itself is not additive. Existing
  guards still reject unapproved combined interactions, summaries/cycles etc.
- A supported trustee's separate proved minimum remains at the Treugeber.
  The original **nonnumeric** report context accompanies this already supported
  route, deduplicated by source ID; no new quote is attributed to the principal.
  This was a real early broader-probe failure (Sparkassenstützungsfonds)
  reproduced as a missing-context RED test, not a second solver.

## Exact immutable facts

Stock `ec99cf9f9a9f80bc35bf6a6f8681275d14517560`, 2197 institutions, 3350
connections, graph SHA256
`0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe`.

Actual group reports nominal/bands:

| ID                    | nominal |         min |         max |
| --------------------- | ------: | ----------: | ----------: |
| vkb-consal            | 357/500 | 14279/20000 | 14281/20000 |
| vkb-vkb-pensionskasse |       1 | 19999/20000 |           1 |

- Consal known economic owners (separately proved, not including the group
  report) nominal sum `1825824060704926307/6673340000000000000`. The open
  report 71.4% must not be added as another legitimate owner. Actual
  `sv-sachsen-allgemeine-consal` 0.40% stays its own proved row, downstream
  actual group source VKB→Bayern Leben 75%→BSOE 45%→SV Holding Dresden
  49%→SV Sachsen Allgemeine 100%→Consal 0.40% remains separately proved
  `1323/2000000` economic contribution to wholly held downstream
  bayerische-beamtenkrankenkasse/union-reiseversicherung, rounded range
  `104487756870121/160000000000000000` to
  `107192988937881/160000000000000000`. The old projected 71.4% on
  these downstream rows is no longer treated as own economic capital.
  VBG directly owns 83.92% of VKB, multiplier yields
  `1387827/2500000000`. Potential cross-top overlap remains open.
  Group report is context at Consal, never projected into its subsidiaries.
- VKB Pensionskasse known independent economic owner rows empty, 100% reported
  group block retained, distribution is open, no fake 0% or 100% economic row.
- Saarbrücken's unknown route over SVSAAR/VKB is no basis to multiply the group
  report. Its own known upstream legal owners remain exact
  187/400 + 187/400 + 13/200 = 1. Independent downstream routes with
  unknown VBG→VKB access kept open and source IDs, not falsely discarded.
- Formerly guarded scopes 60/60 accepted. Additional six targeted control
  scopes: LBBW exact whole net, SVBW context only; VKB and VBG each four
  downstream rows (one Pensionskasse projected row removed, other three
  preserve separately proved minimum with open total). SV Sachsen Allgemeine
  and Beteiligungsgesellschaft Sparkassen Sachsen each three downstream totals
  become open at unchanged independently proved minimum. All five prior
  supported changed scopes retain exact same owner sums as prior.
- All original default and prior named selector-disabled proof (3279 default,
  122 + 17 previous accepted and named 10 scope evidence) equal JSON; see
  `190-named-influence-probe.mjs`. Selected-group broader proof compares
  prior immutable census, checks every source step, band, no group ID in
  economic path, matching overlap context, and flags unrelated economic row
  changes instead of accepting them.

## Reproduce

Public synthetic tests `tests/association-reported-assets.test.ts`:
initial RED 0/3; GREEN 3/3; separate trustee RED 3/4, after fix GREEN 4/4.
Read-only stock probe `190-vkb-assets-probe.mjs affected` covers the 60 prior
blocked cases and 6 controls using preceding full census files in the local
sibling checkout. The probe takes `assets start count` or `influence start count`
for additional batch comparisons against the same immutable evidence.

## Whole-stock follow-through

All 4,394 actual institution/view cases checked again with the two report
IDs active. Asset: 2,185 accepted, 12 unchanged typed guards; 1,433 exact prior
net hashes, 60 newly accepted, 692 previously accepted changed (332 only
context/metadata, 360 have affected row changes). Across those 692 all owner
nominal **and lower/upper sums** exactly unchanged. Of 1,417 changed prior
economic rows, 547 known band/removal changes including 337 removed rows
that included a now excluded group report, and zero newly added rows.
Other changes are independently proved same known/steps with open total,
or removal of group-report source steps with their preserved separately
proved facts. No unrelated row changed under the probe's provenance check;
no invalid band, no owner min above one, no source path ID invented,
no excluded aggregate ID in an economic step, all overlap rows have
original report context. All 2,187 prior supported influence net hashes
identical; 10 typed guards unchanged. No new unsupported scopes.
Remaining four original edge groups BWK, VÖB, SVB/Deka and SVB/Leasing
are expressly not resolved by this packet.

Full project check: 642/642 passed, no skips/failures; typecheck,
format and build passed. Exact previous named JSON repeated after trustee fix.
Compact results `190-vkb-assets-results.json`; raw local
`../atlas-vkb-assets-census` batch proof includes per-case rows, previous
known values, source steps, exact hash and reason of each unsupported scope.
