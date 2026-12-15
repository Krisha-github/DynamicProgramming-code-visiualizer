export type Variable =
  | { name: string; t: "value"; v: string }
  | { name: string; t: "list"; v: string[] }
  | { name: string; t: "grid"; v: string[][] }
  | { name: string; t: "dict"; v: [string, string][] };

export interface Step {
  line: number;
  scope: string;
  vars: Variable[];
  reads: { name: string; path: (number | string)[] }[];
}

/** Which parts of each variable a step changed, compared with the last step in the same function.
 *  Keys look like "dp" (value), "dp|3" (list or dict entry) or "dp|2,4" (grid cell). */
export function changes(steps: Step[]): Set<string>[] {
  const last = new Map<string, Map<string, string>>();
  return steps.map((step) => {
    const before = last.get(step.scope) ?? new Map<string, string>();
    const now = new Map<string, string>();
    for (const x of step.vars) {
      if (x.t === "value") now.set(x.name, x.v);
      else if (x.t === "list") x.v.forEach((v, i) => now.set(`${x.name}|${i}`, v));
      else if (x.t === "grid") x.v.forEach((row, i) => row.forEach((v, j) => now.set(`${x.name}|${i},${j}`, v)));
      else x.v.forEach(([k, v]) => now.set(`${x.name}|${k}`, v));
    }
    last.set(step.scope, now);
    return new Set([...now].filter(([k, v]) => before.get(k) !== v).map(([k]) => k));
  });
}

/** The single table entry a step overwrote, if there is exactly one. Used to ask for predictions. */
export function writtenCell(steps: Step[], changed: Set<string>[], i: number): { key: string; label: string; value: string } | null {
  const step = steps[i];
  const cells = [...changed[i]].filter((k) => k.includes("|"));
  if (cells.length !== 1) return null;
  const [name, at] = cells[0].split("|");
  const x = step.vars.find((v) => v.name === name);
  if (!x || x.t === "value") return null;
  // A new or resized list is setup, not a computed cell.
  const earlier = steps.slice(0, i).reverse().find((s) => s.scope === step.scope)?.vars.find((v) => v.name === name);
  if (!earlier || (earlier.t !== "dict" && earlier.v.length !== x.v.length)) return null;
  const path = at.split(",").map(Number);
  const value = x.t === "list" ? x.v[path[0]] : x.t === "grid" ? x.v[path[0]][path[1]] : x.v.find(([k]) => k === at)?.[1];
  const label = x.t === "grid" ? `${name}[${path[0]}][${path[1]}]` : `${name}[${at}]`;
  return value === undefined ? null : { key: cells[0], label, value };
}

/** The most table entries held at once: the memory cost of the approach. */
export const peakCells = (steps: Step[]) =>
  steps.reduce((peak, s) => {
    const cells = s.vars.reduce(
      (n, x) => n + (x.t === "value" ? 0 : x.t === "grid" ? x.v.reduce((m, r) => m + r.length, 0) : x.v.length),
      0,
    );
    return Math.max(peak, cells);
  }, 0);
