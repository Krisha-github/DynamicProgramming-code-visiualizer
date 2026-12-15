<div align="center">

# DP Lens

**A place to run your own dynamic programming code, watch it think, and find the input where it goes wrong.**

[![Live Demo](https://img.shields.io/badge/%E2%96%B6%20LIVE%20DEMO-dp--lens.amplify.app-6C5CE7?style=for-the-badge)](https://dp-lens.amplify.app)

[![How to Navigate](https://img.shields.io/badge/How%20to%20Navigate-A29BFE?style=for-the-badge)](README.md#how-to-navigate-dp-lens)
[![Features](https://img.shields.io/badge/Features-74B9FF?style=for-the-badge)](README.md#features)
[![Setup](https://img.shields.io/badge/Installation%20%2F%20Setup-55EFC4?style=for-the-badge&labelColor=444)](docs/SETUP.md)
[![How it works](https://img.shields.io/badge/How%20it%20works-FFB8D1?style=for-the-badge)](docs/HOW_IT_WORKS.md)

<sub>Buttons not showing? [Live demo](https://dp-lens.amplify.app) · [How to navigate](README.md#how-to-navigate-dp-lens) · [Features](README.md#features) · [Setup](docs/SETUP.md)</sub>

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Pyodide](https://img.shields.io/badge/Python%20in%20the%20browser-Pyodide-FFD43B?logo=python&logoColor=black)](https://pyodide.org)
[![AWS Amplify](https://img.shields.io/badge/AWS-Amplify-FF9900?logo=awsamplify&logoColor=white)](https://aws.amazon.com/amplify/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](LICENSE)

<img src="docs/screenshot.png" alt="DP Lens showing a House Robber solution that fails on the input [1, 0, 0, 1]" width="900">

</div>

## Contents

- [What DP Lens is](#what-dp-lens-is)
- [Features](#features)
- [How to navigate DP Lens](#how-to-navigate-dp-lens)
- [The visualisation panel in detail](#the-visualisation-panel-in-detail)
- [Using DP Lens to prepare for DP](#using-dp-lens-to-prepare-for-dp)
- [Supported problems and links](#supported-problems-and-links)
- [Limitations](#limitations)
- [Installation and setup](#installation-and-setup)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Why this exists](#why-this-exists)
- [Contributing](#contributing)
- [License](#license)

## What DP Lens is

Most dynamic programming resources show you a finished solution and then animate it. That is useful once you already understand the idea, but it does not help much when your own attempt is wrong and you cannot see why. DP Lens is built around your attempt instead. You paste your own Python code, the app runs it in your browser, and you can watch what it does: recursive calls branching into a tree, repeated work being highlighted, or a table filling in one line of code at a time.

It is not limited to a handful of built-in problems with fixed animations. Whatever Python you paste is what gets visualised, whether it is a recursive function, a memoised one, a bottom-up table, or a space-optimised loop. On top of that, there is a checker that takes your solution to a problem and searches for an input where it gives a different answer from a correct solution, then shows you both runs so that you can compare how they think.

Everything runs client-side. Your code is executed by [Pyodide](https://pyodide.org) (Python compiled to WebAssembly) inside a background Web Worker, so it is never sent to a server and an infinite loop cannot freeze the page.

SEE THE DEMO VIDEO ON YOUTUBE: https://www.youtube.com/watch?v=Kw1OvYropvA&t=3s

## Features

**Check my solution.** Paste a problem link and your Python solution, and DP Lens runs it against a reference on edge cases, many random inputs and a few large inputs. When it finds a disagreement it shrinks the input to something small enough to work out by hand. If your answers match a well-known wrong idea, such as a greedy choice where one does not work, it names that idea and explains why it fails. It also reports solutions that are too slow, and for recursive code it points out when the same states are being solved repeatedly.

**Visualise your own code.** The Visualise code tab runs any Python you paste. Recursive functions are drawn as a call tree that you can replay step by step, with an explanation in plain words for each step. Code without recursion, such as tabulation with `dp[i]` or `dp[r][c]`, is stepped line by line while its lists and grids fill in, with the cells being read highlighted.

**Explore the correct solution.** When a check fails, you can watch your own solution and the correct one on the same failing input. The correct solution is optional: you can ask for hints about the state, the choices and the base cases first, and open the full code and replay only when you want to. You can also paste your own correct solution to compare against.

**Recursion in action.** The tree shows every call, which ones were solved for the first time, which were solved again, and which came from a cache. The summary below it states how many calls were made for how many different states and how many calls a memo would have saved. If a function returns different values for the same arguments, the app warns that caching it would be wrong.

**DP tables.** When the arguments of a recursive function are small integers, the same states are also shown as a table, which connects the recursive view to the bottom-up one. Tabulation code shows its own tables as it builds them. The Guided tables tab goes further for six classic problems, where you choose the input and the app builds the table for it cell by cell.

**Predict mode.** Both the tree viewer and the line-by-line viewer have a predict toggle. The app pauses before a value appears and asks you what it will be, which is a better test of understanding than watching an animation.

**Problem links.** You can paste a link from LeetCode, AtCoder, Codeforces or CodeChef. For 17 problems the app recognises the problem and already has a reference to compare with. For other problems it recognises the platform and problem name, and you paste a correct solution to compare against. [More below.](#supported-problems-and-links)

**Light and dark themes**, saved in your browser, and a layout that works on a phone.

**Optional accounts.** If you sign in, your predictions in Predict mode are saved, and the Guided tables tab can show where people commonly get stuck. Nothing about your code is stored, and the app is fully usable without an account.

## How to navigate DP Lens

The steps below follow the live app at [dp-lens.amplify.app](https://dp-lens.amplify.app). There are three tabs along the top, and the theme button and sign-in button sit at the right.

### 1. Open the app

The app opens on the **Check my solution** tab with a deliberately wrong House Robber solution already filled in, so you can see what a result looks like before you paste anything. Python loads the first time you run something, which takes a few seconds.

<!-- Add a screenshot of the first screen here: docs/img/01-first-screen.png -->

### 2. Bring in a problem

In **Check my solution**, paste a problem link into the **Problem link** box. If the problem is in the library, a banner says *"Are you solving … ? Try it yourself first, then check it here."* with a link to open the problem on its own site. You can also choose a problem from the **Or pick from the library** list. If you have already pasted some code and the box is empty, the app can guess the problem from your function name and ask *"Are you solving …?"* with a **Yes, check my code** button.

For a problem that is not in the library, a **Correct solution** box and a **One example call** box appear. Paste a correct solution that takes the same arguments as yours and one call such as `solve([2, 7, 9], 5)`.

### 3. Paste your solution and find where it fails

Write or paste your Python in the editor and press **Find where it fails**. You can add your own test inputs in the box underneath, one set of arguments per line. A failing input appears in a pink panel with your answer and the correct answer. If the failure matches a known wrong idea, a short note explains the idea. If nothing fails, the panel says no failing input was found, which is not a guarantee of correctness (see [limitations](#limitations)).

<!-- Add a screenshot of a failing result here: docs/img/02-failing-input.png -->

### 4. Watch your solution and the correct one

After a failure, two buttons appear: **Watch my solution on this input** and a hint button. The hint button walks through three hints (*what should a state mean?*, *what are the choices?*, *what are the base cases?*) and then offers **Show the correct solution**. Once that is revealed, **Watch the correct solution** replays the reference on the same input, and a **Correct code** section shows its source. If you pasted your own correct solution, it is used directly and the hints are skipped.

### 5. Read the visualisation

For recursive code, you see a call tree. Press **Next step** to move through the run, or **Play** to let it advance on its own, and drag the slider to jump around. Answers travel up the tree from the bottom boxes to the box that asked the question, and the panel under the tree says in words what just happened. A **How to read this picture** section above the tree explains the colours. Loop code shows the code with the current line highlighted, and the lists and grids update below it, with **Back**, **Play** and **Step** controls.

### 6. Open the dedicated visualisation tab

The **Visualise code** tab is the same viewer without the checking part. Use it when you only want to understand a piece of code. Choose something from **Start from an example** (Fibonacci with and without memo, coin change, grid paths, LCS, subset sum, and tabulation versions of several of these) or paste your own code, type the call to run in the **Call to run** box (for example `fib(6)`), and press **Visualise**. If your code reads input with `input()`, an input box appears for it.

<!-- Add a screenshot of the recursion tree here: docs/img/03-recursion-tree.png -->

### 7. Create and inspect tables

For a table you build yourself, there are two routes. In **Visualise code**, paste tabulation code and the table fills in as the lines run, so you see exactly how your own `dp` array evolves. In **Guided tables**, pick one of six problems (Climbing Stairs, House Robber, Coin Change, Longest Common Subsequence, Edit Distance, 0/1 Knapsack), change the input values, press **Build table**, and then use **Watch** to see each cell filled along with the cells it depends on, or **Predict** to choose the cells and type the value yourself. A **Recurrence and code** section shows the recurrence together with C++ and Python solutions.

<!-- Add a screenshot of a guided table here: docs/img/04-guided-table.png -->

### 8. Compare your understanding with the correct approach

A good loop is to attempt a problem on its own site, paste your attempt into **Check my solution**, read the failing input, turn on predict mode while you watch your own run, and only then open the hints and the correct solution. The point is to find the exact place where your idea and the correct one diverge, rather than to read the answer.

## The visualisation panel in detail

The viewer on the right-hand side of both **Check my solution** and **Visualise code** is where most of the explanation happens. It appears after you run something, and its content depends on the kind of code.

For recursive code it contains the call tree, an explanation box, a summary and a table view. In the tree, each box is one call, with its arguments and, once finished, its return value. Colours distinguish a call solved for the first time from one solved again and one answered from a cache, and a dashed border marks a call that is still waiting on smaller calls. The explanation box names the current call and says in plain words what it is waiting for and where its answer goes. When the arguments are small integers, a table shows the same states as a grid, which is the bridge from the recursive view to a bottom-up table. The summary reports the number of calls, the number of distinct states and how much a memo would save.

For code without recursion, it shows the source with the current line highlighted, the variables as lists and grids with changed cells and cells read by the current line marked, and a short note of how much memory the lists and tables hold. It does not match your steps against the reference's steps unless the two define the same states, so if your approach is built differently, the app says so rather than pretending to line them up.

Both viewers have a **Predict** toggle (labelled *Predict return values* for trees and *Predict table values* for loops), a speed slider and a position slider.

## Using DP Lens to prepare for DP

You do not need a failing solution to get value from it. If you are learning DP from scratch, start with the examples in **Visualise code**: run Fibonacci without a memo to see the repeated work, then the same function with a memo to see it disappear, and then the tabulation version to see how the same states get filled bottom-up. That sequence is the core of the move from recursion to memoisation to tabulation.

For practice, take a problem you are working on from a coding site, solve it there, and then paste your solution into **Check my solution**, even if it was accepted. The random and large inputs sometimes expose a weakness that the site's tests did not, and the call tree will tell you if your solution makes far more calls than it has distinct states. When you are stuck on the state definition itself, the **Guided tables** tab and the hint ladder are meant for that, since both ask what a state means before they ask for a value. None of this replaces working problems yourself, and the checker's tests are its own, so keep submitting on the original platform.

## Supported problems and links

The link box recognises LeetCode (`leetcode.com/problems/...`), AtCoder (`atcoder.jp/contests/.../tasks/...`), Codeforces (contest, problemset and gym problem links) and CodeChef (`codechef.com/problems/...`) URLs. It only reads the link to identify the problem; DP Lens does not download or display problem statements, and it only opens the problem on the original site through a link.

The built-in library, with reference solutions and test generators, currently covers these 17 problems:

| Platform | Problems |
|---|---|
| LeetCode | 70 Climbing Stairs, 198 House Robber, 322 Coin Change, 518 Coin Change II, 1143 Longest Common Subsequence, 72 Edit Distance, 300 Longest Increasing Subsequence, 53 Maximum Subarray, 62 Unique Paths, 64 Minimum Path Sum, 416 Partition Equal Subset Sum |
| AtCoder (Educational DP Contest) | A Frog 1, B Frog 2, C Vacation, D Knapsack 1 |
| Codeforces | 455A Boredom, 189A Cut Ribbon |

Problems from AtCoder and Codeforces are normally full programs that read from standard input. DP Lens feeds such programs generated input and compares what they print. A CodeChef link is recognised, but there are no CodeChef problems in the library yet, so you paste a correct solution to compare against.

## Limitations

- **Python only.** C++ and other languages cannot be run. The Guided tables tab does show C++ code next to the Python, but only as reading material.
- **The tests are DP Lens's own,** not a judge's hidden tests. A solution that passes here can still fail on a platform, so the result means "no failing input found", not "correct". Random inputs are generated up to a modest size, and a small set of large inputs per library problem is used.
- **Recording limits.** The visualiser records up to 1,500 recursive calls (depth 150) or 2,000 loop steps. Larger runs stop with a message.
- **Time limits.** Code that does not finish within a few seconds on one input is reported as too slow or stuck.
- **A recursive function that also contains loops** is shown as a call tree, so its loops are not stepped through.
- Generator and `async` functions, and packages outside Python's standard library, are not supported.
- **Unknown problems need a correct solution** and one example call from you, because DP Lens only has references for the library above.
- The first run downloads Python (Pyodide) from the jsDelivr CDN, so it needs an internet connection.

## Installation and setup

### Prerequisites

- Node.js 22.12 or later (the `engines` field in `package.json`), with npm
- For the optional backend: the AWS CLI (2.43.0 or later), an AWS account, and Docker for running the backend locally

### Run the app locally

The visualiser, the checker and Guided tables all work without a backend.

```bash
npm install
npm run dev
```

Then open the address Vite prints, normally `http://localhost:5173`.

### Run the tests and build

```bash
npm test          # 25 tests with Vitest
npm run build     # type-checks with tsc, then builds into dist/
npm run preview   # serves the production build locally
```

### Environment variables and the backend

Sign-in and saved predictions use an Amplify backend and need two values that the Amplify build provides automatically:

| Variable | Purpose |
|---|---|
| `AMPLIFY_BACKEND_URL` | The address of the Amplify backend |
| `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | A publishable key, safe to include in a browser bundle, limited by row-level security |

`vite.config.ts` reads these from the process environment at build time, and `src/backend.ts` disables accounts when they are empty. Vite does not copy a `.env` file into `process.env` for this config, so for a manual build you would set them in the shell, for example `AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... npm run build`, and never commit real values. To run with a local backend instead, use the Amplify CLI:

```bash
aws amplifygen3 local run    # needs Docker; starts the local backend and the app
```

The database schema is in `migrations/` (a copy of `db/schema.sql`) and defines one `attempts` table with row-level security and a `sticking_points` function that returns only anonymous totals and hides groups with fewer than three people.

## Project structure

```
src/
  App.tsx                 tabs, theme button, account button
  check/                  "Check my solution": library, extras (edge and large inputs, wrong-idea matchers), search, CheckLab
  codelab/                "Visualise code": editor, examples, tree and step viewers
  player/Player.tsx       replay controls, predict mode, plain-words explanation
  python/                 Pyodide worker, tracer.py (records calls and steps), checker.py (compares solutions)
  Lab.tsx, problems.ts    "Guided tables"
  backend.ts, Account.tsx optional sign-in and saved predictions
migrations/               SQL applied by Amplify on deploy
db/schema.sql             the same schema, kept for reference
tests/                    Vitest tests for problems, tracer and checker
docs/                     HOW_IT_WORKS.md, SETUP.md, article draft
```

[`docs/HOW_IT_WORKS.md`](docs/HOW_IT_WORKS.md) explains the tracer and the checker step by step and is the best place to start if you want to read the code.

## Deployment

DP Lens is hosted on [AWS Amplify](https://aws.amazon.com/amplify/) on the Basic free plan, in the `ap-southeast-2` region. The deployed app is at [dp-lens.amplify.app](https://dp-lens.amplify.app). With the AWS CLI signed in (`aws login`), deploying is:

```bash
aws amplifygen3 deploy                   # preview environment
aws amplifygen3 deploy --env production  # production environment
```

Preview and production have separate databases and users. On the free plan the backend pauses after seven days without use and can be restored with `aws amplifygen3 backend resume`; the visualiser and checker keep working while it is paused, because they run entirely in the browser. [`docs/SETUP.md`](docs/SETUP.md) has the full walkthrough.

## Why this exists

DP Lens began from the observation that a finished DP solution is short and easy to read, yet writing one from a blank page is hard, because the real work is deciding what a state means and which earlier states it depends on. Animations of a correct solution do not show that decision. Showing where your own attempt departs from a correct one, on an input small enough to reason about, comes closer to it.

It is aimed at students learning DP, people revising for interviews or contests, and anyone who wants to see what a piece of recursive code really does.

## Contributing

Contributions are welcome. A good first contribution is adding a problem to the library: add an entry with a reference solution and an input generator in `src/check/library.ts` or `src/check/extras.ts`, then run `npm test`, which checks that the recursive and tabulated references agree and that the listed wrong ideas are really caught. Please open an issue before starting anything large.

## License

Released under the [MIT License](LICENSE).
