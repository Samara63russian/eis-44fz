import { NextResponse } from "next/server";
import {
  extractTelegramUser,
  getInitDataFromRequest,
  validateTelegramInitData,
} from "@/lib/auth/telegram";
import { findOrCreateUser } from "@/lib/users/service";

export interface AuthContext {
  userId: string;
  platform: "telegram" | "vkteams" | "web";
  externalId: string;
  displayName?: string;
}

export async function authenticateRequest(
  request: Request
): Promise<AuthContext | NextResponse> {
  const initData = getInitDataFromRequest(request);
  if (initData) {
    const parsed = validateTelegramInitData(initData);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid Telegram auth" }, { status: 401 });
    }
    const tgUser = extractTelegramUser(parsed);
    if (!tgUser) {
      return NextResponse.json({ error: "No user in init data" }, { status: 401 });
    }

    const userId = await findOrCreateUser({
      platform: "telegram",
      externalId: String(tgUser.id),
      displayName: [tgUser.firstName, tgUser.lastName].filter(Boolean).join(" "),
      username: tgUser.username,
    });

    return {
      userId,
      platform: "telegram",
      externalId: String(tgUser.id),
      displayName: tgUser.firstName,
    };
  }

  const vkChatId = request.headers.get("x-vkteams-chat-id");
  const vkUserId = request.headers.get("x-vkteams-user-id");
  if (vkChatId) {
    const userId = await findOrCreateUser({
      platform: "vkteams",
      externalId: vkChatId,
      displayName: vkUserId ?? undefined,
    });
    return { userId, platform: "vkteams", externalId: vkChatId };
  }

  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function isAuthContext(value: unknown): value is AuthContext {
  return (
    typeof value === "object" &&
    value !== null &&
    "userId" in value &&
    "platform" in value
  );
}
