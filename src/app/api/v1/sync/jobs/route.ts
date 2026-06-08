import { NextRequest, NextResponse } from "next/server";
import { getRecentSyncJobs } from "@/lib/eis/search";

export async function GET(request: NextRequest) {
  const secret = process.env.ADMIN_API_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const jobs = await getRecentSyncJobs();
    return NextResponse.json(jobs);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch jobs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
