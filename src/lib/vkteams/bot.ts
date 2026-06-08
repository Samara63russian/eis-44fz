const VKTEAMS_API = process.env.VKTEAMS_API_URL ?? "https://api.icq.net/bot/v1";

export async function sendVkTeamsMessage(
  chatId: string,
  text: string,
  options?: {
    inlineKeyboard?: Array<Array<{ text: string; url?: string; callbackData?: string }>>;
  }
): Promise<boolean> {
  const token = process.env.VKTEAMS_BOT_TOKEN;
  if (!token) return false;

  const params = new URLSearchParams({
    token,
    chatId,
    text,
    parseMode: "HTML",
  });

  if (options?.inlineKeyboard) {
    params.set(
      "inlineKeyboardMarkup",
      JSON.stringify({
        buttons: options.inlineKeyboard.map((row) =>
          row.map((btn) => ({
            text: btn.text,
            url: btn.url,
            callbackData: btn.callbackData,
            style: "primary",
          }))
        ),
      })
    );
  }

  const res = await fetch(`${VKTEAMS_API}/messages/sendText?${params}`, {
    method: "GET",
  });

  if (!res.ok) {
    const body = await res.text();
    console.error("VK Teams send failed:", body);
    return false;
  }

  return true;
}

export function formatVkTeamsProcurementMessage(proc: {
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

  const lines = [
    "🔔 <b>Новая закупка 44-ФЗ</b>",
    `📋 Профиль: <i>${proc.profile_name}</i>`,
    "",
    `<b>${proc.name}</b>`,
    "",
    `💰 НМЦК: ${price}`,
  ];

  if (proc.region_name) lines.push(`📍 ${proc.region_name}`);
  lines.push(`🔢 № ${proc.reg_number}`);
  if (proc.href) lines.push(`\n${proc.href}`);

  return lines.join("\n");
}

export function vkTeamsWelcomeKeyboard() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return [
    [{ text: "🔍 Открыть веб-поиск", url: `${appUrl}/telegram` }],
    [
      { text: "⚙️ Профиль", callbackData: "profile" },
      { text: "❓ Помощь", callbackData: "help" },
    ],
  ];
}

export async function answerVkTeamsCallback(
  queryId: string,
  text?: string
): Promise<boolean> {
  const token = process.env.VKTEAMS_BOT_TOKEN;
  if (!token) return false;

  const params = new URLSearchParams({ token, queryId });
  if (text) params.set("text", text);

  const res = await fetch(
    `${VKTEAMS_API}/messages/answerCallbackQuery?${params}`,
    { method: "GET" }
  );
  return res.ok;
}
