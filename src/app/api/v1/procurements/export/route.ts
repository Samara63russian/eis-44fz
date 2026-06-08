import { NextRequest, NextResponse } from "next/server";
import { searchProcurements } from "@/lib/eis/search";
import { parseSearchParams } from "@/lib/eis/validation";
import { formatDate, getProcedureLabel } from "@/lib/format";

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
      includeKeywords: params.include?.split(",").filter(Boolean),
      excludeKeywords: params.exclude?.split(",").filter(Boolean),
      page: 1,
      pageSize: 1000,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    });

    const header = [
      "Номер",
      "Название",
      "НМЦК",
      "Регион",
      "Заказчик",
      "ИНН",
      "Тип процедуры",
      "Дата публикации",
      "ОКПД2",
      "Ссылка",
    ].join(";");

    const rows = result.items.map((item) =>
      [
        item.regNumber,
        `"${item.name.replace(/"/g, '""')}"`,
        item.maxPrice ?? "",
        item.regionName ?? "",
        `"${(item.customerName ?? "").replace(/"/g, '""')}"`,
        item.customerInn ?? "",
        getProcedureLabel(item.procedureType),
        formatDate(item.publishDate),
        item.okpd2Codes.join(", "),
        item.href ?? "",
      ].join(";")
    );

    const csv = "\uFEFF" + [header, ...rows].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="procurements-44fz-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
