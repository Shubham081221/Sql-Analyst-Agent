"use client";

import { useState } from "react";
import { GraphTrace, TraceStep } from "@/components/GraphTrace";
import { ResultChart } from "@/components/ResultChart";

type Status = "idle" | "running" | "waiting_approval" | "done" | "error";

type QueryResponse = {
  status: "done" | "needs_approval" | "error";
  threadId?: string;
  summary?: string;
  sql?: string;
  rows?: Record<string, unknown>[];
  chartData?: Record<string, string | number>[] | null;
  trace?: TraceStep[];
  error?: string | null;
  interrupt?: { reason: string; sql: string };
  message?: string;
};

const EXAMPLE_QUESTIONS = [
  "Who are the top 5 customers by total spend?",
  "What's total revenue by product category?",
  "How many orders were refunded in the last 3 months?",
];

export default function Home() {
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const [interruptInfo, setInterruptInfo] = useState<{ reason: string; sql: string } | null>(null);
  const [summary, setSummary] = useState("");
  const [sql, setSql] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [chartData, setChartData] = useState<Record<string, string | number>[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function resetForNewQuestion() {
    setStatus("running");
    setThreadId(null);
    setTrace([]);
    setInterruptInfo(null);
    setSummary("");
    setSql("");
    setRows([]);
    setChartData(null);
    setErrorMsg(null);
  }

  function applyResponse(data: QueryResponse) {
    setTrace(data.trace ?? []);
    setThreadId(data.threadId ?? null);

    if (data.status === "needs_approval" && data.interrupt) {
      setStatus("waiting_approval");
      setInterruptInfo(data.interrupt);
      return;
    }

    if (data.status === "error") {
      setStatus("error");
      setErrorMsg(data.message ?? "Something went wrong.");
      return;
    }

    setInterruptInfo(null);
    if (data.error) {
      setStatus("error");
      setErrorMsg(data.error);
    } else {
      setStatus("done");
    }
    setSummary(data.summary ?? "");
    setSql(data.sql ?? "");
    setRows(data.rows ?? []);
    setChartData(data.chartData ?? null);
  }

  async function submitQuestion(q: string) {
    if (!q.trim() || status === "running") return;
    resetForNewQuestion();
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      applyResponse(await res.json());
    } catch {
      setStatus("error");
      setErrorMsg("Couldn't reach the agent API. Is the dev server running?");
    }
  }

  async function respondToApproval(approve: boolean) {
    if (!threadId) return;
    setStatus("running");
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, resume: approve }),
      });
      applyResponse(await res.json());
    } catch {
      setStatus("error");
      setErrorMsg("Couldn't reach the agent API while resuming.");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-widest text-amber">LangGraph demo</p>
        <h1 className="mt-1 text-2xl font-semibold text-text">SQL Analyst Agent</h1>
        <p className="mt-1 text-sm text-muted">
          Ask a question in plain English. A planner, SQL writer, validator, and human-approval
          gate work together before anything touches the database.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="mb-3 flex gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Which country generates the most revenue?"
          className="flex-1 rounded-lg border border-border bg-panel px-4 py-3 text-sm text-text placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "running"}
          className="rounded-lg bg-amber px-5 py-3 text-sm font-medium text-bg disabled:opacity-50"
        >
          {status === "running" ? "Working…" : "Ask"}
        </button>
      </form>

      <div className="mb-8 flex flex-wrap gap-2">
        {EXAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => {
              setQuestion(q);
              submitQuestion(q);
            }}
            disabled={status === "running"}
            className="rounded-full border border-border px-3 py-1.5 text-xs text-muted hover:text-text disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {status !== "idle" && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
          <GraphTrace trace={trace} status={status} />

          <div className="space-y-4">
            {interruptInfo && (
              <div className="rounded-lg border border-amber/40 bg-panel p-4">
                <p className="font-mono text-xs uppercase tracking-widest text-amber">
                  Human review needed
                </p>
                <p className="mt-2 text-sm text-text">{interruptInfo.reason}</p>
                <pre className="mt-3 overflow-x-auto rounded-md bg-bg p-3 font-mono text-xs text-teal">
                  {interruptInfo.sql}
                </pre>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => respondToApproval(true)}
                    className="rounded-md bg-teal px-4 py-2 text-xs font-medium text-bg"
                  >
                    Approve & run
                  </button>
                  <button
                    onClick={() => respondToApproval(false)}
                    className="rounded-md border border-coral px-4 py-2 text-xs font-medium text-coral"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-coral/40 bg-panel p-4 text-sm text-coral">
                {errorMsg}
              </div>
            )}

            {summary && (
              <div className="rounded-lg border border-border bg-panel p-4">
                <p className="mb-2 font-mono text-xs uppercase tracking-widest text-muted">
                  Answer
                </p>
                <p className="text-sm text-text">{summary}</p>
              </div>
            )}

            {chartData && chartData.length > 0 && <ResultChart data={chartData} />}

            {sql && (
              <details className="rounded-lg border border-border bg-panel p-4">
                <summary className="cursor-pointer font-mono text-xs uppercase tracking-widest text-muted">
                  SQL used
                </summary>
                <pre className="mt-3 overflow-x-auto font-mono text-xs text-teal">{sql}</pre>
              </details>
            )}

            {rows.length > 0 && (
              <details className="rounded-lg border border-border bg-panel p-4">
                <summary className="cursor-pointer font-mono text-xs uppercase tracking-widest text-muted">
                  Raw rows ({rows.length})
                </summary>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted">
                        {Object.keys(rows[0]).map((k) => (
                          <th key={k} className="whitespace-nowrap px-2 py-1 font-mono">
                            {k}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 20).map((row, i) => (
                        <tr key={i} className="border-b border-border/50">
                          {Object.values(row).map((v, j) => (
                            <td key={j} className="whitespace-nowrap px-2 py-1 text-text">
                              {String(v)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
