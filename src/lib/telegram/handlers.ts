// =============================================================================
// Telegram Bot - Main Handler Logic
// =============================================================================
// Entry point for processing Telegram webhook updates.
// Routes updates to message or callback_query handlers.
//
// State management strategy (serverless-friendly):
//   - Encode state in callback_data where possible (e.g. "manual_cat_3_7")
//   - For multi-step flows that require free-text input (amount, description),
//     store a lightweight conversation_state JSON field on the User model
//     via a DB helper. This survives cold starts.
//   - Fallback: in-memory Map for development (will lose state on restart).
// =============================================================================

import { prisma } from "@/lib/db/prisma";
import {
  sendMessage,
  answerCallbackQuery,
  editMessageText,
  getFile,
  downloadFile,
} from "@/lib/telegram/bot";
import {
  mainMenu,
  siteMenu,
  categoryMenu,
  paymentMethodMenu,
  confirmMenu,
} from "@/lib/telegram/keyboards";
import { processReceipt } from "@/lib/ocr/process";

// ---------------------------------------------------------------------------
// Telegram Types (subset used by handlers)
// ---------------------------------------------------------------------------

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number };
  text?: string;
  photo?: TelegramPhotoSize[];
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: {
    message_id: number;
    chat: { id: number };
  };
  data?: string;
}

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}

interface TelegramPhotoSize {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

// ---------------------------------------------------------------------------
// Conversation State (serverless-safe via DB AppSetting or in-memory fallback)
// ---------------------------------------------------------------------------

/**
 * Conversation state for multi-step flows.
 * Stored as JSON in the app_settings table with key = "tg_state_{telegramId}".
 */
interface ConversationState {
  /** Current step in the flow */
  step:
    | "awaiting_receipt_photo"
    | "awaiting_amount"
    | "awaiting_description";
  /** Construction site ID */
  siteId: number;
  /** Category ID (for manual entry) */
  categoryId?: number;
  /** Amount entered by user */
  amount?: string;
  /** Description entered by user */
  description?: string;
}

async function getState(
  telegramId: number,
): Promise<ConversationState | null> {
  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: `tg_state_${telegramId}` },
    });
    if (!setting) return null;
    return JSON.parse(setting.value) as ConversationState;
  } catch {
    return null;
  }
}

async function setState(
  telegramId: number,
  state: ConversationState,
): Promise<void> {
  const key = `tg_state_${telegramId}`;
  await prisma.appSetting.upsert({
    where: { key },
    update: { value: JSON.stringify(state) },
    create: { key, value: JSON.stringify(state) },
  });
}

async function clearState(telegramId: number): Promise<void> {
  const key = `tg_state_${telegramId}`;
  try {
    await prisma.appSetting.delete({ where: { key } });
  } catch {
    // Ignore if not found
  }
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Process a Telegram webhook update.
 */
export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  try {
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    } else if (update.message) {
      await handleMessage(update.message);
    }
  } catch (error) {
    console.error("[Telegram Handler] Error processing update:", error);
  }
}

// ---------------------------------------------------------------------------
// Message handler
// ---------------------------------------------------------------------------

async function handleMessage(message: TelegramMessage): Promise<void> {
  const chatId = message.chat.id;
  const telegramId = message.from?.id;
  const text = message.text?.trim();

  if (!telegramId) return;

  // /start command
  if (text === "/start") {
    await handleStartCommand(chatId, telegramId);
    return;
  }

  // Check if user has an active conversation state
  const state = await getState(telegramId);

  // Photo received - check if user is in receipt mode
  if (message.photo && message.photo.length > 0) {
    if (state?.step === "awaiting_receipt_photo") {
      await handleReceiptPhoto(chatId, telegramId, message.photo, state);
    } else {
      await sendMessage(
        chatId,
        "Пожалуйста, сначала выберите объект и нажмите \"Отправить чек\".\n" +
          "Lutfen once santiyeyi secin ve \"Fis Gonder\" butonuna basin.",
      );
    }
    return;
  }

  // Text input for manual entry flow
  if (text && state) {
    if (state.step === "awaiting_amount") {
      await handleAmountInput(chatId, telegramId, text, state);
      return;
    }
    if (state.step === "awaiting_description") {
      await handleDescriptionInput(chatId, telegramId, text, state);
      return;
    }
  }

  // Unknown message - show help
  if (text && text !== "/start") {
    await sendMessage(
      chatId,
      "Используйте /start для начала работы.\n" +
        "Baslamak icin /start komutunu kullanin.",
    );
  }
}

// ---------------------------------------------------------------------------
// /start command
// ---------------------------------------------------------------------------

async function handleStartCommand(
  chatId: number,
  telegramId: number,
): Promise<void> {
  // Clear any existing conversation state
  await clearState(telegramId);

  // Look up user by Telegram ID
  const user = await prisma.user.findUnique({
    where: { telegramId: String(telegramId) },
    include: {
      siteAssignments: {
        include: {
          site: {
            select: {
              id: true,
              nameRu: true,
              nameTr: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    await sendMessage(
      chatId,
      "Вы не зарегистрированы. Обратитесь к администратору.\n" +
        "Kayitli degilsiniz. Yonetici ile iletisime gecin.",
    );
    return;
  }

  // Filter only active sites
  const activeSites = user.siteAssignments
    .map((a) => a.site)
    .filter((site) => site.status === "ACTIVE");

  if (activeSites.length === 0) {
    await sendMessage(
      chatId,
      "У вас нет назначенных активных объектов.\n" +
        "Atanmis aktif santiyeniz yok.",
    );
    return;
  }

  const sites = activeSites.map((s) => ({
    id: s.id,
    nameRu: s.nameRu,
    nameTr: s.nameTr,
  }));

  await sendMessage(
    chatId,
    `Здравствуйте, <b>${user.fullNameRu}</b>!\n` +
      `Merhaba, <b>${user.fullNameTr}</b>!\n\n` +
      "Выберите объект / Santiye secin:",
    { reply_markup: mainMenu(sites) },
  );
}

// ---------------------------------------------------------------------------
// Callback query handler
// ---------------------------------------------------------------------------

async function handleCallbackQuery(
  callbackQuery: TelegramCallbackQuery,
): Promise<void> {
  const { id: queryId, from, message, data } = callbackQuery;
  if (!message || !data) {
    await answerCallbackQuery(queryId);
    return;
  }

  const chatId = message.chat.id;
  const messageId = message.message_id;
  const telegramId = from.id;

  // Acknowledge the callback immediately
  await answerCallbackQuery(queryId);

  // Route based on callback_data prefix
  if (data === "back_main") {
    await handleStartCommand(chatId, telegramId);
    return;
  }

  if (data.startsWith("site_")) {
    const siteId = parseInt(data.replace("site_", ""), 10);
    await handleSiteSelection(chatId, messageId, siteId, telegramId);
    return;
  }

  if (data.startsWith("receipt_")) {
    const siteId = parseInt(data.replace("receipt_", ""), 10);
    await handleReceiptMode(chatId, messageId, siteId, telegramId);
    return;
  }

  if (data.startsWith("manual_confirm_")) {
    await handleManualConfirm(chatId, messageId, telegramId, data);
    return;
  }

  if (data === "manual_cancel") {
    await handleManualCancel(chatId, messageId, telegramId);
    return;
  }

  if (data.startsWith("manual_pay_")) {
    await handlePaymentMethodSelection(chatId, messageId, telegramId, data);
    return;
  }

  if (data.startsWith("manual_cat_back_")) {
    const siteId = parseInt(data.replace("manual_cat_back_", ""), 10);
    await handleManualEntry(chatId, messageId, siteId);
    return;
  }

  if (data.startsWith("manual_cat_")) {
    await handleCategorySelection(chatId, messageId, telegramId, data);
    return;
  }

  if (data.startsWith("manual_")) {
    const siteId = parseInt(data.replace("manual_", ""), 10);
    await handleManualEntry(chatId, messageId, siteId);
    return;
  }

  if (data === "debt_status") {
    await handleDebtStatus(chatId, messageId, telegramId);
    return;
  }

  if (data === "summary") {
    await handleSummary(chatId, messageId, telegramId);
    return;
  }
}

// ---------------------------------------------------------------------------
// Site selection
// ---------------------------------------------------------------------------

async function handleSiteSelection(
  chatId: number,
  messageId: number,
  siteId: number,
  telegramId: number,
): Promise<void> {
  // Clear any previous state
  await clearState(telegramId);

  const site = await prisma.constructionSite.findUnique({
    where: { id: siteId },
    select: { nameRu: true, nameTr: true },
  });

  const siteName = site
    ? `${site.nameRu} / ${site.nameTr}`
    : `#${siteId}`;

  await editMessageText(
    chatId,
    messageId,
    `<b>${siteName}</b>\n\nВыберите действие / Islem secin:`,
    { reply_markup: siteMenu(siteId) },
  );
}

// ---------------------------------------------------------------------------
// Receipt mode
// ---------------------------------------------------------------------------

async function handleReceiptMode(
  chatId: number,
  messageId: number,
  siteId: number,
  telegramId: number,
): Promise<void> {
  // Set state to await receipt photo
  await setState(telegramId, {
    step: "awaiting_receipt_photo",
    siteId,
  });

  await editMessageText(
    chatId,
    messageId,
    "Отправьте фото чека.\n" +
      "Fis fotografini gonderin.\n\n" +
      "<i>Для отмены нажмите /start\nIptal icin /start yazin</i>",
  );
}

async function handleReceiptPhoto(
  chatId: number,
  telegramId: number,
  photos: TelegramPhotoSize[],
  state: ConversationState,
): Promise<void> {
  // Get the largest photo (last in the array)
  const photo = photos[photos.length - 1];

  await sendMessage(
    chatId,
    "Обрабатываю чек... / Fis isleniyor...",
  );

  try {
    // Download the photo
    const fileResponse = await getFile(photo.file_id);
    if (!fileResponse.ok || !fileResponse.result?.file_path) {
      throw new Error("Failed to get file from Telegram");
    }

    const imageBuffer = await downloadFile(fileResponse.result.file_path);

    // Process through OCR pipeline
    const result = await processReceipt(imageBuffer);

    // Clear state
    await clearState(telegramId);

    // Find the user
    const user = await prisma.user.findUnique({
      where: { telegramId: String(telegramId) },
    });

    if (!user) {
      await sendMessage(chatId, "Ошибка: пользователь не найден. / Hata: kullanici bulunamadi.");
      return;
    }

    if (result.status === "failed") {
      await sendMessage(
        chatId,
        "Не удалось распознать чек. Попробуйте сделать более четкое фото или введите данные вручную.\n" +
          "Fis okunamadi. Daha net bir fotograf cekin veya verileri manuel girin.\n\n" +
          "Используйте /start для возврата в меню.\n" +
          "Menuye donmek icin /start yazin.",
      );
      return;
    }

    // Determine a default category (first available or ID 1)
    const defaultCategory = await prisma.expenseCategory.findFirst({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    // Create the expense record
    const expense = await prisma.expense.create({
      data: {
        userId: user.id,
        siteId: state.siteId,
        categoryId: defaultCategory?.id || 1,
        storeName: result.storeName,
        amount: result.total ?? 0,
        vatAmount: result.vatAmount,
        total: result.total ?? 0,
        paymentMethod:
          result.paymentMethod?.toUpperCase() === "CARD"
            ? "CARD"
            : result.paymentMethod?.toUpperCase() === "TRANSFER"
              ? "TRANSFER"
              : "CASH",
        receiptNumber: result.receiptNumber,
        receiptStatus:
          result.status === "success" ? "READ" : "PARTIAL",
        entryType: "RECEIPT",
        rawOcrText: result.rawText,
        aiParsedData: JSON.parse(JSON.stringify(result)),
        descriptionRu: result.items
          ? result.items.map((i) => `${i.name}: ${i.price}`).join(", ")
          : null,
      },
    });

    // Format response
    const statusEmoji =
      result.status === "success" ? "\u2705" : "\u26A0\uFE0F";
    const statusText =
      result.status === "success"
        ? "Чек распознан / Fis okundu"
        : "Чек частично распознан / Fis kismen okundu";

    let summary = `${statusEmoji} <b>${statusText}</b>\n\n`;

    if (result.storeName) {
      summary += `<b>Магазин / Magaza:</b> ${result.storeName}\n`;
    }
    if (result.date) {
      summary += `<b>Дата / Tarih:</b> ${result.date}\n`;
    }
    if (result.total != null) {
      summary += `<b>Итого / Toplam:</b> ${result.total.toFixed(2)}\n`;
    }
    if (result.vatAmount != null) {
      summary += `<b>НДС / KDV:</b> ${result.vatAmount.toFixed(2)}\n`;
    }
    if (result.receiptNumber) {
      summary += `<b>Номер чека / Fis No:</b> ${result.receiptNumber}\n`;
    }
    if (result.items && result.items.length > 0) {
      summary += `\n<b>Товары / Urunler:</b>\n`;
      for (const item of result.items.slice(0, 10)) {
        summary += `  - ${item.name}: ${item.price.toFixed(2)}\n`;
      }
      if (result.items.length > 10) {
        summary += `  ... и ещё ${result.items.length - 10} / ve ${result.items.length - 10} tane daha\n`;
      }
    }

    const expenseSite = await prisma.constructionSite.findUnique({ where: { id: expense.siteId }, select: { nameRu: true, nameTr: true } });
    const expenseCategory = await prisma.expenseCategory.findUnique({ where: { id: expense.categoryId }, select: { nameRu: true, nameTr: true } });
    summary += `\n<b>Объект / Santiye:</b> ${expenseSite?.nameRu ?? ""} / ${expenseSite?.nameTr ?? ""}`;
    summary += `\n<b>Категория / Kategori:</b> ${expenseCategory?.nameRu ?? ""} / ${expenseCategory?.nameTr ?? ""}`;
    summary += `\n<b>ID расхода / Gider ID:</b> #${expense.id}`;
    summary += `\n\nИспользуйте /start для возврата в меню.\nMenuye donmek icin /start yazin.`;

    await sendMessage(chatId, summary);
  } catch (error) {
    console.error("[Receipt Handler] Error processing receipt:", error);
    await clearState(telegramId);
    await sendMessage(
      chatId,
      "Произошла ошибка при обработке чека. Попробуйте позже.\n" +
        "Fis islenirken hata olustu. Daha sonra tekrar deneyin.\n\n" +
        "Используйте /start для возврата в меню.\n" +
        "Menuye donmek icin /start yazin.",
    );
  }
}

// ---------------------------------------------------------------------------
// Manual entry flow
// ---------------------------------------------------------------------------

async function handleManualEntry(
  chatId: number,
  messageId: number,
  siteId: number,
): Promise<void> {
  // Fetch active categories
  const categories = await prisma.expenseCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameRu: true, nameTr: true, icon: true },
  });

  if (categories.length === 0) {
    await editMessageText(
      chatId,
      messageId,
      "Нет доступных категорий расходов.\nKullanilabilir gider kategorisi yok.",
    );
    return;
  }

  await editMessageText(
    chatId,
    messageId,
    "Выберите категорию расхода / Gider kategorisini secin:",
    { reply_markup: categoryMenu(categories, siteId) },
  );
}

async function handleCategorySelection(
  chatId: number,
  messageId: number,
  telegramId: number,
  data: string,
): Promise<void> {
  // Parse "manual_cat_{siteId}_{categoryId}"
  const parts = data.split("_");
  const siteId = parseInt(parts[2], 10);
  const categoryId = parseInt(parts[3], 10);

  // Set state to await amount input
  await setState(telegramId, {
    step: "awaiting_amount",
    siteId,
    categoryId,
  });

  await editMessageText(
    chatId,
    messageId,
    "Введите сумму расхода (число):\n" +
      "Gider tutarini girin (sayi):\n\n" +
      "<i>Например / Ornek: 1500.50</i>\n\n" +
      "<i>Для отмены нажмите /start\nIptal icin /start yazin</i>",
  );
}

async function handleAmountInput(
  chatId: number,
  telegramId: number,
  text: string,
  state: ConversationState,
): Promise<void> {
  // Validate that the text is a positive number
  // Accept both dot and comma as decimal separator
  const normalized = text.replace(",", ".");
  const amount = parseFloat(normalized);

  if (isNaN(amount) || amount <= 0) {
    await sendMessage(
      chatId,
      "Пожалуйста, введите корректную положительную сумму.\n" +
        "Lutfen gecerli bir pozitif tutar girin.\n\n" +
        "<i>Например / Ornek: 1500.50</i>",
    );
    return;
  }

  // Update state with amount, move to description step
  await setState(telegramId, {
    ...state,
    step: "awaiting_description",
    amount: amount.toFixed(2),
  });

  await sendMessage(
    chatId,
    "Введите описание расхода:\n" +
      "Gider aciklamasini girin:\n\n" +
      "<i>Например / Ornek: Цемент 50 кг / Cimento 50 kg</i>\n\n" +
      "<i>Для отмены нажмите /start\nIptal icin /start yazin</i>",
  );
}

async function handleDescriptionInput(
  chatId: number,
  telegramId: number,
  text: string,
  state: ConversationState,
): Promise<void> {
  if (!text || text.length < 1) {
    await sendMessage(
      chatId,
      "Пожалуйста, введите описание.\nLutfen bir aciklama girin.",
    );
    return;
  }

  // Clear state - remaining flow uses callback_data
  await setState(telegramId, {
    ...state,
    description: text,
    step: "awaiting_description", // Keep state until payment method selected
  });

  await sendMessage(
    chatId,
    "Выберите способ оплаты / Odeme yontemini secin:",
    {
      reply_markup: paymentMethodMenu(state.siteId, state.categoryId!),
    },
  );
}

async function handlePaymentMethodSelection(
  chatId: number,
  messageId: number,
  telegramId: number,
  data: string,
): Promise<void> {
  // Parse "manual_pay_{siteId}_{categoryId}_{CASH|CARD|TRANSFER}"
  const parts = data.split("_");
  const siteId = parseInt(parts[2], 10);
  const categoryId = parseInt(parts[3], 10);
  const paymentMethod = parts[4]; // CASH, CARD, or TRANSFER

  // Get current state for amount and description
  const state = await getState(telegramId);
  if (!state || !state.amount) {
    await editMessageText(
      chatId,
      messageId,
      "Сессия истекла. Начните заново с /start.\n" +
        "Oturum suresi doldu. /start ile yeniden baslayin.",
    );
    return;
  }

  // Fetch category and site names for the summary
  const [category, site] = await Promise.all([
    prisma.expenseCategory.findUnique({
      where: { id: categoryId },
      select: { nameRu: true, nameTr: true },
    }),
    prisma.constructionSite.findUnique({
      where: { id: siteId },
      select: { nameRu: true, nameTr: true },
    }),
  ]);

  const paymentLabels: Record<string, string> = {
    CASH: "Наличные / Nakit",
    CARD: "Карта / Kart",
    TRANSFER: "Перевод / Havale",
  };

  const summary =
    `<b>Подтвердите расход / Gideri onaylayin:</b>\n\n` +
    `<b>Объект / Santiye:</b> ${site?.nameRu ?? ""} / ${site?.nameTr ?? ""}\n` +
    `<b>Категория / Kategori:</b> ${category?.nameRu ?? ""} / ${category?.nameTr ?? ""}\n` +
    `<b>Сумма / Tutar:</b> ${state.amount}\n` +
    `<b>Описание / Aciklama:</b> ${state.description ?? "-"}\n` +
    `<b>Оплата / Odeme:</b> ${paymentLabels[paymentMethod] ?? paymentMethod}`;

  await editMessageText(chatId, messageId, summary, {
    reply_markup: confirmMenu(siteId, categoryId, paymentMethod),
  });
}

async function handleManualConfirm(
  chatId: number,
  messageId: number,
  telegramId: number,
  data: string,
): Promise<void> {
  // Parse "manual_confirm_{siteId}_{categoryId}_{paymentMethod}"
  const parts = data.split("_");
  const siteId = parseInt(parts[2], 10);
  const categoryId = parseInt(parts[3], 10);
  const paymentMethod = parts[4] as "CASH" | "CARD" | "TRANSFER";

  // Get state for amount and description
  const state = await getState(telegramId);
  if (!state || !state.amount) {
    await editMessageText(
      chatId,
      messageId,
      "Сессия истекла. Начните заново с /start.\n" +
        "Oturum suresi doldu. /start ile yeniden baslayin.",
    );
    return;
  }

  // Find user
  const user = await prisma.user.findUnique({
    where: { telegramId: String(telegramId) },
  });

  if (!user) {
    await editMessageText(
      chatId,
      messageId,
      "Ошибка: пользователь не найден. / Hata: kullanici bulunamadi.",
    );
    return;
  }

  try {
    const amount = parseFloat(state.amount);

    // Create expense record
    const expense = await prisma.expense.create({
      data: {
        userId: user.id,
        siteId,
        categoryId,
        amount,
        total: amount,
        paymentMethod,
        entryType: "MANUAL",
        receiptStatus: "MANUAL",
        descriptionRu: state.description,
      },
      include: {
        site: { select: { nameRu: true, nameTr: true } },
        category: { select: { nameRu: true, nameTr: true } },
      },
    });

    // Clear conversation state
    await clearState(telegramId);

    await editMessageText(
      chatId,
      messageId,
      `\u2705 <b>Расход сохранен / Gider kaydedildi</b>\n\n` +
        `<b>ID:</b> #${expense.id}\n` +
        `<b>Объект / Santiye:</b> ${expense.site.nameRu} / ${expense.site.nameTr}\n` +
        `<b>Категория / Kategori:</b> ${expense.category.nameRu} / ${expense.category.nameTr}\n` +
        `<b>Сумма / Tutar:</b> ${amount.toFixed(2)}\n` +
        `<b>Описание / Aciklama:</b> ${state.description ?? "-"}\n\n` +
        `Используйте /start для возврата в меню.\n` +
        `Menuye donmek icin /start yazin.`,
    );
  } catch (error) {
    console.error("[Manual Entry] Error creating expense:", error);
    await editMessageText(
      chatId,
      messageId,
      "Произошла ошибка при сохранении. Попробуйте позже.\n" +
        "Kaydederken hata olustu. Daha sonra tekrar deneyin.",
    );
  }
}

async function handleManualCancel(
  chatId: number,
  messageId: number,
  telegramId: number,
): Promise<void> {
  await clearState(telegramId);

  await editMessageText(
    chatId,
    messageId,
    "Ввод отменен. / Giris iptal edildi.\n\n" +
      "Используйте /start для возврата в меню.\n" +
      "Menuye donmek icin /start yazin.",
  );
}

// ---------------------------------------------------------------------------
// Debt status
// ---------------------------------------------------------------------------

async function handleDebtStatus(
  chatId: number,
  messageId: number,
  telegramId: number,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { telegramId: String(telegramId) },
    select: { id: true },
  });

  if (!user) {
    await editMessageText(
      chatId,
      messageId,
      "Ошибка: пользователь не найден. / Hata: kullanici bulunamadi.",
    );
    return;
  }

  // Get active debts
  const debts = await prisma.debt.findMany({
    where: {
      userId: user.id,
      status: { in: ["ACTIVE", "PARTIALLY_PAID"] },
    },
    include: {
      site: { select: { nameRu: true, nameTr: true } },
      payments: { select: { amount: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (debts.length === 0) {
    await editMessageText(
      chatId,
      messageId,
      "\u2705 У вас нет активных долгов.\n\u2705 Aktif borcunuz yok.\n\n" +
        "Используйте /start для возврата в меню.\n" +
        "Menuye donmek icin /start yazin.",
    );
    return;
  }

  let totalDebt = 0;
  let text = "<b>\u{1F4B0} Состояние долга / Borc Durumu</b>\n\n";

  for (const debt of debts) {
    const paidAmount = debt.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    const remaining = Number(debt.amount) - paidAmount;
    totalDebt += remaining;

    text +=
      `<b>${debt.site.nameRu} / ${debt.site.nameTr}</b>\n` +
      `  Долг / Borc: ${Number(debt.amount).toFixed(2)}\n` +
      `  Оплачено / Odenen: ${paidAmount.toFixed(2)}\n` +
      `  Остаток / Kalan: ${remaining.toFixed(2)}\n`;

    if (debt.reasonRu || debt.reasonTr) {
      text += `  Причина / Sebep: ${debt.reasonRu ?? ""} / ${debt.reasonTr ?? ""}\n`;
    }
    text += "\n";
  }

  text += `<b>Итого долг / Toplam borc: ${totalDebt.toFixed(2)}</b>\n\n`;
  text += "Используйте /start для возврата в меню.\n";
  text += "Menuye donmek icin /start yazin.";

  await editMessageText(chatId, messageId, text);
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

async function handleSummary(
  chatId: number,
  messageId: number,
  telegramId: number,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { telegramId: String(telegramId) },
    select: { id: true, fullNameRu: true, fullNameTr: true },
  });

  if (!user) {
    await editMessageText(
      chatId,
      messageId,
      "Ошибка: пользователь не найден. / Hata: kullanici bulunamadi.",
    );
    return;
  }

  // Current month boundaries
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  // Get current month expenses
  const expenses = await prisma.expense.findMany({
    where: {
      userId: user.id,
      createdAt: { gte: monthStart, lte: monthEnd },
    },
    select: { total: true },
  });

  const totalExpenses = expenses.reduce(
    (sum, e) => sum + Number(e.total),
    0,
  );

  // Get active debts balance
  const debts = await prisma.debt.findMany({
    where: {
      userId: user.id,
      status: { in: ["ACTIVE", "PARTIALLY_PAID"] },
    },
    include: { payments: { select: { amount: true } } },
  });

  const totalDebt = debts.reduce((sum, d) => {
    const paid = d.payments.reduce((s, p) => s + Number(p.amount), 0);
    return sum + (Number(d.amount) - paid);
  }, 0);

  const monthNames: Record<number, string> = {
    0: "Январь / Ocak",
    1: "Февраль / Subat",
    2: "Март / Mart",
    3: "Апрель / Nisan",
    4: "Май / Mayis",
    5: "Июнь / Haziran",
    6: "Июль / Temmuz",
    7: "Август / Agustos",
    8: "Сентябрь / Eylul",
    9: "Октябрь / Ekim",
    10: "Ноябрь / Kasim",
    11: "Декабрь / Aralik",
  };

  const monthLabel = monthNames[now.getMonth()] ?? "";

  let text =
    `<b>\u{1F4CA} Сводка / Ozet</b>\n\n` +
    `<b>${monthLabel} ${now.getFullYear()}</b>\n\n` +
    `<b>Расходы за месяц / Aylik giderler:</b> ${totalExpenses.toFixed(2)}\n` +
    `<b>Количество записей / Kayit sayisi:</b> ${expenses.length}\n\n` +
    `<b>Текущий долг / Mevcut borc:</b> ${totalDebt.toFixed(2)}\n`;

  if (totalDebt > 0) {
    text += `<b>Активных долгов / Aktif borclar:</b> ${debts.length}\n`;
  }

  text += "\nИспользуйте /start для возврата в меню.\n";
  text += "Menuye donmek icin /start yazin.";

  await editMessageText(chatId, messageId, text);
}
