import { NextRequest, NextResponse } from "next/server";
import { searchProcurements } from "@/lib/eis/search";
import { parseSearchParams } from "@/lib/eis/validation";

export async function GET(request: NextRequest) {
  try {
    const params = parseSearchParams(request.nextUrl.searchParams);

    const result = await searchProcurements({
      query: params.q,
      regionCode: params.region,
      regionCodes: params.regions?.split(",").filter(Boolean),
      okpd2Code: params.okpd2,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      customerInn: params.customerInn,
      procedureType: params.procedureType,
      documentType: params.documentType,
      status: params.status,
      includeKeywords: params.include?.split(",").filter(Boolean),
      excludeKeywords: params.exclude?.split(",").filter(Boolean),
      page: params.page,
      pageSize: params.pageSize,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
