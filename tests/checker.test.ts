import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadPyodide } from "pyodide";
import { detect, detectFromCode, library } from "../src/check/library";
import { extras } from "../src/check/extras";

let py: Awaited<ReturnType<typeof loadPyodide>>;
const call = (name: string, ...args: string[]) => JSON.parse(py.globals.get(name)(...args));

beforeAll(async () => {
  py = await loadPyodide();
  py.runPython(readFileSync("src/python/tracer.py", "utf8"));
  py.runPython(readFileSync("src/python/checker.py", "utf8"));
}, 60_000);

function firstFailure(code: string, correct: string, example: string, generator: string, tests = "") {
  const plan = call("setup", code, correct, example, generator, tests);
  expect(plan.error).toBeNull();
  for (const text of plan.cases as string[]) {
    const r = call("check", text);
    if (r.valid && !r.ok) return { args: text, ...r };
  }
  return null;
}

describe("library", () => {
  it("memo and table references agree on every generated input", () => {
    for (const p of library) expect(firstFailure(p.table, p.memo, p.example, p.generate), p.id).toBeNull();
  }, 120_000);
});

describe("checker", () => {
  const rob = library.find((p) => p.id === "lc-198")!;
  const wrong = "def rob(nums):\n    return max(sum(nums[0::2]), sum(nums[1::2]))\n";

  it("finds and shrinks a counterexample", () => {
    const hit = firstFailure(wrong, rob.memo, rob.example, rob.generate, "[9, 1, 1, 9, 1, 1, 9]")!;
    let smallest = hit.args as string;
    for (let again = true; again; ) {
      again = false;
      for (const c of call("smaller", smallest) as string[]) {
        const r = call("check", c);
        if (r.valid && !r.ok) { smallest = c; again = true; break; }
      }
    }
    expect(smallest.length).toBeLessThan((hit.args as string).length);
  });

  it("works from a pasted solution and an example, including LeetCode classes", () => {
    const good = "class Solution:\n    def total(self, a):\n        return sum(a)\n";
    const bad = "class Solution:\n    def total(self, a):\n        return sum(a[1:])\n";
    expect(firstFailure(bad, good, "Solution().total([1, 2, 3])", "")).not.toBeNull();
    expect(firstFailure(good, good, "Solution().total([1, 2, 3])", "")).toBeNull();
  });

  it("explains unreadable input", () => {
    expect(call("setup", "def f(a):\n    return a\n", "def f(a):\n    return a\n", "f(1)", "", "oops(").error).toMatch(/line 1/);
  });

  it("recognises links", () => {
    expect(detect("https://leetcode.com/problems/house-robber/description/")?.problem?.id).toBe("lc-198");
    expect(detect("https://atcoder.jp/contests/abc445/tasks/abc445_d")).toMatchObject({ platform: "AtCoder", name: "abc445_d", problem: null });
    expect(detect("https://codeforces.com/problemset/problem/455/A")?.problem?.id).toBe("cf-455a");
    expect(detect("https://codeforces.com/problemset/problem/4/A")?.name).toBe("4/A");
    expect(detect("hello")).toBeNull();
  });
});

const plan = (id: string, code: string, correct?: string) => {
  const p = library.find((x) => x.id === id)!;
  const e = extras[id];
  return call("setup", code, correct ?? p.table, p.example, p.generate, "", e.edges, e.large, e.stdinFormat ?? "");
};
const fails = (cases: string[]) => cases.find((c) => { const r = call("check", c); return r.valid && !r.ok; });

describe("every problem", () => {
  it("agrees on edge cases, and its large inputs run", () => {
    for (const p of library) {
      const made = plan(p.id, p.memo);
      expect(made.error, p.id).toBeNull();
      expect(fails(made.cases.slice(0, made.own)), p.id).toBeUndefined();
      plan(p.id, p.table);
      for (const c of made.large) expect(call("check", c), p.id).toMatchObject({ valid: true, ok: true });
    }
  }, 240_000);

  it("catches each listed wrong idea", () => {
    for (const p of library)
      for (const trap of extras[p.id].traps ?? []) expect(fails(plan(p.id, trap.code).cases), `${p.id} ${trap.name}`).toBeDefined();
  }, 120_000);

  it("gives the expected answer on known examples", () => {
    const expected: Record<string, string> = { "at-dp-a": "30", "at-dp-b": "30", "at-dp-c": "210", "at-dp-d": "90", "cf-455a": "10", "cf-189a": "2", "lc-322": "2", "lc-518": "4", "lc-416": "True" };
    for (const [id, want] of Object.entries(expected)) {
      const p = library.find((x) => x.id === id)!;
      plan(id, p.table);
      const example = `(${p.example.slice(p.example.indexOf("(") + 1, -1)},)`;
      expect(call("check", example).want, id).toBe(want);
    }
  }, 60_000);
});

describe("programs that read input", () => {
  const good = "n = int(input())\nh = list(map(int, input().split()))\ndp = [0]*n\nfor i in range(1, n):\n    dp[i] = min(dp[j] + abs(h[i]-h[j]) for j in (i-1, i-2) if j >= 0)\nprint(dp[-1])\n";
  it("accepts a correct one and rejects a wrong one", () => {
    const made = plan("at-dp-a", good);
    expect(made.script).toBe(true);
    expect(fails(made.cases.slice(0, 100))).toBeUndefined();
    const bad = "import sys\ndata = sys.stdin.read().split()\nh = list(map(int, data[1:]))\nprint(sum(abs(a-b) for a, b in zip(h, h[1:])))\n";
    expect(fails(plan("at-dp-a", bad).cases)).toBeDefined();
  });
  it("suggests a problem from the function name", () => {
    expect(detectFromCode("def coinChange(coins, amount):\n    pass")?.id).toBe("lc-322");
    expect(detectFromCode("def solve():\n    pass")).toBeNull();
  });
});
