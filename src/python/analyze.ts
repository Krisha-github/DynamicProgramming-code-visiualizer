export interface RawNode {
  id: number;
  parent: number | null;
  fn: string;
  args: { name: string; value: string }[];
  start: number;
  end: number | null;
  ret: string | null;
  ran: boolean;
}

export interface RunResult {
  error: string | null;
  line: number | null;
  result: string | null;
  output: string;
  mode: "tree" | "steps";
  nodes: RawNode[];
  steps: import("./steps").Step[];
}

/** new: first time this state is solved. repeat: solved again (wasted work).
 *  cached: answered from a memo. base: needed no further calls. */
export type Kind = "new" | "repeat" | "cached" | "base";

export interface TreeNode extends RawNode {
  key: string;
  label: string;
  kind: Kind;
  children: number[];
  depth: number;
  x: number; // in leaf slots
}

export interface Event {
  type: "call" | "return";
  id: number;
  time: number;
}

export interface Grid {
  rowName: string | null;
  colName: string;
  rows: number[];
  cols: number[];
  cell: Map<number, string>; // node id -> "row,col"
}

export interface Analysis {
  nodes: TreeNode[];
  events: Event[];
  leaves: number;
  maxDepth: number;
  distinct: number;
  memoCalls: number;
  inconsistent: string | null;
  grid: Grid | null;
}

export function analyze(raw: RawNode[]): Analysis {
  // Arguments that never change (such as the input list) are left out of labels.
  const seenValues = new Map<string, Set<string>>();
  for (const n of raw)
    for (const a of n.args) {
      const k = `${n.fn}.${a.name}`;
      if (!seenValues.has(k)) seenValues.set(k, new Set());
      seenValues.get(k)!.add(a.value);
    }
  const varying = (n: RawNode) => n.args.filter((a) => seenValues.get(`${n.fn}.${a.name}`)!.size > 1);
  const clip = (s: string) => (s.length > 12 ? s.slice(0, 11) + "…" : s);

  const nodes: TreeNode[] = raw.map((n) => {
    const shown = varying(n).length ? varying(n) : n.args;
    const inside = shown.map((a) => clip(a.value)).join(", ");
    return {
      ...n,
      key: `${n.fn}(${n.args.map((a) => a.value).join(", ")})`,
      label: `${n.fn}(${inside.length > 22 ? inside.slice(0, 21) + "…" : inside})`,
      kind: "new",
      children: [],
      depth: 0,
      x: 0,
    };
  });
  for (const n of nodes)
    if (n.parent !== null) {
      nodes[n.parent].children.push(n.id);
      n.depth = nodes[n.parent].depth + 1; // parents always come before children
    }

  const first = new Map<string, TreeNode>();
  const returns = new Map<string, string>();
  let inconsistent: string | null = null;
  for (const n of nodes) {
    const earlier = first.get(n.key);
    if (!earlier) first.set(n.key, n);
    if (!n.ran && n.end !== null) n.kind = "cached";
    else if (n.children.length) n.kind = earlier ? "repeat" : "new";
    else n.kind = earlier && earlier.children.length ? "cached" : "base";
    if (n.ret !== null) {
      const before = returns.get(n.key);
      if (before !== undefined && before !== n.ret) inconsistent ??= n.key;
      returns.set(n.key, n.ret);
    }
  }

  // Left-to-right layout: leaves take the next slot, parents sit over their children.
  let leaves = 0;
  const place = (id: number) => {
    const n = nodes[id];
    if (!n.children.length) n.x = leaves++;
    else {
      n.children.forEach(place);
      n.x = (nodes[n.children[0]].x + nodes[n.children[n.children.length - 1]].x) / 2;
    }
  };
  nodes.filter((n) => n.parent === null).forEach((n) => place(n.id));

  // How many calls a memo would leave: expand each state only once.
  const expanded = new Set<string>();
  let memoCalls = 0;
  const count = (id: number) => {
    memoCalls++;
    const n = nodes[id];
    if (expanded.has(n.key)) return;
    expanded.add(n.key);
    n.children.forEach(count);
  };
  nodes.filter((n) => n.parent === null).forEach((n) => count(n.id));

  const events: Event[] = [];
  for (const n of nodes) {
    events.push({ type: "call", id: n.id, time: n.start });
    if (n.end !== null) events.push({ type: "return", id: n.id, time: n.end });
  }
  events.sort((a, b) => a.time - b.time);

  return {
    nodes,
    events,
    leaves,
    maxDepth: nodes.reduce((m, n) => Math.max(m, n.depth), 0),
    distinct: first.size,
    memoCalls,
    inconsistent,
    grid: buildGrid(nodes, varying),
  };
}

/** If the state is one or two small integers, it can be shown as a DP table. */
function buildGrid(nodes: TreeNode[], varying: (n: RawNode) => RawNode["args"]): Grid | null {
  const counts = new Map<string, number>();
  for (const n of nodes) counts.set(n.fn, (counts.get(n.fn) ?? 0) + 1);
  const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const mine = nodes.filter((n) => n.fn === main);
  if (mine.length < 2) return null;

  const names = [...new Set(mine.flatMap((n) => varying(n).map((a) => a.name)))];
  if (names.length < 1 || names.length > 2) return null;

  const coords = mine.map((n) => names.map((name) => Number(n.args.find((a) => a.name === name)?.value)));
  if (coords.some((c) => c.some((v) => !Number.isInteger(v)))) return null;

  const axis = (i: number) => {
    const values = coords.map((c) => c[i]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return max - min > 30 ? null : Array.from({ length: max - min + 1 }, (_, k) => min + k);
  };
  const two = names.length === 2;
  const rows = two ? axis(0) : [0];
  const cols = axis(two ? 1 : 0);
  if (!rows || !cols) return null;

  return {
    rowName: two ? names[0] : null,
    colName: names[names.length - 1],
    rows,
    cols,
    cell: new Map(mine.map((n, i) => [n.id, `${two ? coords[i][0] : 0},${coords[i][two ? 1 : 0]}`])),
  };
}

export const sameAnswer = (guess: string, actual: string) => {
  const norm = (s: string) => s.replace(/\s+/g, "").replace(/"/g, "'").toLowerCase();
  return norm(guess) === norm(actual);
};
