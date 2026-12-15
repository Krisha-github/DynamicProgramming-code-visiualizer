import type { RunResult } from "./analyze";

const LOAD_LIMIT = 60_000;
const RUN_LIMIT = 6_000;

let worker: Worker | null = null;
let ready: Promise<Worker> | null = null;

function stop() {
  worker?.terminate();
  worker = null;
  ready = null;
}

/** Start downloading Python. Safe to call more than once. */
export function warmUp(): Promise<Worker> {
  if (ready) return ready;
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker = w;
  ready = new Promise<Worker>((resolve, reject) => {
    const fail = () => {
      stop();
      reject(new Error("Python could not be downloaded. Check your connection and run again."));
    };
    const timer = setTimeout(fail, LOAD_LIMIT);
    w.onerror = () => { clearTimeout(timer); fail(); };
    w.onmessage = (e) => {
      clearTimeout(timer);
      if (e.data.type === "ready") resolve(w);
      else fail();
    };
  });
  return ready;
}

export class TooSlow extends Error {}

/** Call one Python function in the worker. A call that overruns kills the worker. */
export async function callPython<T>(fn: "run" | "setup" | "check" | "smaller", args: string[], limit = RUN_LIMIT): Promise<T> {
  const w = await warmUp();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      stop();
      reject(new TooSlow(`Your code ran for more than ${limit / 1000} seconds. Look for a loop that never ends.`));
    }, limit);
    w.onmessage = (e) => {
      clearTimeout(timer);
      if (e.data.type === "result") resolve(JSON.parse(e.data.json));
      else {
        stop();
        reject(new Error(`Python stopped unexpectedly, often from very deep recursion. ${e.data.message ?? ""}`));
      }
    };
    w.postMessage({ fn, args });
  });
}

export const runPython = (code: string, call: string, stdin: string) =>
  callPython<RunResult>("run", [code, call, stdin]);
