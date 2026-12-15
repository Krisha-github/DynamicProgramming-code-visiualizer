import { callPython, TooSlow } from "../python/runner";

export interface Verdict {
  status: "passed" | "failed" | "slow";
  args: string; // Python tuple, such as "([1, 2],)"
  got: string;
  want: string;
  tried: number;
  shrunkFrom: string | null;
  mine: string; // how to call the student's function
  theirs: string;
  stdin: string; // for programs that read input
  script: boolean;
  recursive: boolean;
  phase: "your tests and edge cases" | "random inputs" | "large inputs";
  counts: { fixed: number; random: number; large: number };
  mistake: { name: string; why: string } | null;
}

interface Setup {
  error: string | null; cases: string[]; own: number; large: string[];
  mine: string; theirs: string; script: boolean; recursive: boolean;
}
interface Case { valid: boolean; ok: boolean; got: string; want: string; stdin?: string }

const BUDGET = 15_000; // for the random search
const PER_CASE = 4_000;
const PER_LARGE = 6_000;

/** "([1, 2], 3)" -> "[1, 2], 3", the way a person would type it. */
export const argText = (tuple: string) => tuple.slice(1, -1).replace(/,$/, "");

export interface Input {
  code: string;
  correct: string;
  call: string;
  generator: string;
  tests: string;
  edges?: string;
  large?: string;
  stdinFormat?: string;
  traps?: { name: string; why: string; code: string }[];
}

export async function search(input: Input, progress: (message: string) => void): Promise<Verdict> {
  const argsFor = (correct: string) => [
    input.code, correct, input.call, input.generator, input.tests,
    input.edges ?? "", input.large ?? "", input.stdinFormat ?? "",
  ];
  const setup = () => callPython<Setup>("setup", argsFor(input.correct), 8_000);
  const plan = await setup();
  if (plan.error) throw new Error(plan.error);

  const counts = { fixed: 0, random: 0, large: 0 };
  const base = {
    mine: plan.mine, theirs: plan.theirs, script: plan.script, recursive: plan.recursive,
    shrunkFrom: null, stdin: "", mistake: null, counts,
  };
  const tried = () => counts.fixed + counts.random + counts.large;

  const queue = [
    ...plan.cases.map((text, i) => ({ text, group: i < plan.own ? ("fixed" as const) : ("random" as const) })),
    ...plan.large.map((text) => ({ text, group: "large" as const })),
  ];
  const phases = { fixed: "your tests and edge cases", random: "random inputs", large: "large inputs" } as const;

  let started = 0;
  for (const [i, { text, group }] of queue.entries()) {
    if (group === "random") {
      started ||= Date.now();
      if (Date.now() - started > BUDGET) continue;
    }
    if (i % 25 === 0 || group === "large") progress(group === "large" ? "Trying large inputs…" : `Tried ${tried()} inputs…`);
    const limit = group === "large" ? PER_LARGE : PER_CASE;
    let result: Case;
    try {
      result = await callPython<Case>("check", [text], limit);
    } catch (e) {
      if (!(e instanceof TooSlow)) throw e;
      return { ...base, status: "slow", phase: phases[group], args: text, got: `No answer within ${limit / 1000} seconds`, want: "", tried: tried() };
    }
    if (!result.valid) continue;
    counts[group]++;
    if (result.ok) continue;

    let smallest = text;
    let worst = result;
    if (group !== "large") {
      // Shrink: keep any simpler input that still fails.
      progress("Found a failure. Making the input smaller…");
      const deadline = Date.now() + 6_000;
      let improved = true;
      while (improved && Date.now() < deadline) {
        improved = false;
        for (const candidate of await callPython<string[]>("smaller", [smallest])) {
          if (Date.now() > deadline) break;
          let next: Case;
          try {
            next = await callPython<Case>("check", [candidate], PER_CASE);
          } catch (e) {
            if (!(e instanceof TooSlow)) throw e;
            await setup(); // the worker was restarted
            continue;
          }
          if (next.valid && !next.ok) {
            smallest = candidate;
            worst = next;
            improved = true;
            break;
          }
        }
      }
    }

    // Does the code behave exactly like a well-known wrong idea?
    let mistake: Verdict["mistake"] = null;
    for (const trap of group === "large" ? [] : (input.traps ?? [])) {
      progress("Looking for the cause…");
      try {
        const loaded = await callPython<Setup>("setup", argsFor(trap.code), 8_000);
        if (loaded.error) continue;
        let agrees = true;
        for (const sample of [smallest, ...loaded.cases.slice(0, 80)]) {
          const r = await callPython<Case>("check", [sample], 2_000);
          if (r.valid && !r.ok) { agrees = false; break; }
        }
        if (agrees) { mistake = { name: trap.name, why: trap.why }; break; }
      } catch {
        break; // too slow to compare; report the failure without a diagnosis
      }
    }

    return {
      ...base, status: "failed", phase: phases[group], args: smallest, got: worst.got, want: worst.want,
      stdin: worst.stdin ?? "", tried: tried(), mistake, shrunkFrom: smallest === text ? null : text,
    };
  }
  if (!tried()) throw new Error("No input worked with the correct solution. Check the example call matches its arguments.");
  return { ...base, status: "passed", phase: "random inputs", args: "", got: "", want: "", tried: tried() };
}
