import { NextResponse } from "next/server";
import { getRecentSyncJobs } from "@/lib/eis/search";

export async function GET() {
  try {
    const jobs = await getRecentSyncJobs();
    return NextResponse.json(jobs);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch jobs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
