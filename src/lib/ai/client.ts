import "server-only";
import OpenAI from "openai";
import type { ZodType, ZodTypeDef } from "zod";
import { getActiveAiProvider, getServerEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";

const GEMINI_OPENAI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/";

let cachedClient: OpenAI | null = null;
let cachedProvider: string | null = null;

export function getAiClient(): { client: OpenAI; provider: "gemini" | "openai" } {
  const env = getServerEnv();
  const provider = getActiveAiProvider();

  if (!provider) {
    throw new AppError(
      "AI_PROVIDER_ERROR",
      "No AI provider API key is configured. Set GEMINI_API_KEY or OPENAI_API_KEY on the server.",
      503,
      { retryable: false }
    );
  }

  if (!cachedClient || cachedProvider !== provider) {
    cachedClient =
      provider === "gemini"
        ? new OpenAI({
            apiKey: env.GEMINI_API_KEY,
            baseURL: GEMINI_OPENAI_BASE_URL,
          })
        : new OpenAI({ apiKey: env.OPENAI_API_KEY });
    cachedProvider = provider;
  }

  return { client: cachedClient, provider };
}

export function getModelForTier(tier: "fast" | "quality"): string {
  const env = getServerEnv();
  const provider = getActiveAiProvider();
  const configured = tier === "quality" ? env.AI_MODEL_QUALITY : env.AI_MODEL_FAST;

  if (provider === "gemini") {
    if (configured && configured.startsWith("gemini-")) {
      return configured;
    }
    return tier === "quality" ? "gemini-3.5-flash" : "gemini-3.5-flash-lite";
  }

  if (configured && !configured.startsWith("gemini-")) {
    return configured;
  }
  return tier === "quality" ? "gpt-4.1" : "gpt-4.1-mini";
}

/**
 * Wraps untrusted user-supplied content (pasted job descriptions, uploaded CV text)
 * to mitigate prompt-injection attacks.
 */
export function fenceUntrustedInput(tag: string, content: string): string {
  const sanitizedTag = tag.replace(/[^a-z0-9_]/gi, "_");
  return `<${sanitizedTag}>\n${content}\n</${sanitizedTag}>`;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

async function logAiUsage(entry: {
  userId: string;
  workflow: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  status: "ok" | "schema_error" | "rate_limited" | "timeout" | "provider_error";
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = createAdminClient();
    await admin.from("ai_usage_logs").insert({
      user_id: entry.userId,
      workflow: entry.workflow,
      model: entry.model,
      prompt_tokens: entry.promptTokens,
      completion_tokens: entry.completionTokens,
      latency_ms: entry.latencyMs,
      status: entry.status,
      metadata: entry.metadata ?? {},
    });
  } catch (err) {
    console.warn("[UpwardRole] Failed to write ai_usage_logs", err);
  }
}

/**
 * Executes a structured JSON AI workflow with timeout, one corrective retry
 * on malformed output, strict Zod validation, and non-PII usage logging.
 */
export async function runStructuredWorkflow<T>(options: {
  userId: string;
  workflow: string;
  tier: "fast" | "quality";
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  timeoutMs?: number;
  temperature?: number;
}): Promise<T> {
  const { client, provider } = getAiClient();
  const model = getModelForTier(options.tier);
  const timeoutMs = options.timeoutMs ?? 35_000;
  const startedAt = Date.now();

  let promptTokens = 0;
  let completionTokens = 0;
  let lastErrorMessage = "";

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: "system", content: options.systemPrompt },
        {
          role: "user",
          content:
            attempt === 0
              ? options.userPrompt
              : `${options.userPrompt}\n\nYour previous response failed JSON validation with this error:\n${lastErrorMessage}\nReturn ONLY valid JSON matching the exact required structure, with no markdown fences or commentary.`,
        },
      ];

      const response = await client.chat.completions.create(
        {
          model,
          messages,
          temperature: options.temperature ?? 0.2,
          response_format: { type: "json_object" },
        },
        { signal: controller.signal }
      );

      clearTimeout(timer);
      promptTokens += response.usage?.prompt_tokens ?? 0;
      completionTokens += response.usage?.completion_tokens ?? 0;

      const rawContent = response.choices[0]?.message?.content ?? "";
      const cleaned = stripJsonCodeFence(rawContent);

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(cleaned);
      } catch {
        lastErrorMessage = "Output was not valid JSON.";
        continue;
      }

      const validated = options.schema.safeParse(parsedJson);
      if (!validated.success) {
        lastErrorMessage = validated.error.issues
          .slice(0, 8)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
        continue;
      }

      await logAiUsage({
        userId: options.userId,
        workflow: options.workflow,
        model,
        promptTokens,
        completionTokens,
        latencyMs: Date.now() - startedAt,
        status: "ok",
        metadata: { provider, attempt: attempt + 1 },
      });

      return validated.data;
    } catch (err: unknown) {
      clearTimeout(timer);

      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : undefined;
      const errMessage = err instanceof Error ? err.message.slice(0, 300) : "unknown";

      console.error("[UpwardRole AI Error]", {
        workflow: options.workflow,
        provider,
        model,
        status,
        message: errMessage,
      });

      if (isAbort) {
        await logAiUsage({
          userId: options.userId,
          workflow: options.workflow,
          model,
          promptTokens,
          completionTokens,
          latencyMs: Date.now() - startedAt,
          status: "timeout",
          metadata: { provider },
        });
        throw new AppError(
          "AI_TIMEOUT",
          "The AI request took too long to respond. Your saved work is safe — please retry.",
          504,
          { retryable: true }
        );
      }

      if (status === 429) {
        await logAiUsage({
          userId: options.userId,
          workflow: options.workflow,
          model,
          promptTokens,
          completionTokens,
          latencyMs: Date.now() - startedAt,
          status: "rate_limited",
          metadata: { provider },
        });
        throw new AppError(
          "RATE_LIMITED",
          "AI service is temporarily busy. Please wait a moment and try again.",
          429,
          { retryable: true }
        );
      }

      await logAiUsage({
        userId: options.userId,
        workflow: options.workflow,
        model,
        promptTokens,
        completionTokens,
        latencyMs: Date.now() - startedAt,
        status: "provider_error",
        metadata: { provider, httpStatus: status, error: errMessage },
      });
      throw new AppError(
        "AI_PROVIDER_ERROR",
        "Could not complete the AI request right now. Please try again.",
        502,
        { retryable: true }
      );
    }
  }

  await logAiUsage({
    userId: options.userId,
    workflow: options.workflow,
    model,
    promptTokens,
    completionTokens,
    latencyMs: Date.now() - startedAt,
    status: "schema_error",
    metadata: { provider, lastError: lastErrorMessage.slice(0, 200) },
  });

  throw new AppError(
    "AI_INVALID_OUTPUT",
    "The AI response did not match the expected structure. Please retry.",
    502,
    { retryable: true, details: lastErrorMessage }
  );
}
