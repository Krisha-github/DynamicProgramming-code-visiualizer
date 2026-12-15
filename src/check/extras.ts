/** Six more problems, then edge cases, large inputs, input formats and known wrong ideas for all of them. */
import type { Problem } from "./library";

export interface Extra {
  edges: string; // one set of arguments per line
  large: string; // Python: rng -> tuple of arguments
  stdinFormat?: string; // Python: arguments -> the text the judge would send
  traps?: { name: string; why: string; code: string }[];
}

const link = (url: string) => ({ url, match: new RegExp(url.replace(/^https:\/\//, "").replace(/[.?]/g, "\\$&"), "i") });
const at = (task: string) => link(`https://atcoder.jp/contests/dp/tasks/${task}`);
const cf = (contest: number, letter: string) => ({
  url: `https://codeforces.com/problemset/problem/${contest}/${letter}`,
  match: new RegExp(`codeforces\\.com/(problemset/problem/${contest}/${letter}|contest/${contest}/problem/${letter})($|/|\\?)`, "i"),
});
const lc = (slug: string) => ({
  url: `https://leetcode.com/problems/${slug}/`,
  match: new RegExp(`leetcode\\.(com|cn)/problems/${slug}(/|$|\\?)`, "i"),
});

const list = (count: number, lo: number, hi: number) => `[rng.randint(${lo}, ${hi}) for _ in range(${count})]`;
const line = `lambda a: f"{len(a)}\\n{' '.join(map(str, a))}\\n"`;

export const more: Problem[] = [
  {
    id: "lc-416", platform: "LeetCode", title: "416. Partition Equal Subset Sum", ...lc("partition-equal-subset-sum"),
    example: "canPartition([1, 5, 11, 5])", starter: "def canPartition(nums):\n    ",
    generate: "lambda rng, n: ([rng.randint(1, 9) for _ in range(rng.randint(1, n))],)",
    state: "can(i, t): whether items from i onward can make exactly t.",
    choice: "Use item i or leave it. Either one working is enough.",
    base: "t = 0 is possible. No items left with t > 0 is not.",
    memo: `def canPartition(nums):
    if sum(nums) % 2:
        return False
    @cache
    def can(i, t):
        if t == 0:
            return True
        if i == len(nums) or t < 0:
            return False
        return can(i + 1, t - nums[i]) or can(i + 1, t)
    return can(0, sum(nums) // 2)
`,
    table: `def canPartition(nums):
    if sum(nums) % 2:
        return False
    half = sum(nums) // 2
    dp = [True] + [False] * half
    for x in nums:
        for t in range(half, x - 1, -1):
            dp[t] = dp[t] or dp[t - x]
    return dp[half]
`,
  },
  {
    id: "lc-518", platform: "LeetCode", title: "518. Coin Change II", ...lc("coin-change-ii"),
    example: "change(5, [1, 2, 5])", starter: "def change(amount, coins):\n    ",
    generate: "lambda rng, n: (rng.randint(0, n * 2), rng.sample(range(1, 9), rng.randint(1, min(n, 4))))",
    state: "ways(i, a): ways to make a using coins from i onward.",
    choice: "Use coin i again, or never use it again. Add both counts.",
    base: "a = 0 is exactly 1 way. No coins left is 0 ways.",
    memo: `def change(amount, coins):
    @cache
    def ways(i, a):
        if a == 0:
            return 1
        if i == len(coins) or a < 0:
            return 0
        return ways(i, a - coins[i]) + ways(i + 1, a)
    return ways(0, amount)
`,
    table: `def change(amount, coins):
    dp = [1] + [0] * amount
    for c in coins:
        for a in range(c, amount + 1):
            dp[a] += dp[a - c]
    return dp[amount]
`,
  },
  {
    id: "at-dp-b", platform: "AtCoder", title: "Educational DP B: Frog 2", ...at("dp_b"),
    example: "frog(3, [10, 30, 40, 50, 20])", starter: "def frog(k, h):\n    ",
    generate: "lambda rng, n: (rng.randint(1, 4), [rng.randint(1, 30) for _ in range(rng.randint(2, n + 2))])",
    state: "cost(i): the cheapest way to reach stone i.",
    choice: "Try every jump length from 1 to K.",
    base: "cost(0) = 0.",
    memo: `def frog(k, h):
    @cache
    def cost(i):
        if i == 0:
            return 0
        return min(cost(j) + abs(h[i] - h[j]) for j in range(max(0, i - k), i))
    return cost(len(h) - 1)
`,
    table: `def frog(k, h):
    dp = [0] * len(h)
    for i in range(1, len(h)):
        dp[i] = min(dp[j] + abs(h[i] - h[j]) for j in range(max(0, i - k), i))
    return dp[-1]
`,
  },
  {
    id: "at-dp-c", platform: "AtCoder", title: "Educational DP C: Vacation", ...at("dp_c"),
    example: "vacation([[10, 40, 70], [20, 50, 80], [30, 60, 90]])", starter: "def vacation(days):\n    ",
    generate: "lambda rng, n: ([[rng.randint(1, 20) for _ in range(3)] for _ in range(rng.randint(1, n))],)",
    state: "best(i, last): the most happiness from day i on, if yesterday was activity `last`.",
    choice: "Pick any of the three activities except yesterday's.",
    base: "No days left: 0.",
    memo: `def vacation(days):
    @cache
    def best(i, last):
        if i == len(days):
            return 0
        return max(days[i][a] + best(i + 1, a) for a in range(3) if a != last)
    return best(0, -1)
`,
    table: `def vacation(days):
    dp = [0, 0, 0]
    for day in days:
        dp = [day[a] + max(dp[b] for b in range(3) if b != a) for a in range(3)]
    return max(dp)
`,
  },
  {
    id: "cf-455a", platform: "Codeforces", title: "455A: Boredom", ...cf(455, "A"),
    example: "boredom([1, 2, 1, 3, 2, 2, 2, 2, 3])", starter: "# a is the list of numbers\ndef boredom(a):\n    ",
    generate: "lambda rng, n: ([rng.randint(1, 8) for _ in range(rng.randint(1, n + 2))],)",
    state: "best(v): the most points from values up to v.",
    choice: "Skip value v, or take every copy of v and give up v - 1.",
    base: "Below the smallest value: 0.",
    memo: `def boredom(a):
    total = Counter(a)
    @cache
    def best(v):
        if v <= 0:
            return 0
        return max(best(v - 1), best(v - 2) + v * total[v])
    return best(max(a))
`,
    table: `def boredom(a):
    total = Counter(a)
    two, one = 0, 0
    for v in range(1, max(a) + 1):
        two, one = one, max(one, two + v * total[v])
    return one
`,
  },
  {
    id: "cf-189a", platform: "Codeforces", title: "189A: Cut Ribbon", ...cf(189, "A"),
    example: "cut(7, 5, 5, 2)", starter: "def cut(n, a, b, c):\n    ",
    generate: "lambda rng, n: (lambda s: (sum(rng.choice(s) for _ in range(rng.randint(1, n))), *s))([rng.randint(1, 7) for _ in range(3)])",
    state: "pieces(x): the most pieces for a ribbon of length x.",
    choice: "The last piece is a, b or c. Keep the best, plus 1.",
    base: "pieces(0) = 0. A length that cannot be cut is minus infinity.",
    memo: `def cut(n, a, b, c):
    @cache
    def pieces(x):
        if x == 0:
            return 0
        return max((1 + pieces(x - p) for p in (a, b, c) if p <= x), default=-inf)
    return pieces(n)
`,
    table: `def cut(n, a, b, c):
    dp = [0] + [-inf] * n
    for x in range(1, n + 1):
        for p in (a, b, c):
            if p <= x:
                dp[x] = max(dp[x], dp[x - p] + 1)
    return dp[n]
`,
  },
];

export const extras: Record<string, Extra> = {
  "lc-70": { edges: "1\n2\n3", large: "lambda rng: (rng.randint(40, 45),)" },
  "lc-198": {
    edges: "[0]\n[5]\n[2, 1]\n[1, 2]\n[2, 1, 1, 2]",
    large: `lambda rng: (${list(100, 0, 400)},)`,
    traps: [
      { name: "taking every other house", why: "The best houses can be two or more apart, so a fixed odd or even pattern misses them.",
        code: "def rob(nums):\n    return max(sum(nums[0::2]), sum(nums[1::2]))\n" },
      { name: "always taking the richest house first", why: "One rich house can block two neighbours that are worth more together.",
        code: "def rob(nums):\n    total, left = 0, set(range(len(nums)))\n    while left:\n        i = max(sorted(left), key=lambda k: nums[k])\n        total += nums[i]\n        left -= {i - 1, i, i + 1}\n    return total\n" },
    ],
  },
  "lc-322": {
    edges: "[2], 3\n[1], 0\n[5], 3\n[2], 4\n[3, 4], 6",
    large: "lambda rng: (rng.sample(range(2, 60), 8), rng.randint(2000, 3000))",
    traps: [
      { name: "greedy: always the biggest coin", why: "Taking the biggest coin can leave an amount that needs many small ones. With coins 1, 3, 4 and amount 6, greedy uses 3 coins but 3 + 3 uses 2.",
        code: "def coinChange(coins, amount):\n    used = 0\n    for c in sorted(coins, reverse=True):\n        used += amount // c\n        amount %= c\n    return used if amount == 0 else -1\n" },
    ],
  },
  "lc-1143": {
    edges: '"a", "a"\n"a", "b"\n"ab", "ba"\n"abc", "abc"',
    large: "lambda rng: tuple(''.join(rng.choice('abcd') for _ in range(300)) for _ in range(2))",
    traps: [
      { name: "counting shared letters", why: "A subsequence must keep the order of letters in both strings.",
        code: "def longestCommonSubsequence(a, b):\n    return sum((Counter(a) & Counter(b)).values())\n" },
    ],
  },
  "lc-72": { edges: '"", ""\n"", "abc"\n"abc", ""\n"a", "a"\n"ab", "ba"', large: "lambda rng: tuple(''.join(rng.choice('abcd') for _ in range(250)) for _ in range(2))" },
  "lc-300": {
    edges: "[7]\n[2, 2, 2]\n[5, 4, 3]\n[1, 2, 3]",
    large: `lambda rng: (${list(600, -1000, 1000)},)`,
    traps: [
      { name: "only counting neighbouring increases", why: "A subsequence may skip elements. It does not have to be one unbroken block.",
        code: "def lengthOfLIS(nums):\n    best = run = 1\n    for a, b in zip(nums, nums[1:]):\n        run = run + 1 if b > a else 1\n        best = max(best, run)\n    return best\n" },
    ],
  },
  "lc-53": {
    edges: "[-1]\n[-3, -2]\n[0]\n[5]",
    large: `lambda rng: (${list(400, -100, 100)},)`,
    traps: [
      { name: "starting the best sum at 0", why: "If every number is negative, the answer is the largest number, not 0. A block cannot be empty.",
        code: "def maxSubArray(nums):\n    best = now = 0\n    for x in nums:\n        now = max(0, now + x)\n        best = max(best, now)\n    return best\n" },
    ],
  },
  "lc-62": { edges: "1, 1\n1, 9\n9, 1\n2, 2", large: "lambda rng: (rng.randint(60, 100), rng.randint(60, 100))" },
  "lc-64": {
    edges: "[[7]]\n[[1, 2, 3]]\n[[1], [2], [3]]",
    large: "lambda rng: ([[rng.randint(0, 100) for _ in range(150)] for _ in range(150)],)",
    traps: [
      { name: "greedy: step to the cheaper neighbour", why: "A cheap step now can lead into expensive cells later.",
        code: "def minPathSum(grid):\n    r = c = 0\n    total = grid[0][0]\n    while r < len(grid) - 1 or c < len(grid[0]) - 1:\n        down = grid[r + 1][c] if r + 1 < len(grid) else inf\n        right = grid[r][c + 1] if c + 1 < len(grid[0]) else inf\n        r, c = (r + 1, c) if down < right else (r, c + 1)\n        total += grid[r][c]\n    return total\n" },
    ],
  },
  "lc-416": { edges: "[1]\n[2, 2]\n[1, 2, 5]\n[3, 3, 3, 4, 5]", large: `lambda rng: (${list(150, 1, 100)},)` },
  "lc-518": { edges: "0, [7]\n3, [2]\n10, [10]", large: "lambda rng: (rng.randint(3000, 5000), rng.sample(range(1, 50), 8))" },
  "at-dp-a": { edges: "[5, 5]\n[1, 100]\n[10, 30, 40, 20]", large: `lambda rng: (${list(400, 1, 10000)},)`, stdinFormat: line },
  "at-dp-b": {
    edges: "1, [1, 9]\n4, [10, 30]\n3, [10, 20, 10]", large: `lambda rng: (rng.randint(20, 80), ${list(400, 1, 10000)})`,
    stdinFormat: `lambda k, h: f"{len(h)} {k}\\n{' '.join(map(str, h))}\\n"`,
  },
  "at-dp-c": {
    edges: "[[1, 2, 3]]\n[[9, 0, 0], [9, 0, 0]]", large: "lambda rng: ([[rng.randint(1, 10000) for _ in range(3)] for _ in range(400)],)",
    stdinFormat: `lambda d: f"{len(d)}\\n" + "".join(f"{a} {b} {c}\\n" for a, b, c in d)`,
  },
  "at-dp-d": {
    edges: "[5], [10], 4\n[5], [10], 5\n[1, 1, 1], [1, 2, 3], 2",
    large: "lambda rng: ([rng.randint(1, 500) for _ in range(100)], [rng.randint(1, 1000000) for _ in range(100)], 3000)",
    stdinFormat: `lambda w, v, c: f"{len(w)} {c}\\n" + "".join(f"{a} {b}\\n" for a, b in zip(w, v))`,
    traps: [
      { name: "greedy: best value per unit of weight first", why: "A high ratio item can leave room that nothing else fills.",
        code: "def knapsack(weights, values, capacity):\n    total = 0\n    for w, v in sorted(zip(weights, values), key=lambda p: -p[1] / p[0]):\n        if w <= capacity:\n            capacity -= w\n            total += v\n    return total\n" },
    ],
  },
  "cf-455a": { edges: "[1]\n[5, 5, 5]\n[1, 2]", large: `lambda rng: (${list(2000, 1, 2000)},)`, stdinFormat: line },
  "cf-189a": {
    edges: "5, 5, 3, 2\n7, 5, 5, 2\n4, 4, 4, 4\n6, 1, 1, 1", large: "lambda rng: (rng.randint(3000, 4000), 1, rng.randint(2, 50), rng.randint(2, 50))",
    stdinFormat: `lambda n, a, b, c: f"{n} {a} {b} {c}\\n"`,
    traps: [
      { name: "greedy: cut the shortest piece as often as possible", why: "The shortest length may leave a remainder that cannot be cut.",
        code: "def cut(n, a, b, c):\n    count = 0\n    for p in sorted((a, b, c)):\n        count += n // p\n        n %= p\n    return count\n" },
    ],
  },
};
