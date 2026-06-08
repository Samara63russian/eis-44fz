import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { parseBotCommand } from "@/lib/auth/vkteams";
import {
  findOrCreateUser,
  getUserProfiles,
} from "@/lib/users/service";
import { searchForProfile, type UserProfile } from "@/lib/users/matcher";
import { formatPrice, formatDate, getProcedureLabel } from "@/lib/format";
import {
  getMiniAppUrl,
  sendTelegramMessage,
  telegramWelcomeKeyboard,
} from "@/lib/telegram/bot";
import {
  sendVkTeamsMessage,
  vkTeamsWelcomeKeyboard,
} from "@/lib/vkteams/bot";

export async function handleTelegramUpdate(update: {
  message?: {
    chat: { id: number };
    from?: { id: number; first_name?: string; last_name?: string; username?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number };
    message?: { chat: { id: number } };
    data?: string;
  };
}) {
  if (update.callback_query) {
    const chatId = update.callback_query.message?.chat.id;
    if (!chatId) return;
    await handleBotCommand(
      "telegram",
      String(chatId),
      update.callback_query.data ?? "",
      update.callback_query.from
    );
    return;
  }

  if (!update.message?.text) return;
  const chatId = update.message.chat.id;
  const from = update.message.from;
  if (!from) return;

  await handleBotCommand("telegram", String(chatId), update.message.text, from);
}

export async function handleVkTeamsEvent(event: {
  type: string;
  payload?: {
    from?: { userId: string; firstName?: string; lastName?: string };
    chat?: { chatId: string };
    text?: string;
    callbackData?: string;
    queryId?: string;
  };
}) {
  const chatId = event.payload?.chat?.chatId;
  if (!chatId) return;

  const text = event.payload?.callbackData ?? event.payload?.text ?? "";
  await handleBotCommand(
    "vkteams",
    chatId,
    text,
    event.payload?.from
  );
}

async function handleBotCommand(
  platform: "telegram" | "vkteams",
  chatId: string,
  text: string,
  from?: { id?: number; userId?: string; first_name?: string; firstName?: string; last_name?: string; lastName?: string; username?: string }
) {
  const { command, args } = parseBotCommand(text);
  const externalId = platform === "telegram" ? String(from?.id ?? chatId) : chatId;

  const displayName = [
    from?.first_name ?? from?.firstName,
    from?.last_name ?? from?.lastName,
  ]
    .filter(Boolean)
    .join(" ");

  const userId = await findOrCreateUser({
    platform,
    externalId,
    displayName: displayName || undefined,
    username: from?.username,
  });

  switch (command) {
    case "start":
      await sendWelcome(platform, chatId);
      break;

    case "profile":
    case "профиль":
      await sendProfileSummary(platform, chatId, userId);
      break;

    case "search":
    case "поиск":
      await runUserSearch(platform, chatId, userId);
      break;

    case "regions":
    case "регионы": {
      const profiles = await getUserProfiles(userId);
      const profile = profiles[0] as { region_codes: string[] } | undefined;
      const regions = profile?.region_codes ?? [];
      const msg =
        regions.length > 0
          ? `📍 Ваши регионы:\n${regions.map((r) => `• ${r}`).join("\n")}\n\nИзменить: откройте Mini App`
          : "📍 Регионы не настроены. Откройте Mini App для настройки.";
      await send(platform, chatId, msg);
      break;
    }

    case "keywords":
    case "слова": {
      const profiles = await getUserProfiles(userId);
      const profile = profiles[0] as { include_keywords: string[]; exclude_keywords: string[] } | undefined;
      const include = profile?.include_keywords ?? [];
      const exclude = profile?.exclude_keywords ?? [];
      const msg = [
        "🔑 <b>Ключевые слова</b>",
        include.length > 0 ? `\n✅ Искать: ${include.join(", ")}` : "\n✅ Искать: не заданы",
        exclude.length > 0 ? `\n❌ Исключить: ${exclude.join(", ")}` : "\n❌ Исключить: не заданы",
        "\n\nИзменить: откройте Mini App",
      ].join("");
      await send(platform, chatId, msg);
      break;
    }

    case "help":
    case "помощь":
      await sendHelp(platform, chatId);
      break;

    case "setregions": {
      const codes = args.split(/[,\s]+/).filter(Boolean);
      if (codes.length === 0) {
        await send(platform, chatId, "Использование: /setregions 77,78,50");
        return;
      }
      await updateProfileRegions(userId, codes);
      await send(platform, chatId, `✅ Регионы обновлены: ${codes.join(", ")}`);
      break;
    }

    case "addword": {
      const word = args.trim();
      if (!word) {
        await send(platform, chatId, "Использование: /addword строительство");
        return;
      }
      await addProfileKeyword(userId, word);
      await send(platform, chatId, `✅ Добавлено слово: ${word}`);
      break;
    }

    default:
      if (text && !command) {
        await send(platform, chatId, "Не понял команду. Напишите /help");
      }
  }
}

async function sendWelcome(platform: "telegram" | "vkteams", chatId: string) {
  const text = [
    "👋 <b>ЕИС 44-ФЗ — мониторинг закупок</b>",
    "",
    "Я помогу отслеживать госзакупки по вашим критериям:",
    "• Ключевые слова",
    "• Регионы",
    "• Ценовой диапазон",
    "",
    "Команды:",
    "/profile — ваш профиль поиска",
    "/search — найти закупки сейчас",
    "/regions — ваши регионы",
    "/keywords — ключевые слова",
    "/setregions 77,50 — задать регионы",
    "/addword слово — добавить ключевое слово",
    "/help — справка",
  ].join("\n");

  if (platform === "telegram") {
    await sendTelegramMessage(chatId, text, { replyMarkup: telegramWelcomeKeyboard() });
  } else {
    await sendVkTeamsMessage(chatId, text, { inlineKeyboard: vkTeamsWelcomeKeyboard() });
  }
}

async function sendHelp(platform: "telegram" | "vkteams", chatId: string) {
  const text = [
    "❓ <b>Справка</b>",
    "",
    "Настройте точечный поиск:",
    "1. Задайте регионы: /setregions 77,78",
    "2. Добавьте слова: /addword строительство",
    "3. Запустите поиск: /search",
    "",
    "Бот пришлёт уведомление при появлении новой подходящей закупки.",
    "",
    `🌐 Mini App: ${getMiniAppUrl()}`,
  ].join("\n");
  await send(platform, chatId, text);
}

async function sendProfileSummary(
  platform: "telegram" | "vkteams",
  chatId: string,
  userId: string
) {
  const profiles = await getUserProfiles(userId);
  if (!profiles.length) {
    await send(platform, chatId, "Профиль не найден. Напишите /start");
    return;
  }

  const p = profiles[0] as {
    name: string;
    include_keywords: string[];
    exclude_keywords: string[];
    region_codes: string[];
    min_price: string | null;
    max_price: string | null;
    notify_telegram: boolean;
    notify_vkteams: boolean;
  };

  const text = [
    `⚙️ <b>${p.name}</b>`,
    "",
    `📍 Регионы: ${p.region_codes.length > 0 ? p.region_codes.join(", ") : "все"}`,
    `🔑 Слова: ${p.include_keywords.length > 0 ? p.include_keywords.join(", ") : "не заданы"}`,
    `🚫 Исключить: ${p.exclude_keywords.length > 0 ? p.exclude_keywords.join(", ") : "нет"}`,
    `💰 Цена: ${p.min_price ?? "0"} — ${p.max_price ?? "∞"} ₽`,
    "",
    `🔔 Telegram: ${p.notify_telegram ? "✅" : "❌"}`,
    `🔔 VK Teams: ${p.notify_vkteams ? "✅" : "❌"}`,
  ].join("\n");

  await send(platform, chatId, text);
}

async function runUserSearch(
  platform: "telegram" | "vkteams",
  chatId: string,
  userId: string
) {
  const profiles = await getUserProfiles(userId);
  const profile = profiles[0];
  if (!profile) {
    await send(platform, chatId, "Сначала настройте профиль: /setregions и /addword");
    return;
  }

  const result = await searchForProfile(profile as unknown as UserProfile, 1, 5);

  if (result.items.length === 0) {
    await send(platform, chatId, "🔍 Подходящих закупок не найдено. Проверьте настройки профиля.");
    return;
  }

  const header = `🔍 Найдено ${result.total} закупок. Топ-${result.items.length}:\n`;
  const items = result.items
    .map(
      (item, i) =>
        `${i + 1}. <b>${item.name.slice(0, 80)}</b>\n` +
        `   💰 ${formatPrice(item.maxPrice)} | 📍 ${item.regionName ?? "—"}\n` +
        `   📅 ${formatDate(item.publishDate)} | ${getProcedureLabel(item.procedureType)}`
    )
    .join("\n\n");

  await send(platform, chatId, header + "\n" + items);
}

async function updateProfileRegions(userId: string, codes: string[]) {
  await db.execute(sql`
    UPDATE user_search_profiles SET region_codes = ${codes}, updated_at = NOW()
    WHERE user_id = ${userId}
    AND id = (SELECT id FROM user_search_profiles WHERE user_id = ${userId} ORDER BY created_at LIMIT 1)
  `);
}

async function addProfileKeyword(userId: string, word: string) {
  await db.execute(sql`
    UPDATE user_search_profiles SET
      include_keywords = array_append(include_keywords, ${word}),
      updated_at = NOW()
    WHERE user_id = ${userId}
    AND id = (SELECT id FROM user_search_profiles WHERE user_id = ${userId} ORDER BY created_at LIMIT 1)
    AND NOT (${word} = ANY(include_keywords))
  `);
}

async function send(platform: "telegram" | "vkteams", chatId: string, text: string) {
  if (platform === "telegram") {
    await sendTelegramMessage(chatId, text);
  } else {
    await sendVkTeamsMessage(chatId, text);
  }
}
