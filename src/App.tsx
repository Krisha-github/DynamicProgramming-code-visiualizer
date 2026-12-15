import { useCallback, useEffect, useState } from "react";
import { problems } from "./problems";
import { backend } from "./backend";
import { Account } from "./Account";
import { Lab } from "./Lab";
import { CodeLab } from "./codelab/CodeLab";
import { CheckLab } from "./check/CheckLab";
import { ThemeButton } from "./theme";

export function App() {
  const [view, setView] = useState<"check" | "code" | "tables">("check");
  const [id, setId] = useState(problems[0].id);
  const [email, setEmail] = useState<string | null>(null);

  const refresh = useCallback(() => {
    backend?.auth
      .getSession()
      .then(({ data }) => setEmail(data.session?.user.email ?? null))
      .catch(() => setEmail(null));
  }, []);
  useEffect(refresh, [refresh]);

  const problem = problems.find((p) => p.id === id)!;

  return (
    <>
      <header>
        <div className="brand">
          <h1>DP Lens</h1>
          <p>See how your DP thinks, and where it slips.</p>
        </div>
        <div className="tabs" role="group" aria-label="Section">
          <button aria-pressed={view === "check"} onClick={() => setView("check")}>Check my solution</button>
          <button aria-pressed={view === "code"} onClick={() => setView("code")}>Visualise code</button>
          <button aria-pressed={view === "tables"} onClick={() => setView("tables")}>Guided tables</button>
        </div>
        <div className="end">
          <ThemeButton />
          <Account email={email} onChange={refresh} />
        </div>
      </header>
      <main>
        {/* Kept mounted so switching tabs does not lose a run. */}
        <div hidden={view !== "check"}><CheckLab signedIn={!!email} /></div>
        <div hidden={view !== "code"}><CodeLab signedIn={!!email} /></div>
        {view === "tables" && (
          <div className="tables">
            <nav aria-label="Problems">
              {problems.map((p) => (
                <button key={p.id} aria-pressed={p.id === id} onClick={() => setId(p.id)}>{p.title}</button>
              ))}
            </nav>
            <Lab key={id} problem={problem} signedIn={!!email} />
          </div>
        )}
      </main>
    </>
  );
}
