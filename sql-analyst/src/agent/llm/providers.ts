/**
 * Provider-agnostic LLM layer.
 *
 * Groq, OpenRouter, and Ollama all speak the OpenAI chat-completions
 * format, so a single `openai` client pointed at different base URLs
 * covers all three. This file is the only place that knows about
 * providers -- every agent node just calls `callLLM(role, messages)`.
 *
 * Roles map to a model choice per provider:
 *   - "reasoning": planner + summarizer nodes (needs decent judgment)
 *   - "sql":       SQL-generation node (favors a strong coding model)
 *   - "fast":      validation node (small/cheap, near-classification task)
 *
 * Set LLM_MODE=local in .env to route everything through Ollama during
 * development, so you don't burn Groq/OpenRouter's daily free-tier caps
 * while iterating on graph logic.
 */
import OpenAI from "openai";

export type LLMRole = "reasoning" | "sql" | "fast";

type ProviderConfig = {
  name: string;
  client: OpenAI;
  model: string;
};

function groqClient() {
  return new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
  });
}

function openRouterClient() {
  return new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.APP_URL ?? "http://localhost:3000",
      "X-Title": "LangGraph SQL Analyst",
    },
  });
}

function ollamaClient() {
  return new OpenAI({
    apiKey: "ollama", // required by the SDK but unused by Ollama
    baseURL: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434/v1",
  });
}

/** Primary + fallback provider chain for each role. */
function chainForRole(role: LLMRole): ProviderConfig[] {
  if (process.env.LLM_MODE === "local") {
    return [
      {
        name: "ollama",
        client: ollamaClient(),
        model: process.env.OLLAMA_MODEL ?? "llama3.1",
      },
    ];
  }

  switch (role) {
    case "reasoning":
      return [
        {
          name: "groq",
          client: groqClient(),
          model: process.env.GROQ_MODEL_REASONING ?? "llama-3.3-70b-versatile",
        },
        {
          name: "openrouter",
          client: openRouterClient(),
          model: process.env.OPENROUTER_MODEL_REASONING ?? "deepseek/deepseek-r1:free",
        },
      ];
    case "sql":
      return [
        {
          name: "openrouter",
          client: openRouterClient(),
          model: process.env.OPENROUTER_MODEL_SQL ?? "qwen/qwen3-coder:free",
        },
        {
          name: "groq",
          client: groqClient(),
          model: process.env.GROQ_MODEL_REASONING ?? "llama-3.3-70b-versatile",
        },
      ];
    case "fast":
      return [
        {
          name: "groq",
          client: groqClient(),
          model: process.env.GROQ_MODEL_FAST ?? "llama-3.1-8b-instant",
        },
        {
          name: "openrouter",
          client: openRouterClient(),
          model: process.env.OPENROUTER_MODEL_FAST ?? "meta-llama/llama-3.3-70b-instruct:free",
        },
      ];
  }
}

export type LLMMessage = { role: "system" | "user" | "assistant"; content: string };

export type CallLLMResult = {
  content: string;
  providerUsed: string;
  modelUsed: string;
};

/**
 * Calls the first provider in the role's chain; on failure (rate limit,
 * timeout, provider outage) falls through to the next one. Throws only
 * if every provider in the chain fails.
 */
export async function callLLM(
  role: LLMRole,
  messages: LLMMessage[],
  options?: { temperature?: number; jsonMode?: boolean }
): Promise<CallLLMResult> {
  const chain = chainForRole(role);
  let lastError: unknown;

  for (const provider of chain) {
    try {
      const completion = await provider.client.chat.completions.create({
        model: provider.model,
        messages,
        temperature: options?.temperature ?? 0.2,
        ...(options?.jsonMode ? { response_format: { type: "json_object" } } : {}),
      });

      const content = completion.choices[0]?.message?.content ?? "";
      return { content, providerUsed: provider.name, modelUsed: provider.model };
    } catch (err) {
      lastError = err;
      console.warn(
        `[llm] ${provider.name}/${provider.model} failed for role "${role}", trying next provider.`,
        err instanceof Error ? err.message : err
      );
    }
  }

  throw new Error(
    `All providers failed for role "${role}": ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}
