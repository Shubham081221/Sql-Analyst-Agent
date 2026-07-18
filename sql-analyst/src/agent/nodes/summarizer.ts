import { callLLM } from "../llm/providers";
import { AgentStateType, logStep } from "../state";

export async function summarizerNode(state: AgentStateType) {
  if (state.error) {
    return {
      summary: state.error,
      trace: logStep("summarizer", "Skipped LLM summary — passing the error through as-is."),
    };
  }

  const { content, providerUsed, modelUsed } = await callLLM("reasoning", [
    {
      role: "system",
      content:
        "You explain SQL query results to a non-technical audience in plain English. " +
        "Be concise (2-4 sentences), reference specific numbers from the data, and don't just repeat the raw table.",
    },
    {
      role: "user",
      content: `Question: ${state.question}\n\nQuery result (JSON): ${JSON.stringify(state.rows).slice(0, 4000)}`,
    },
  ]);

  return {
    summary: content.trim(),
    trace: logStep("summarizer", `Answer composed via ${providerUsed}/${modelUsed}.`),
  };
}
