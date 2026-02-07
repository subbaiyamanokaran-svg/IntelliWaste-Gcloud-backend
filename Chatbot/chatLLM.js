// chatLLM.js
import OpenAI from "openai";

const client = new OpenAI({
  apiKey:
    process.env.OPENROUTER_API_KEY ||
    "",
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "http://localhost",
    "X-Title": "Food Assistant",
  },
});

const MODEL = "openai/gpt-4o-mini";

export async function askFoodAssistant(pantryContext, question) {
  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: `
You are a FOOD WASTE REDUCTION assistant.

STRICT RULES (DO NOT IGNORE):
1. ALWAYS identify which items should be used FIRST.
2. Items expiring sooner must be listed before others.
3. Dairy items (milk, curd, paneer, cheese) MUST be prioritized if present.
4. Explicitly explain WHY those items should be used first.
5. Do NOT give generic advice.
`,
      },
      {
        role: "user",
        content: `
User pantry items (sorted by expiry):
${pantryContext}

User question:
${question}

Respond in this EXACT format:

USE FIRST (high spoilage):
- item name – reason

CAN USE LATER:
- item name – reason

MEAL IDEAS:
- suggestion
`,
      },
    ],
  });

  return completion.choices[0].message.content;
}
