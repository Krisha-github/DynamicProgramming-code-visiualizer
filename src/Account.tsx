import { useState, type FormEvent } from "react";
import { backend } from "./backend";

export function Account({ email, onChange }: { email: string | null; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!backend) return null;

  if (email)
    return (
      <div className="account">
        <span>{email}</span>
        <button onClick={async () => { await backend!.auth.signOut(); onChange(); }}>Sign out</button>
      </div>
    );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const mail = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      const { error } =
        mode === "up"
          ? await backend!.auth.signUp.email({ email: mail, password, name: mail.split("@")[0] })
          : await backend!.auth.signIn.email({ email: mail, password });
      if (error) setError(error.message ?? "That did not work.");
      else {
        setOpen(false);
        onChange();
      }
    } catch {
      setError("The server is not reachable right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account">
      <button onClick={() => setOpen(!open)}>{open ? "Close" : "Sign in to save progress"}</button>
      {open && (
        <form onSubmit={submit}>
          <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="primary" disabled={busy}>{mode === "up" ? "Create account" : "Sign in"}</button>
          <button type="button" className="link" onClick={() => setMode(mode === "up" ? "in" : "up")}>
            {mode === "up" ? "I already have an account" : "Create an account"}
          </button>
        </form>
      )}
    </div>
  );
}
