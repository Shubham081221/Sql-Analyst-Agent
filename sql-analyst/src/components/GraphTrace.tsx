"use client";

export type TraceStep = { node: string; detail: string; timestamp: number };

const PIPELINE: { key: string; label: string }[] = [
  { key: "schemaLookup", label: "Read schema" },
  { key: "planner", label: "Plan" },
  { key: "sqlGenerator", label: "Write SQL" },
  { key: "validator", label: "Validate" },
  { key: "approvalGate", label: "Human review" },
  { key: "executor", label: "Execute" },
  { key: "summarizer", label: "Summarize" },
];

type Status = "idle" | "running" | "waiting_approval" | "done" | "error";

export function GraphTrace({ trace, status }: { trace: TraceStep[]; status: Status }) {
  const completedNodes = new Set(trace.map((t) => t.node));
  const lastNode = trace.at(-1)?.node;

  return (
    <div className="rounded-lg border border-border bg-panel p-4">
      <h2 className="mb-4 font-mono text-xs uppercase tracking-widest text-muted">
        Agent pipeline
      </h2>
      <ol className="space-y-0">
        {PIPELINE.map((step, i) => {
          const isDone = completedNodes.has(step.key) && step.key !== lastNode;
          const isCurrent = step.key === lastNode;
          const isWaiting = isCurrent && status === "waiting_approval";
          const isFailed = isCurrent && status === "error";

          const dotClass = isFailed
            ? "bg-coral"
            : isWaiting
              ? "bg-amber animate-pulse"
              : isDone || (isCurrent && status === "done")
                ? "bg-teal"
                : isCurrent
                  ? "bg-amber animate-pulse"
                  : "bg-border";

          const textClass = isFailed
            ? "text-coral"
            : isDone || (isCurrent && status === "done")
              ? "text-text"
              : isCurrent
                ? "text-amber"
                : "text-muted";

          return (
            <li key={step.key} className="relative flex gap-3 pb-6 last:pb-0">
              {i < PIPELINE.length - 1 && (
                <span className="absolute left-[5px] top-3 h-full w-px bg-border" />
              )}
              <span className={`z-10 mt-1.5 h-[11px] w-[11px] flex-none rounded-full ${dotClass}`} />
              <div className="min-w-0">
                <p className={`font-mono text-sm ${textClass}`}>{step.label}</p>
                {trace
                  .filter((t) => t.node === step.key)
                  .map((t, idx) => (
                    <p key={idx} className="mt-0.5 truncate text-xs text-muted">
                      {t.detail}
                    </p>
                  ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
