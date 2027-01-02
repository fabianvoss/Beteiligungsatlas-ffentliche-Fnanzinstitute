import { expect, test, type Page } from "@playwright/test";
import { hasTouch, net, settled, zoom } from "./controls.ts";
import type {} from "./holdings-native-entry.ts";
import { exactQuoteShortage } from "./holdings-quote-room.ts";

type Opening = ReturnType<Window["holdingsObserved"]>;
export async function proveQuoteRoom(
  page: Page,
  opening: Opening,
  line: Opening["lines"][number],
  raw: object,
) {
  const shortage = opening.room.find((r) => r.id === line.id);
  const initialLine = opening.evidence.lines.find((l) => l.id === line.id);
  const initialMember = opening.evidence.members.find(
    (m) => m.id === shortage?.member,
  );
  expect(initialLine?.painted && initialLine.hit && !initialLine.quote).toBe(
    true,
  );
  expect(initialMember?.painted && initialMember.hit).toBe(true);
  // Do not qualify any new missing quote unless all opening slots were
  // blocked by actually painted protected symbols or other visible details.
  expect(shortage).toBeDefined();
  const poses = [];
  let near = opening;
  for (let i = 0; i < 5; i++) {
    const current = near.lines.find((l) => l.id === line.id)!;
    const endpoint =
      current.source === shortage?.member ? current.from : current.to;
    const midpoint = {
      x: (current.from.x + current.to.x) / 2,
      y: (current.from.y + current.to.y) / 2,
    };
    // A midpoint pinch can push the member off a narrow screen. Keep the
    // endpoint itself under the gesture if this next step would clip it.
    const predicted = {
      x: midpoint.x + 1.25 * (endpoint.x - midpoint.x),
      y: midpoint.y + 1.25 * (endpoint.y - midpoint.y),
    };
    const nearEdge =
      predicted.x < 32 ||
      predicted.x > near.screen.width - 32 ||
      predicted.y < 32 ||
      predicted.y > near.screen.height - near.screen.foot - 32;
    const anchor = nearEdge ? endpoint : midpoint;
    const x = near.zone.x + Math.round(anchor.x),
      y = near.zone.y + Math.round(anchor.y);
    const room = Math.min(x, page.viewportSize()!.width - x) - 2;
    const spread = Math.min(100, room / 1.25);
    expect(
      await net(page).evaluate(
        (el, { x, y, spread }) =>
          [x - spread, x + spread, x - spread * 1.25, x + spread * 1.25].every(
            (px) => el.contains(document.elementFromPoint(px, y)),
          ),
        { x, y, spread },
      ),
      "Actual pinch contacts lie on the map",
    ).toBe(true);
    await zoom(page, "in", { x, y });
    await settled(page);
    const previous = near.camera.k;
    near = await page.evaluate((id) => window.holdingsObserved(id), line.id);
    expect(near.camera.k).toBeGreaterThan(previous);
    poses.push(near);
    const found = near.evidence.lines.find((l) => l.id === line.id);
    const member = near.evidence.members.find((m) => m.id === shortage?.member);
    if (
      found &&
      found.quote === line.label &&
      found.hit &&
      member?.name &&
      member.symbol &&
      member.hit
    )
      break;
  }
  const witness = near.evidence.lines.find((l) => l.id === line.id);
  const member = near.evidence.members.find((m) => m.id === shortage?.member);
  await test.info().attach("opening-quote-shortage", {
    body: JSON.stringify({
      raw,
      line,
      opening,
      shortage,
      poses,
    }),
    contentType: "application/json",
  });
  expect(
    exactQuoteShortage(
      { ...line, quote: line.label },
      shortage,
      witness,
      member,
    ),
  ).toBe(true);
  return near;
}

/** A crowded canvas can still offer an exact native target without a DOM button. */
export async function tapPaintedHolding(
  page: Page,
  opening: Opening,
  id: string,
) {
  const line = opening.evidence.lines.find((witness) => witness.id === id);
  expect(line?.painted).toBe(true);
  expect(line?.hit).toBe(true);
  expect(line?.at).toBeDefined();
  const { x, y } = line!.at!;
  const target = { x: opening.zone.x + x, y: opening.zone.y + y };
  if (await hasTouch(page)) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
}
