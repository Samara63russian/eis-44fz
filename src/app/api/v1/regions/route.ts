import { NextResponse } from "next/server";
import { getRegions } from "@/lib/eis/search";

export async function GET() {
  try {
    const regions = await getRegions();
    return NextResponse.json(regions);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch regions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
