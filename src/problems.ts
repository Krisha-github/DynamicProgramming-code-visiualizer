export type Pos = [number, number];

export interface Cell {
  r: number;
  c: number;
  value: number;
  deps: Pos[]; // every cell the recurrence reads
  from?: Pos; // the dependency that won, used for traceback
  rule: string;
  why: string;
}

export interface Table {
  rows: string[];
  cols: string[];
  steps: Cell[]; // in fill order
  answer: Pos;
  summary: string;
}

export interface Problem {
  id: string;
  title: string;
  state: string;
  recurrence: string;
  fields: { key: string; label: string; initial: string }[];
  rules: Record<string, string>;
  build: (input: Record<string, string>) => Table;
  cpp: string;
  python: string;
}

export const key = (r: number, c: number) => `${r},${c}`;
export const show = (v: number) => (v === Infinity ? "∞" : String(v));

function int(s: string, name: string, min: number, max: number): number {
  const n = Number(s.trim());
  if (s.trim() === "" || !Number.isInteger(n) || n < min || n > max)
    throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
  return n;
}

function list(s: string, name: string, maxLen: number, min: number, max: number): number[] {
  const parts = s.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 1 || parts.length > maxLen)
    throw new Error(`${name} needs 1 to ${maxLen} comma-separated numbers.`);
  return parts.map((p) => int(p, name, min, max));
}

function word(s: string, name: string): string {
  const w = s.trim().toUpperCase();
  if (w.length < 1 || w.length > 10) throw new Error(`${name} needs 1 to 10 characters.`);
  return w;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const stairs: Problem = {
  id: "stairs",
  title: "Climbing Stairs",
  state: "dp[i] = number of ways to reach step i, taking 1 or 2 steps at a time",
  recurrence: "dp[i] = dp[i-1] + dp[i-2]",
  fields: [{ key: "n", label: "Steps (1–20)", initial: "7" }],
  rules: { base: "Base case", sum: "Add the two ways of arriving" },
  build(input) {
    const n = int(input.n, "Steps", 1, 20);
    const dp: number[] = [];
    const steps = range(n + 1).map((i): Cell => {
      if (i < 2) {
        dp[i] = 1;
        return { r: 0, c: i, value: 1, deps: [], rule: "base", why: `There is exactly 1 way to reach step ${i}.` };
      }
      dp[i] = dp[i - 1] + dp[i - 2];
      return {
        r: 0, c: i, value: dp[i], deps: [[0, i - 1], [0, i - 2]], rule: "sum",
        why: `Arrive from step ${i - 1} (${dp[i - 1]} ways) or step ${i - 2} (${dp[i - 2]} ways).`,
      };
    });
    return { rows: ["ways"], cols: range(n + 1).map(String), steps, answer: [0, n], summary: `${dp[n]} ways to climb ${n} steps.` };
  },
  cpp: `int climb(int n) {
    int prev = 1, cur = 1;
    for (int i = 2; i <= n; ++i) {
        int next = prev + cur;
        prev = cur;
        cur = next;
    }
    return cur;
}`,
  python: `def climb(n):
    prev, cur = 1, 1
    for _ in range(2, n + 1):
        prev, cur = cur, prev + cur
    return cur`,
};

const robber: Problem = {
  id: "robber",
  title: "House Robber",
  state: "dp[i] = most money from the first i houses, never taking two neighbours",
  recurrence: "dp[i] = max(dp[i-1], dp[i-2] + money[i-1])",
  fields: [{ key: "money", label: "Money in each house", initial: "2,7,9,3,1,8" }],
  rules: { base: "Base case", skip: "Skip this house", take: "Take this house" },
  build(input) {
    const a = list(input.money, "Money", 12, 0, 99);
    const dp: number[] = [0, a[0]];
    const steps: Cell[] = [
      { r: 0, c: 0, value: 0, deps: [], rule: "base", why: "No houses, no money." },
      { r: 0, c: 1, value: a[0], deps: [], rule: "base", why: "With one house, take it." },
    ];
    for (let i = 2; i <= a.length; i++) {
      const skip = dp[i - 1];
      const take = dp[i - 2] + a[i - 1];
      dp[i] = Math.max(skip, take);
      const took = take > skip;
      steps.push({
        r: 0, c: i, value: dp[i], deps: [[0, i - 1], [0, i - 2]], from: took ? [0, i - 2] : [0, i - 1],
        rule: took ? "take" : "skip",
        why: `Skip gives ${skip}. Take gives ${dp[i - 2]} + ${a[i - 1]} = ${take}.`,
      });
    }
    return { rows: ["best"], cols: range(a.length + 1).map(String), steps, answer: [0, a.length], summary: `Best total: ${dp[a.length]}.` };
  },
  cpp: `int rob(const vector<int>& money) {
    int twoBack = 0, oneBack = 0;
    for (int x : money) {
        int best = max(oneBack, twoBack + x);
        twoBack = oneBack;
        oneBack = best;
    }
    return oneBack;
}`,
  python: `def rob(money):
    two_back = one_back = 0
    for x in money:
        two_back, one_back = one_back, max(one_back, two_back + x)
    return one_back`,
};

const coins: Problem = {
  id: "coins",
  title: "Coin Change",
  state: "dp[a] = fewest coins that make amount a",
  recurrence: "dp[a] = 1 + min(dp[a - coin]) over every coin <= a",
  fields: [
    { key: "coins", label: "Coins", initial: "1,3,4" },
    { key: "amount", label: "Amount (1–25)", initial: "10" },
  ],
  rules: { base: "Base case", pick: "Choose the best last coin", none: "No coin fits" },
  build(input) {
    const cs = [...new Set(list(input.coins, "Coins", 5, 1, 50))];
    const amount = int(input.amount, "Amount", 1, 25);
    const dp: number[] = [0];
    const steps: Cell[] = [{ r: 0, c: 0, value: 0, deps: [], rule: "base", why: "Amount 0 needs no coins." }];
    for (let a = 1; a <= amount; a++) {
      const usable = cs.filter((c) => c <= a);
      let best = Infinity;
      let from: Pos | undefined;
      for (const c of usable)
        if (dp[a - c] + 1 < best) {
          best = dp[a - c] + 1;
          from = [0, a - c];
        }
      dp[a] = best;
      steps.push({
        r: 0, c: a, value: best, deps: usable.map((c): Pos => [0, a - c]), from,
        rule: usable.length ? "pick" : "none",
        why: usable.length
          ? usable.map((c) => `coin ${c}: ${show(dp[a - c])} + 1`).join("; ") + "."
          : `Every coin is larger than ${a}.`,
      });
    }
    const summary = dp[amount] === Infinity ? `Amount ${amount} cannot be made.` : `Fewest coins: ${dp[amount]}.`;
    return { rows: ["coins"], cols: range(amount + 1).map(String), steps, answer: [0, amount], summary };
  },
  cpp: `int coinChange(const vector<int>& coins, int amount) {
    vector<int> dp(amount + 1, amount + 1);
    dp[0] = 0;
    for (int a = 1; a <= amount; ++a)
        for (int c : coins)
            if (c <= a) dp[a] = min(dp[a], dp[a - c] + 1);
    return dp[amount] > amount ? -1 : dp[amount];
}`,
  python: `def coin_change(coins, amount):
    dp = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] == float("inf") else dp[amount]`,
};

const lcs: Problem = {
  id: "lcs",
  title: "Longest Common Subsequence",
  state: "dp[i][j] = LCS length of the first i letters of A and first j letters of B",
  recurrence: "match: dp[i-1][j-1] + 1, otherwise: max(dp[i-1][j], dp[i][j-1])",
  fields: [
    { key: "a", label: "Word A", initial: "STONE" },
    { key: "b", label: "Word B", initial: "LONGEST" },
  ],
  rules: { base: "Empty prefix", match: "Letters match", drop: "Letters differ" },
  build(input) {
    const a = word(input.a, "Word A");
    const b = word(input.b, "Word B");
    const dp = range(a.length + 1).map(() => Array<number>(b.length + 1).fill(0));
    const steps: Cell[] = [];
    for (let i = 0; i <= a.length; i++)
      for (let j = 0; j <= b.length; j++) {
        if (!i || !j) {
          steps.push({ r: i, c: j, value: 0, deps: [], rule: "base", why: "An empty word shares nothing." });
        } else if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
          steps.push({
            r: i, c: j, value: dp[i][j], deps: [[i - 1, j - 1]], from: [i - 1, j - 1], rule: "match",
            why: `${a[i - 1]} = ${b[j - 1]}, so extend the diagonal by 1.`,
          });
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
          steps.push({
            r: i, c: j, value: dp[i][j], deps: [[i - 1, j], [i, j - 1]],
            from: dp[i - 1][j] >= dp[i][j - 1] ? [i - 1, j] : [i, j - 1], rule: "drop",
            why: `${a[i - 1]} ≠ ${b[j - 1]}, so drop one letter and keep the better result.`,
          });
        }
      }
    return {
      rows: ["∅", ...a], cols: ["∅", ...b], steps, answer: [a.length, b.length],
      summary: `LCS length: ${dp[a.length][b.length]}.`,
    };
  },
  cpp: `int lcs(const string& a, const string& b) {
    vector<vector<int>> dp(a.size() + 1, vector<int>(b.size() + 1, 0));
    for (size_t i = 1; i <= a.size(); ++i)
        for (size_t j = 1; j <= b.size(); ++j)
            dp[i][j] = a[i - 1] == b[j - 1]
                ? dp[i - 1][j - 1] + 1
                : max(dp[i - 1][j], dp[i][j - 1]);
    return dp[a.size()][b.size()];
}`,
  python: `def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]`,
};

const edit: Problem = {
  id: "edit",
  title: "Edit Distance",
  state: "dp[i][j] = fewest edits turning the first i letters of A into the first j of B",
  recurrence: "match: dp[i-1][j-1], otherwise: 1 + min(replace, delete, insert)",
  fields: [
    { key: "a", label: "From", initial: "HORSE" },
    { key: "b", label: "To", initial: "ROSE" },
  ],
  rules: { base: "Empty prefix", match: "Letters match", replace: "Replace", delete: "Delete", insert: "Insert" },
  build(input) {
    const a = word(input.a, "From");
    const b = word(input.b, "To");
    const dp = range(a.length + 1).map(() => Array<number>(b.length + 1).fill(0));
    const steps: Cell[] = [];
    for (let i = 0; i <= a.length; i++)
      for (let j = 0; j <= b.length; j++) {
        if (!i || !j) {
          dp[i][j] = i + j;
          steps.push({ r: i, c: j, value: i + j, deps: [], rule: "base", why: `Turning to or from an empty word takes ${i + j} edits.` });
        } else if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
          steps.push({
            r: i, c: j, value: dp[i][j], deps: [[i - 1, j - 1]], from: [i - 1, j - 1], rule: "match",
            why: `${a[i - 1]} = ${b[j - 1]}, so no edit is needed.`,
          });
        } else {
          const options: [string, Pos, number][] = [
            ["replace", [i - 1, j - 1], dp[i - 1][j - 1]],
            ["delete", [i - 1, j], dp[i - 1][j]],
            ["insert", [i, j - 1], dp[i][j - 1]],
          ];
          const [rule, from, best] = options.reduce((x, y) => (y[2] < x[2] ? y : x));
          dp[i][j] = best + 1;
          steps.push({
            r: i, c: j, value: best + 1, deps: options.map((o) => o[1]), from, rule,
            why: options.map((o) => `${o[0]}: ${o[2]} + 1`).join("; ") + ".",
          });
        }
      }
    return {
      rows: ["∅", ...a], cols: ["∅", ...b], steps, answer: [a.length, b.length],
      summary: `Edit distance: ${dp[a.length][b.length]}.`,
    };
  },
  cpp: `int editDistance(const string& a, const string& b) {
    vector<vector<int>> dp(a.size() + 1, vector<int>(b.size() + 1, 0));
    for (size_t i = 0; i <= a.size(); ++i)
        for (size_t j = 0; j <= b.size(); ++j) {
            if (i == 0 || j == 0) dp[i][j] = i + j;
            else if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
            else dp[i][j] = 1 + min({dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]});
        }
    return dp[a.size()][b.size()];
}`,
  python: `def edit_distance(a, b):
    dp = [[i + j for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]`,
};

const knapsack: Problem = {
  id: "knapsack",
  title: "0/1 Knapsack",
  state: "dp[i][w] = best value using the first i items with capacity w",
  recurrence: "dp[i][w] = max(dp[i-1][w], dp[i-1][w - weight] + value)",
  fields: [
    { key: "weights", label: "Weights", initial: "1,3,4,5" },
    { key: "values", label: "Values", initial: "1,4,5,7" },
    { key: "capacity", label: "Capacity (1–15)", initial: "7" },
  ],
  rules: { base: "No items or no room", heavy: "Item too heavy", skip: "Leave the item", take: "Take the item" },
  build(input) {
    const wt = list(input.weights, "Weights", 6, 1, 15);
    const val = list(input.values, "Values", 6, 0, 99);
    if (wt.length !== val.length) throw new Error("Give one value for each weight.");
    const cap = int(input.capacity, "Capacity", 1, 15);
    const dp = range(wt.length + 1).map(() => Array<number>(cap + 1).fill(0));
    const steps: Cell[] = [];
    for (let i = 0; i <= wt.length; i++)
      for (let w = 0; w <= cap; w++) {
        if (!i || !w) {
          steps.push({ r: i, c: w, value: 0, deps: [], rule: "base", why: "Nothing to carry." });
          continue;
        }
        const weight = wt[i - 1];
        const skip = dp[i - 1][w];
        if (weight > w) {
          dp[i][w] = skip;
          steps.push({
            r: i, c: w, value: skip, deps: [[i - 1, w]], from: [i - 1, w], rule: "heavy",
            why: `Item weighs ${weight}, more than capacity ${w}.`,
          });
        } else {
          const take = dp[i - 1][w - weight] + val[i - 1];
          dp[i][w] = Math.max(skip, take);
          steps.push({
            r: i, c: w, value: dp[i][w], deps: [[i - 1, w], [i - 1, w - weight]],
            from: take > skip ? [i - 1, w - weight] : [i - 1, w], rule: take > skip ? "take" : "skip",
            why: `Leave: ${skip}. Take: ${dp[i - 1][w - weight]} + ${val[i - 1]} = ${take}.`,
          });
        }
      }
    return {
      rows: ["∅", ...wt.map((x, i) => `${x}kg/${val[i]}`)], cols: range(cap + 1).map(String), steps,
      answer: [wt.length, cap], summary: `Best value: ${dp[wt.length][cap]}.`,
    };
  },
  cpp: `int knapsack(const vector<int>& wt, const vector<int>& val, int cap) {
    vector<int> dp(cap + 1, 0);
    for (size_t i = 0; i < wt.size(); ++i)
        for (int w = cap; w >= wt[i]; --w)   // backwards: use each item once
            dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);
    return dp[cap];
}`,
  python: `def knapsack(wt, val, cap):
    dp = [0] * (cap + 1)
    for weight, value in zip(wt, val):
        for w in range(cap, weight - 1, -1):
            dp[w] = max(dp[w], dp[w - weight] + value)
    return dp[cap]`,
};

export const problems: Problem[] = [stairs, robber, coins, lcs, edit, knapsack];

export const defaults = (p: Problem) =>
  Object.fromEntries(p.fields.map((f) => [f.key, f.initial]));

/** Cells on the winning route from the answer back to a base case. */
export function traceback(t: Table): Set<string> {
  const byKey = new Map(t.steps.map((s) => [key(s.r, s.c), s]));
  const path = new Set<string>();
  let cur = byKey.get(key(...t.answer));
  if (!cur?.from) return path;
  while (cur) {
    path.add(key(cur.r, cur.c));
    cur = cur.from ? byKey.get(key(...cur.from)) : undefined;
  }
  return path;
}
