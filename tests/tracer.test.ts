import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadPyodide, version } from "pyodide";
import { analyze, sameAnswer, type RunResult } from "../src/python/analyze";
import { changes, peakCells, writtenCell } from "../src/python/steps";
import { PYODIDE_VERSION } from "../src/python/version";
import { examples } from "../src/codelab/examples";

let run: (code: string, call: string, stdin?: string) => RunResult;

beforeAll(async () => {
  const py = await loadPyodide();
  py.runPython(readFileSync("src/python/tracer.py", "utf8"));
  const fn = py.globals.get("run");
  run = (code, call, stdin = "") => JSON.parse(fn(code, call, stdin));
}, 60_000);

const FIB = "def fib(n):\n    return n if n <= 1 else fib(n-1) + fib(n-2)\n";

describe("tracer", () => {
  it("uses the same Python version as the browser", () => expect(version).toBe(PYODIDE_VERSION));

  it("runs every example", () => {
    for (const x of examples) {
      const r = run(x.code, x.call, x.stdin);
      expect(r.error, x.name).toBeNull();
      if (r.mode === "steps") {
        expect(r.steps.length, x.name).toBeGreaterThan(3);
        continue;
      }
      expect(r.nodes.length, x.name).toBeGreaterThan(3);
      expect(analyze(r.nodes).inconsistent, x.name).toBeNull();
    }
  });

  it("counts repeated work in plain recursion", () => {
    const r = run(FIB, "fib(6)");
    const a = analyze(r.nodes);
    expect(r.result).toBe("8");
    expect([a.nodes.length, a.distinct, a.memoCalls]).toEqual([25, 7, 11]);
    expect(a.nodes.some((n) => n.kind === "repeat")).toBe(true);
    expect(a.grid?.cols).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("sees lru_cache hits", () => {
    const a = analyze(run("@cache\n" + FIB, "fib(6)").nodes);
    expect(a.nodes.length).toBe(11);
    expect(a.nodes.filter((n) => n.kind === "cached").length).toBe(4);
  });

  it("hides memo arguments", () => {
    const code = "def f(n, memo={}):\n    if n < 2: return 1\n    if n not in memo: memo[n] = f(n-1, memo) + f(n-2, memo)\n    return memo[n]\n";
    const a = analyze(run(code, "f(6)").nodes);
    expect(a.nodes[0].key).toBe("f(6)");
    expect(a.inconsistent).toBeNull();
  });

  it("flags results that depend on outside state", () => {
    const code = "seen = []\ndef f(n):\n    seen.append(n)\n    return len(seen) if n == 0 else f(n-1) + f(n-1)\n";
    expect(analyze(run(code, "f(2)").nodes).inconsistent).not.toBeNull();
  });

  it("steps through tabulation, with reads and writes", () => {
    const x = examples.find((e) => e.name === "Fibonacci, tabulation")!;
    const r = run(x.code, x.call);
    expect([r.mode, r.result]).toEqual(["steps", "21"]);
    const diff = changes(r.steps);
    const i = r.steps.findIndex((_, k) => writtenCell(r.steps, diff, k)?.label === "dp[5]");
    expect(writtenCell(r.steps, diff, i)!.value).toBe("5");
    expect(r.steps[i].reads.map((q) => q.path[0]).sort()).toEqual([3, 4]);
    expect(peakCells(r.steps)).toBe(9);
  });

  it("shows that space optimising needs no table", () => {
    const x = examples.find((e) => e.name === "Fibonacci, space optimised")!;
    const r = run(x.code, "fib(6)", "8"); // a leftover call is ignored for plain scripts
    expect(r.error).toBeNull();
    expect(r.output).toContain("0 1 1 2 3 5 8 13");
    expect(peakCells(r.steps)).toBe(0);
  });

  it("asks for input and stops endless loops", () => {
    expect(run("n = input()", "").error).toMatch(/Input box/);
    const r = run("i = 0\nwhile True:\n    i += 1\n", "");
    expect(r.error).toMatch(/first 2000 steps/);
    expect(r.steps.length).toBe(2000);
  });

  it("explains failures", () => {
    expect(run("def f(n):\n  return f(n", "f(1)").error).toMatch(/Syntax error in your code/);
    expect(run(FIB, "fib(").error).toMatch(/Syntax error in the call/);
    expect(run(FIB, "fib(40)").error).toMatch(/1500 calls/);
    expect(run("def f(n):\n    return f(n+1)\n", "f(0)").error).toMatch(/depth 150/);
    const bad = run("def f(n):\n    return 1 / n\n", "f(0)");
    expect(bad.error).toMatch(/ZeroDivisionError/);
    expect(bad.line).toBe(2);
  });

  it("is not stopped by a bare except Exception", () => {
    const code = "def f(n):\n    try:\n        return f(n+1)\n    except Exception:\n        return 0\n";
    expect(run(code, "f(0)").error).toMatch(/depth/);
  });

  it("compares predictions loosely", () => {
    expect(sameAnswer("[1,2]", "[1, 2]")).toBe(true);
    expect(sameAnswer("true", "True")).toBe(true);
    expect(sameAnswer("3", "4")).toBe(false);
  });
});
