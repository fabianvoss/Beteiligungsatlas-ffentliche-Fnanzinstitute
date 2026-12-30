# #192: bounded same-zoom way-near recovery

**Status: two actual Desktop route proofs passed; one original 43-route focus now passes. Full canonical gate remains open.**

The original Desktop assets Way Teil 1 aggregate timed out at its unchanged 30s limit (run 52740556544 / job 163232439183). The subsequent exact contiguous-focus pilot (run 52744048409 / job 163244194359, source 535716cb67187562ba8506fd53107a38c92a1ce0) executed 376/376 identities, 24/25 focus tests passed; the remaining Germersheim focus executed 43 routes with a single real red:

> Landkreis Germersheim, assets, Landkreis Germersheim → URV: nah: BSÖ Beteiligungsgesellschaft ohne Namen

A separate native route had the equivalent near-only missing name for Sparkassen-Versicherung Sachsen Allgemeine on Zweckverband Sparkasse Vorderpfalz → S-Markt & Mehrwert. These are intermediate route members, not selected or target institutions. They are not waived by identity or by device.

## Native proof and bounded correction

Exact diagnostic source 692a49df8145c89c4e3bccaf5ecf191e5e056f6c, run 52772425108 / job 163340329366: two Desktop tests passed (16.2s). Both disabled-proof baselines reproduced the original sole missing-name flaw. With proof enabled, both real frames had all eight ordinary measured name positions blocked. A real same-zoom pan to the member rendered the full name; the actual and reference hit oracles agreed at the name area center and its rounded pixel, and all incident route line targets were visible and exactly hittable at both coordinates, including the original value figures. Reopening the exact path and repeating the original zoom steps restored the snapshot. No other flaws were suppressed.

| Focus → target                   | Missing intermediate                       | Route edges |          Same zoom | Actual incident values    |
| -------------------------------- | ------------------------------------------ | ----------: | -----------------: | ------------------------- |
| Germersheim → URV                | BSÖ Beteiligungsgesellschaft               |          20 | 1.0531481481481484 | 55,00 %, 49,00 %, 45,00 % |
| Vorderpfalz → S-Markt & Mehrwert | Sparkassen-Versicherung Sachsen Allgemeine |          22 | 1.0202892857142862 | 100,00 %, 0,50 %          |

Integrated test harness 3c10bbaa786eddfaba4a8a489e998cf7d8a00c45, tests/all-nets.tsx blob 4a0c68e57a00e0eae9926943057decec8d17631c: the exact verified logic, a null-safe failure-path assignment, and repository formatting. Original canonical all-nets.spec.ts, old opening / route / near checks, selected and target name requirement, original timeout, mobile and stress behavior, and scoped prior Straubing/Kulmbach guards stay intact. The proof requires the immutable real graph digest, no grown count, a clean opening and sole near-name flaw(s), a real active exact-length route and original eight blockers, full name and every incident line's actual/raw+rounded reference hits, and a clean same-zoom frame and exact restoration. Otherwise the original flaw(s) remain. Only tests/all-nets.tsx changed; no production, model, data, or workflow change is integrated.

## Exact original Germersheim focus recheck

Isolated diagnostic c7e3ec3c6e714f6e2def274d7f83121ff17becfa, run 52773678005 / job 163344611481: exact integrated harness plus the prior immutable stock ec99cf9f9a9f80bc35bf6a6f8681275d14517560, graph 2,197 institutions / 3,350 relationships, SHA-256 0ed81b3bf28a76ea91e4e56d5d77fbcd0e90f5925dc399f88d521556ca93cbbe (BigInt with trailing n); candidate production unchanged from db90efb5562eab028196e4a85b3ae98a609ada38. All integrity checks, strict TypeScript typecheck, Prettier, build and the bounded native test passed.

- Original focus slot 14/25, original ordered manifest of 43 route identities SHA-256 3970d26e0e3edbcf6aeaf9d73d4737206b992dc08cadd15613192466bbd9bbf9, identical to the earlier pilot.
- All 43 routes checked, found [], one BSÖ proof, restored true; no bypass of other checks.
- Focus work 20,069ms, test 21.7s, run 23.5s, unchanged 30s test timeout.

This changes the bounded focus verdict from red to green, not the original aggregate timeout or the remaining actual canonical/device failures. Do not count the same route proofs/focus again as new global canonical passes, generalize this proof to other graphs, change the route count/budget, or merge the diagnostic workflow/spec. No main publication.
