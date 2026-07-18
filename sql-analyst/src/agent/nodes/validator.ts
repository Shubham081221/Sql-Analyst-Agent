import { AgentStateType, logStep } from "../state";
import { MAX_SQL_ATTEMPTS } from "../constants";

/**
 * The safety gate. Rejects anything that isn't a single read-only
 * SELECT/WITH statement, and flags unbounded queries (no LIMIT) as
 * needing human approval before they're allowed to run.
 */
export async function validatorNode(state: AgentStateType) {
  const sql = state.sql.trim();
  const normalized = sql.toLowerCase().replace(/;\s*$/, "");

  const forbidden = /\b(insert|update|delete|drop|alter|truncate|grant|revoke|create)\b/;
  const multipleStatements = normalized.includes(";");
  const startsCorrectly = /^\s*(select|with)\b/.test(normalized);

  let valid = true;
  let reason = "Query is a safe, read-only SELECT.";

  if (!sql) {
    valid = false;
    reason = "The model didn't return a usable SQL query.";
  } else if (!startsCorrectly) {
    valid = false;
    reason = "Query must start with SELECT or WITH.";
  } else if (forbidden.test(normalized)) {
    valid = false;
    reason = "Query contains a write/DDL keyword, which isn't allowed.";
  } else if (multipleStatements) {
    valid = false;
    reason = "Query must be a single statement (no stacked queries).";
  }

  const requiresApproval = valid && !/\blimit\s+\d+/i.test(normalized);
  const validation = { valid, reason, requiresApproval };
  const givingUp = !valid && state.attempts >= MAX_SQL_ATTEMPTS;

  return {
    validation,
    error: givingUp
      ? `Couldn't produce a safe query after ${state.attempts} attempts. Last issue: ${reason}`
      : null,
    trace: logStep(
      "validator",
      valid
        ? requiresApproval
          ? "Query is safe but unbounded (no LIMIT) — routing to human approval."
          : "Query passed validation and is auto-approved (bounded SELECT)."
        : `Query rejected: ${reason}`
    ),
  };
}
