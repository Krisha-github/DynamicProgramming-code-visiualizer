import { describe, it, expect } from "vitest";
import { problems, traceback, key } from "../src/problems";

const by = (id: string) => problems.find((p) => p.id === id)!;
const answer = (id: string, input: Record<string, string>) => {
  const t = by(id).build(input);
  return t.steps.find((s) => key(s.r, s.c) === key(...t.answer))!.value;
};
const rand = (n: number) => Math.floor(Math.random() * n);
const word = () => Array.from({ length: 1 + rand(6) }, () => "ABC"[rand(3)]).join("");

// Brute-force solutions that share no logic with the app.
const ways = (n: number): number => (n < 2 ? 1 : ways(n - 1) + ways(n - 2));
const rob = (a: number[]): number => (a.length ? Math.max(rob(a.slice(1)), a[0] + rob(a.slice(2))) : 0);
const coin = (cs: number[], a: number): number =>
  a === 0 ? 0 : Math.min(Infinity, ...cs.filter((c) => c <= a).map((c) => 1 + coin(cs, a - c)));
const lcs = (a: string, b: string): number =>
  !a || !b ? 0 : a[0] === b[0] ? 1 + lcs(a.slice(1), b.slice(1)) : Math.max(lcs(a.slice(1), b), lcs(a, b.slice(1)));
const ed = (a: string, b: string): number =>
  !a || !b ? a.length + b.length
    : a[0] === b[0] ? ed(a.slice(1), b.slice(1))
    : 1 + Math.min(ed(a.slice(1), b), ed(a, b.slice(1)), ed(a.slice(1), b.slice(1)));
const sack = (w: number[], v: number[], cap: number) => {
  let best = 0;
  for (let m = 0; m < 1 << w.length; m++) {
    let tw = 0, tv = 0;
    w.forEach((x, i) => { if (m & (1 << i)) { tw += x; tv += v[i]; } });
    if (tw <= cap) best = Math.max(best, tv);
  }
  return best;
};

describe("answers match brute force", () => {
  it("random inputs", () => {
    for (let t = 0; t < 200; t++) {
      const n = 1 + rand(12);
      expect(answer("stairs", { n: String(n) })).toBe(ways(n));
      const money = Array.from({ length: 1 + rand(8) }, () => rand(30));
      expect(answer("robber", { money: money.join() })).toBe(rob(money));
      const cs = Array.from({ length: 1 + rand(3) }, () => 1 + rand(7));
      const amt = 1 + rand(12);
      expect(answer("coins", { coins: cs.join(), amount: String(amt) })).toBe(coin(cs, amt));
      const a = word(), b = word();
      expect(answer("lcs", { a, b })).toBe(lcs(a, b));
      expect(answer("edit", { a, b })).toBe(ed(a, b));
      const w = Array.from({ length: 1 + rand(5) }, () => 1 + rand(6));
      const v = w.map(() => rand(20));
      const cap = 1 + rand(12);
      expect(answer("knapsack", { weights: w.join(), values: v.join(), capacity: String(cap) })).toBe(sack(w, v, cap));
    }
  });
});

describe("table rules", () => {
  it("every dependency is filled before the cell that reads it", () => {
    for (const p of problems) {
      const t = p.build(Object.fromEntries(p.fields.map((f) => [f.key, f.initial])));
      const seen = new Set<string>();
      for (const s of t.steps) {
        for (const d of s.deps) expect(seen.has(key(...d))).toBe(true);
        expect(p.rules[s.rule]).toBeTruthy();
        seen.add(key(s.r, s.c));
      }
      for (const k of traceback(t)) expect(seen.has(k)).toBe(true);
    }
  });
  it("rejects bad input", () => {
    expect(() => by("stairs").build({ n: "99" })).toThrow();
    expect(() => by("lcs").build({ a: "", b: "X" })).toThrow();
    expect(() => by("knapsack").build({ weights: "1,2", values: "1", capacity: "5" })).toThrow();
  });
});
