"""Run a student's Python and record what happens, so the app can draw it.

Recursive code becomes a call tree. Loop code (tabulation) becomes a list of line-by-line steps.

How it works:
  1. Parse the code into a syntax tree (ast).
  2. Add two decorators to every function:
       __trace__  outermost: records the call and its return value
       __body__   innermost: notes that the function body really ran
     If __trace__ saw a call but __body__ never did, a cache such as
     @lru_cache answered it.
  3. Execute the code, then evaluate the expression the student typed.
"""
import ast
import functools
import inspect
import io
import json
import sys
from collections import deque
from contextlib import redirect_stdout

FILE = "<user>"
MEMO_NAMES = {"memo", "dp", "cache", "table"}
PRELUDE = """
from typing import *
from functools import lru_cache, cache, reduce
from collections import defaultdict, Counter, deque
from math import inf
import math, collections, functools, heapq, bisect, itertools
"""


class Stop(BaseException):
    """Not an Exception, so the student's own `except Exception` cannot swallow it."""


def short(value, limit):
    try:
        text = repr(value)
    except Exception:
        text = "<unprintable>"
    return text if len(text) <= limit else text[: limit - 1] + "…"


class Instrument(ast.NodeTransformer):
    def visit_FunctionDef(self, node):
        self.generic_visit(node)
        is_generator = any(isinstance(n, (ast.Yield, ast.YieldFrom)) for n in ast.walk(node))
        if is_generator or (node.name.startswith("__") and node.name.endswith("__")):
            return node
        # staticmethod and friends must stay outside our wrapper.
        keep = 0
        for d in node.decorator_list:
            if isinstance(d, ast.Name) and d.id in {"staticmethod", "classmethod", "property"}:
                keep += 1
            else:
                break
        node.decorator_list.insert(keep, ast.Name("__trace__", ast.Load()))
        node.decorator_list.append(ast.Name("__body__", ast.Load()))
        return node


def is_recursive(tree):
    """True if some function can reach itself through the calls it makes."""
    graph = {}
    for fn in ast.walk(tree):
        if not isinstance(fn, ast.FunctionDef):
            continue
        for node in ast.walk(fn):
            if isinstance(node, ast.Call):
                f = node.func
                if isinstance(f, ast.Name):
                    graph.setdefault(fn.name, set()).add(f.id)
                elif isinstance(f, ast.Attribute) and isinstance(f.value, ast.Name) and f.value.id == "self":
                    graph.setdefault(fn.name, set()).add(f.attr)
    for start in graph:
        todo, seen = list(graph[start]), set()
        while todo:
            name = todo.pop()
            if name == start:
                return True
            if name not in seen:
                seen.add(name)
                todo.extend(graph.get(name, ()))
    return False


# ---------- loops: record the variables after every line ----------

SIMPLE = (int, float, str, bool, type(None))


def cell(value):
    return short(value, 14)


def snapshot(value):
    """Describe a variable for the screen, or return None to leave it out."""
    if isinstance(value, SIMPLE):
        return {"t": "value", "v": short(value, 60)}
    if isinstance(value, (list, tuple, deque)):
        items = list(value)
        if items and len(items) <= 30 and all(isinstance(r, list) and len(r) <= 30 for r in items):
            return {"t": "grid", "v": [[cell(x) for x in r] for r in items]}
        if len(items) <= 40:
            return {"t": "list", "v": [cell(x) for x in items]}
        return {"t": "value", "v": f"{len(items)} items"}
    if isinstance(value, dict):
        if len(value) <= 40:
            return {"t": "dict", "v": [[cell(k), cell(v)] for k, v in value.items()]}
        return {"t": "value", "v": f"{len(value)} entries"}
    if isinstance(value, set):
        return {"t": "value", "v": short(value, 60)}
    return None


def safe_value(node, names):
    """Work out an index such as `i - coin` without running any of the student's functions."""
    if isinstance(node, ast.Constant):
        return node.value
    if isinstance(node, ast.Name):
        value = names[node.id]
        if isinstance(value, (int, str, list, tuple, dict)):
            return value
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        return -safe_value(node.operand, names)
    if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub)):
        a, b = safe_value(node.left, names), safe_value(node.right, names)
        if type(a) is int and type(b) is int:
            return a + b if isinstance(node.op, ast.Add) else a - b
    if isinstance(node, ast.Subscript):
        box = safe_value(node.value, names)
        if type(box) in (list, tuple, str, dict):
            return box[safe_value(node.slice, names)]
    raise ValueError


def subscripts_by_line(tree):
    """For each statement, the `name[...]` expressions it reads."""
    found, skip = {}, set()
    for node in ast.walk(tree):
        if not isinstance(node, ast.stmt):
            continue
        if isinstance(node, (ast.FunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom)):
            skip.add(node.lineno)
            continue
        todo = [c for c in ast.iter_child_nodes(node) if not isinstance(c, ast.stmt)]
        reads = found.setdefault(node.lineno, [])
        while todo:
            child = todo.pop()
            if isinstance(child, ast.Subscript) and isinstance(child.ctx, ast.Load):
                reads.append(child)
            todo.extend(c for c in ast.iter_child_nodes(child) if not isinstance(c, ast.stmt))
    return found, skip


def reads_now(expressions, names):
    out = []
    for expr in expressions:
        indexes, node = [], expr
        while isinstance(node, ast.Subscript):
            indexes.insert(0, node.slice)
            node = node.value
        if not isinstance(node, ast.Name) or len(indexes) > 2:
            continue
        try:
            box = names[node.id]
            if type(box) not in (list, tuple, dict):
                continue
            path = []
            for index in indexes:
                i = safe_value(index, names)
                if type(box) is dict:
                    path.append(cell(i))
                else:
                    path.append(i if i >= 0 else len(box) + i)
                box = box[i]
            out.append({"name": node.id, "path": path})
        except Exception:
            pass  # an index we cannot work out is simply not highlighted
    return out


class Stepper:
    def __init__(self, tree, space, max_steps):
        self.reads, self.skip = subscripts_by_line(tree)
        self.baseline = dict(space)
        self.max_steps = max_steps
        self.steps, self.pending, self.limit = [], {}, None

    def variables(self, frame):
        local = dict(frame.f_locals)
        scopes = [local]
        if frame.f_code.co_name != "<module>":
            # Also show lists defined outside the function, such as COINS.
            scopes.append({k: v for k, v in frame.f_globals.items() if isinstance(v, (list, dict)) and k not in local})
        out = []
        for scope in scopes:
            for name, value in scope.items():
                if name.startswith("__") or name == "self" or self.baseline.get(name, self) is value:
                    continue
                shown = snapshot(value)
                if shown:
                    out.append({"name": name, **shown})
        return out

    def finish(self, frame):
        line = self.pending.pop(id(frame), None)
        if line is None:
            return
        number, reads = line
        if len(self.steps) >= self.max_steps:
            self.limit = f"Showing the first {self.max_steps} steps. Try a smaller input to see the whole run."
            raise Stop
        self.steps.append({"line": number, "scope": frame.f_code.co_name, "vars": self.variables(frame), "reads": reads})

    def __call__(self, frame, event, arg):
        code = frame.f_code
        is_function = code.co_flags & inspect.CO_NEWLOCALS and not code.co_name.startswith("<")
        if code.co_filename != FILE or not (code.co_name == "<module>" or is_function):
            return None
        return self.local

    def local(self, frame, event, arg):
        if event in ("line", "return"):
            self.finish(frame)  # the previous line of this frame has now run
        if event == "line" and frame.f_lineno not in self.skip:
            names = {**frame.f_globals, **dict(frame.f_locals)}
            self.pending[id(frame)] = (frame.f_lineno, reads_now(self.reads.get(frame.f_lineno, []), names))
        return self.local


class Recorder:
    def __init__(self, max_calls, max_depth):
        self.max_calls, self.max_depth = max_calls, max_depth
        self.nodes, self.stack, self.clock = [], [], 0
        self.limit = None

    def tick(self):
        self.clock += 1
        return self.clock

    def body(self, fn):
        @functools.wraps(fn)
        def inner(*args, **kwargs):
            if self.stack:
                self.stack[-1]["ran"] = True
            return fn(*args, **kwargs)

        return inner

    def trace(self, fn):
        try:
            signature = inspect.signature(fn)
        except (TypeError, ValueError):
            return fn

        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            if len(self.nodes) >= self.max_calls:
                self.limit = f"Stopped after {self.max_calls} calls. Try a smaller input."
                raise Stop
            if len(self.stack) >= self.max_depth:
                self.limit = f"Stopped at depth {self.max_depth}. Check your base case, or try a smaller input."
                raise Stop
            node = {
                "id": len(self.nodes),
                "parent": self.stack[-1]["id"] if self.stack else None,
                "fn": fn.__name__,
                "args": self.describe(signature, args, kwargs),
                "start": self.tick(),
                "end": None,
                "ret": None,
                "ran": False,
            }
            self.nodes.append(node)
            self.stack.append(node)
            try:
                result = fn(*args, **kwargs)
                node["ret"] = short(result, 60)
                node["end"] = self.tick()
                return result
            finally:
                self.stack.pop()

        return wrapper

    @staticmethod
    def describe(signature, args, kwargs):
        try:
            bound = signature.bind(*args, **kwargs)
            bound.apply_defaults()
        except TypeError:
            return []  # the real call below raises a clearer error
        out = []
        for i, (name, value) in enumerate(bound.arguments.items()):
            if (i == 0 and name in {"self", "cls"}) or name in MEMO_NAMES or isinstance(value, dict):
                continue
            out.append({"name": name, "value": short(value, 200)})
        return out


def user_line(error):
    line, tb = None, error.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


def run(code, call, stdin="", max_calls=1500, max_depth=150, max_steps=2000):
    recorder = Recorder(max_calls, max_depth)
    output = io.StringIO()
    response = {"error": None, "line": None, "result": None, "mode": "tree"}
    stage = "code"
    stepper = None
    feed = io.StringIO(stdin)

    def fake_input(prompt=""):
        value = feed.readline()
        if not value:
            raise EOFError("input() needs a value. Type one in the Input box, one per line.")
        value = value.rstrip("\r\n")
        print(f"{prompt}{value}")
        return value

    real_stdin, sys.stdin = sys.stdin, feed
    try:
        parsed = ast.parse(code, FILE)
        space = {"__name__": "__main__", "input": fake_input}
        exec(PRELUDE, space)
        with redirect_stdout(output):
            if is_recursive(parsed):
                tree = ast.fix_missing_locations(Instrument().visit(parsed))
                space.update(__trace__=recorder.trace, __body__=recorder.body)
                exec(compile(tree, FILE, "exec"), space)
                # Calls made while loading the code (e.g. a test print) are not part of the picture.
                recorder.nodes.clear()
                stage = "call"
                if not call.strip():
                    raise ValueError("Type the call to visualise, for example fib(6).")
                response["result"] = short(eval(compile(call.strip(), "<call>", "eval"), space), 200)
            else:
                response["mode"] = "steps"
                program = compile(parsed, FILE, "exec")
                has_functions = any(isinstance(n, ast.FunctionDef) for n in ast.walk(parsed))
                stage = "call"
                # A plain script runs by itself, so whatever is left in the call box is ignored.
                expression = compile(call.strip(), "<call>", "eval") if has_functions and call.strip() else None
                stepper = Stepper(parsed, space, max_steps)
                sys.settrace(stepper)
                try:
                    exec(program, space)
                    if expression:
                        response["result"] = short(eval(expression, space), 200)
                finally:
                    sys.settrace(None)
    except Stop:
        response["error"] = stepper.limit if stepper else recorder.limit
    except SyntaxError as e:
        where = "your code" if stage == "code" else "the call"
        response["error"] = f"Syntax error in {where}: {e.msg}"
        response["line"] = e.lineno if stage == "code" else None
    except RecursionError:
        response["error"] = "Python ran out of stack. Check your base case."
    except BaseException as e:
        response["error"] = f"{type(e).__name__}: {e}"
        response["line"] = user_line(e)
    finally:
        sys.stdin = real_stdin
    response["output"] = output.getvalue()[:4000]
    response["nodes"] = recorder.nodes
    response["steps"] = stepper.steps if stepper else []
    return json.dumps(response)
