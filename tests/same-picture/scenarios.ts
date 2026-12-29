// What both states of the map play. Each scenario tells its steps one by one,
// so that the next can depend on what the map showed before.
import type { Point } from "../../src/point.ts";
import type { Part, Setting, Stage, Step, View } from "./stage.ts";

type Steps = Generator<Step, void>;
/** Zooms in around a point, back and forth as one does, or out of it. */
function* zoom(on: Point, factors: number[]): Steps {
  for (const factor of factors)
    yield [`Zoom mal ${factor}`, (p) => p.move(factor, on)];
}
const times = (n: number, factor: number) => Array<number>(n).fill(factor);
/** Slides the picture by so many pixels. */
const drag = (on: Point, x: number, y: number): Step => [
  `Ziehen um ${x}, ${y}`,
  (p) => p.move(1, on, { x: on.x + x, y: on.y + y }),
];
const home = (stage: Stage): Step => [
  "ganzer Himmel",
  () => stage.show(stage.sky(), "home"),
];

/**
 * One of the few whose way has a name that finds no place at the upper edge and
 * then all but touches the room of the next. If the data changes, it may not
 * any more: another has to be looked for.
 */
const tight = "landkreis-mittelsachsen";
/**
 * It has so many neighbors that two names side by side settle how close one has
 * to come for all of them, and with that how close one gets.
 */
const crowded = "svwl";

/**
 * An institution of the whole sky, and a point so far beside it that is still
 * closer to it than to any other.
 */
function lonely({ stars, picture, setting }: Stage, far: number) {
  const { width, height } = setting;
  for (const { x, y } of stars) {
    const hit = picture.hit({ x, y });
    if (!hit || !("institution" in hit)) continue;
    const others = stars.filter((star) => star.x !== x || star.y !== y);
    for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 8) {
      const on = { x: x + far * Math.cos(angle), y: y + far * Math.sin(angle) };
      if (on.x < 0 || on.y < 0 || on.x > width || on.y > height) continue;
      if (others.every((o) => Math.hypot(o.x - on.x, o.y - on.y) > far + 1))
        return { id: hit.institution, on };
    }
  }
}

const scenarios = {
  /** 1: Opens the sky and comes closer at several places, also turning back. */
  *Himmel(stage: Stage, { every, from }: Part): Steps {
    yield home(stage);
    const { width, height } = stage.setting;
    const hubs = stage.scene.institutions;
    for (let i = from; i < 24; i += every) {
      yield home(stage);
      const spot = {
        x: width * ((0.1 + i * 0.618) % 1),
        y: height * ((0.3 + i * 0.382) % 1),
      };
      const { x, y } = i % 2 ? spot : (hubs[(i * 7) % hubs.length] ?? spot);
      const on = { x, y };
      yield* zoom(on, [1.12, 1.3, 1.3, 0.8, 0.8, 1.5, 1.5, 1.5, 0.7, 1.5]);
      yield drag(on, 50, -30);
      yield* zoom(on, [1.5, 1.5, 0.6, 1.8, 1.8, 1.8, 1.8]);
      yield drag(on, -120, 80);
      yield* zoom(stage.middle, [0.5, 0.5, 1.2, 0.5, 0.5, 0.4]);
      // Beyond the edge of the sky, from where zooming out leads back.
      yield* zoom(on, [1.6]);
      yield drag(on, i % 2 ? 900 : -900, i % 3 ? 600 : -600);
      yield* zoom(on, [0.9, 0.9, 1.2, 0.8]);
    }
  },
  /** 2: Opens nets, one after the other, and looks around there. */
  *Auswahl(stage: Stage, part: Part, view: View): Steps {
    const { middle, picture } = stage;
    let previous: string | undefined;
    const ids = stage.some(part);
    if (view === "direct" && !part.from) ids.unshift(crowded);
    for (const id of ids) {
      const net = stage.net(id, view);
      if (!net) continue;
      const shown = view === "direct" ? { ...net, previous } : net;
      previous = id;
      yield [`${stage.who({ id })} öffnen`, () => stage.show(shown, "home")];
      yield* zoom(middle, [1.4]);
      yield drag(middle, 90, 60);
      yield* zoom(middle, [1.5, 1.5]);
      yield drag(middle, 220, -140);
      yield ["von selbst heran", () => picture.zoomBy(1.25)];
      // As close as one gets.
      if (id === crowded) yield* zoom(middle, [4]);
      yield ["loslassen", () => stage.show(stage.sky(), "here")];
    }
  },
  /** 3: Opens ways, also with a filter, and comes back with "Zurück". */
  *Wege(stage: Stage, part: Part, view: View): Steps {
    const { middle, picture } = stage;
    const ids = stage.some(part);
    if (!part.from) {
      if (view === "assets" && !stage.way(tight, view))
        throw Error(`${tight} hat keinen Weg mehr. Siehe \`tight\`.`);
      ids.unshift(tight);
    }
    for (const [i, id] of ids.entries()) {
      const way = stage.way(id, view);
      if (!way) continue;
      const at = `Weg bei ${stage.who({ id })}`;
      yield [`${at}: Netz`, () => stage.show(stage.net(id, view)!, "home")];
      yield [at, () => stage.show(way, "home")];
      yield drag(middle, 0, -45);
      yield* zoom({ x: middle.x * 0.8, y: middle.y * 0.9 }, [1.25, 1.4]);
      yield drag(middle, -40, 50);
      const place = picture.place();
      const other = ids[(i + 1) % ids.length];
      yield [
        "anderes Netz",
        () => stage.show(stage.net(other, "direct")!, "home"),
      ];
      yield [`${at}: Zurück`, () => stage.show(stage.way(id, view)!, place)];
      // The first kind of line that the way rests on is taken from it.
      const hidden = [way.way!.lines[0].kind];
      const rest = stage.way(id, view, hidden) ?? stage.net(id, view, hidden);
      yield [
        `${at}: ohne ${hidden}`,
        () => stage.show(rest ?? stage.sky(hidden), "here"),
      ];
      yield* zoom(middle, times(3, 1.6));
    }
  },
  /** 4: Zooms out of a net or way, finds it again, or goes elsewhere. */
  *Verlassen(stage: Stage, part: Part, view: View): Steps {
    const { middle } = stage;
    for (const id of stage.some(part)) {
      const chosen = stage.way(id, view) ?? stage.net(id, view);
      if (!chosen) continue;
      const open: Step = [
        `${stage.who({ id })} öffnen`,
        () => stage.show(chosen, "home"),
      ];
      const out = function* () {
        for (let i = 0; i < 20 && stage.focus; i++)
          yield* zoom(middle, [i % 4 === 3 ? 1.06 : 0.72]);
      };
      yield open;
      yield* out();
      // Where it now stands in the sky, and well beside that.
      const star = stage.scene.institutions.find((n) => n.id === id);
      const { x, y } = star ?? middle;
      yield* zoom({ x, y }, times(9, 1.3));
      yield open;
      yield* out();
      yield* zoom({ x: x + 70, y: y - 60 }, times(7, 1.4));
      yield open;
      // Stopped on the way out.
      const [name, act] = home(stage);
      yield [name + ", unterwegs", act, 4];
      yield* zoom(middle, [1.2, 1.2, 0.9]);
      yield open;
      yield* zoom({ x, y }, [0.6, 0.6, 1.3, 1.3, 1.3]);
      yield home(stage);
    }
    // Aimed at from the whole sky, it stays the one meant however far the zoom
    // carries it away from the finger.
    const found = view === "direct" && !part.from && lonely(stage, 55);
    if (!found) return;
    const { id, on } = found;
    yield [
      `${stage.who({ id })} öffnen`,
      () => stage.show(stage.net(id, view)!, "home"),
    ];
    yield* zoom(middle, times(6, 0.5));
    yield* zoom(on, times(4, 1.25));
  },
  /** 5: Turns the device, covers more or less, and lets the font come late. */
  *Bildschirm(stage: Stage, part: Part): Steps {
    const { width, height } = stage.setting;
    const { middle } = stage;
    const size = (
      name: string,
      ...how: Parameters<Stage["picture"]["resize"]>
    ): Step => [name, (p) => p.resize(...how)];
    const all = function* (): Steps {
      yield size("Kopf niedriger", width, height + 44, 1, 0, 60);
      yield size("Kopf wieder höher", width, height, 1, 0, 104);
      yield size("Fußzeile höher", width, height, 1, 96);
      yield size("Fußzeile weg", width, height, 1, 0);
      yield size("gedreht", height, width, 2);
      yield* zoom({ x: height / 2, y: width / 2 }, [1.3]);
      yield size("zurückgedreht", width, height, 1);
      // Both are wide, but only on one of them all is smaller, as on a phone.
      yield size("Fenster breit", 800, 420, 1);
      yield size("Fenster schmal", 740, 420, 1);
      yield size("Fenster wie zuvor", width, height, 1);
      yield ["Schrift fehlt", () => stage.font(false)];
      yield* zoom(middle, [1.2]);
      yield ["Schrift da", () => stage.font(true)];
    };
    yield home(stage);
    yield* all();
    yield* zoom(middle, times(4, 1.5));
    yield* all();
    // In turn while the net or way is open, and once it is left.
    let left = true;
    for (const id of stage.some(part)) {
      for (const shown of [
        stage.net(id, "direct"),
        stage.way(id, "influence") ?? stage.way(id, "assets"),
      ]) {
        if (!shown) continue;
        const open: Step = [
          `${stage.who({ id })} öffnen`,
          () => stage.show(shown, "home"),
        ];
        yield open;
        if (left) yield* zoom(middle, [0.5, 0.5, 0.5]);
        yield* all();
        left = !left;
      }
      left = !left;
    }
  },
  /** 6: All of it with things gliding, stopped and turned on the way. */
  *Bewegung(stage: Stage, part: Part, view: View): Steps {
    const { middle } = stage;
    const { pace = 16 } = stage.setting;
    /** So many pictures pass in this time. */
    const after = (time: number) => Math.max(1, Math.round(time / pace));
    for (const id of stage.some(part)) {
      const chosen = stage.way(id, view) ?? stage.net(id, view);
      if (!chosen) continue;
      const name = stage.who({ id });
      yield home(stage);
      const { x, y } = stage.scene.institutions[0];
      const by = (factor: number, time?: number): Step => [
        `Rad mal ${factor}`,
        (p) => p.zoomBy(factor, { x, y }),
        time && after(time),
      ];
      yield by(1.5, 60);
      yield by(1.5, 60);
      yield by(2, 200);
      yield by(0.7, 60);
      yield by(2);
      yield [`${name} öffnen`, () => stage.show(chosen, "home"), after(300)];
      yield ["festhalten", (p) => p.hold(true), after(60)];
      yield drag(middle, 30, 20);
      yield ["loslassen", (p) => p.hold(false)];
      yield* zoom(middle, times(4, 0.7));
      yield [`${name} erneut`, () => stage.show(chosen, "home")];
      const [out, act] = home(stage);
      yield [out + ", unterwegs", act, after(400)];
      yield [
        "auf dem Weg etwas höher",
        (p) => p.resize(stage.setting.width, stage.setting.height + 6, 1),
        after(100),
      ];
      yield* zoom(middle, [1.1]);
      const { width, height } = stage.setting;
      yield ["zurück", (p) => p.resize(width, height, 1)];
      yield [`${name} noch einmal`, () => stage.show(chosen, "home")];
      yield drag(middle, 40, -30);
      const place = stage.picture.place();
      yield ["ganzer Himmel dazwischen", home(stage)[1]];
      yield ["Zurück, unterwegs", () => stage.show(chosen, place), after(200)];
      yield ["gedreht", (p) => p.resize(height, width, 1), after(200)];
      yield ["zurückgedreht", (p) => p.resize(width, height, 1)];
    }
  },
};

/** One scenario on one map, short enough to be played beside others. */
export type Unit = {
  scenario: keyof typeof scenarios;
  setting: Setting;
  part: Part;
  view: View;
};
export const play = (stage: Stage, { scenario, part, view }: Unit) =>
  scenarios[scenario](stage, part, view);

const phone = { width: 393, height: 566 };
const laptop = { width: 1264, height: 418 };

/** All that is compared, or enough of it for a look in between. */
export function units(all: boolean, count: number): Unit[] {
  const found: Unit[] = [];
  const views: View[] = ["direct", "influence", "assets"];
  const calculated = views.slice(1);
  const add = (
    scenario: Unit["scenario"],
    views: View[],
    /** Every so many-th institution, dealt out to so many units. */
    [every, parts]: [number, number],
    more: Partial<Setting> = {},
  ) => {
    for (const [i, size] of [phone, laptop].entries())
      for (const view of views) {
        // In between, one of the calculated views each is enough.
        if (!all && views.length > 1 && view === calculated[1 - i]) continue;
        for (let part = 0; part < parts; part++)
          found.push({
            scenario,
            setting: { ...size, count, ...more },
            part: { every: every * parts, from: every * part },
            view,
          });
      }
  };
  // The longest first, so that none is left alone at the end.
  add("Bildschirm", ["direct"], all ? [120, 2] : [count, 1]);
  add("Himmel", ["direct"], all ? [1, 4] : [9, 1]);
  add("Auswahl", views, all ? [12, 4] : [200, 1]);
  add("Wege", calculated, all ? [12, 4] : [280, 1]);
  add("Verlassen", views, all ? [60, 2] : [400, 1]);
  const more = { count: 2000 };
  for (const pace of [16, 90, 400]) {
    // The made-up institutions have no calculated nets.
    if (all) add("Bewegung", ["direct"], [400, 1], { ...more, pace });
    add("Bewegung", all ? views : ["influence"], [all ? 200 : count, 1], {
      pace,
    });
  }
  add("Himmel", ["direct"], all ? [4, 1] : [24, 1], more);
  if (all) {
    add("Auswahl", ["direct"], [100, 1], more);
    add("Verlassen", ["direct"], [400, 1], more);
  }
  return found;
}
