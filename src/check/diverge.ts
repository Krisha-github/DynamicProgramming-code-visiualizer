import type { RunResult } from "../python/analyze";
import type { Variable } from "../python/steps";

/** The earliest point where two runs on the same input disagree, if it can be lined up. */
export function firstDivergence(mine: RunResult, correct: RunResult): string | null {
  if (mine.mode === "tree" && correct.mode === "tree") {
    const truth = new Map<string, string>();
    const signature = (n: RunResult["nodes"][number]) => JSON.stringify(n.args.map((a) => a.value));
    for (const n of correct.nodes) if (n.ret !== null && n.parent !== null) truth.set(signature(n), n.ret);
    // In order of returning, the first wrong call is one whose smaller questions were all fine.
    const finished = mine.nodes.filter((n) => n.end !== null && n.parent !== null).sort((a, b) => a.end! - b.end!);
    for (const n of finished) {
      const right = truth.get(signature(n));
      if (right !== undefined && right !== n.ret)
        return `${n.fn}(${n.args.map((a) => a.value).join(", ")}) is the first answer that differs: yours gives ${n.ret}, the reference gives ${right}.`;
    }
    return null;
  }
  if (mine.mode === "steps" && correct.mode === "steps") {
    const tables = (r: RunResult) => {
      const found = new Map<string, Variable>();
      for (const s of r.steps) for (const v of s.vars) if (v.t === "list" || v.t === "grid") found.set(v.name, v);
      return found;
    };
    const theirs = tables(correct);
    for (const [name, a] of tables(mine)) {
      const b = theirs.get(name);
      if (!b) continue;
      if (a.t === "list" && b.t === "list" && a.v.length === b.v.length) {
        const i = a.v.findIndex((v, k) => v !== b.v[k]);
        if (i >= 0) return `${name}[${i}] is the first entry that differs: yours ends as ${a.v[i]}, the reference as ${b.v[i]}.`;
      }
      if (a.t === "grid" && b.t === "grid" && a.v.length === b.v.length)
        for (let i = 0; i < a.v.length; i++) {
          const j = a.v[i].findIndex((v, k) => v !== b.v[i][k]);
          if (j >= 0) return `${name}[${i}][${j}] is the first entry that differs: yours ends as ${a.v[i][j]}, the reference as ${b.v[i][j]}.`;
        }
    }
  }
  return null;
}
