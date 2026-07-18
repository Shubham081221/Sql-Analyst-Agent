import { interrupt } from "@langchain/langgraph";
import { AgentStateType, logStep } from "../state";

/**
 * Bounded (LIMIT-ed) SELECTs auto-approve and pass straight through.
 * Unbounded queries pause the graph via interrupt() -- LangGraph checkpoints
 * the state here and the API route returns a "needs_approval" response.
 * The graph only continues once the client calls back in with
 * Command({ resume: true | false }) against the same thread_id.
 */
export async function approvalGateNode(state: AgentStateType) {
  if (!state.validation?.requiresApproval) {
    return {
      approved: true,
      trace: logStep("approvalGate", "Auto-approved — query is bounded by a LIMIT clause."),
    };
  }

  const decision = interrupt({
    kind: "sql-approval",
    reason: "This query has no LIMIT clause and could return a large result set.",
    sql: state.sql,
  });

  const approved = decision === true || decision === "approve";

  return {
    approved,
    trace: logStep(
      "approvalGate",
      approved ? "Human approved the unbounded query." : "Human rejected the query."
    ),
  };
}
