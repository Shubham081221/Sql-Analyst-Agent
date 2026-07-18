import { Annotation } from "@langchain/langgraph";

export type TraceStep = {
  node: string;
  detail: string;
  timestamp: number;
};

export type ValidationResult = {
  valid: boolean;
  reason: string;
  requiresApproval: boolean;
};

export type ChartRow = Record<string, string | number>;

/**
 * Shared state that flows through every node in the graph.
 * `trace` uses an append reducer so each node can log a step without
 * clobbering what previous nodes recorded -- this is what powers the
 * step-by-step trace shown in the UI.
 */
export const AgentState = Annotation.Root({
  question: Annotation<string>(),

  schemaContext: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),

  plan: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),

  sql: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),

  /** How many times sqlGenerator has run for this question (retry counter). */
  attempts: Annotation<number>({
    reducer: (_prev, next) => next,
    default: () => 0,
  }),

  validation: Annotation<ValidationResult | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  approved: Annotation<boolean | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  rows: Annotation<Record<string, unknown>[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),

  chartData: Annotation<ChartRow[] | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  summary: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),

  error: Annotation<string | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  trace: Annotation<TraceStep[]>({
    reducer: (prev, next) => prev.concat(next),
    default: () => [],
  }),
});

export type AgentStateType = typeof AgentState.State;

export function logStep(node: string, detail: string): TraceStep[] {
  return [{ node, detail, timestamp: Date.now() }];
}
