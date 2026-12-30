import type { atlas as current } from "../src/model.ts";
type Atlas = typeof current;
export function waySurvey(atlas: Pick<Atlas, "assetsNet" | "influenceNet">) {
  const remembered = new Map<
    string,
    { canSwitch: boolean; assets: number; influence: number }
  >();
  return (id: string) => {
    const known = remembered.get(id);
    if (known) return known;
    const assets = atlas.assetsNet(id),
      influence = atlas.influenceNet(id);
    const canSwitch = assets.differs || influence.differs;
    const count = (net: typeof assets) =>
      canSwitch
        ? net.stakes.length + net.supported.filter((s) => s.open).length
        : 0;
    const result = {
      canSwitch,
      assets: count(assets),
      influence: count(influence),
    };
    remembered.set(id, result);
    return result;
  };
}
