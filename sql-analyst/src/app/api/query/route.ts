import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { Command } from "@langchain/langgraph";
import { agentGraph } from "@/agent/graph";

type RequestBody = {
  question?: string;
  threadId?: string;
  resume?: boolean;
};

export async function POST(req: NextRequest) {
  const body = (await req.json()) as RequestBody;

  try {
    const threadId = body.threadId ?? randomUUID();
    const config = { configurable: { thread_id: threadId } };

    const result =
      body.resume !== undefined
        ? await agentGraph.invoke(new Command({ resume: body.resume }), config)
        : await agentGraph.invoke({ question: body.question ?? "" }, config);

    // When a node calls interrupt(), invoke() returns with a populated
    // __interrupt__ array instead of running to completion.
    const interrupted = (result as { __interrupt__?: { value: unknown }[] }).__interrupt__;
    if (interrupted && interrupted.length > 0) {
      return NextResponse.json({
        status: "needs_approval",
        threadId,
        interrupt: interrupted[0].value,
        trace: result.trace,
      });
    }

    return NextResponse.json({
      status: "done",
      threadId,
      summary: result.summary,
      sql: result.sql,
      rows: result.rows,
      chartData: result.chartData,
      trace: result.trace,
      error: result.error,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
