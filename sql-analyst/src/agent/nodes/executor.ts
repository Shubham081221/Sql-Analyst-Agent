import { prisma } from "@/lib/prisma";
import { AgentStateType, ChartRow, logStep } from "../state";
import { MAX_SQL_ATTEMPTS } from "../constants";

export async function executorNode(state: AgentStateType) {
  if (state.approved === false) {
    return {
      error: "Query was rejected during human review, so it was not run.",
      trace: logStep("executor", "Skipped execution — rejected at approval gate."),
    };
  }

  try {
    const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(state.sql);

    // Postgres COUNT()/SUM() come back as BigInt via the raw query path,
    // which JSON.stringify can't serialize by default.
    const serializable = JSON.parse(
      JSON.stringify(rows, (_key, value) => (typeof value === "bigint" ? Number(value) : value))
    ) as Record<string, unknown>[];

    return {
      rows: serializable,
      error: null,
      chartData: toChartData(serializable),
      trace: logStep("executor", `Query executed — ${serializable.length} row(s) returned.`),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const willRetry = state.attempts < MAX_SQL_ATTEMPTS;
    return {
      error: willRetry
        ? `The database rejected the query: ${message}`
        : `Couldn't execute a working query after ${state.attempts} attempts. Last database error: ${message}`,
      trace: logStep(
        "executor",
        willRetry
          ? `Execution failed — routing back to sqlGenerator with the DB error as feedback: ${message}`
          : `Execution failed (giving up after ${state.attempts} attempts): ${message}`
      ),
    };
  }
}

/** Only chart small, clearly (label, value) shaped result sets. */
function toChartData(rows: Record<string, unknown>[]): ChartRow[] | null {
  if (rows.length === 0 || rows.length > 50) return null;
  const keys = Object.keys(rows[0]);
  const hasNumeric = keys.some((k) => typeof rows[0][k] === "number");
  const hasLabel = keys.some((k) => typeof rows[0][k] === "string");
  if (!hasNumeric || !hasLabel) return null;
  return rows as ChartRow[];
}
