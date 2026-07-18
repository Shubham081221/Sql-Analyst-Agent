// import { StateGraph, START, END, MemorySaver } from "@langchain/langgraph";
// import { AgentState, AgentStateType } from "./state";
// import { MAX_SQL_ATTEMPTS } from "./constants";
// import { schemaLookupNode } from "./nodes/schemaLookup";
// import { plannerNode } from "./nodes/planner";
// import { sqlGeneratorNode } from "./nodes/sqlGenerator";
// import { validatorNode } from "./nodes/validator";
// import { approvalGateNode } from "./nodes/approvalGate";
// import { executorNode } from "./nodes/executor";
// import { summarizerNode } from "./nodes/summarizer";

// function routeAfterValidation(state: AgentStateType): "retry" | "approve" | "giveUp" {
//   if (state.validation?.valid) return "approve";
//   if (state.attempts >= MAX_SQL_ATTEMPTS) return "giveUp";
//   return "retry";
// }

// function routeAfterApproval(state: AgentStateType): "proceed" | "rejected" {
//   return state.approved ? "proceed" : "rejected";
// }

// const builder = new StateGraph(AgentState)
//   .addNode("schemaLookup", schemaLookupNode)
//   .addNode("planner", plannerNode)
//   .addNode("sqlGenerator", sqlGeneratorNode)
//   .addNode("validator", validatorNode)
//   .addNode("approvalGate", approvalGateNode)
//   .addNode("executor", executorNode)
//   .addNode("summarizer", summarizerNode)
//   .addEdge(START, "schemaLookup")
//   .addEdge("schemaLookup", "planner")
//   .addEdge("planner", "sqlGenerator")
//   .addEdge("sqlGenerator", "validator")
//   .addConditionalEdges("validator", routeAfterValidation, {
//     retry: "sqlGenerator",
//     approve: "approvalGate",
//     giveUp: END,
//   })
//   .addConditionalEdges("approvalGate", routeAfterApproval, {
//     proceed: "executor",
//     rejected: END,
//   })
//   .addEdge("executor", "summarizer")
//   .addEdge("summarizer", END);

// // MemorySaver keeps checkpoints in the Node process's memory, which is fine
// // for local dev and demos. Swap in a persistent checkpointer (e.g. a
// // Postgres-backed one against the same Neon DB) if you deploy this and want
// // interrupted/pending-approval threads to survive a server restart.
// const checkpointer = new MemorySaver();

// export const agentGraph = builder.compile({ checkpointer });

import { StateGraph, START, END, MemorySaver } from "@langchain/langgraph";
import { AgentState, AgentStateType } from "./state";
import { MAX_SQL_ATTEMPTS } from "./constants";
import { schemaLookupNode } from "./nodes/schemaLookup";
import { plannerNode } from "./nodes/planner";
import { sqlGeneratorNode } from "./nodes/sqlGenerator";
import { validatorNode } from "./nodes/validator";
import { approvalGateNode } from "./nodes/approvalGate";
import { executorNode } from "./nodes/executor";
import { summarizerNode } from "./nodes/summarizer";

function routeAfterValidation(state: AgentStateType): "retry" | "approve" | "giveUp" {
  if (state.validation?.valid) return "approve";
  if (state.attempts >= MAX_SQL_ATTEMPTS) return "giveUp";
  return "retry";
}

function routeAfterApproval(state: AgentStateType): "proceed" | "rejected" {
  return state.approved ? "proceed" : "rejected";
}

function routeAfterExecution(state: AgentStateType): "retry" | "finish" {
  if (state.error && state.attempts < MAX_SQL_ATTEMPTS) return "retry";
  return "finish";
}

const builder = new StateGraph(AgentState)
  .addNode("schemaLookup", schemaLookupNode)
  .addNode("planner", plannerNode)
  .addNode("sqlGenerator", sqlGeneratorNode)
  .addNode("validator", validatorNode)
  .addNode("approvalGate", approvalGateNode)
  .addNode("executor", executorNode)
  .addNode("summarizer", summarizerNode)
  .addEdge(START, "schemaLookup")
  .addEdge("schemaLookup", "planner")
  .addEdge("planner", "sqlGenerator")
  .addEdge("sqlGenerator", "validator")
  .addConditionalEdges("validator", routeAfterValidation, {
    retry: "sqlGenerator",
    approve: "approvalGate",
    giveUp: END,
  })
  .addConditionalEdges("approvalGate", routeAfterApproval, {
    proceed: "executor",
    rejected: END,
  })
  .addConditionalEdges("executor", routeAfterExecution, {
    retry: "sqlGenerator",
    finish: "summarizer",
  })
  .addEdge("summarizer", END);

const checkpointer = new MemorySaver();

export const agentGraph = builder.compile({ checkpointer });