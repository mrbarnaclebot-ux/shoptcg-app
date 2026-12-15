import { z } from "zod";
import { askJson } from "@/lib/ai";
import { appUrl } from "@/lib/deployed";

// "Ask the guide": answers a seller's question from the /help page and nothing
// else. The page is read from this server once per process, so the answers
// follow the guide as it ships and there is no second copy to keep in step.

export const MAX_QUESTION = 300;

type Guide = { text: string; sections: string[] };
let guide: Promise<Guide> | null = null;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  "#x27": "'",
  nbsp: " ",
};

/** The guide's article as text, each topic headed "## [id] Title". */
export function guideText(html: string): Guide {
  const article = /<article[^>]*>([\s\S]*)<\/article>/.exec(html)?.[1] ?? "";
  const sections = [...article.matchAll(/<h2[^>]*\bid="([^"]+)"/g)].map(
    (m) => m[1],
  );
  const text = article
    .replace(/<h2[^>]*\bid="([^"]+)"[^>]*>/g, "\n\n## [$1] ")
    .replace(/<(li|p|br|h3)\b[^>]*>/g, "\n")
    .replace(/<figure[\s\S]*?<\/figure>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e] ?? m)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*(\n\s*)+/g, "\n\n")
    .trim();
  return { text, sections };
}

function loadGuide() {
  guide ??= fetch(new URL("/help", appUrl()), { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error(`help page ${r.status}`);
      return r.text();
    })
    .then(guideText)
    .catch((err) => {
      guide = null; // try again on the next question
      throw err;
    });
  return guide;
}

const Answer = z.object({
  answer: z.string().max(1200),
  /** The topic id that covers it, or null when the guide doesn't say. */
  section: z.string().nullable(),
});

export async function askGuide(question: string) {
  const { text, sections } = await loadGuide();
  const out = await askJson(
    "help_answer",
    Answer,
    [
      {
        role: "system",
        content: `You answer sellers' questions about tcgmart.app, a site for Pokemon card sellers. Use only the guide below. If the guide doesn't cover it, say so in one sentence and suggest the closest topic. Answer in at most 4 short sentences or steps, plain words, no markdown. "section" is the id in [brackets] of the topic that covers it, or null.\n\nGUIDE\n${text}`,
      },
      { role: "user", content: question },
    ],
    {
      answer:
        'Open the sale from Sales, then tap "Void sale". Leave "Put the items back in stock" ticked to return them.',
      section: sections.includes("carts") ? "carts" : null,
    },
  );
  if (!out) return null;
  return {
    answer: out.answer.trim(),
    section: out.section && sections.includes(out.section) ? out.section : null,
  };
}
