export interface VkTeamsEvent {
  type: string;
  eventId: number;
  payload?: {
    from?: { userId: string; firstName?: string; lastName?: string };
    chat?: { chatId: string; type?: string };
    text?: string;
    msgId?: string;
    callbackData?: string;
  };
}

export interface VkTeamsUser {
  chatId: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
}

export function extractVkTeamsUser(event: VkTeamsEvent): VkTeamsUser | null {
  const chatId = event.payload?.chat?.chatId;
  if (!chatId) return null;
  return {
    chatId,
    userId: event.payload?.from?.userId,
    firstName: event.payload?.from?.firstName,
    lastName: event.payload?.from?.lastName,
  };
}

export function parseBotCommand(text: string): { command: string; args: string } {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) {
    return { command: "", args: trimmed };
  }
  const spaceIdx = trimmed.indexOf(" ");
  if (spaceIdx === -1) {
    return { command: trimmed.slice(1).toLowerCase(), args: "" };
  }
  return {
    command: trimmed.slice(1, spaceIdx).toLowerCase(),
    args: trimmed.slice(spaceIdx + 1).trim(),
  };
}
