// The same production Picture/Painter as the existing native path tests.
// Keep the full raw opening/near/reopening observations, even on a passing row.
import {
  compactOpening,
  geometryOf,
  openingWay,
  visitWay,
} from "./way-observation.ts";

import { completeMapName } from "./selected-name.ts";

type Current = Parameters<typeof visitWay>[0];
type Move = Parameters<typeof visitWay>[1];
type Geometry = ReturnType<typeof geometryOf>;
type Opening = ReturnType<typeof openingWay>;
type Snapshot = {
  geometry: Geometry;
  camera: ReturnType<Current>["frame"]["camera"];
  compact: boolean;
  opening: Opening;
};
type Identity = {
  focus: string;
  destination: string | undefined;
  members: readonly string[];
  lines: readonly string[];
};
type Near = Awaited<ReturnType<typeof visitWay>>;
const exact = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

function snapshot(current: Current): Snapshot {
  const { frame, picture, scene, paint } = current();
  return {
    geometry: structuredClone(geometryOf(frame)),
    camera: { ...frame.camera },
    compact: compactOpening(frame),
    opening: structuredClone(openingWay(picture, scene, paint)),
  };
}

/** No difference in a same-screen reopening is silently accepted. */
export function namedAuditErrors(
  expected: Identity,
  before: Snapshot,
  near: Near | undefined,
  reopened: Snapshot | undefined,
) {
  const { opening, geometry } = before;
  const errors = [...opening.errors];
  if (
    geometry.focus !== expected.focus ||
    geometry.destination !== expected.destination ||
    !exact(geometry.lineIds, expected.lines) ||
    !exact(
      opening.expected.lines.map((l) => l.id),
      expected.lines,
    ) ||
    !exact(
      opening.expected.members.map((m) => m.id).sort(),
      [...expected.members].sort(),
    )
  )
    errors.push("named route identity");
  if (!near) errors.push("named near observation absent");
  else {
    if (!exact(near.geometry, geometry))
      errors.push("named route rearranged near");
    errors.push(
      ...near.pendingMembers.map((id) => "named near station:" + id),
      ...near.pendingLines.map((id) => "named near line:" + id),
    );
  }
  if (!reopened) errors.push("named reopen observation absent");
  else {
    if (
      !exact(reopened.geometry, geometry) ||
      reopened.compact !== before.compact
    )
      errors.push("named reopening geometry");
    if (!exact(reopened.camera, before.camera))
      errors.push("named reopening camera");
    if (!exact(reopened.opening.observation, opening.observation))
      errors.push("named reopening picture");
    errors.push(...reopened.opening.errors.map((e) => "named reopen:" + e));
  }
  return errors;
}

export async function auditNamedWay(
  current: Current,
  move: Move,
  reopen: () => void,
  expected: Identity,
  requiredNearMembers: readonly string[] = [],
) {
  const before = snapshot(current);
  let near: Near | undefined, reopened: Snapshot | undefined;
  const exceptional: string[] = [];
  const motions: {
    factor: number;
    camera: Snapshot["camera"];
    changed?: Geometry;
  }[] = [];
  try {
    near = structuredClone(
      await visitWay(
        current,
        async (factor, from, to) => {
          await move(factor, from, to);
          const { frame } = current();
          const actual = geometryOf(frame);
          const changed = !exact(actual, before.geometry) ? actual : undefined;
          motions.push({
            factor,
            camera: { ...frame.camera },
            ...(changed ? { changed } : {}),
          });
          if (changed)
            exceptional.push(
              "named route rearranged during gesture:" + motions.length,
            );
        },
        requiredNearMembers,
      ),
    );
  } catch (error) {
    exceptional.push("named near error:" + String(error));
  }
  try {
    reopen();
    reopened = snapshot(current);
  } catch (error) {
    exceptional.push("named reopen error:" + String(error));
  }
  return {
    before,
    near,
    reopened,
    motions,
    errors: [
      ...namedAuditErrors(expected, before, near, reopened),
      ...exceptional,
    ],
  };
}

/** A missing legacy Scene control is not a missing painted relationship when
 * the actual opening stroke is consumed by its endpoints and its quote fits
 * none of the nine actual slots. The strict audit must prove all identities
 * and individual near details first (#159). */
export function deferredEndpointControl(
  audit: Awaited<ReturnType<typeof auditNamedWay>>,
  id: string,
  endpoints: readonly [string, string],
) {
  if (audit.errors.length || !audit.near || !audit.reopened) return false;
  const { opening } = audit.before;
  const expected = opening.expected.lines.find((l) => l.id === id);
  const line = opening.observation.lines.find((l) => l.id === id);
  const slots = opening.shortages.find((s) => s.id === id)?.slots;
  const endpoint = (blocker: string) =>
    endpoints.some((id) => blocker === "station:" + id);
  return (
    !!expected?.quote &&
    !!line?.painted &&
    !line.hit &&
    !!line.hitBlockers?.length &&
    line.hitBlockers.every(endpoint) &&
    slots?.length === 9 &&
    new Set(slots.map((s) => s.t)).size === 9 &&
    slots.every((s) => s.by.some(endpoint)) &&
    audit.near.observations.some(
      (p) =>
        p.pose !== "opening" &&
        p.lines.some(
          (l) =>
            l.id === id && l.painted && l.hit && l.quote === expected.quote,
        ),
    )
  );
}

/** The raw frame must identify a real omitted detail and all its measured
 * slots must be occupied. Audit errors, wrong identity, missing near detail
 * or changed reopening all prevent qualification. */
export function deferredWayMember(
  audit: Awaited<ReturnType<typeof auditNamedWay>>,
  id: string,
  kind: "symbol" | "name",
  slots: readonly { side: number; by: readonly string[] }[],
) {
  if (audit.errors.length || !audit.near || !audit.reopened) return false;
  const expected = audit.before.opening.expected.members.find(
    (m) => m.id === id,
  );
  const first = audit.before.opening.observation.members.find(
    (m) => m.id === id,
  );
  const sides = new Set(slots.map((s) => s.side));
  if (
    kind === "symbol"
      ? slots.length !== 1 || !sides.has(-1) || first?.symbol
      : sides.size < 8 || slots.length !== sides.size
  )
    return false;
  if (!slots.every((s) => s.by.length)) return false;
  return (
    !!expected &&
    !!first?.painted &&
    first.hit &&
    audit.near.observations.some(
      (p) =>
        p.pose !== "opening" &&
        p.members.some(
          (m) =>
            m.id === id &&
            m.painted &&
            m.hit &&
            m.symbol &&
            !!m.name &&
            completeMapName(m.name, expected.name),
        ),
    )
  );
}
