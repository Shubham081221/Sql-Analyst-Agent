import { prisma } from "@/lib/prisma";
import { AgentStateType, logStep } from "../state";

type ColumnRow = { table_name: string; column_name: string; data_type: string };

/**
 * Introspects the live Postgres schema via information_schema instead of
 * hardcoding table/column names. This means the agent stays correct if you
 * add tables/columns later -- it's reading ground truth, not a stale prompt.
 */
export async function schemaLookupNode(_state: AgentStateType) {
  const columns = await prisma.$queryRaw<ColumnRow[]>`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name != '_prisma_migrations'
    ORDER BY table_name, ordinal_position;
  `;

  const byTable = new Map<string, string[]>();
  for (const col of columns) {
    const list = byTable.get(col.table_name) ?? [];
    list.push(`${col.column_name} (${col.data_type})`);
    byTable.set(col.table_name, list);
  }

  const schemaContext = Array.from(byTable.entries())
    .map(([table, cols]) => `Table "${table}":\n  - ${cols.join("\n  - ")}`)
    .join("\n\n");

  return {
    schemaContext,
    trace: logStep("schemaLookup", `Introspected ${byTable.size} tables from the live database.`),
  };
}
