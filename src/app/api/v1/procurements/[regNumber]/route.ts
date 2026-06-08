import { NextRequest, NextResponse } from "next/server";
import { getProcurementByRegNumber } from "@/lib/eis/search";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ regNumber: string }> }
) {
  const { regNumber } = await params;

  try {
    const procurement = await getProcurementByRegNumber(regNumber);
    if (!procurement) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(procurement);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
