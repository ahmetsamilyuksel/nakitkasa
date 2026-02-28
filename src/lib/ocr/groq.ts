// =============================================================================
// Groq API Helper - Receipt Text Parsing
// =============================================================================
// Sends raw OCR text to the Groq API (LLaMA model) for structured parsing.
// Returns a strongly-typed ParsedReceiptData object or null on failure.
// Requires GROQ_API_KEY environment variable.
// =============================================================================

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ParsedReceiptItem {
  name: string;
  price: number;
}

export interface ParsedReceiptData {
  store_name: string | null;
  date: string | null;
  items: ParsedReceiptItem[] | null;
  subtotal: number | null;
  vat_amount: number | null;
  total: number | null;
  receipt_number: string | null;
  payment_method: string | null;
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a receipt parser. Extract structured data from Russian receipt text.
Return ONLY valid JSON with the following fields:
{
  "store_name": string or null,
  "date": string (ISO 8601 format like "2025-01-15") or null,
  "items": [{"name": string, "price": number}] or null,
  "subtotal": number or null,
  "vat_amount": number or null,
  "total": number or null,
  "receipt_number": string or null,
  "payment_method": string or null
}

Rules:
- If a field is not found in the receipt text, set it to null.
- Prices and amounts must be numbers (not strings).
- Dates should be converted to ISO 8601 format (YYYY-MM-DD).
- Never fabricate or hallucinate data. Only extract what is clearly present.
- Return ONLY the JSON object, no markdown fences, no explanation.`;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Send raw OCR text to Groq for structured receipt parsing.
 * Returns parsed data or null if the API call fails or the key is not set.
 */
export async function parseReceiptText(
  rawText: string,
): Promise<ParsedReceiptData | null> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    console.warn("[Groq] GROQ_API_KEY is not set. Skipping AI parsing.");
    return null;
  }

  if (!rawText.trim()) {
    console.warn("[Groq] Empty text provided. Skipping AI parsing.");
    return null;
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Parse the following receipt text:\n\n${rawText}`,
          },
        ],
        temperature: 0.1,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[Groq] API request failed (${response.status}):`,
        errorText,
      );
      return null;
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;

    if (!content) {
      console.error("[Groq] No content in API response.");
      return null;
    }

    // Parse the JSON response
    const parsed = JSON.parse(content) as ParsedReceiptData;

    // Basic validation: ensure it has the expected shape
    if (typeof parsed !== "object" || parsed === null) {
      console.error("[Groq] Parsed result is not an object.");
      return null;
    }

    return {
      store_name: parsed.store_name ?? null,
      date: parsed.date ?? null,
      items: Array.isArray(parsed.items) ? parsed.items : null,
      subtotal:
        typeof parsed.subtotal === "number" ? parsed.subtotal : null,
      vat_amount:
        typeof parsed.vat_amount === "number" ? parsed.vat_amount : null,
      total: typeof parsed.total === "number" ? parsed.total : null,
      receipt_number: parsed.receipt_number ?? null,
      payment_method: parsed.payment_method ?? null,
    };
  } catch (error) {
    console.error("[Groq] Failed to parse receipt text:", error);
    return null;
  }
}
