import { useEffect, useMemo, useState } from "react";
import { key, show, traceback, defaults, type Problem, type Table } from "./problems";
import { myAttempts, saveAttempt, stickingPoints, type Attempt, type StickingPoint } from "./backend";

type Mode = "watch" | "predict";

export function Lab({ problem, signedIn }: { problem: Problem; signedIn: boolean }) {
  const [input, setInput] = useState(() => defaults(problem));
  const [table, setTable] = useState<Table>(() => problem.build(defaults(problem)));
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("watch");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [depsDone, setDepsDone] = useState(false);
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState("");
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [mine, setMine] = useState<Attempt[]>([]);
  const [crowd, setCrowd] = useState<StickingPoint[]>([]);

  const done = index >= table.steps.length;
  const cell = done ? undefined : table.steps[index];
  const path = useMemo(() => (done ? traceback(table) : new Set<string>()), [done, table]);

  // In predict mode, base cases fill themselves.
  useEffect(() => {
    if (mode === "predict" && cell?.rule === "base") setIndex((i) => i + 1);
  }, [mode, cell]);

  useEffect(() => {
    if (!playing) return;
    if (done) return setPlaying(false);
    const t = setTimeout(() => setIndex((i) => i + 1), 650);
    return () => clearTimeout(t);
  }, [playing, index, done]);

  useEffect(() => {
    if (signedIn) myAttempts(problem.id).then(setMine).catch(() => setMine([]));
    else setMine([]);
    stickingPoints(problem.id).then(setCrowd).catch(() => setCrowd([]));
  }, [problem.id, signedIn]);

  function restart(nextMode: Mode = mode, nextTable: Table = table) {
    setMode(nextMode);
    setTable(nextTable);
    setIndex(0);
    setPlaying(false);
    setPicked(new Set());
    setDepsDone(false);
    setGuess("");
    setFeedback("");
    setScore({ right: 0, total: 0 });
  }

  function apply() {
    try {
      restart(mode, problem.build(input));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function record(step: "deps" | "value", correct: boolean) {
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }));
    if (!signedIn || !cell) return;
    const attempt: Attempt = { problem_id: problem.id, rule: cell.rule, step, correct };
    setMine((m) => [attempt, ...m]);
    saveAttempt(attempt).catch(() => {});
  }

  function checkDeps() {
    if (!cell) return;
    const want = new Set(cell.deps.map(([r, c]) => key(r, c)));
    const ok = want.size === picked.size && [...want].every((k) => picked.has(k));
    record("deps", ok);
    setPicked(want);
    setDepsDone(true);
    setFeedback(ok ? "Right cells." : "Not quite. The cells it reads are now highlighted.");
  }

  function checkValue() {
    if (!cell || !guess.trim()) return;
    const g = guess.trim().toLowerCase();
    const value = g === "∞" || g === "inf" ? Infinity : Number(g);
    const ok = value === cell.value;
    record("value", ok);
    setFeedback(`${ok ? "Correct" : "The value is " + show(cell.value)}. ${cell.why}`);
    setIndex(index + 1);
    setPicked(new Set());
    setDepsDone(false);
    setGuess("");
  }

  function togglePick(k: string) {
    setPicked((p) => {
      const next = new Set(p);
      if (!next.delete(k)) next.add(k);
      return next;
    });
  }

  const filled = new Map(table.steps.slice(0, mode === "watch" ? index + 1 : index).map((s) => [key(s.r, s.c), s]));
  const deps = new Set(mode === "watch" && cell ? cell.deps.map(([r, c]) => key(r, c)) : []);

  return (
    <section className="lab">
      <h2>{problem.title}</h2>
      <p className="state">{problem.state}</p>

      <div className="inputs">
        {problem.fields.map((f) => (
          <label key={f.key}>
            {f.label}
            <input value={input[f.key]} onChange={(e) => setInput({ ...input, [f.key]: e.target.value })} />
          </label>
        ))}
        <button onClick={apply}>Build table</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="modes" role="group" aria-label="Mode">
        <button aria-pressed={mode === "watch"} onClick={() => restart("watch")}>Watch</button>
        <button aria-pressed={mode === "predict"} onClick={() => restart("predict")}>Predict</button>
      </div>

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th />
              {table.cols.map((c, j) => <th key={j} scope="col">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                <th scope="row">{row}</th>
                {table.cols.map((_, c) => {
                  const k = key(r, c);
                  const s = filled.get(k);
                  const current = cell && cell.r === r && cell.c === c;
                  const cls = [
                    current && "current",
                    deps.has(k) && "dep",
                    picked.has(k) && "picked",
                    path.has(k) && "path",
                  ].filter(Boolean).join(" ");
                  const pickable = mode === "predict" && !depsDone && !!s && !done;
                  return (
                    <td key={c} className={cls}>
                      <button
                        disabled={!pickable}
                        onClick={() => togglePick(k)}
                        aria-label={`row ${row}, column ${table.cols[c]}: ${s ? show(s.value) : current ? "solving" : "empty"}`}
                        aria-pressed={pickable ? picked.has(k) : undefined}
                      >
                        {s ? show(s.value) : current ? "?" : ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mode === "watch" ? (
        <div className="controls">
          <button onClick={() => { setPlaying(false); setIndex(Math.max(0, index - 1)); }} disabled={index === 0}>Back</button>
          <button className="primary" onClick={() => setPlaying(!playing)} disabled={done}>{playing ? "Pause" : "Play"}</button>
          <button onClick={() => { setPlaying(false); setIndex(index + 1); }} disabled={done}>Next</button>
          <button onClick={() => restart()}>Restart</button>
          <p aria-live="polite">{cell ? `${problem.rules[cell.rule]}: ${cell.why}` : table.summary}</p>
        </div>
      ) : (
        <div className="controls">
          {cell && cell.rule !== "base" && !depsDone && (
            <>
              <strong>1. Tap every cell the “?” depends on.</strong>
              <button className="primary" onClick={checkDeps}>Check cells</button>
            </>
          )}
          {cell && depsDone && (
            <form onSubmit={(e) => { e.preventDefault(); checkValue(); }}>
              <label>2. Value of “?” <input autoFocus value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="number or inf" /></label>
              <button className="primary" type="submit">Check value</button>
            </form>
          )}
          <button onClick={() => restart()}>Restart</button>
          <p aria-live="polite">{feedback}</p>
          <p>Score: {score.right} / {score.total}{done && ` — finished. ${table.summary}`}</p>
        </div>
      )}

      <Insights problem={problem} mine={mine} crowd={crowd} />

      <details>
        <summary>Recurrence and code</summary>
        <p><code>{problem.recurrence}</code></p>
        <h3>C++</h3>
        <pre><code>{problem.cpp}</code></pre>
        <h3>Python</h3>
        <pre><code>{problem.python}</code></pre>
      </details>
    </section>
  );
}

function Insights({ problem, mine, crowd }: { problem: Problem; mine: Attempt[]; crowd: StickingPoint[] }) {
  const label = (rule: string, step: string) =>
    `${problem.rules[rule] ?? rule} (${step === "deps" ? "finding cells" : "computing value"})`;

  const own = new Map<string, { miss: number; total: number }>();
  for (const a of mine) {
    const k = `${a.rule}|${a.step}`;
    const t = own.get(k) ?? { miss: 0, total: 0 };
    t.total++;
    if (!a.correct) t.miss++;
    own.set(k, t);
  }
  const weak = [...own].filter(([, t]) => t.miss > 0).sort((a, b) => b[1].miss / b[1].total - a[1].miss / a[1].total).slice(0, 3);

  if (!weak.length && !crowd.length) return null;
  return (
    <div className="insights">
      {weak.length > 0 && (
        <div>
          <h3>Where you get stuck</h3>
          <ul>{weak.map(([k, t]) => { const [r, s] = k.split("|"); return <li key={k}>{label(r, s)}: missed {t.miss} of {t.total}</li>; })}</ul>
        </div>
      )}
      {crowd.length > 0 && (
        <div>
          <h3>Where everyone gets stuck</h3>
          <ul>{crowd.slice(0, 3).map((p) => <li key={p.rule + p.step}>{label(p.rule, p.step)}: {p.miss_pct}% missed</li>)}</ul>
        </div>
      )}
    </div>
  );
}
