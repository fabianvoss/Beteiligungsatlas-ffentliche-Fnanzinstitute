import { test } from "node:test";
import assert from "node:assert/strict";
import { Nets } from "../src/selection.ts";
import { Journey, standing, type Terrain } from "../src/camera.ts";
import { Skies, type Screen } from "../src/open-sky.ts";
import { recordedLines } from "../src/surroundings.ts";
import { graph } from "./graphs.ts";
import { letters } from "./letters.ts";

function mapOf(count: number, screen: Screen) {
  const members = Array.from(
    { length: count },
    (_, n) => "Kommune mit einem langen Namen " + n,
  );
  const focus = "Verband";
  const stock = graph(
    [focus, ...members],
    members.map((id) => [id, focus]),
  );
  const { measure } = letters(stock);
  const sky = new Skies(stock, measure).for(screen);
  const own = recordedLines(stock);
  const net = new Nets(stock, measure).around(
    { id: focus, own, foot: screen.foot },
    own,
    sky,
    screen,
  );
  const t: Terrain = { sky, net, screen, calm: true, meant: () => undefined };
  return { net, members, own, t };
}
const screen = { width: 393, height: 545, foot: 28, narrow: true };
test("Dichtes Netz hat jeden einzelnen Nachbarn und eine erreichbare Öffnungsmitte", () => {
  const { net, members, own, t } = mapOf(300, screen);
  assert.ok(net.clouds);
  assert.equal(net.members.size, 300);
  assert.deepEqual(net.lines, own);
  assert.equal(net.net.size, 301);
  assert.ok(net.clouds.clouds.length > 0);
  const journey = new Journey();
  journey.open(t);
  const opened = standing(t, journey.view);
  for (const id of members) {
    const p = opened.stand(id);
    assert.ok(
      p.x >= 0 &&
        p.x <= screen.width &&
        p.y >= 0 &&
        p.y <= screen.height - screen.foot,
      id,
    );
  }
  assert.ok(!journey.away(t));
  const deepest = [...net.clouds.opens].sort(
    (a, b) => b[1].name - a[1].name,
  )[0];
  const target = opened.stand(deepest[0]);
  journey.zoom(t, deepest[1].name * 1.01, target);
  const final = standing(t, journey.view);
  assert.ok(final.z >= deepest[1].name, String(final.z));
  const held = final.stand(deepest[0]);
  assert.ok(Math.hypot(held.x - target.x, held.y - target.y) < 0.00001);
  journey.zoom(t, net.opens / journey.view.k, target);
  assert.ok(!journey.away(t));
  const returned = standing(t, journey.view);
  for (const id of members) {
    const a = opened.stand(id),
      b = returned.stand(id);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.00001, id);
  }
});
test("Kleines Netz bleibt ein gewöhnlicher Kreis", () => {
  const { net } = mapOf(3, screen);
  assert.equal(net.clouds, undefined);
});
