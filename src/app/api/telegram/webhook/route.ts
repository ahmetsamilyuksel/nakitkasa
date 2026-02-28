// =============================================================================
// Telegram Webhook - POST Handler
// =============================================================================
// Next.js 14 App Router API route that receives Telegram webhook updates.
// Validates the request and delegates to the handler pipeline.
//
// Setup: Register this webhook URL with Telegram using:
//   https://api.telegram.org/bot<TOKEN>/setWebhook?url=<YOUR_DOMAIN>/api/telegram/webhook
//
// Optional security: Set TELEGRAM_WEBHOOK_SECRET env var and pass it as
// ?secret=<value> when registering the webhook with `secret_token` param.
// =============================================================================

import { NextRequest, NextResponse } from "next/server";
import { handleUpdate, type TelegramUpdate } from "@/lib/telegram/handlers";

// ---------------------------------------------------------------------------
// POST /api/telegram/webhook
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Optional: Validate the secret token header
    // When you register the webhook with `secret_token`, Telegram sends it
    // in the X-Telegram-Bot-Api-Secret-Token header.
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (webhookSecret) {
      const headerSecret = request.headers.get(
        "x-telegram-bot-api-secret-token",
      );
      if (headerSecret !== webhookSecret) {
        console.warn("[Webhook] Invalid secret token received.");
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 },
        );
      }
    }

    // Parse the update payload
    const update = (await request.json()) as TelegramUpdate;

    if (!update || !update.update_id) {
      return NextResponse.json(
        { error: "Invalid update payload" },
        { status: 400 },
      );
    }

    // Process the update asynchronously but don't block the response.
    // Telegram expects a 200 OK quickly; long processing should not delay it.
    // We use waitUntil-style processing: handle in background, respond fast.
    // In Next.js edge/serverless, we still await but Telegram has a generous
    // timeout. For very slow OCR, consider a queue-based approach.
    await handleUpdate(update);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[Webhook] Error processing update:", error);

    // Always return 200 to Telegram to prevent retry storms.
    // Log the error for debugging but don't expose internals.
    return NextResponse.json({ ok: true });
  }
}

// ---------------------------------------------------------------------------
// GET /api/telegram/webhook - Health check / verification
// ---------------------------------------------------------------------------

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: "ok",
    message: "Telegram webhook endpoint is active.",
  });
}
