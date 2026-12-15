import { useEffect, useState } from "react";
import type { RunResult } from "../python/analyze";
import { runPython, warmUp } from "../python/runner";
import { Player } from "../player/Player";
import { Editor } from "./Editor";
import { examples } from "./examples";

const DRAFT = "dp-lens-draft";

type Source = { code: string; call: string; stdin?: string };

function loadDraft(): Source {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
    if (typeof saved?.code === "string" && typeof saved?.call === "string") return saved;
  } catch {
    /* storage can be blocked; fall back to the first example */
  }
  return examples[0];
}

export function CodeLab({ signedIn }: { signedIn: boolean }) {
  const [{ code, call, stdin = "" }, setSource] = useState<Source>(loadDraft);
  const [run, setRun] = useState<{ result: RunResult; code: string; id: number } | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "running">("idle");
  const [failure, setFailure] = useState("");

  useEffect(() => { warmUp().catch(() => {}); }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT, JSON.stringify({ code, call, stdin })); } catch { /* optional */ }
  }, [code, call, stdin]);

  async function execute() {
    if (status !== "idle") return;
    setFailure("");
    setStatus("loading");
    try {
      await warmUp();
      setStatus("running");
      const result = await runPython(code, call, stdin);
      const drew = result.mode === "tree" ? result.nodes.length > 0 : result.steps.length > 0;
      setRun(drew ? { result, code, id: Date.now() } : null);
      if (result.error) setFailure(result.error + (result.line ? ` (line ${result.line})` : ""));
      else if (!drew) setFailure("Nothing ran. If your code only defines a function, type a call to it, such as fib(6).");
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setStatus("idle");
    }
  }

  return (
    <div className="codelab">
      <section className="source" aria-label="Your code">
        <label className="pick">
          Start from an example
          <select value="" onChange={(e) => { const x = examples[Number(e.target.value)]; setSource({ code: x.code, call: x.call, stdin: x.stdin }); }}>
            <option value="" disabled>Choose one</option>
            {examples.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}
          </select>
        </label>
        <Editor value={code} onChange={(v) => setSource((s) => ({ ...s, code: v }))} onRun={execute} />
        <form className="callbar" onSubmit={(e) => { e.preventDefault(); execute(); }}>
          <label>
            Call to run (empty if your code runs by itself)
            <input value={call} spellCheck={false} onChange={(e) => setSource((s) => ({ ...s, call: e.target.value }))} />
          </label>
          <button className="primary" disabled={status !== "idle"}>
            {status === "loading" ? "Loading Python…" : status === "running" ? "Running…" : "Visualise"}
          </button>
        </form>
        {/\binput\s*\(/.test(code) && (
          <label>
            Input, one value per line, read by input()
            <textarea rows={3} value={stdin} onChange={(e) => setSource((s) => ({ ...s, stdin: e.target.value }))} />
          </label>
        )}
        <p className="hint">Python runs in your browser. Ctrl or ⌘ + Enter also runs it.</p>
        {failure && <p className="error" role="alert">{failure}</p>}
        {run?.result.output && <pre className="output" aria-label="Printed output">{run.result.output}</pre>}
      </section>

      <section className="view" aria-label="Visualisation">
        {run ? (
          <Player key={run.id} result={run.result} code={run.code} signedIn={signedIn} />
        ) : (
          <div className="empty">
            <h2>Your DP, one step at a time</h2>
            <p>Recursive code is drawn as a call tree. Loop code is stepped line by line while its tables fill. Paste yours or pick an example, then press Visualise.</p>
          </div>
        )}
      </section>
    </div>
  );
}
