type Line = { id: string; quote?: string; style: string };
type Room = {
  id: string;
  member: string;
  value: string;
  block: { lines: readonly string[] };
  slots: { index: number; outside: boolean; blockers: string[] }[];
};
type Witness = { id: string; quote?: string; painted: boolean; hit: boolean };
type Member = {
  id: string;
  name?: readonly string[];
  painted: boolean;
  symbol: boolean;
  hit: boolean;
};
export function exactQuoteShortage(
  line: Line,
  room: Room | undefined,
  witness: Witness | undefined,
  member: Member | undefined,
) {
  return !!(
    !!room &&
    (line.style === "recorded" || line.style === "computed") &&
    line.id === room.id &&
    line.quote === room.value &&
    room.slots.length === 16 &&
    new Set(room.slots.map((s) => s.index)).size === 16 &&
    room.slots.every(
      (s) =>
        Number.isInteger(s.index) &&
        s.index >= 0 &&
        s.index < 16 &&
        (s.outside || s.blockers.length > 0),
    ) &&
    witness?.id === line.id &&
    witness.quote === line.quote &&
    witness.painted &&
    witness.hit &&
    member?.id === room.member &&
    member.painted &&
    member.symbol &&
    member.hit &&
    member.name?.join(" ") === room.block.lines.join(" ")
  );
}
