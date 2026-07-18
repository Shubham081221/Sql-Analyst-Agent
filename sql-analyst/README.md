# SQL Analyst Agent

A LangGraph multi-agent system that turns a plain-English question into a
safe, human-reviewed SQL query, runs it, and explains the result — built as
a portfolio project demonstrating production agent patterns (not just a
chat-with-your-data demo).

## What it actually demonstrates

- **Multi-agent orchestration** via LangGraph JS — a planner, SQL writer,
  validator, and summarizer as separate nodes in a state graph, not one
  model doing everything in a single prompt.
- **A real retry loop** — if the validator rejects a query, it's routed
  back to the SQL-generation node *with the specific rejection reason*,
  up to 3 attempts, instead of failing silently.
- **A genuine human-in-the-loop gate** — built on LangGraph's `interrupt()`
  + checkpointer, not a fake "are you sure?" button. Unbounded (no `LIMIT`)
  queries pause execution, persist state, and wait for an explicit
  approve/reject before touching the database.
- **Provider-agnostic LLM calls** — Groq, OpenRouter, and Ollama are all
  wired in behind one interface with automatic fallback, since free-tier
  rate limits shift without notice.
- **Live schema introspection** — the agent reads `information_schema` at
  request time instead of a hardcoded prompt describing the tables.

## Stack

| Layer | Choice |
|---|---|
| Database | [Neon](https://neon.tech) (Postgres) |
| ORM | Prisma |
| Agent framework | LangGraph JS |
| LLMs | Groq (primary) + OpenRouter (fallback), Ollama for local dev |
| Frontend | Next.js 15 + Tailwind v4 + Recharts |

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Set up the database

Create a free project at [neon.tech](https://neon.tech), then copy `.env.example`
to `.env` and fill in `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) from
the Neon dashboard's connection details panel.

```bash
cp .env.example .env
npm run db:push    # creates the tables from prisma/schema.prisma
npm run db:seed    # populates ~25 customers, 15 products, 120 orders
```

### 3. Get free LLM API keys

- Groq: [console.groq.com/keys](https://console.groq.com/keys) — no card required
- OpenRouter: [openrouter.ai/keys](https://openrouter.ai/keys) — no card required for the free models

Paste both into `.env`.

### 4. Run it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and try one of the example
questions, or ask your own. Try a question likely to trigger the approval
gate too, e.g. "list every order" (no natural row cap → no `LIMIT` → pauses
for approval).

### Developing without burning API quota

Set `LLM_MODE=local` in `.env`, install [Ollama](https://ollama.com), and run:

```bash
ollama pull llama3.1
```

Every node will route through your local model instead of Groq/OpenRouter
while you iterate on graph logic.

## Architecture

```
question
   │
   ▼
schemaLookup  (reads information_schema — no hardcoded schema)
   │
   ▼
planner  (decides what tables/joins are needed, in plain English)
   │
   ▼
sqlGenerator ──────────┐
   │                   │ (rejected: retry with feedback, up to 3x)
   ▼                   │
validator ─────────────┘
   │ (valid)
   ▼
approvalGate  (auto-passes bounded SELECTs; unbounded queries
   │           pause here via interrupt() until a human approves)
   ▼
executor  (runs the query against Neon via Prisma)
   │
   ▼
summarizer  (explains the result in plain English)
```

## Notes for extending this

- **Swap the dataset**: edit `prisma/schema.prisma` and `prisma/seed.ts`.
  Nothing else needs to change — `schemaLookup` reads the schema live.
- **Persistent checkpointer**: `MemorySaver` (used here) loses in-flight
  approvals on server restart. For a deployed version, swap in a
  Postgres-backed checkpointer against the same Neon database.
- **Free-tier model names drift**: Groq and OpenRouter both rotate which
  models are free periodically. If a model in `src/agent/llm/providers.ts`
  stops responding, check their current free-model lists and update the
  `OPENROUTER_MODEL_*` / `GROQ_MODEL_*` env vars — no code changes needed.
