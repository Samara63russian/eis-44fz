import { NextRequest, NextResponse } from "next/server";
import { dispatchPendingNotifications } from "@/lib/notifications/dispatcher";

export async function POST(request: NextRequest) {
  const secret = process.env.NOTIFICATION_DISPATCH_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const result = await dispatchPendingNotifications();
  return NextResponse.json(result);
}
