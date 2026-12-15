import { more } from "./extras";

/** Popular DP problems. Titles and links only: statements stay on the original sites.
 *  Reference solutions and input generators were written for this project. */
export interface Problem {
  id: string;
  platform: "LeetCode" | "AtCoder" | "Codeforces";
  title: string;
  url: string;
  match: RegExp;
  example: string; // also fixes the function name and argument order
  starter: string;
  generate: string; // Python: (rng, size) -> tuple of arguments
  state: string;
  choice: string;
  base: string;
  memo: string; // recursive reference
  table: string; // bottom-up reference
}

const lc = (slug: string) => ({ url: `https://leetcode.com/problems/${slug}/`, match: new RegExp(`leetcode\\.(com|cn)/problems/${slug}(/|$|\\?)`, "i") });
const at = (task: string) => ({ url: `https://atcoder.jp/contests/dp/tasks/${task}`, match: new RegExp(`atcoder\\.jp/contests/dp/tasks/${task}`, "i") });

const nums = (lo: number, hi: string) => `[rng.randint(${lo}, ${hi}) for _ in range(rng.randint(1, n))]`;

const core: Problem[] = [
  {
    id: "lc-70", platform: "LeetCode", title: "70. Climbing Stairs", ...lc("climbing-stairs"),
    example: "climbStairs(5)", starter: "def climbStairs(n):\n    ",
    generate: "lambda rng, n: (rng.randint(1, n * 3),)",
    state: "ways(i): the number of ways to reach step i.",
    choice: "The last move was 1 step or 2 steps, so add ways(i-1) and ways(i-2).",
    base: "ways(0) = ways(1) = 1.",
    memo: `@cache
def ways(i):
    if i <= 1:
        return 1
    return ways(i - 1) + ways(i - 2)

def climbStairs(n):
    return ways(n)
`,
    table: `def climbStairs(n):
    dp = [1] * (n + 1)
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]
`,
  },
  {
    id: "lc-198", platform: "LeetCode", title: "198. House Robber", ...lc("house-robber"),
    example: "rob([2, 7, 9, 3, 1])", starter: "def rob(nums):\n    ",
    generate: `lambda rng, n: (${nums(0, "20")},)`,
    state: "best(i): the most money from house i to the end.",
    choice: "Skip house i, or take it and jump to i+2.",
    base: "Past the last house there is nothing: 0.",
    memo: `def rob(nums):
    @cache
    def best(i):
        if i >= len(nums):
            return 0
        return max(best(i + 1), nums[i] + best(i + 2))
    return best(0)
`,
    table: `def rob(nums):
    dp = [0] * (len(nums) + 2)
    for i in range(len(nums) - 1, -1, -1):
        dp[i] = max(dp[i + 1], nums[i] + dp[i + 2])
    return dp[0]
`,
  },
  {
    id: "lc-322", platform: "LeetCode", title: "322. Coin Change", ...lc("coin-change"),
    example: "coinChange([1, 3, 4], 6)", starter: "def coinChange(coins, amount):\n    ",
    generate: "lambda rng, n: (rng.sample(range(1, 12), rng.randint(1, min(n, 4))), rng.randint(0, n * 3))",
    state: "need(a): the fewest coins that make amount a.",
    choice: "Try every coin as the last one: 1 + need(a - coin).",
    base: "need(0) = 0. An amount that cannot be made is infinity, reported as -1.",
    memo: `def coinChange(coins, amount):
    @cache
    def need(a):
        if a == 0:
            return 0
        return min((1 + need(a - c) for c in coins if c <= a), default=inf)
    return -1 if need(amount) == inf else need(amount)
`,
    table: `def coinChange(coins, amount):
    dp = [0] + [inf] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] == inf else dp[amount]
`,
  },
  {
    id: "lc-1143", platform: "LeetCode", title: "1143. Longest Common Subsequence", ...lc("longest-common-subsequence"),
    example: 'longestCommonSubsequence("abcde", "ace")', starter: "def longestCommonSubsequence(text1, text2):\n    ",
    generate: "lambda rng, n: tuple(''.join(rng.choice('abc') for _ in range(rng.randint(1, n))) for _ in range(2))",
    state: "lcs(i, j): the answer for text1 from i and text2 from j.",
    choice: "If the letters match, use both. Otherwise drop one of them and keep the better result.",
    base: "If either string is used up: 0.",
    memo: `def longestCommonSubsequence(a, b):
    @cache
    def lcs(i, j):
        if i == len(a) or j == len(b):
            return 0
        if a[i] == b[j]:
            return 1 + lcs(i + 1, j + 1)
        return max(lcs(i + 1, j), lcs(i, j + 1))
    return lcs(0, 0)
`,
    table: `def longestCommonSubsequence(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[len(a)][len(b)]
`,
  },
  {
    id: "lc-72", platform: "LeetCode", title: "72. Edit Distance", ...lc("edit-distance"),
    example: 'minDistance("horse", "ros")', starter: "def minDistance(word1, word2):\n    ",
    generate: "lambda rng, n: tuple(''.join(rng.choice('abc') for _ in range(rng.randint(0, n))) for _ in range(2))",
    state: "d(i, j): edits to turn word1 from i into word2 from j.",
    choice: "Matching letters cost nothing. Otherwise 1 + the cheapest of replace, delete, insert.",
    base: "If one word is used up, the cost is the length left in the other.",
    memo: `def minDistance(a, b):
    @cache
    def d(i, j):
        if i == len(a):
            return len(b) - j
        if j == len(b):
            return len(a) - i
        if a[i] == b[j]:
            return d(i + 1, j + 1)
        return 1 + min(d(i + 1, j + 1), d(i + 1, j), d(i, j + 1))
    return d(0, 0)
`,
    table: `def minDistance(a, b):
    dp = [[i + j for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
    return dp[len(a)][len(b)]
`,
  },
  {
    id: "lc-300", platform: "LeetCode", title: "300. Longest Increasing Subsequence", ...lc("longest-increasing-subsequence"),
    example: "lengthOfLIS([10, 9, 2, 5, 3, 7])", starter: "def lengthOfLIS(nums):\n    ",
    generate: `lambda rng, n: (${nums(-5, "15")},)`,
    state: "end(i): the longest increasing run of picks that ends at index i.",
    choice: "Extend any earlier j with nums[j] < nums[i].",
    base: "Every element alone has length 1.",
    memo: `def lengthOfLIS(nums):
    @cache
    def end(i):
        return 1 + max((end(j) for j in range(i) if nums[j] < nums[i]), default=0)
    return max(end(i) for i in range(len(nums)))
`,
    table: `def lengthOfLIS(nums):
    dp = [1] * len(nums)
    for i in range(len(nums)):
        for j in range(i):
            if nums[j] < nums[i]:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp)
`,
  },
  {
    id: "lc-53", platform: "LeetCode", title: "53. Maximum Subarray", ...lc("maximum-subarray"),
    example: "maxSubArray([-2, 1, -3, 4, -1, 2])", starter: "def maxSubArray(nums):\n    ",
    generate: `lambda rng, n: (${nums(-10, "10")},)`,
    state: "end(i): the best sum of a block that ends at index i.",
    choice: "Start fresh at i, or join the block ending at i-1.",
    base: "end(0) = nums[0].",
    memo: `def maxSubArray(nums):
    @cache
    def end(i):
        if i == 0:
            return nums[0]
        return max(nums[i], end(i - 1) + nums[i])
    return max(end(i) for i in range(len(nums)))
`,
    table: `def maxSubArray(nums):
    dp = nums[:]
    for i in range(1, len(nums)):
        dp[i] = max(nums[i], dp[i - 1] + nums[i])
    return max(dp)
`,
  },
  {
    id: "lc-62", platform: "LeetCode", title: "62. Unique Paths", ...lc("unique-paths"),
    example: "uniquePaths(3, 4)", starter: "def uniquePaths(m, n):\n    ",
    generate: "lambda rng, n: (rng.randint(1, n), rng.randint(1, n))",
    state: "paths(r, c): routes from the start to cell (r, c).",
    choice: "Arrive from above or from the left, so add the two.",
    base: "The first row and column have exactly 1 route.",
    memo: `def uniquePaths(m, n):
    @cache
    def paths(r, c):
        if r == 0 or c == 0:
            return 1
        return paths(r - 1, c) + paths(r, c - 1)
    return paths(m - 1, n - 1)
`,
    table: `def uniquePaths(m, n):
    dp = [[1] * n for _ in range(m)]
    for r in range(1, m):
        for c in range(1, n):
            dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
    return dp[m - 1][n - 1]
`,
  },
  {
    id: "lc-64", platform: "LeetCode", title: "64. Minimum Path Sum", ...lc("minimum-path-sum"),
    example: "minPathSum([[1, 3, 1], [1, 5, 1]])", starter: "def minPathSum(grid):\n    ",
    generate: "lambda rng, n: ((lambda w: [[rng.randint(0, 9) for _ in range(w)] for _ in range(rng.randint(1, min(n, 5)))])(rng.randint(1, min(n, 5))),)",
    state: "cost(r, c): the cheapest way to reach cell (r, c).",
    choice: "Come from above or the left, whichever is cheaper, then add this cell.",
    base: "The start costs grid[0][0].",
    memo: `def minPathSum(grid):
    @cache
    def cost(r, c):
        if r < 0 or c < 0:
            return inf
        if r == 0 and c == 0:
            return grid[0][0]
        return grid[r][c] + min(cost(r - 1, c), cost(r, c - 1))
    return cost(len(grid) - 1, len(grid[0]) - 1)
`,
    table: `def minPathSum(grid):
    dp = [[inf] * len(grid[0]) for _ in grid]
    for r in range(len(grid)):
        for c in range(len(grid[0])):
            best = 0 if r == c == 0 else min(dp[r - 1][c] if r else inf, dp[r][c - 1] if c else inf)
            dp[r][c] = grid[r][c] + best
    return dp[-1][-1]
`,
  },
  {
    id: "at-dp-a", platform: "AtCoder", title: "Educational DP A: Frog 1", ...at("dp_a"),
    example: "frog([10, 30, 40, 20])", starter: "# h is the list of heights\ndef frog(h):\n    ",
    generate: "lambda rng, n: ([rng.randint(1, 30) for _ in range(rng.randint(2, n + 1))],)",
    state: "cost(i): the cheapest way to reach stone i.",
    choice: "Jump from i-1 or i-2, paying the height difference.",
    base: "cost(0) = 0.",
    memo: `def frog(h):
    @cache
    def cost(i):
        if i == 0:
            return 0
        best = cost(i - 1) + abs(h[i] - h[i - 1])
        if i > 1:
            best = min(best, cost(i - 2) + abs(h[i] - h[i - 2]))
        return best
    return cost(len(h) - 1)
`,
    table: `def frog(h):
    dp = [0] * len(h)
    for i in range(1, len(h)):
        dp[i] = dp[i - 1] + abs(h[i] - h[i - 1])
        if i > 1:
            dp[i] = min(dp[i], dp[i - 2] + abs(h[i] - h[i - 2]))
    return dp[-1]
`,
  },
  {
    id: "at-dp-d", platform: "AtCoder", title: "Educational DP D: Knapsack 1", ...at("dp_d"),
    example: "knapsack([3, 4, 5], [30, 50, 60], 8)", starter: "def knapsack(weights, values, capacity):\n    ",
    generate: "lambda rng, n: (lambda k: ([rng.randint(1, 8) for _ in range(k)], [rng.randint(1, 20) for _ in range(k)], rng.randint(1, n * 2 + 2)))(rng.randint(1, min(n, 6)))",
    state: "best(i, room): the most value from item i onward with this much room.",
    choice: "Leave item i, or take it if it fits.",
    base: "No items left: 0.",
    memo: `def knapsack(weights, values, capacity):
    @cache
    def best(i, room):
        if i == len(weights):
            return 0
        result = best(i + 1, room)
        if weights[i] <= room:
            result = max(result, values[i] + best(i + 1, room - weights[i]))
        return result
    return best(0, capacity)
`,
    table: `def knapsack(weights, values, capacity):
    dp = [0] * (capacity + 1)
    for w, v in zip(weights, values):
        for room in range(capacity, w - 1, -1):
            dp[room] = max(dp[room], dp[room - w] + v)
    return dp[capacity]
`,
  },
];

export const library: Problem[] = [...core, ...more];

/** Suggest a problem from the function name in pasted code. */
export function detectFromCode(code: string): Problem | null {
  const names = [...code.matchAll(/def\s+(\w+)\s*\(/g)].map((m) => m[1]);
  const hits = library.filter((p) => names.includes(p.example.slice(0, p.example.indexOf("("))));
  return hits.length === 1 ? hits[0] : null; // "frog" fits two problems, so stay quiet
}

export interface Detected {
  platform: string;
  name: string;
  problem: Problem | null;
}

/** Recognise a problem link. Nothing is fetched from the site. */
export function detect(link: string): Detected | null {
  const text = link.trim();
  const known = library.find((p) => p.match.test(text));
  if (known) return { platform: known.platform, name: known.title, problem: known };
  const shapes: [string, RegExp][] = [
    ["LeetCode", /leetcode\.(?:com|cn)\/problems\/([\w-]+)/i],
    ["AtCoder", /atcoder\.jp\/contests\/[\w-]+\/tasks\/([\w-]+)/i],
    ["Codeforces", /codeforces\.com\/(?:contest\/(\d+\/problem\/\w+)|problemset\/problem\/(\d+\/\w+)|gym\/(\d+\/problem\/\w+))/i],
    ["CodeChef", /codechef\.com\/(?:[\w-]+\/)?problems\/([\w-]+)/i],
  ];
  for (const [platform, shape] of shapes) {
    const m = text.match(shape);
    if (m) return { platform, name: (m[1] ?? m[2] ?? m[3]).replace("/problem", ""), problem: null };
  }
  return null;
}
