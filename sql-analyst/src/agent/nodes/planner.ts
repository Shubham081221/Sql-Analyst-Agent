import { callLLM } from "../llm/providers";
import { AgentStateType, logStep } from "../state";

/**
 * Decides *what* data is needed before any SQL gets written. Keeping this
 * as a separate step (instead of asking one model to plan-and-write-SQL in
 * one shot) gives the SQL-generation node a clearer, narrower job -- and
 * gives you a plan to show the user, which is good for trust in the demo.
 */
export async function plannerNode(state: AgentStateType) {
  const { content, providerUsed, modelUsed } = await callLLM("reasoning", [
    {
      role: "system",
      content:
        "You are a data analyst planning how to answer a question against a Postgres database. " +
        "Given the schema and the user's question, describe in 2-4 short sentences which tables to " +
        "use, what to join or aggregate, and what the final answer should contain. Do not write SQL.",
    },
    {
      role: "user",
      content: `Database schema:\n${state.schemaContext}\n\nQuestion: ${state.question}`,
    },
  ]);

  return {
    plan: content.trim(),
    trace: logStep("planner", `Plan drafted via ${providerUsed}/${modelUsed}.`),
  };
}
