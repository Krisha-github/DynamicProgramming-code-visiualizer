"""Compare a student's solution with a correct one and find a small input where they differ.

The idea is called differential testing:
  1. make many small inputs,
  2. run both solutions on each,
  3. the first disagreement is a counterexample,
  4. keep making that input smaller while it still fails ("shrinking").

The loop over inputs lives in TypeScript, so a case that never finishes can be
stopped from outside and reported. Uses PRELUDE from tracer.py.
"""
import ast
import io
import json
import random
import sys
from contextlib import redirect_stdout

CHECK = {}


def find_entry(code, space, preferred=None):
    """The function to test, as the text that would call it."""
    tree = ast.parse(code)
    functions = [n.name for n in tree.body if isinstance(n, ast.FunctionDef)]
    if preferred in functions:
        return preferred
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and node.name == "Solution":
            for item in node.body:
                if isinstance(item, ast.FunctionDef) and not item.name.startswith("_"):
                    return f"Solution().{item.name}"
    if functions:
        return functions[-1]
    raise ValueError("Write your solution as a function (or a LeetCode Solution class) so it can be tested.")


def load(code, label):
    space = {"__name__": "__main__"}
    exec(PRELUDE, space)
    try:
        with redirect_stdout(io.StringIO()):
            exec(compile(code, label, "exec"), space)
    except SyntaxError as e:
        raise ValueError(f"Syntax error in {label}, line {e.lineno}: {e.msg}")
    except Exception as e:
        raise ValueError(f"{label} failed while loading. {type(e).__name__}: {e}")
    return space


def example_args(call, space):
    node = ast.parse(call.strip(), mode="eval").body
    if not isinstance(node, ast.Call) or node.keywords:
        raise ValueError("Write the example as a call, such as rob([2, 7, 9]).")
    return tuple(eval(compile(ast.Expression(a), "<call>", "eval"), space) for a in node.args)


def like(value, n, rng, depth=0):
    """A random value shaped like the example, with size at most about n."""
    if isinstance(value, bool):
        return rng.random() < 0.5
    if isinstance(value, int):
        if value < 0:
            return rng.randint(-n - 1, n + 1)
        return rng.randint(1 if value > 0 else 0, n + 2)
    if isinstance(value, str):
        letters = sorted(set(value))[:4] or ["a", "b"]
        return "".join(rng.choice(letters) for _ in range(rng.randint(1, n)))
    if isinstance(value, list):
        if not value:
            return []
        if isinstance(value[0], list):
            width = rng.randint(1, min(n, 4))
            return [[like(value[0][0], n, rng, 1) for _ in range(width)] for _ in range(rng.randint(1, min(n, 4)))]
        flat = [v for v in value if isinstance(v, int)]
        if flat and len(flat) == len(value):
            low = -n - 1 if min(flat) < 0 else (1 if min(flat) > 0 else 0)
            return [rng.randint(low, n + 3) for _ in range(rng.randint(1, n))]
        return [like(value[0], n, rng, depth + 1) for _ in range(rng.randint(1, n))]
    return value


def is_script(code):
    """A program that reads its input itself, as on Codeforces, AtCoder and CodeChef."""
    if "input(" not in code and "stdin" not in code:
        return False
    return not any(isinstance(n, ast.ClassDef) and n.name == "Solution" for n in ast.parse(code).body)


def setup(code, correct, call, generator, tests, edges="", large="", stdin_format=""):
    """Load both solutions and return the inputs to try, the student's own tests first."""
    try:
        try:
            script = bool(stdin_format) and is_script(code)
        except SyntaxError as e:
            raise ValueError(f"Syntax error in your code, line {e.lineno}: {e.msg}")
        theirs = load(correct, "the correct solution")
        preferred = call.split("(")[0].strip() if call else None
        ref_entry = find_entry(correct, theirs, preferred)
        if script:
            mine, my_entry = {}, ""
            program = compile(code, "your code", "exec")
        else:
            mine = load(code, "your code")
            my_entry, program = find_entry(code, mine, preferred), None
        CHECK.update(mine=mine, theirs=theirs, my_entry=my_entry, ref_entry=ref_entry, program=program,
                     format=eval(stdin_format) if script else None)

        cases = []
        for number, line in enumerate((tests + "\n" + edges).splitlines(), 1):
            if line.strip():
                try:
                    cases.append(repr(tuple(ast.literal_eval(f"({line.strip()},)"))))
                except (ValueError, SyntaxError):
                    raise ValueError(f"Test line {number} is not readable. Write the arguments, such as [2, 7, 9], 5")
        own = len(cases)  # your tests and the edge cases always run

        rng = random.Random(7)
        make = eval(generator, {"__builtins__": __builtins__}) if generator else None
        sample = None
        if not make:
            if not call.strip():
                raise ValueError("Give one example call, such as rob([2, 7, 9]), so inputs like it can be made.")
            sample = example_args(call, mine)
            cases.insert(own, repr(sample))
        seen = set(cases)
        for size in range(1, 9):  # small sizes first, so the first failure is already small
            for _ in range(60):
                args = make(rng, size) if make else tuple(like(v, size, rng) for v in sample)
                text = repr(args)
                if text not in seen:
                    seen.add(text)
                    cases.append(text)
        big = []
        if large:
            build = eval(large)
            big = [repr(build(rng)) for _ in range(5)]
        return json.dumps({"error": None, "cases": cases, "own": own, "large": big, "mine": my_entry, "theirs": ref_entry,
                           "script": script, "recursive": is_recursive(ast.parse(code))})
    except ValueError as e:
        return json.dumps({"error": str(e)})
    except Exception as e:
        return json.dumps({"error": f"{type(e).__name__}: {e}"})


def attempt(space, entry, args_text):
    args = ast.literal_eval(args_text)  # a fresh copy, so one run cannot change the other's input
    old = sys.getrecursionlimit()
    sys.setrecursionlimit(3000)
    try:
        with redirect_stdout(io.StringIO()):
            return True, eval(f"{entry}(*__args__)", space, {"__args__": args})
    except RecursionError:
        return False, "RecursionError: too deep, or a missing base case"
    except Exception as e:
        return False, f"{type(e).__name__}: {e}"
    finally:
        sys.setrecursionlimit(old)


def attempt_script(args_text):
    """Feed the input to the program and return (finished, what it printed)."""
    text = CHECK["format"](*ast.literal_eval(args_text))
    printed = io.StringIO()
    old_stdin, old_limit = sys.stdin, sys.getrecursionlimit()
    sys.stdin = io.StringIO(text)
    space = {"__name__": "__main__"}
    try:
        with redirect_stdout(printed):
            try:
                exec(CHECK["program"], space)
            except SystemExit:
                pass
        return True, printed.getvalue().strip(), text
    except RecursionError:
        return False, "RecursionError: too deep, or a missing base case", text
    except Exception as e:
        return False, f"{type(e).__name__}: {e}", text
    finally:
        sys.stdin = old_stdin
        sys.setrecursionlimit(old_limit)


def same(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, float) or isinstance(b, float):
        try:
            return a == b or abs(a - b) <= 1e-6 * max(1, abs(b))
        except TypeError:
            return False
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return len(a) == len(b) and all(map(same, a, b))
    return a == b


def check(args_text):
    ref_ok, want = attempt(CHECK["theirs"], CHECK["ref_entry"], args_text)
    if not ref_ok:
        return json.dumps({"valid": False, "ok": True, "want": want, "got": ""})
    if CHECK["program"]:
        ran, got, text = attempt_script(args_text)
        return json.dumps({"valid": True, "ok": ran and got.split() == str(want).split(),
                           "got": got[:200] or "(printed nothing)", "want": str(want)[:200], "stdin": text})
    ran, got = attempt(CHECK["mine"], CHECK["my_entry"], args_text)
    return json.dumps({
        "valid": True,
        "ok": ran and same(got, want),
        "got": (repr(got) if ran else got)[:200],
        "want": repr(want)[:200],
    })


def smaller(args_text):
    """Inputs one step simpler than this one."""
    args = ast.literal_eval(args_text)

    def shrink(v):
        if isinstance(v, int) and not isinstance(v, bool):
            for x in (v // 2, v - 1):
                if 0 <= x < v:
                    yield x
        elif isinstance(v, str) and len(v) > 1:
            yield v[: len(v) // 2]
            for i in range(min(len(v), 40)):
                yield v[:i] + v[i + 1 :]
        elif isinstance(v, list) and v:
            if len(v) > 1:
                yield v[: len(v) // 2]
                yield v[len(v) // 2 :]
                for i in range(min(len(v), 40)):
                    yield v[:i] + v[i + 1 :]
                if all(isinstance(r, list) and len(r) > 1 for r in v):
                    yield [r[:-1] for r in v]
                    yield [r[1:] for r in v]
            for i in range(min(len(v), 40)):
                for x in shrink(v[i]):
                    yield v[:i] + [x] + v[i + 1 :]

    out = []
    for i, value in enumerate(args):
        for x in shrink(value):
            out.append(repr(args[:i] + (x,) + args[i + 1 :]))
    return json.dumps(out[:200])
