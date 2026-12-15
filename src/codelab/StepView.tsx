import { useEffect, useMemo, useState } from "react";
import { changes, peakCells, writtenCell, type Step, type Variable } from "../python/steps";
import { sameAnswer } from "../python/analyze";
import { saveAttempt } from "../backend";

interface Props {
  steps: Step[];
  code: string;
  result: string | null;
  signedIn: boolean;
}

export function StepView({ steps, code, result, signedIn }: Props) {
  const [at, setAt] = useState(0); // index of the step on screen
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [predict, setPredict] = useState(false);
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState({ right: 0, total: 0 });
  const changed = useMemo(() => changes(steps), [steps]);
  const lines = useMemo(() => code.replace(/\n+$/, "").split("\n"), [code]);

  const step = steps[at];
  const last = at === steps.length - 1;
  const asking = predict && !last ? writtenCell(steps, changed, at + 1) : null;
  const next = asking ? steps[at + 1] : null;

  useEffect(() => {
    if (!playing) return;
    if (asking || last) return setPlaying(false);
    const t = setTimeout(() => setAt((i) => i + 1), [1300, 900, 550, 280, 100][speed - 1]);
    return () => clearTimeout(t);
  }, [playing, at, speed, asking, last]);

  const go = (i: number) => { setPlaying(false); setAt(i); };

  function answer() {
    if (!asking || !guess.trim()) return;
    const correct = sameAnswer(guess, asking.value);
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }));
    setFeedback(`${correct ? "Correct" : "Not quite"}: ${asking.label} is ${asking.value}.`);
    if (signedIn) saveAttempt({ problem_id: "custom", rule: "cell", step: "value", correct }).catch(() => {});
    setGuess("");
    setAt(at + 1);
  }

  // While asking, highlight what the hidden line reads; otherwise what the shown line read.
  const reads = new Set((next ?? step).reads.map((r) => (r.path.length ? `${r.name}|${r.path.join(",")}` : r.name)));

  return (
    <div className="steps">
      <ol className="listing" aria-label="Your code, current line highlighted">
        {lines.map((text, i) => (
          <li key={i} className={i + 1 === step.line ? "ran" : next && i + 1 === next.line ? "next" : ""}>
            <code>{text || " "}</code>
          </li>
        ))}
      </ol>

      <div className="transport">
        <button onClick={() => go(at - 1)} disabled={at === 0 || predict}>Back</button>
        <button className="primary" disabled={!!asking} onClick={() => { if (last) setAt(0); setPlaying(!playing); }}>
          {playing ? "Pause" : last ? "Replay" : "Play"}
        </button>
        <button onClick={() => go(at + 1)} disabled={last || !!asking}>Step</button>
        <input type="range" aria-label="Position" min={0} max={steps.length - 1} value={at} disabled={predict}
          onChange={(e) => go(Number(e.target.value))} />
        <label className="speed">Speed<input type="range" min={1} max={5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} /></label>
        <label className="toggle">
          <input type="checkbox" checked={predict}
            onChange={(e) => { setPredict(e.target.checked); go(0); setScore({ right: 0, total: 0 }); setFeedback(""); }} />
          Predict table values
        </label>
      </div>

      {asking ? (
        <form className="ask" onSubmit={(e) => { e.preventDefault(); answer(); }}>
          <label>Line {next!.line} runs next. What will {asking.label} be?
            <input autoFocus value={guess} onChange={(e) => setGuess(e.target.value)} />
          </label>
          <button className="primary">Check</button>
        </form>
      ) : (
        <p aria-live="polite">Step {at + 1} of {steps.length}: ran line {step.line}{step.scope !== "<module>" && ` in ${step.scope}`}.</p>
      )}
      {predict && <p aria-live="polite">{feedback} Score {score.right} of {score.total}.</p>}

      <Variables vars={step.vars} changed={changed[at]} reads={reads} hidden={asking?.key} />
      <ul className="legend">
        <li className="new">Just changed</li>
        <li className="repeat">{next ? "Read by the next line" : "Read by this line"}</li>
      </ul>

      {(!predict || last) && (
        <p>
          <strong>Memory:</strong> lists and tables held at most <strong>{peakCells(steps)}</strong> entries at once.
          {result !== null && <> Result: <strong>{result}</strong>.</>}
        </p>
      )}
    </div>
  );
}

function Variables({ vars, changed, reads, hidden }: { vars: Variable[]; changed: Set<string>; reads: Set<string>; hidden?: string }) {
  const cls = (k: string) => [changed.has(k) && "changed", reads.has(k) && "read"].filter(Boolean).join(" ");
  const show = (k: string, v: string) => (k === hidden ? "?" : v);
  const scalars = vars.filter((x) => x.t === "value");
  return (
    <div className="variables">
      {scalars.length > 0 && (
        <dl className="scalars">
          {scalars.map((x) => (
            <div key={x.name} className={cls(x.name)}><dt>{x.name}</dt><dd>{x.v as string}</dd></div>
          ))}
        </dl>
      )}
      {vars.map((x) => {
        if (x.t === "value") return null;
        return (
          <div key={x.name} className="scroll">
            <table>
              <caption>{x.name}</caption>
              {x.t === "grid" ? (
                <tbody>
                  <tr><th />{Array.from({ length: Math.max(...x.v.map((r) => r.length)) }, (_, j) => <th key={j}>{j}</th>)}</tr>
                  {x.v.map((row, i) => (
                    <tr key={i}>
                      <th>{i}</th>
                      {row.map((v, j) => <td key={j} className={cls(`${x.name}|${i},${j}`)}>{show(`${x.name}|${i},${j}`, v)}</td>)}
                    </tr>
                  ))}
                </tbody>
              ) : (
                <tbody>
                  {x.t === "list"
                    ? <><tr>{x.v.map((_, i) => <th key={i}>{i}</th>)}</tr>
                        <tr>{x.v.map((v, i) => <td key={i} className={cls(`${x.name}|${i}`)}>{show(`${x.name}|${i}`, v)}</td>)}</tr></>
                    : <><tr>{x.v.map(([k]) => <th key={k}>{k}</th>)}</tr>
                        <tr>{x.v.map(([k, v]) => <td key={k} className={cls(`${x.name}|${k}`)}>{show(`${x.name}|${k}`, v)}</td>)}</tr></>}
                </tbody>
              )}
            </table>
          </div>
        );
      })}
    </div>
  );
}
