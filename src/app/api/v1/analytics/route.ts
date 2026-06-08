import { NextResponse } from "next/server";
import { getDashboardAnalytics } from "@/lib/eis/analytics";

export async function GET() {
  try {
    const data = await getDashboardAnalytics();
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analytics failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
