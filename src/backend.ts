import { createClient } from "@aws-amplifygen3/backend-client-js";

const url = import.meta.env.AMPLIFY_BACKEND_URL;
const publishableKey = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

/** null when no backend is configured: the visualizer still works, without accounts. */
export const backend = url && publishableKey ? createClient(url, publishableKey) : null;

export interface Attempt {
  problem_id: string;
  rule: string;
  step: "deps" | "value";
  correct: boolean;
}

export interface StickingPoint {
  rule: string;
  step: "deps" | "value";
  attempts: number;
  miss_pct: number;
}

export async function saveAttempt(a: Attempt): Promise<void> {
  if (!backend) return;
  await backend.from("attempts").insert(a);
}

export async function myAttempts(problemId: string): Promise<Attempt[]> {
  if (!backend) return [];
  const { data } = await backend
    .from("attempts")
    .select("problem_id, rule, step, correct")
    .eq("problem_id", problemId)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data as Attempt[] | null) ?? [];
}

export async function stickingPoints(problemId: string): Promise<StickingPoint[]> {
  if (!backend) return [];
  const { data } = await backend.rpc("sticking_points", { p_problem: problemId });
  return (data as StickingPoint[] | null) ?? [];
}
