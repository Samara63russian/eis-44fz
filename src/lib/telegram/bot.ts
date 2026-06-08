const TELEGRAM_API = "https://api.telegram.org/bot";

export interface TelegramInlineKeyboard {
  inline_keyboard: Array<Array<{ text: string; url?: string; callback_data?: string; web_app?: { url: string } }>>;
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options?: {
    parseMode?: "HTML" | "Markdown";
    replyMarkup?: TelegramInlineKeyboard;
    disableWebPagePreview?: boolean;
  }
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;

  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: options?.parseMode ?? "HTML",
    disable_web_page_preview: options?.disableWebPagePreview ?? true,
  };

  if (options?.replyMarkup) {
    body.reply_markup = options.replyMarkup;
  }

  const res = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return res.ok;
}

export async function setTelegramWebhook(url: string, secretToken?: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN not set");

  const body: Record<string, unknown> = {
    url,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  };
  if (secretToken) body.secret_token = secretToken;

  const res = await fetch(`${TELEGRAM_API}${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return res.json();
}

export function formatProcurementMessage(proc: {
  reg_number: string;
  name: string;
  max_price: string | null;
  region_name: string | null;
  href: string | null;
  profile_name: string;
}): string {
  const price = proc.max_price
    ? `${parseFloat(proc.max_price).toLocaleString("ru-RU")} ₽`
    : "не указана";

  return [
    `🔔 <b>Новая закупка 44-ФЗ</b>`,
    `📋 Профиль: <i>${escapeHtml(proc.profile_name)}</i>`,
    ``,
    `<b>${escapeHtml(proc.name)}</b>`,
    ``,
    `💰 НМЦК: ${price}`,
    proc.region_name ? `📍 ${escapeHtml(proc.region_name)}` : "",
    `🔢 № ${proc.reg_number}`,
    proc.href ? `\n<a href="${proc.href}">Открыть в ЕИС</a>` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function getMiniAppUrl(): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return `${base}/telegram`;
}

export function telegramWelcomeKeyboard(): TelegramInlineKeyboard {
  return {
    inline_keyboard: [
      [{ text: "🔍 Открыть поиск", web_app: { url: getMiniAppUrl() } }],
      [
        { text: "⚙️ Мой профиль", callback_data: "profile" },
        { text: "❓ Помощь", callback_data: "help" },
      ],
    ],
  };
}
