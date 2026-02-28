// =============================================================================
// Telegram Inline Keyboard Builders
// =============================================================================
// Each function returns an InlineKeyboardMarkup object ready to pass as
// reply_markup in sendMessage / editMessageText.
// =============================================================================

import type { InlineKeyboardMarkup } from "@/lib/telegram/bot";

// ---------------------------------------------------------------------------
// Types used by keyboard builders
// ---------------------------------------------------------------------------

export interface SiteOption {
  id: number;
  nameRu: string;
  nameTr: string;
}

export interface CategoryOption {
  id: number;
  nameRu: string;
  nameTr: string;
  icon?: string | null;
}

export interface ConfirmData {
  siteId: number;
  categoryId: number;
  amount: string;
  description: string;
  paymentMethod: string;
}

// ---------------------------------------------------------------------------
// Keyboard builders
// ---------------------------------------------------------------------------

/**
 * Main menu: list of construction sites the user is assigned to.
 * Each button triggers callback_data = "site_{id}".
 */
export function mainMenu(sites: SiteOption[]): InlineKeyboardMarkup {
  return {
    inline_keyboard: sites.map((site) => [
      {
        text: `${site.nameRu} / ${site.nameTr}`,
        callback_data: `site_${site.id}`,
      },
    ]),
  };
}

/**
 * Site action menu: receipt upload, manual entry, debt status, summary.
 */
export function siteMenu(siteId: number): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: "\u{1F9FE} \u041E\u0442\u043F\u0440\u0430\u0432\u0438\u0442\u044C \u0447\u0435\u043A / Fi\u015F G\u00F6nder",
          callback_data: `receipt_${siteId}`,
        },
      ],
      [
        {
          text: "\u270D\uFE0F \u0420\u0443\u0447\u043D\u043E\u0439 \u0432\u0432\u043E\u0434 / Manuel Giri\u015F",
          callback_data: `manual_${siteId}`,
        },
      ],
      [
        {
          text: "\u{1F4B0} \u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0434\u043E\u043B\u0433\u0430 / Bor\u00E7 Durumu",
          callback_data: "debt_status",
        },
      ],
      [
        {
          text: "\u{1F4CA} \u0421\u0432\u043E\u0434\u043A\u0430 / \u00D6zet",
          callback_data: "summary",
        },
      ],
      [
        {
          text: "\u2B05\uFE0F \u041D\u0430\u0437\u0430\u0434 / Geri",
          callback_data: "back_main",
        },
      ],
    ],
  };
}

/**
 * Category selection menu for manual expense entry.
 * Each button triggers callback_data = "manual_cat_{siteId}_{categoryId}".
 */
export function categoryMenu(
  categories: CategoryOption[],
  siteId: number,
): InlineKeyboardMarkup {
  const rows = categories.map((cat) => [
    {
      text: `${cat.icon ?? ""} ${cat.nameRu} / ${cat.nameTr}`.trim(),
      callback_data: `manual_cat_${siteId}_${cat.id}`,
    },
  ]);

  rows.push([
    {
      text: "\u2B05\uFE0F \u041D\u0430\u0437\u0430\u0434 / Geri",
      callback_data: `site_${siteId}`,
    },
  ]);

  return { inline_keyboard: rows };
}

/**
 * Payment method selection menu.
 * Callback data encodes all preceding manual-entry fields so that the
 * serverless handler can reconstruct state without in-memory storage.
 *
 * Format: "manual_pay_{siteId}_{categoryId}_{CASH|CARD|TRANSFER}"
 *
 * Amount and description are NOT embedded in callback_data because Telegram
 * limits callback_data to 64 bytes. They will be stored temporarily in the
 * conversation state or DB.
 */
export function paymentMethodMenu(
  siteId: number,
  categoryId: number,
): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: "\u{1F4B5} \u041D\u0430\u043B\u0438\u0447\u043D\u044B\u0435 / Nakit",
          callback_data: `manual_pay_${siteId}_${categoryId}_CASH`,
        },
      ],
      [
        {
          text: "\u{1F4B3} \u041A\u0430\u0440\u0442\u0430 / Kart",
          callback_data: `manual_pay_${siteId}_${categoryId}_CARD`,
        },
      ],
      [
        {
          text: "\u{1F3E6} \u041F\u0435\u0440\u0435\u0432\u043E\u0434 / Havale",
          callback_data: `manual_pay_${siteId}_${categoryId}_TRANSFER`,
        },
      ],
      [
        {
          text: "\u2B05\uFE0F \u041D\u0430\u0437\u0430\u0434 / Geri",
          callback_data: `manual_cat_back_${siteId}`,
        },
      ],
    ],
  };
}

/**
 * Confirmation menu for manual expense entry.
 * Callback data: "manual_confirm_{siteId}_{categoryId}_{paymentMethod}"
 *                "manual_cancel"
 */
export function confirmMenu(
  siteId: number,
  categoryId: number,
  paymentMethod: string,
): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: "\u2705 \u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C / Onayla",
          callback_data: `manual_confirm_${siteId}_${categoryId}_${paymentMethod}`,
        },
      ],
      [
        {
          text: "\u274C \u041E\u0442\u043C\u0435\u043D\u0430 / \u0130ptal",
          callback_data: "manual_cancel",
        },
      ],
    ],
  };
}

/**
 * Generic back button.
 */
export function backButton(callback: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [
        {
          text: "\u2B05\uFE0F \u041D\u0430\u0437\u0430\u0434 / Geri",
          callback_data: callback,
        },
      ],
    ],
  };
}
