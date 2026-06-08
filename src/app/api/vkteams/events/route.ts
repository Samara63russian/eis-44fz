import { NextRequest, NextResponse } from "next/server";
import { handleVkTeamsEvent } from "@/lib/bots/commands";
import type { VkTeamsEvent } from "@/lib/auth/vkteams";

export async function POST(request: NextRequest) {
  const secret = process.env.VKTEAMS_WEBHOOK_SECRET;
  if (secret) {
    const headerSecret = request.headers.get("x-vkteams-secret");
    if (headerSecret !== secret) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const body = await request.json();
    const events: VkTeamsEvent[] = Array.isArray(body.events)
      ? body.events
      : body.type
        ? [body]
        : [];

    for (const event of events) {
      await handleVkTeamsEvent(event);
    }

    return NextResponse.json({ ok: true, processed: events.length });
  } catch (error) {
    console.error("VK Teams events error:", error);
    return NextResponse.json({ ok: true });
  }
}
