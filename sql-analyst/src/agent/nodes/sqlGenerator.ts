import { callLLM } from "../llm/providers";
import { AgentStateType, logStep } from "../state";

/**
 * Writes a single read-only SELECT. On a retry (state.validation set and
 * invalid), it's told exactly what was wrong with the previous attempt so
 * the loop actually converges instead of repeating the same mistake.
 */
export async function sqlGeneratorNode(state: AgentStateType) {
  const attemptNumber = (state.attempts ?? 0) + 1;

  const priorFeedback =
  state.validation && !state.validation.valid
    ? `\n\nYour previous attempt was rejected: "${state.validation.reason}"\n` +
      `Previous SQL:\n${state.sql}\nWrite a corrected query that fixes this issue.`
    : state.error
      ? `\n\nYour previous query passed validation but the database rejected it when run: ` +
        `"${state.error}"\nPrevious SQL:\n${state.sql}\n` +
        `Re-check the schema carefully and write a corrected query — likely a column or table name was wrong.`
      : "";

  const { content, providerUsed, modelUsed } = await callLLM(
    "sql",
    [
      {
        role: "system",
        content:
          "You write a single read-only PostgreSQL SELECT query to answer the user's question. " +
          "Only use tables/columns from the provided schema. Always include a LIMIT clause (max 200) " +
          "unless the question explicitly asks for one aggregate value. " +
          'Respond ONLY as JSON in the form {"sql": "<query>"} — no markdown, no commentary.',
      },
      {
        role: "user",
        content: `Schema:\n${state.schemaContext}\n\nPlan: ${state.plan}\n\nQuestion: ${state.question}${priorFeedback}`,
      },
    ],
    { jsonMode: true, temperature: 0.1 }
  );

  let sql = "";
  try {
    sql = String(JSON.parse(content).sql ?? "").trim();
  } catch {
    // A few free-tier models occasionally ignore json_object mode under load.
    // Fall back to pulling a SELECT statement out of the raw text.
    const match = content.match(/select[\s\S]*/i);
    sql = (match ? match[0] : content).trim();
  }

  return {
    sql,
    attempts: attemptNumber,
    trace: logStep(
      "sqlGenerator",
      `Draft SQL generated via ${providerUsed}/${modelUsed} (attempt ${attemptNumber}).`
    ),
  };
}
