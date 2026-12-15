import { z } from "zod";

// One way to ask a model for JSON: OpenRouter's chat API with a strict schema,
// checked again with zod on the way back. Off unless OPENROUTER_API_KEY is
// set. Every failure (no key, no credit, timeout, bad JSON) is null, so a
// caller shows nothing rather than breaking the page.

/** Jev Router picks a model per call; AI_MODEL pins one without a deploy. */
const MODEL = () => process.env.AI_MODEL || "typesafe/jev-router";
const TIMEOUT_MS = 45_000;

export const aiEnabled = () =>
  Boolean(process.env.OPENROUTER_API_KEY) || process.env.E2E_SEED === "1";

export type AiMessage = { role: "system" | "user"; content: string };

export async function askJson<T extends z.ZodType>(
  name: string,
  schema: T,
  messages: AiMessage[],
  /** E2E builds answer with this and never reach OpenRouter. */
  fake: z.infer<T>,
): Promise<z.infer<T> | null> {
  if (process.env.E2E_SEED === "1") return fake;
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "tcgmart",
      },
      body: JSON.stringify({
        model: MODEL(),
        messages,
        response_format: {
          type: "json_schema",
          json_schema: { name, strict: true, schema: z.toJSONSchema(schema) },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json()) as {
      error?: { message?: string };
      choices?: { message?: { content?: string } }[];
    };
    if (!res.ok || body.error) {
      console.warn(`ai ${name}: ${res.status} ${body.error?.message ?? ""}`);
      return null;
    }
    const parsed = schema.safeParse(
      JSON.parse(body.choices?.[0]?.message?.content ?? "null"),
    );
    if (!parsed.success) console.warn(`ai ${name}: answer off schema`);
    return parsed.success ? parsed.data : null;
  } catch (err) {
    console.warn(`ai ${name}: ${(err as Error).message}`);
    return null;
  }
}
