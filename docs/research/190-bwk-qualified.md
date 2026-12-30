# #190: sole named BWK direct qualification (local preparation)

Base 6756bb399ed53b8b1e062b8a90f474616a562b46, independently reviewed
indirect/trust report correction. This packet is one solver-only source
qualification. No graph/profile/source file change, no wider qualification,
no production activation, no UI work.

## Primary source/cutoff and immutable input

- [BWK own company history](https://www.bwk.de/unternehmen/historie),
  section Seit Gründung / Stabile Gesellschafterstruktur: separately listed
  direct shareholders LBBW 40%, W&W 35%, Hertie 15%, L-Bank 10%, together
  100%. [Issuer shareholder page](https://www.bwk.de/unternehmen/gesellschafter)
  distinguishes L-Bank and LBBW as individual shareholders.
- [L-Bank Geschäftsbericht 2025, PDF p. 219](https://www.l-bank.info/binaries/content/documents/lbank/lbank-info-de/ueber-die-l-bank/publikationen/geschaeftsberichte/2025/geschaeftsbericht-2025/geschaeftsbericht-2025/hippocms%3Adownloadversions/hippocms%3Afile#page=219),
  § 285 Nr. 11 HGB / § 340a HGB, row 4 BWK 10.00 without aggregation
  qualification, row 11 Landesbeteiligungen BW 12.14 separately. LBBW
  2025 HGB report additionally records 40.00 (ledger source lbbw-hgb2025,
  S. 46 Nr. 90, confirmed direct by absence of indirect footnotes).
- Original ledger relation lbank-bwk is 1000bp, precision 1, no exact cents,
  original quote evidence lbbw-lbank-bericht2025 S. 219 · Nr. 4, with
  originally unresolved combined ungeklärt, no evidence of combined extent.
  The source-backed direct classification is contingent on this exact
  original relation, amount, evidence, status, and distinct LBBW 40% row.
  No changes to the immutable relationship/profile/graph, no additions of
  W&W or Hertie rows and no statement that the atlas ownership graph is
  complete. The subsequent durable data correction is separate.

## Existing solver and validation

Explicit directQualifications ["lbank-bwk"] in the staged endpoint mode
alone selects the reviewed primary corroboration. Duplicate, different ID,
changed original quote/evidence/status, conflict, unresolved group, cycle
or trust endpoint reject. Ordinary capital and influence calculations use the
same original row and band, resolving only its classification as distinct
direct (combined null in calculation). Existing solver's recursive comparison
calculations carry the identical validated proof map entries, not a second
solver or a source overlay. Original quote evidence, original unresolved
classification and fresh primary anchors travel in DirectQualification on
actual path steps, including economic/influence views. No change to amount,
precision, underlying direct graph, or ordinary capital-majority rule.
When selector absent, no proof or changed classification is present.

Public synthetic RED 0/3 → GREEN 3/3: previously suppressed distinct 2% path now
proved separately; unrelated unknown direct path remains open; 10%
influence distinct from economic path sum, no majority invented. Reject
wrong quote amount, source evidence, ID, duplicate and absent opt-in.
Original relationship and profile and graph equal the old loadAtlas result.

## Real stock exact path proof

Stock ec99cf9f9a9f80bc35bf6a6f8681275d14517560, graph 2197 institutions,
3350 relationships, SHA256
0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe.

L-Bank → BWK 10% original rounded range [1999/20000, 2001/20000].
Distinct proved path lbank-landesbeteiligungen-bw →
landesbeteiligungen-bw-lbbw → lbbw-bwk:
1214/10000 × 54160000000/348391286765 × 2/5 =
526001920/69678257353 (0.7549010839%), min 13142988921/1741956433825,
max 13157108433/1741956433825.

| source → BWK full economic calculation |                  known old |                  known new | total      |
| -------------------------------------- | -------------------------: | -------------------------: | ---------- |
| BW                                     | 696620627473/3483912867650 | 722920723473/3483912867650 | open       |
| L-Bank                                 |                       1/10 |   74938276553/696782573530 | calculated |
| LBBW                                   |                        2/5 |                        2/5 | calculated |
| Landesbeteiligungen BW                 |     4332800000/69678257353 |     4332800000/69678257353 | calculated |

BW full known ≈20.7502526882% (range
722688881004029/3483912867650000 to 723152568649971/3483912867650000),
proof: bw-lbbw → lbbw-bwk known 174114670354/1741956433825,
bw-lbank → lbank-bwk known 1/10,
bw-lbank → lbank-landesbeteiligungen-bw → landesbeteiligungen-bw-lbbw
→ lbbw-bwk known 526001920/69678257353. Fourth independent source route
bw-landesbeteiligungen-bw → landesbeteiligungen-bw-lbbw → lbbw-bwk remains
unproved/open. All four path records counted/none contained. No inferred
87.86% for BW's direct part in Landesbeteiligungen BW at cutoff.

L-Bank full known 10.7549010839% and calculated total, range
149801227585447/1393565147060000 to 149951879709753/1393565147060000.

**Directional endpoint distinction:** BW shown as upstream end of the BWK
economic owner net known 696620627473/3483912867650 ≈19.9953516043% open;
its independently held path through Landesbeteiligungen BW is intentionally
retained at that partially researched ordinary hard endpoint, whose own
6.2182955840% is shown separately. The downstream BW view/full path does
include 0.7549010839% proved over L-Bank as one of that endpoint's holdings.
Do not add BW's downstream number to its upstream number or add the
endpoint's full 6.2182955840% to BW's already-included indirect part.
Upstream known economic owner sum 1177087093117/3483912867650 ≈33.7863528117%,
not complete, also respecting the previous nondivisible LBBW attribution.

Influence: ordinary proven BW→L-Bank100%; BW→BWK 10% known [1999/20000,
2001/20000] open, same both directions, L-Bank→BWK 10% own calculated,
LBBW 40% unchanged. Known BWK influence 50%, not complete; no actual new
controlling majority or voting allocation inferred. Source evidence steps
carry direct qualification of the original 10%, no combined overlap or
unallocated report treated as direct.

Actual affected probe: all four remaining typed guards accepted; prior
asset BW/L-Bank economic holdings changed as above, all unaffected
LBBW/Landesbeteiligungen/VKB/SVB checks exact. Reproducible
190-bwk-qualified-probe.mjs affected and whole-stock
assets/influence/off-assets/off-influence batches under the exact local
previous proof. No source data edit or overlay.

## Whole-stock follow-through

All 4,394 active actual views accepted: assets 2,194 exact prior net hashes,
two prior supported holding results changed (BW and L-Bank only, both keep
exact previous upstream nominal/lower/upper owner sums) and one newly
accepted (BWK); influence 2,194 exact prior hashes and three newly accepted
(BW/L-Bank/BWK). No newly unsupported or unexplained prior change, no invalid
band or unproved step, no previous report economic projection or unallocated
numeric vote, no direct qualification of another ID. Actual BW influence
up/down known/total/source IDs/qualification exact; economic hard-end
distinction documented above. All 4,394 flag-off cases verified against
previous proof: 2,196/2,194 exact supported hashes and 1/3 exact
prior guard reasons. Prior named/default full proof JSON equal.

Full project check 649/649 passed, no skips/failures; typecheck, format,
build pass. Compact proof 190-bwk-qualified-results.json; 33 local raw
batch/affected files in adjacent atlas-bwk-qualified-census. This is
preparation, not activation. Source records, direct profiles and graph
stay immutable for separate source-data review.
