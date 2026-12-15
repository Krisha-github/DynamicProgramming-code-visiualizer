/// <reference lib="webworker" />
// Python runs here, off the main thread, so an endless loop cannot freeze the page.
import tracer from "./tracer.py?raw";
import checker from "./checker.py?raw";
import { PYODIDE_VERSION } from "./version";

const BASE = `https://cdn.jsdelivr.net/npm/pyodide@${PYODIDE_VERSION}/`;

const ready = (async () => {
  const { loadPyodide } = await import(/* @vite-ignore */ `${BASE}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: BASE });
  py.runPython(tracer);
  py.runPython(checker);
  return py;
})();

ready.then(
  () => postMessage({ type: "ready" }),
  () => postMessage({ type: "failed" }),
);

onmessage = async (e: MessageEvent<{ fn: "run" | "setup" | "check" | "smaller"; args: string[] }>) => {
  const py = await ready;
  const fn = py.globals.get(e.data.fn);
  try {
    postMessage({ type: "result", json: fn(...e.data.args) });
  } catch (err) {
    postMessage({ type: "crash", message: String(err).slice(-300) });
  } finally {
    fn.destroy();
  }
};
