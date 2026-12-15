export interface Example {
  name: string;
  call: string;
  code: string;
  stdin?: string;
}

export const examples: Example[] = [
  {
    name: "Fibonacci, no memo",
    call: "fib(4)",
    code: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)
`,
  },
  {
    name: "Fibonacci, with memo",
    call: "fib(8)",
    code: `from functools import lru_cache

@lru_cache(maxsize=None)
def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)
`,
  },
  {
    name: "Coin change",
    call: "fewest(7)",
    code: `COINS = [1, 3, 4]

def fewest(amount):
    if amount == 0:
        return 0
    return 1 + min(fewest(amount - c) for c in COINS if c <= amount)
`,
  },
  {
    name: "Grid paths",
    call: "paths(3, 3)",
    code: `def paths(r, c):
    if r == 0 or c == 0:
        return 1
    return paths(r - 1, c) + paths(r, c - 1)
`,
  },
  {
    name: "LCS, LeetCode style",
    call: 'Solution().longestCommonSubsequence("abcde", "ace")',
    code: `class Solution:
    def longestCommonSubsequence(self, a: str, b: str) -> int:
        memo = {}

        def solve(i, j):
            if i == len(a) or j == len(b):
                return 0
            if (i, j) not in memo:
                if a[i] == b[j]:
                    memo[i, j] = 1 + solve(i + 1, j + 1)
                else:
                    memo[i, j] = max(solve(i + 1, j), solve(i, j + 1))
            return memo[i, j]

        return solve(0, 0)
`,
  },
  {
    name: "Subset sum",
    call: "reach(0, 9)",
    code: `nums = [3, 4, 5, 2]

def reach(i, left):
    if left == 0:
        return True
    if i == len(nums) or left < 0:
        return False
    return reach(i + 1, left - nums[i]) or reach(i + 1, left)
`,
  },
  {
    name: "Fibonacci, tabulation",
    call: "fib(8)",
    code: `def fib(n):
    dp = [0] * (n + 1)
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]
`,
  },
  {
    name: "Fibonacci, space optimised",
    call: "",
    stdin: "8",
    code: `n = int(input("Enter the number of terms: "))

a, b = 0, 1
for _ in range(n):
    print(a, end=" ")
    a, b = b, a + b
`,
  },
  {
    name: "Coin change, tabulation",
    call: "coin_change([1, 3, 4], 7)",
    code: `def coin_change(coins, amount):
    dp = [0] + [inf] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount]
`,
  },
  {
    name: "LCS, tabulation",
    call: 'lcs("abcde", "ace")',
    code: `def lcs(a, b):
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
];
