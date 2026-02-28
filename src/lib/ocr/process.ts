// =============================================================================
// OCR Processing Pipeline
// =============================================================================
// Two-stage pipeline for receipt image processing:
//   1. Tesseract.js - Extract raw text from the image (Russian language)
//   2. Groq AI      - Parse the raw text into structured receipt data
//
// CRITICAL: If OCR cannot read the image, NEVER invent data.
//           Return status: 'failed' with whatever raw text was extracted.
//
// Dependencies:
//   npm install tesseract.js
// =============================================================================

import { parseReceiptText, type ParsedReceiptData } from "@/lib/ocr/groq";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ParsedReceiptItem {
  name: string;
  price: number;
}

export interface ParsedReceipt {
  storeName: string | null;
  date: string | null;
  items: ParsedReceiptItem[] | null;
  subtotal: number | null;
  vatAmount: number | null;
  total: number | null;
  receiptNumber: string | null;
  paymentMethod: string | null;
  rawText: string;
  status: "success" | "partial" | "failed";
}

// ---------------------------------------------------------------------------
// OCR Stage: Tesseract.js
// ---------------------------------------------------------------------------

/**
 * Extract text from an image buffer using Tesseract.js.
 * Configured for Russian text recognition.
 * Gracefully handles the case where tesseract.js is not installed.
 */
async function extractTextFromImage(imageBuffer: Buffer): Promise<string> {
  try {
    // Dynamic import so the module-not-found error is catchable at runtime
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createWorker } = await import("tesseract.js");

    const worker = await createWorker("rus");

    const {
      data: { text },
    } = await worker.recognize(imageBuffer);

    await worker.terminate();

    return text.trim();
  } catch (error: unknown) {
    // If tesseract.js is not installed, log a helpful message
    if (
      error instanceof Error &&
      (error.message.includes("Cannot find module") ||
        error.message.includes("MODULE_NOT_FOUND"))
    ) {
      console.error(
        "[OCR] tesseract.js is not installed. Run: npm install tesseract.js",
      );
    } else {
      console.error("[OCR] Tesseract text extraction failed:", error);
    }
    return "";
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validate a date string. Returns true if it can be parsed into a valid date.
 */
function isValidDate(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
}

/**
 * Determine the parsing status based on what data was extracted.
 */
function determineStatus(
  parsed: ParsedReceiptData | null,
  rawText: string,
): "success" | "partial" | "failed" {
  // No raw text at all means complete failure
  if (!rawText) return "failed";

  // AI parsing failed entirely
  if (!parsed) return "failed";

  // Check if total is a positive number
  const hasTotal =
    typeof parsed.total === "number" && parsed.total > 0;

  // Check if we have at least some meaningful data
  const hasStoreName = !!parsed.store_name;
  const hasDate = isValidDate(parsed.date);
  const hasItems = Array.isArray(parsed.items) && parsed.items.length > 0;

  // Success: total found (primary requirement)
  if (hasTotal) return "success";

  // Partial: some data was extracted but no total
  if (hasStoreName || hasDate || hasItems) return "partial";

  // Failed: nothing meaningful
  return "failed";
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Process a receipt image through the full OCR + AI pipeline.
 *
 * @param imageBuffer - The receipt image as a Buffer
 * @returns ParsedReceipt with extracted data and status
 */
export async function processReceipt(
  imageBuffer: Buffer,
): Promise<ParsedReceipt> {
  // Stage 1: OCR - Extract raw text
  const rawText = await extractTextFromImage(imageBuffer);

  if (!rawText) {
    return {
      storeName: null,
      date: null,
      items: null,
      subtotal: null,
      vatAmount: null,
      total: null,
      receiptNumber: null,
      paymentMethod: null,
      rawText: "",
      status: "failed",
    };
  }

  // Stage 2: AI Parsing - Send text to Groq for structured extraction
  const parsed = await parseReceiptText(rawText);

  // Stage 3: Validate and determine status
  const status = determineStatus(parsed, rawText);

  // Validate total is positive if present
  const validTotal =
    parsed?.total != null && parsed.total > 0 ? parsed.total : null;

  // Validate date if present
  const validDate =
    parsed?.date != null && isValidDate(parsed.date) ? parsed.date : null;

  return {
    storeName: parsed?.store_name ?? null,
    date: validDate,
    items: parsed?.items ?? null,
    subtotal: parsed?.subtotal ?? null,
    vatAmount: parsed?.vat_amount ?? null,
    total: validTotal,
    receiptNumber: parsed?.receipt_number ?? null,
    paymentMethod: parsed?.payment_method ?? null,
    rawText,
    status,
  };
}
