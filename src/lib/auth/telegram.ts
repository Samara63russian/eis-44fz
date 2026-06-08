import { isValid, parse, type InitData } from "@tma.js/init-data-node";

export interface TelegramUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
}

export function validateTelegramInitData(
  initData: string,
  botToken?: string
): InitData | null {
  const token = botToken ?? process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !initData) return null;

  try {
    const valid = isValid(initData, token, { expiresIn: 86400 });
    if (!valid) return null;
    return parse(initData);
  } catch {
    return null;
  }
}

export function extractTelegramUser(initData: InitData): TelegramUser | null {
  if (!initData.user) return null;
  const u = initData.user;
  return {
    id: u.id,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    languageCode: u.language_code,
  };
}

export function getInitDataFromRequest(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("tma ")) {
    return auth.slice(4);
  }
  const header = request.headers.get("x-telegram-init-data");
  if (header) return header;
  return null;
}
