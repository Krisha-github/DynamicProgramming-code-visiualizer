# How DP Lens works

Read this with the code open. The order below follows one click of **Visualise**.

## The big picture
```
Editor ──code + call──> Web Worker (Python) ──list of calls──> analyze.ts ──> tree, table, numbers
```
Nothing about your code is sent to a server. Python runs inside the browser.

## 1. Running Python in a browser
`src/python/worker.ts`, `src/python/runner.ts`

- **Pyodide** is the normal Python interpreter compiled to WebAssembly, so a browser can run it.
  It is downloaded from the jsDelivr CDN on first use.
- It runs in a **Web Worker**, a background thread. If your code loops forever, the page stays
  responsive and `runner.ts` kills the worker after 6 seconds.

## 2. Recording the calls
`src/python/tracer.py` (the most important file, and it is plain Python)

A decorator is a function that wraps another function. The tracer adds two to every function you write:

```python
@__trace__        # outermost: runs on EVERY call, notes arguments and return value
@lru_cache        # yours, if you have one
@__body__         # innermost: runs only if the real function body runs
def fib(n): ...
```
If `__trace__` saw a call but `__body__` did not run, the cache answered it.

You did not type those decorators. The `Instrument` class adds them by editing the **AST**
(abstract syntax tree), Python's structured form of your source code, before running it.

Each call becomes one record:
```python
{"id": 3, "parent": 2, "fn": "fib", "args": [{"name": "n", "value": "4"}],
 "start": 4, "end": 11, "ret": "3", "ran": True}
```
`parent` is whatever call was on top of the stack. `start` and `end` come from a counter, which
is what lets the app replay the run.

Safety limits: 1,500 calls and depth 150. They raise `Stop`, which inherits from `BaseException`
so that `except Exception` in your code cannot swallow it.

## 3. Turning records into insight
`src/python/analyze.ts`

- A **state** is the function name plus its arguments, for example `fib(4)`.
- Each call is labelled: first time, solved again, from memo, or base case.
- **Memo saving:** walk the tree and expand each state only the first time. The nodes visited
  are the calls a memo would leave. For `fib(6)`: 25 calls become 11.
- **Unsafe to memoize:** if one state returned two different values, the function depends on
  something outside its arguments, and the app warns you.
- **Table view:** if the changing arguments are one or two small integers, the states are drawn
  as a grid. This is the bridge from recursion to a bottom-up DP table.
- **Tree layout:** leaves take the next free column; a parent sits midway over its children.

## 3b. Loops and tabulation
If no function calls itself, `tracer.py` uses `sys.settrace`, a standard Python hook that runs before
every line. The `Stepper` class saves the variables after each line. `reads_now` works out indexes such
as `dp[i - 1]` just before the line runs, which is how the cells being read are highlighted.
`src/python/steps.ts` compares neighbouring steps to find what changed, and
`src/codelab/StepView.tsx` draws it. The limit is 2,000 steps.

## 3c. Finding where a solution fails
`src/check/search.ts`, `src/python/checker.py`

This is **differential testing**: run your code and a known correct one on the same inputs, and
look for a disagreement. In short, the idea is:

```python
for args in edge_cases + random_small_inputs + large_inputs:
    if yours(*args) != correct(*args):
        args = shrink(args)   # smaller numbers, shorter lists, while it still fails
        report(args)
```

- **Edge cases and large inputs** for each problem are in `src/check/library.ts` and `extras.ts`.
- **Shrinking** turns a long failing input into one you can check by hand.
- **Traps** are common wrong ideas written as code. If a trap gives the same answers as yours,
  the app tells you which idea you are probably using. It is a match on behaviour, not proof.
- **Too slow** means no answer within the time limit; the page stays usable.
- **Script solutions** (using `input()` and `print()`) are fed text on standard input.
- **Detection** (`detect`, `detectFromCode` in `library.ts`) reads the link, or your function's name.
  A website cannot see your other browser tabs.
- **First difference** (`diverge.ts`) compares your states with the reference states. It only works
  when both solutions define them in the same way.

To add a problem, add one entry to `library.ts` or `extras.ts`, then run `npm test`.

## 4. The screen
| File | Job |
|---|---|
| `src/check/CheckLab.tsx` | The "Check my solution" tab |
| `src/player/Player.tsx` | Replay controls, predict mode and the plain-words explanation |
| `src/theme.tsx`, `src/styles.css` | Light and dark themes |
| `src/codelab/CodeLab.tsx` | The "Visualise code" tab: editor, call and input boxes |
| `src/codelab/Editor.tsx` | The code editor (CodeMirror) |
| `src/codelab/Tree.tsx` | Draws the recursion tree as SVG |
| `src/codelab/examples.ts` | The ready-made Python examples |
| `src/problems.ts`, `src/Lab.tsx` | The six guided tables |

Replay is just one number, `step`. The screen shows every call that started before that moment.

## 5. Backend
`src/backend.ts`, `src/Account.tsx`, `db/schema.sql`

Sign-in and one table, `attempts`, which stores whether each prediction was right. It never stores
your code. **Row-level security** means the database itself lets you read only your own rows.

## What it cannot do
- Only Python. Recursive code gets a tree; everything else is stepped line by line.
- Code that uses recursion anywhere is shown as a tree, so its loops are not stepped.
- Generator and `async` functions are not supported.
- `input()` reads from the Input box. Packages outside the standard library are not available.
- Arguments named `memo`, `dp`, `cache` or `table`, and dictionary arguments, are treated as memos
  and left out of the state.
- "From memo" for a hand-written memo is inferred: a repeated call that made no further calls.

## Check your understanding
1. Why is `__trace__` outermost and `__body__` innermost? Swap them in your head: what breaks?
2. Why does `fib` without a memo take 25 calls for `n = 6`, but only 7 different states?
3. Why can't the 6-second limit be written inside `tracer.py`?
4. When would two calls with the same arguments return different values?

Try breaking it: run `npm test` after changing a line in `tracer.py`, and see which test complains.
