import { createRoot } from "react-dom/client";
import { Network } from "../src/network.tsx";
import { useNavigation } from "../src/navigation.ts";
import type { Graph } from "../src/atlas.ts";

const graph: Graph = { institutions: [], relationships: [] };
for (let i = 0; i < 441; i++) {
  const prefix = String(i).padStart(3, "0") + "-";
  for (let n = 0; n < 10; n++) {
    const id = prefix + n;
    graph.institutions.push({
      id,
      short: id,
      kind: n === 0 || n === 9 ? "Bank" : n % 2 ? "Land" : "Verband",
    });
    if (n === 0 || n === 9) continue;
    for (const target of n <= 2 ? [0, 9] : [0]) {
      graph.relationships.push({
        id: id + "-" + target,
        source: id,
        kind: "Kapitalbeteiligung",
        kinds: ["Kapitalbeteiligung"],
        target: prefix + target,
        bp: target === 0 ? 1250 : 5000,
      });
    }
  }
}

const fixture = document.getElementById("root")!.dataset.graph;
const network: Graph = fixture ? JSON.parse(fixture) : graph;
function Example() {
  const navigation = useNavigation();
  return (
    <main className="map" style={{ height: "100vh" }}>
      <Network
        full={network}
        graph={network}
        navigation={navigation}
        select={() => {}}
      />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Example />);
