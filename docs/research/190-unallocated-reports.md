# #190: three reported allocations left open (local preparation)

Base e14630b9cec6042a2c3a74e20568c1241252423b. This packet resolves three
named reports only. It does not activate the default, change source data,
the direct legal graph, UI, or shared branches. BWK remains explicitly guarded.

## Primary evidence and exact distinctions

- bayernlb-voeb-immobilienanalyse:
  [BayernLB 2025 Konzernabschluss PDF p. 519](https://www.bayernlb.de/internet/media/de/ir/downloads_1/investor_relations_3/finanzberichte/2025_21/konzernabschluss_2025.pdf#page=519),
  Anteilsbesitz, “indirekt 20,0” for GbR VÖB-ImmobilienAnalyse. The immediate
  holder and direct voting entitlement are not listed. Separate report type
  reported-indirect.
- svb-deka-erwerbsgesellschaft, svb-deutsche-leasing-kg:
  [SVB 2025 Jahresabschluss PDF p. 91 Anlage 5](https://www.lobbyregister.bundestag.de/media/dc/1e/868821/Jahresabschluss-2025-SVB.pdf#page=91),
  table headed “Treuhänderisch gehaltene Beteiligungen”, Deka Erwerbsgesellschaft
  16.80, Deutsche Sparkassen Leasing 12.56, 31.12.2025. Beneficiary, own economic
  portion and voting allocation not separately established. Ledger notes explicitly
  forbid multiplication to SVB members or adding individual underparticipations.
  Separate report type reported-trust, with beneficiary open. This does not
  add a new Treuhand relation with invented principal.
- Method: usual capital majority may proxy control only absent contrary
  evidence. These three source labels are concrete contrary evidence to treating
  a reported total as a direct capital/voting row; no newly inferred controlling
  majority, downstream amount, or member share.

| Report ID                       |  nominal |        min |        max |
| ------------------------------- | -------: | ---------: | ---------: |
| bayernlb-voeb-immobilienanalyse |      1/5 |   399/2000 |   401/2000 |
| svb-deka-erwerbsgesellschaft    |   21/125 | 3359/20000 | 3361/20000 |
| svb-deutsche-leasing-kg         | 157/1250 | 2511/20000 | 2513/20000 |

No amounts were added or precision altered. Source registry already contains
the exact report, source ID, location and classification. Explicit new
unallocatedReports selector requires those exact quote and combined-evidence
links, attributed row, source classification proof, ordinary capital target,
and excludes unresolved circular/group/trust-end situations. Invalid approvals
throw. Kept apart from the prior VKB group-capital control proxy and prior
LBBW legal statutory voting attribution.

## Existing solver and public proof

- Economic: the existing named-report exclusion and Verband partition apply
  before the owner calculation. Original report appears in typed
  reportedAggregates, economicOwn/directEconomic open; it never becomes a
  direct or projected economic stake. Any independently proved ordinary path
  stays at its own exact amount; overlap stays open with source report IDs.
- Influence: the existing Control algorithm uses an approved unallocated
  report only as an open possible route (unsettled share, explicit
  WayStep.unallocatedReport). No counted numeric vote, no direct voting owner
  row, no majority proof. Existing known control and independently proved
  direct votes are preserved. The direct original context is shown separately
  in reportedAggregates in both directions. Unknown allocation is not
  a zero share; its quoted amount is visible but non-additive.
- tests/association-unallocated-reports.test.ts: adversarial reported 60%
  indirect and held-in-trust cases cannot establish majority or beneficiary.
  Both views retain separately proved 20% and open additional routes. Reject
  wrong classification/source, duplicate approval and no endpoint opt-in.
  RED 0/3 → GREEN 3/3.

## Immutable stock proofs

Source checkout ec99cf9f9a9f80bc35bf6a6f8681275d14517560, 2197
institutions, 3350 relationships, graph SHA256
0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe.

Actual formerly guarded cases: 11 of 12 assets and 7 of 10 influence accept;
BWK asset and BW/L-Bank/BWK influence remain explicit guards.

- VÖB: economic nominal known owners together
  24294349050/69678257353 (not a complete ownership allocation).
  Influence known direct NORD/LB 20% counted to NI through existing control,
  and LBBW 25%, total 45%, with indirect BayernLB report 20% separate.
  No immediate Bayernlb voting row or propagation to its holders.
- Deka Erwerb: separately proved known 3.13% via SEG→BSK1818 holding→BSK1818,
  same nominal in both views, with SVB trust report 16.80% separate.
- Deutsche Leasing: separately proved known 3.86% via SEG/BSK1818, 0.03%
  via Chemnitz and 0.65% via Sachsen-Finanzgruppe/Dresden, nominal total
  227/5000 (4.54%) in both views. Trust report 12.56% separate.
- SIZ: SVB known economic 11983/200000 = 5% direct (svb-siz) +
  1983/10000 × 1 × 1/20 via svb-bayernlb-holding,
  bayernlb-holding-bayernlb, bayernlb-siz. Other proved
  route svb-dsgv-oek → dsgv-oek-dekabank → dekabank-siz
  has open last quote. Influence SVB exactly 5% known counted reason only
  direct SVB; both trust reports are at original Deka Erwerb/Deutsche Leasing,
  appear only as open marked possible route steps, never counted control or
  shares. Total open. Other independently proved holders remain.
- The concrete report proofs include all original source identification,
  exact bands and verified path IDs. The separate known economic owner
  sum cannot be added to reported unallocated percentages as if those were
  direct independent owners.

Reproduce with 190-unallocated-reports-probe.mjs affected and the local
immutable previous full stock census. The probe also accepts
assets start count, influence start count, off-assets start count,
off-influence start count. No source overlay or data edit.

## Whole-stock follow-through

All 4,394 actual institution/view cases recomputed with the three selectors:
assets 2,196 supported and one unchanged BWK typed guard (2,174 exact prior
net hashes, 11 newly accepted and 11 previously accepted changed, seven only
context/metadata; 16 affected rows); influence 2,194 supported and three unchanged
BWK typed guards (2,172 exact prior net hashes, seven newly accepted and 15
previously accepted changed, 14 only context/metadata; only apparent BayernLB
direct VÖB 20% row removed). All 26 prior changed nets retain exact owner
rows, nominal, lower and upper bands. No new unsupported, no invalid band or
source ID, no report projected in economic path, no reported unallocated
numeric influence step. No unrelated numeric/path change under paired proof.
Remaining BWK is expressly not part of this packet.

All 4,394 flag-off cases rechecked against previous VKB full proof: assets
2,185 exact supported and 12 exact prior guard reasons; influence 2,187 exact
supported and 10 exact prior guard reasons. Existing 3,279 default and all named
prior proof JSON unchanged. Full project check 645/645 passed, typecheck,
format and build passed. Compact proof 190-unallocated-reports-results.json,
raw 33 local batch files in adjacent atlas-unallocated-reports-census folder.

## Independent review correction

A fresh public-loadAtlas adversarial case found an asymmetry: a reported
indirect 60% at G→T, independently proved 20% through wholly held D, a
separate A→T direct 60%, and T→Q 100%. The former opt-in gave G→T known 20%,
total open when seen by T, but calculated 20% when seen by G because the
ordinary other-controller suppression in openWays also suppressed the
explicit unallocated report.

The narrow correction preserves the explicit report's open possible path
even if a separate controller has established control. The ordinary unknown
path rule is otherwise unchanged. Report still contributes no counted vote,
no control, and no new economic holding. Reproduced RED 3/4, after change
GREEN 4/4: G known20/open both directions, identical original source steps,
only D counted; A retains Q100% control in both directions and G has no Q
influence row. Whole-stock active/flag-off repetition and prior proof follow
the exact same immutable comparison.

Repeated active 4,394 and flag-off 4,394: all 32 batch JSON files byte-identical
to the parent proof. Prior named/default JSON identical again. Full project
check 646/646, no failures or skips; typecheck, formatting, build passed.
Correction proof: 190-unallocated-direction-results.json; independent
raw repetition in adjacent atlas-unallocated-direction-census folder.
