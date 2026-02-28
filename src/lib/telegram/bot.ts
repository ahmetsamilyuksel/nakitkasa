// =============================================================================
// Telegram Bot API Helper
// =============================================================================
// Provides typed wrappers around the Telegram Bot API using fetch().
// All methods authenticate via the TELEGRAM_BOT_TOKEN environment variable.
// =============================================================================

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const API_BASE = `https://api.telegram.org/bot${BOT_TOKEN}`;
const FILE_BASE = `https://api.telegram.org/file/bot${BOT_TOKEN}`;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface SendMessageOptions {
  parse_mode?: "HTML" | "Markdown" | "MarkdownV2";
  reply_markup?: InlineKeyboardMarkup;
  disable_web_page_preview?: boolean;
}

export interface TelegramApiResponse<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

export interface TelegramFile {
  file_id: string;
  file_unique_id: string;
  file_size?: number;
  file_path?: string;
}

// ---------------------------------------------------------------------------
// Internal helper
// ---------------------------------------------------------------------------

async function callApi<T = unknown>(
  method: string,
  body: Record<string, unknown>,
): Promise<TelegramApiResponse<T>> {
  const url = `${API_BASE}/${method}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error(`[Telegram API] ${method} failed (${response.status}):`, text);
  }

  return (await response.json()) as TelegramApiResponse<T>;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Send a text message to a chat.
 */
export async function sendMessage(
  chatId: number | string,
  text: string,
  options?: SendMessageOptions,
) {
  return callApi("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: options?.parse_mode ?? "HTML",
    reply_markup: options?.reply_markup,
    disable_web_page_preview: options?.disable_web_page_preview,
  });
}

/**
 * Send a photo to a chat.
 */
export async function sendPhoto(
  chatId: number | string,
  photo: string,
  caption?: string,
) {
  return callApi("sendPhoto", {
    chat_id: chatId,
    photo,
    caption,
    parse_mode: "HTML",
  });
}

/**
 * Answer a callback query (dismiss the loading indicator on the button).
 */
export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string,
) {
  return callApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}

/**
 * Edit the text of an existing message.
 */
export async function editMessageText(
  chatId: number | string,
  messageId: number,
  text: string,
  options?: SendMessageOptions,
) {
  return callApi("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: options?.parse_mode ?? "HTML",
    reply_markup: options?.reply_markup,
    disable_web_page_preview: options?.disable_web_page_preview,
  });
}

/**
 * Retrieve file metadata (including file_path) for a given file_id.
 */
export async function getFile(fileId: string) {
  return callApi<TelegramFile>("getFile", { file_id: fileId });
}

/**
 * Download a file from Telegram servers and return it as a Buffer.
 * @param filePath - The `file_path` field from getFile() result.
 */
export async function downloadFile(filePath: string): Promise<Buffer> {
  const url = `${FILE_BASE}/${filePath}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Failed to download file: ${response.status} ${response.statusText}`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
