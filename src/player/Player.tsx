import { useEffect, useState } from "react";
import { analyze, sameAnswer, type Analysis, type Event, type RunResult, type TreeNode } from "../python/analyze";
import { saveAttempt } from "../backend";
import { Tree } from "../codelab/Tree";
import { StepView } from "../codelab/StepView";

/** Shows one finished run: a call tree for recursion, line by line for loops. */
export function Player({ result, code, signedIn }: { result: RunResult; code: string; signedIn: boolean }) {
  if (result.mode === "steps")
    return result.steps.length ? <StepView steps={result.steps} code={code} result={result.result} signedIn={signedIn} /> : null;
  return result.nodes.length ? <TreePlayer data={analyze(result.nodes)} signedIn={signedIn} /> : null;
}

function TreePlayer({ data: initial, signedIn }: { data: Analysis; signedIn: boolean }) {
  const [data] = useState(initial);
  const [step, setStep] = useState(1); // number of events shown
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [predict, setPredict] = useState(false);
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState({ right: 0, total: 0 });

  const total = data.events.length;
  const upcoming = data.events[step];
  // In predict mode, pause before a computed call reveals its answer.
  const asking =
    predict && upcoming?.type === "return" &&
    data.nodes[upcoming.id].children.length > 0 && data.nodes[upcoming.id].kind !== "cached"
      ? data.nodes[upcoming.id] : null;

  useEffect(() => {
    if (!playing) return;
    if (asking || step >= total) return setPlaying(false);
    const t = setTimeout(() => setStep((s) => s + 1), [2400, 1400, 700, 300, 90][speed - 1]);
    return () => clearTimeout(t);
  }, [playing, step, total, speed, asking]);

  function reset() {
    setStep(1);
    setPlaying(false);
    setGuess("");
    setFeedback("");
    setScore({ right: 0, total: 0 });
  }

  function answer() {
    if (!asking || !guess.trim()) return;
    const correct = sameAnswer(guess, asking.ret!);
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }));
    setFeedback(`${correct ? "Correct" : "Not quite"}: ${asking.key} returns ${asking.ret}.`);
    if (signedIn) saveAttempt({ problem_id: "custom", rule: "return", step: "value", correct }).catch(() => {});
    setGuess("");
    setStep(step + 1);
  }

  const event = data.events[step - 1];
  const time = event?.time ?? 0;

  return (
    <div className="steps">
      <details className="howto" open={data.nodes.length <= 30}>
        <summary>How to read this picture</summary>
        <ol>
          <li>Each box is one question your function asks itself. The top box is the question you asked.</li>
          <li>To answer, a box asks smaller questions. Those are the boxes under it.</li>
          <li>Press <strong>Next step</strong>. Answers travel up, from the bottom boxes to the box that asked.</li>
          <li>Peach boxes are questions that were already answered once: wasted work that a memo removes.</li>
        </ol>
      </details>
      <Tree data={data} time={time} current={event?.id ?? null} hidden={asking?.id ?? null} />

      <div className="transport">
        <button onClick={() => { setPlaying(false); setStep(Math.max(1, step - 1)); }} disabled={step <= 1 || predict}>Back</button>
        <button className="primary" onClick={() => { if (step >= total) setStep(1); setPlaying(!playing); }} disabled={!!asking}>
          {playing ? "Pause" : step >= total ? "Replay" : "Play"}
        </button>
        <button onClick={() => { setPlaying(false); setStep(step + 1); }} disabled={step >= total || !!asking}>Next step</button>
        <input type="range" aria-label="Position" min={1} max={total} value={step} disabled={predict}
          onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }} />
        <label className="speed">Speed<input type="range" min={1} max={5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} /></label>
        <label className="toggle">
          <input type="checkbox" checked={predict} onChange={(e) => { setPredict(e.target.checked); reset(); }} />
          Predict return values
        </label>
      </div>

      {asking ? (
        <form className="ask" onSubmit={(e) => { e.preventDefault(); answer(); }}>
          <label>What does {asking.key} return?
            <input autoFocus value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Type it as Python would print it" />
          </label>
          <button className="primary">Check</button>
        </form>
      ) : (
        event && <Explain data={data} event={event} time={time} />
      )}
      {predict && <p aria-live="polite">{feedback} Score {score.right} of {score.total}.</p>}

      {!predict || step >= total ? <Summary data={data} /> : null}
      {data.grid && <MemoTable data={data} time={time} hidden={asking?.id ?? null} />}
    </div>
  );
}

/** The current moment in plain words, plus who is still waiting. */
function Explain({ data, event, time }: { data: Analysis; event: Event; time: number }) {
  const node: TreeNode = data.nodes[event.id];
  const parent = node.parent === null ? null : data.nodes[node.parent];
  const answered = node.children.map((id) => data.nodes[id]).filter((c) => c.end !== null && c.end <= time);
  const waiting: TreeNode[] = [];
  for (let n: TreeNode | null = event.type === "call" ? node : parent; n; n = n.parent === null ? null : data.nodes[n.parent])
    waiting.unshift(n);

  let headline: string;
  let detail: string;
  if (event.type === "call") {
    headline = parent ? `${parent.key} asks: what is ${node.key}?` : `We start by asking: what is ${node.key}?`;
    detail =
      node.kind === "cached" ? "This was already answered earlier, so the saved answer is reused."
      : node.kind === "repeat" ? "We answered this exact question before, but it was not saved, so all the work happens again."
      : node.kind === "base" ? "This one is simple enough to answer straight away. That is a base case."
      : "It cannot answer yet. First it has to ask smaller questions.";
  } else {
    headline = `${node.key} = ${node.ret}`;
    detail =
      (answered.length ? `It combined these answers: ${answered.map((c) => `${c.key} = ${c.ret}`).join(", ")}. ` : "No smaller questions were needed. ") +
      (parent ? `The answer goes back to ${parent.key}.` : "That is the final answer.");
  }

  return (
    <div className="explain" aria-live="polite">
      <p className="headline">{headline}</p>
      <p>{detail}</p>
      {waiting.length > 0 && (
        <p className="waiting">Waiting for an answer: {waiting.slice(-7).map((n) => n.key).join("  then  ")}</p>
      )}
    </div>
  );
}

function Summary({ data }: { data: Analysis }) {
  const calls = data.nodes.length;
  const saved = calls - data.memoCalls;
  return (
    <div className="summary">
      <p>
        <strong>{calls} {calls === 1 ? "call" : "calls"}</strong> for <strong>{data.distinct} different {data.distinct === 1 ? "state" : "states"}</strong>.{" "}
        {data.inconsistent
          ? ""
          : saved > 0
            ? `A memo would cut this to ${data.memoCalls} calls, skipping ${Math.round((100 * saved) / calls)}% of the work.`
            : "A memo would not remove any more calls."}
      </p>
      {data.inconsistent && (
        <p className="warning">
          {data.inconsistent} returned different values at different times. The function depends on something besides these
          arguments, so caching on them alone would give wrong answers.
        </p>
      )}
    </div>
  );
}

function MemoTable({ data, time, hidden }: { data: Analysis; time: number; hidden: number | null }) {
  const grid = data.grid!;
  const values = new Map<string, string>();
  const secret = hidden === null ? null : grid.cell.get(hidden);
  let active: string | undefined;
  for (const n of data.nodes) {
    const k = grid.cell.get(n.id);
    if (!k) continue;
    if (n.end !== null && n.end <= time) values.set(k, n.ret!);
  }
  const last = data.events.filter((e) => e.time <= time).at(-1);
  if (last) active = grid.cell.get(last.id);
  return (
    <div className="memo">
      <h3>The same states as a table</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>{grid.rowName ? `${grid.rowName} \\ ${grid.colName}` : grid.colName}</th>
              {grid.cols.map((c) => <th key={c} scope="col">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((r) => (
              <tr key={r}>
                <th scope="row">{grid.rowName ? r : "value"}</th>
                {grid.cols.map((c) => {
                  const k = `${r},${c}`;
                  return <td key={c} className={k === active ? "current" : ""}>{k === secret ? "?" : values.get(k) ?? ""}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
