import { useState } from "react";
import type { RunResult } from "../python/analyze";
import { runPython } from "../python/runner";
import { Editor } from "../codelab/Editor";
import { Player } from "../player/Player";
import { analyze } from "../python/analyze";
import { detect, detectFromCode, library } from "./library";
import { extras } from "./extras";
import { argText, search, type Verdict } from "./search";
import { firstDivergence } from "./diverge";

const SAMPLE = `def rob(nums):
    # A tempting idea: take every other house.
    return max(sum(nums[0::2]), sum(nums[1::2]))
`;

const HINTS = ["Hint 1: what should a state mean?", "Hint 2: what are the choices?", "Hint 3: what are the base cases?", "Show the correct solution"];
const clip = (text: string) => (text.length > 300 ? `${text.slice(0, 300)}… (${text.length} characters)` : text);

function advice(v: Verdict): string {
  if (v.status === "slow") return "Look for a loop that never ends, or work that is repeated and should be saved in a memo or table.";
  if (v.got.startsWith("IndexError")) return "An index went outside its list. Check the first and last values of your loop, and very short inputs.";
  if (v.got.startsWith("RecursionError")) return "The recursion never reached a base case, or is deeper than the browser allows. A judge may allow deeper recursion after sys.setrecursionlimit.";
  if (v.got === "None") return "Your function returned None. One path is missing a return.";
  if (v.phase === "your tests and edge cases") return "This input is small enough to work out by hand. Do that first, then watch your code and see where it differs.";
  return "";
}

interface Traces { id: number; mine: RunResult; correct: RunResult; correctCode: string }

export function CheckLab({ signedIn }: { signedIn: boolean }) {
  const [link, setLink] = useState("https://leetcode.com/problems/house-robber/");
  const [code, setCode] = useState(SAMPLE);
  const [ownCorrect, setOwnCorrect] = useState("");
  const [ownCall, setOwnCall] = useState("");
  const [tests, setTests] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [traces, setTraces] = useState<Traces | null>(null);
  const [show, setShow] = useState<"none" | "mine" | "correct">("none");
  const [hints, setHints] = useState(0); // 0 = nothing shown, 4 = full solution
  const [repeats, setRepeats] = useState("");
  const [copied, setCopied] = useState("");
  const [checkedCode, setCheckedCode] = useState("");

  const found = detect(link);
  const known = found?.problem ?? null;
  const extra = known ? extras[known.id] : null;
  const guess = !found ? detectFromCode(code) : null;
  const useOwn = !!(known && ownCorrect.trim());
  const revealed = useOwn || hints >= (known ? 4 : 1);

  function clear() {
    setVerdict(null);
    setTraces(null);
    setShow("none");
    setHints(0);
    setRepeats("");
    setError("");
  }

  function choose(id: string) {
    const p = library.find((x) => x.id === id)!;
    setLink(p.url);
    setCode(p.starter);
    setTests("");
    clear();
  }

  async function check() {
    clear();
    setCheckedCode(code);
    setBusy("Loading Python…");
    try {
      // The loop version of the reference is the judge: it copes with large inputs.
      const reference = useOwn ? ownCorrect : known ? known.table : ownCorrect;
      if (!reference.trim()) throw new Error("This problem is not in the library. Paste a correct solution to compare against.");
      const v = await search(
        {
          code, correct: reference, call: known ? known.example : ownCall, generator: known?.generate ?? "", tests,
          edges: extra?.edges, large: extra?.large, stdinFormat: extra?.stdinFormat, traps: extra?.traps,
        },
        setBusy,
      );
      setVerdict(v);
      if (v.status === "failed") {
        setBusy("Tracing both solutions…");
        const call = (entry: string) => `${entry}(*${v.args})`;
        const shown = known && !useOwn && v.recursive ? known.memo : reference;
        const mine = v.script ? await runPython(code, "", v.stdin) : await runPython(code, call(v.mine), "");
        const theirs = await runPython(shown, call(v.theirs), "");
        setTraces({ id: Date.now(), mine, correct: theirs, correctCode: shown });
      } else if (v.status === "slow" && v.recursive && known && !v.script) {
        // Show why it is slow, using the small example.
        const small = await runPython(code, `${v.mine}(*(${known.example.slice(known.example.indexOf("(") + 1, -1)},))`, "");
        const data = analyze(small.nodes);
        if (data.nodes.length > data.memoCalls)
          setRepeats(`Even on the small example ${known.example}, your code makes ${data.nodes.length} calls for ${data.distinct} different states. Save each state's answer (for example with @lru_cache).`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function copyQuestion() {
    const failing = verdict?.status === "failed" ? `\nOn input ${argText(verdict.args)} mine returns ${verdict.got} but the expected answer is ${verdict.want}.` : "";
    const question = `I am solving this dynamic programming problem: ${link || "(describe the problem here)"}\n\nMy Python code:\n${code}${failing}\n\nExplain what is wrong with my thinking: what the state should be, the transition and the base cases. Give hints first. If I ask, give a correct solution as a single Python function with the same signature.`;
    try {
      await navigator.clipboard.writeText(question);
      setCopied("Question copied. Paste it into any AI chat.");
    } catch {
      setCopied("Copying is blocked in this browser.");
    }
  }

  const divergence = traces ? firstDivergence(traces.mine, traces.correct) : null;

  return (
    <div className="codelab">
      <section className="source" aria-label="Problem and your solution">
        <label>
          Problem link
          <input value={link} spellCheck={false} placeholder="Paste a LeetCode, AtCoder, Codeforces or CodeChef link"
            onChange={(e) => { setLink(e.target.value); clear(); }} />
        </label>
        {found && (
          <p className="detected">
            {known
              ? <>Are you solving <strong>{found.platform} {found.name}</strong>? Try it yourself first, then check it here. <a href={known.url} target="_blank" rel="noreferrer">Open the problem</a></>
              : <>This looks like <strong>{found.platform} {found.name}</strong>. It is not in the library, so paste a correct solution below to compare.</>}
          </p>
        )}
        {guess && (
          <p className="detected">
            Are you solving <strong>{guess.platform} {guess.title}</strong>?{" "}
            <button onClick={() => { setLink(guess.url); clear(); }}>Yes, check my code</button>
          </p>
        )}
        <label className="pick">
          Or pick from the library
          <select value={known?.id ?? ""} onChange={(e) => choose(e.target.value)}>
            <option value="" disabled>Choose a problem</option>
            {library.map((p) => <option key={p.id} value={p.id}>{p.platform}: {p.title}</option>)}
          </select>
        </label>

        <Editor value={code} onChange={setCode} onRun={check} />

        <label>{known ? "Your own correct solution, optional (replaces the built-in one)" : "Correct solution (same arguments as yours)"}
          <textarea rows={known ? 4 : 6} spellCheck={false} value={ownCorrect} onChange={(e) => setOwnCorrect(e.target.value)} />
        </label>
        {!known && (
          <label>One example call
            <input value={ownCall} spellCheck={false} placeholder="solve([2, 7, 9], 5)" onChange={(e) => setOwnCall(e.target.value)} />
          </label>
        )}
        <label>Your own test inputs, optional, one per line ({known ? argText(`(${known.example.slice(known.example.indexOf("(") + 1, -1)},)`) : "arguments only"})
          <textarea rows={3} spellCheck={false} value={tests} onChange={(e) => setTests(e.target.value)} />
        </label>
        <div className="actions">
          <button className="primary" onClick={check} disabled={!!busy}>{busy || "Find where it fails"}</button>
          <button onClick={copyQuestion}>Copy question for an AI</button>
        </div>
        {copied && <p className="hint">{copied}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="view" aria-label="Result">
        {!verdict && (
          <div className="empty">
            <h2>Find the input that breaks your idea</h2>
            <p>Your code is run on edge cases, hundreds of small inputs and a few large ones. If it goes wrong, you get a failing input, watch your own logic run, and open hints only when you want them.</p>
          </div>
        )}

        {verdict?.status === "passed" && (
          <div className="verdict good">
            <h2>No difference found</h2>
            <p>Your code matched on {verdict.tried} inputs: {verdict.counts.fixed} edge cases and your tests, {verdict.counts.random} random and {verdict.counts.large} large.</p>
            <p className="hint">These are DP Lens tests, not the judge’s hidden tests, so still submit there.</p>
          </div>
        )}

        {verdict && verdict.status !== "passed" && (
          <div className="verdict bad">
            <h2>{verdict.status === "slow" ? "Too slow or stuck on this input" : "This input breaks it"}</h2>
            <p className="hint">Found in {verdict.phase}.</p>
            <pre>{clip(verdict.script && verdict.stdin ? verdict.stdin : argText(verdict.args))}</pre>
            <p>Your code: <strong>{verdict.got}</strong>{verdict.want && <><br />Correct answer: <strong>{verdict.want}</strong></>}</p>
            {verdict.shrunkFrom && <p className="hint">Shrunk from {argText(verdict.shrunkFrom).slice(0, 120)}</p>}
            {verdict.mistake && <p className="cause">Your answers behave like <strong>{verdict.mistake.name}</strong>. {verdict.mistake.why}</p>}
            {!verdict.mistake && advice(verdict) && <p>{advice(verdict)}</p>}
            {repeats && <p className="cause">{repeats}</p>}
          </div>
        )}

        {traces && (
          <>
            {divergence
              ? <p className="diverge">{divergence} <span className="hint">This comparison assumes your state means the same as the reference state.</span></p>
              : <p className="diverge">Your approach is built differently from the reference, so their steps cannot be matched one to one. Watch yours and ask: what question does each value answer, and is every choice tried?</p>}
            <div className="actions">
              <button aria-pressed={show === "mine"} onClick={() => setShow("mine")}>Watch my solution on this input</button>
              {!revealed
                ? <button onClick={() => setHints(hints + 1)}>{known ? HINTS[hints] : "Show the correct solution"}</button>
                : <button aria-pressed={show === "correct"} onClick={() => setShow("correct")}>Watch the correct solution</button>}
            </div>
          </>
        )}

        {(hints > 0 || useOwn) && traces && (
          <div className="idea">
            {known && !useOwn && (
              <dl>
                <dt>State</dt><dd>{known.state}</dd>
                {hints > 1 && <><dt>Choice</dt><dd>{known.choice}</dd></>}
                {hints > 2 && <><dt>Base case</dt><dd>{known.base}</dd></>}
              </dl>
            )}
            {revealed && (
              <details>
                <summary>Correct code</summary>
                <pre><code>{traces.correctCode}</code></pre>
              </details>
            )}
          </div>
        )}

        {traces && show !== "none" && (
          <>
            {show === "mine" && traces.mine.mode === "tree" && !traces.mine.nodes.length && <p>Your solution made no recursive calls.</p>}
            {show === "mine" && traces.mine.mode === "steps" && traces.mine.steps.length <= 2 && (
              <p>Your code jumps straight to an answer without solving smaller cases first, so there is little to step through. Compare it with the correct solution to see which smaller answers it keeps.</p>
            )}
            {(show === "mine" ? traces.mine : traces.correct).error && <p className="error">{(show === "mine" ? traces.mine : traces.correct).error}</p>}
            <Player key={`${show}-${traces.id}`} signedIn={signedIn}
              result={show === "mine" ? traces.mine : traces.correct}
              code={show === "mine" ? checkedCode : traces.correctCode} />
          </>
        )}
      </section>
    </div>
  );
}
