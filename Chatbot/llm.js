// llm.js
import OpenAI from "openai";

// ✅ OpenRouter client (MUST be defined at top-level)
const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || "",
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "http://localhost",
    "X-Title": "Receipt Parser",
  },
});

const MODEL = "openai/gpt-4o-mini";

// 🧹 Remove markdown/code fences safely
function cleanJSON(text) {
  return text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
}

export async function parseReceipt(ocrText) {
  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          "Extract grocery items from OCR text. Return ONLY a JSON array. No markdown, no explanation."
      },
      {
        role: "user",
        content: `
Extract grocery items from the OCR text below.

Each item must contain:
- item (string)
- quantity (number, default 1)
- unit (string)
- category (string)

Ignore totals, prices, headers.

OCR TEXT:
${ocrText}
`
      }
    ],
  });

  const raw = completion.choices[0].message.content;
  console.log("🤖 RAW LLM OUTPUT:\n", raw);

  const cleaned = cleanJSON(raw);

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.error("❌ JSON parse failed. Cleaned text:\n", cleaned);
    throw err;
  }
}
