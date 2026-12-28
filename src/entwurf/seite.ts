// Entwurf zu #143, Wegwerfcode: Wie erkundet man die Karte ohne Auswahl, ohne
// dass beim Hineinzoomen etwas auseinanderspringt? Seite entwurf-erkunden.html,
// Fassung mit ?fassung=heute|a|b.
//
// „Heute“ und die Auswahl sind das Bild des Atlas (../picture.ts), unverändert.
// A und B sind feste Lagen (bild.ts).
import { listen } from "../gestures.ts";
import { atlas } from "../model.ts";
import { Picture } from "../picture.ts";
import type { Point } from "../point.ts";
import { loadSprites, type Sprites } from "../sprites.tsx";
import { recordedLines, touches } from "../surroundings.ts";
import { categories } from "../symbols.ts";
import { Sky, type Camera } from "./bild.ts";
import { constellations, galaxy, hubDegree } from "./lage.ts";

type Version = "heute" | "a" | "b";
const graph = atlas.graph;
const recorded = recordedLines(graph);
const byId = new Map(graph.institutions.map((n) => [n.id, n]));
const quick = ["svn", "nordlb", "helaba", "osv"];

const root = document.getElementById("root")!;
root.innerHTML = `
<header>
  <b>Entwurf</b>
  <div class="switch">
    <button data-version="heute">Heute</button>
    <button data-version="a">A Galaxie</button>
    <button data-version="b">B Konstellationen</button>
  </div>
  <div class="quick">
    ${quick.map((id) => `<button data-go="${id}">${byId.get(id)!.short}</button>`).join("")}
    <button id="targets" aria-pressed="false">Ziele am Rand</button>
  </div>
</header>
<main>
  <canvas id="fixed"></canvas>
  <div id="today"><canvas></canvas><canvas></canvas></div>
  <button id="leave" hidden>✕ Auswahl aufheben</button>
  <div class="zoom">
    <button id="out" aria-label="Verkleinern">−</button>
    <button id="in" aria-label="Vergrößern">+</button>
    <button id="home" aria-label="Gesamtansicht">⤢</button>
  </div>
</main>`;
const find = <T extends Element = HTMLElement>(selector: string) =>
  root.querySelector(selector) as unknown as T;
const main = find("main"),
  fixed = find<HTMLCanvasElement>("#fixed"),
  today = find("#today"),
  leave = find<HTMLButtonElement>("#leave");
const [below, above] = today.querySelectorAll("canvas");

const asked = new URLSearchParams(location.search).get("fassung");
let version: Version = asked === "heute" || asked === "b" ? asked : "a";
let selected: string | undefined;
/** Wohin es nach der Auswahl zurückgeht. */
let back: Camera | undefined;
const skies: Partial<Record<"a" | "b", Sky>> = {};
let upright = false;
let sprites: Sprites;

const size = () => ({ width: main.clientWidth, height: main.clientHeight });
const ratio = () => Math.min(2, devicePixelRatio);

const picture = new Picture(below, above, graph, {
  moving: () => (today.dataset.busy = "true"),
  rest: () => (today.dataset.busy = "false"),
  focused(id) {
    if (id) return select(id);
    if (!selected) return;
    selected = undefined;
    if (version === "heute") picture.show({ recorded, own: [] }, "here");
    // Beim Herauszoomen geht es in A und B aus der Weite weiter.
    else {
      back = undefined;
      const sky = current()!;
      sky.look(sky.home());
    }
    update();
  },
});

/** Die Fläche, die die Knöpfe verdecken. */
const covered = () =>
  [find(".zoom"), leave]
    .filter((el) => !el.hidden)
    .map((el) => ({
      left: el.offsetLeft,
      top: el.offsetTop,
      right: el.offsetLeft + el.offsetWidth,
      bottom: el.offsetTop + el.offsetHeight,
    }));

function current() {
  if (version === "heute") return;
  let sky = skies[version];
  if (!sky) {
    const aspect = upright ? 0.75 : 1.8;
    const layout =
      version === "a"
        ? galaxy(graph, aspect)
        : constellations(graph, aspect, (id) => {
            const hex = categories[byId.get(id)!.kind].color;
            return [1, 3, 5]
              .map((i) => parseInt(hex.slice(i, i + 2), 16))
              .join(", ");
          });
    sky = skies[version] = new Sky(fixed, graph, layout, sprites, covered);
  }
  const { width, height } = size();
  if (sky.width !== width || sky.height !== height)
    sky.resize(width, height, ratio());
  // Beide Lagen teilen sich die Fläche.
  fixed.width = Math.round(width * ratio());
  fixed.height = Math.round(height * ratio());
  return sky;
}

function update() {
  const showToday = version === "heute" || !!selected;
  today.style.visibility = showToday ? "visible" : "hidden";
  fixed.style.visibility = showToday ? "hidden" : "visible";
  leave.hidden = !selected;
  find<HTMLButtonElement>("#targets").disabled = version === "heute";
  for (const button of root.querySelectorAll<HTMLElement>("[data-version]"))
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.version === version),
    );
  if (!showToday) current()!.draw();
}

function select(id: string) {
  const sky = current();
  if (sky && !selected) back = { ...sky.camera };
  selected = id;
  picture.show(
    {
      recorded,
      focus: id,
      own: recorded.filter((line) => touches(line, id)),
    },
    "opening",
  );
  update();
}

function unselect() {
  if (!selected) return;
  selected = undefined;
  if (version === "heute") picture.show({ recorded, own: [] }, "home");
  else if (back) current()!.look(back);
  back = undefined;
  update();
}

/* Das heutige Bild von außen bewegen: nur im Entwurf. */
const inner = () => picture as any;

/** Stelle und Maßstab gegenüber dem Ganzen, für beide Arten von Bild. */
function view() {
  const sky = current();
  if (sky) return { zoom: sky.zoom, anchor: sky.anchor() };
  const p = inner();
  const { camera, width, height } = p;
  let best = "",
    dx = 0,
    dy = 0,
    least = Infinity;
  for (const n of graph.institutions) {
    const at = p.onScreen(p.at(n.id, camera.k));
    const d =
      Math.hypot(at.x - width / 2, at.y - height / 2) -
      (p.degree(n.id) >= hubDegree ? 60 : 0);
    if (d < least)
      [least, best, dx, dy] = [d, n.id, at.x - width / 2, at.y - height / 2];
  }
  return { zoom: camera.k / p.fit(), anchor: { id: best, dx, dy } };
}

/** Bringt eine Institution bei diesem Maßstab an eine Stelle des Bildes. */
function goto(id: string, zoom: number, dx = 0, dy = 0, glide = false) {
  const sky = current();
  if (sky) {
    const k = sky.fit() * Math.min(zoom, sky.maxZoom);
    const at = sky.at(id);
    const to = { x: at.x - dx / k, y: at.y - dy / k };
    if (glide) sky.fly([to], k);
    else sky.look(zoom < 1.05 ? sky.home() : { ...to, k });
    return;
  }
  const p = inner();
  const k = p.limit(p.fit() * zoom);
  const at = p.at(id, k);
  picture.show(
    { recorded, own: [] },
    zoom < 1.05
      ? "home"
      : {
          x: at.x - dx / k,
          y: at.y - dy / k,
          zoom: k / p.fit(),
          upright: p.aspect < 1,
        },
  );
}

/** Schnellzugriff: hinfahren, ohne auszuwählen. */
function go(id: string) {
  unselect();
  const sky = current();
  let zoom = 6;
  if (sky) {
    // In B die ganze Konstellation, in A ihre nähere Umgebung.
    const radius = sky.layout.radius.get(id);
    zoom = radius
      ? Math.min(sky.width, sky.height) / (1.7 * radius) / sky.fit()
      : 5;
    zoom = Math.max(2.5, zoom);
  }
  goto(id, zoom, 0, 0, true);
}

for (const button of root.querySelectorAll<HTMLElement>("[data-version]"))
  button.onclick = () => {
    const next = button.dataset.version as Version;
    if (next === version) return;
    unselect();
    const { zoom, anchor } = view();
    version = next;
    history.replaceState(null, "", "?fassung=" + version);
    update();
    goto(anchor.id, zoom, anchor.dx, anchor.dy);
  };
for (const button of root.querySelectorAll<HTMLElement>("[data-go]"))
  button.onclick = () => go(button.dataset.go!);
find<HTMLButtonElement>("#targets").onclick = (e) => {
  const on = !(skies.a?.targets || skies.b?.targets);
  (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(on));
  targets = on;
  apply();
};
let targets = false;
function apply() {
  for (const sky of Object.values(skies)) sky.targets = targets;
  current()?.draw();
}
const zoomBy = (factor: number) => {
  const sky = selected ? undefined : current();
  if (sky) sky.zoomBy(factor);
  else picture.zoomBy(factor);
};
find<HTMLButtonElement>("#in").onclick = () => zoomBy(1.4);
find<HTMLButtonElement>("#out").onclick = () => zoomBy(1 / 1.4);
find<HTMLButtonElement>("#home").onclick = () => {
  if (selected) {
    back = undefined;
    unselect();
  }
  const sky = current();
  if (sky) sky.fly([sky.home()], sky.fit());
  else picture.show({ recorded, own: [] }, "home");
};
leave.onclick = unselect;

/* Gesten: ein Zuhörer für beide Bilder, damit eine Geste beim Wechsel weitergeht. */
const sky = () => (version === "heute" || selected ? undefined : current());
listen(main, {
  move: (factor, from, to) => {
    const fixed = sky();
    if (fixed) fixed.move(factor, from, to);
    else picture.move(factor, from, to);
  },
  hold: (held) => picture.hold(held),
  press(at: Point, target: Element) {
    if (target.closest("button")) {
      const button = target.closest<HTMLElement>("button")!;
      return () => button.click();
    }
    const fixed = sky();
    if (fixed) {
      const hit = fixed.hit(at);
      if (!hit) return;
      return () =>
        "target" in hit ? fixed.follow(hit.target) : select(hit.institution);
    }
    const hit = picture.hit(at);
    if (hit && "institution" in hit) return () => select(hit.institution);
  },
});

new ResizeObserver(() => {
  const { width, height } = size();
  if (!width || !height || !sprites) return;
  if (upright !== width < height) {
    upright = width < height;
    delete skies.a;
    delete skies.b;
  }
  picture.resize(width, height, ratio(), 0);
  apply();
  update();
}).observe(main);

Promise.all([loadSprites(), document.fonts.load("500 12px Plex")]).then(
  ([loaded]) => {
    sprites = loaded;
    picture.dress(loaded);
    const { width, height } = size();
    upright = width < height;
    picture.show({ recorded, own: [] }, "home");
    picture.resize(width, height, ratio(), 0);
    apply();
    update();
    root.dataset.ready = "true";
  },
);

// Für Messung und Bilder.
Object.assign(window, {
  entwurf: {
    current,
    goto,
    view,
    picture,
    graph,
    hubDegree,
  },
});
