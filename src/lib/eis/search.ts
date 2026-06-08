import { sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  organizations,
  procurementLots,
  procurements,
  regions,
} from "@/lib/db/schema";

export interface ProcurementSearchParams {
  query?: string;
  regionCode?: string;
  regionCodes?: string[];
  okpd2Code?: string;
  minPrice?: number;
  maxPrice?: number;
  dateFrom?: string;
  dateTo?: string;
  customerInn?: string;
  procedureType?: string;
  documentType?: string;
  status?: string;
  includeKeywords?: string[];
  excludeKeywords?: string[];
  page?: number;
  pageSize?: number;
  sortBy?: "publish_date" | "max_price" | "name" | "end_date";
  sortOrder?: "asc" | "desc";
}

export interface ProcurementSearchResult {
  id: string;
  regNumber: string;
  name: string;
  documentType: string;
  procedureType: string | null;
  status: string | null;
  publishDate: string | null;
  endDate: string | null;
  maxPrice: string | null;
  currency: string | null;
  regionCode: string | null;
  regionName: string | null;
  placingWay: string | null;
  href: string | null;
  customerName: string | null;
  customerInn: string | null;
  okpd2Codes: string[];
  rank?: number;
}

export interface SearchResponse {
  items: ProcurementSearchResult[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function buildWhereClause(params: ProcurementSearchParams): SQL {
  const conditions: SQL[] = [sql`1=1`];

  if (params.query) {
    const tsQuery = params.query
      .trim()
      .split(/\s+/)
      .map((w) => w.replace(/[^\wа-яА-ЯёЁ]/g, ""))
      .filter(Boolean)
      .join(" & ");
    if (tsQuery) {
      conditions.push(
        sql`p.search_vector @@ to_tsquery('russian', ${tsQuery})`
      );
    }
  }

  if (params.regionCode) {
    conditions.push(sql`p.region_code = ${params.regionCode}`);
  }

  if (params.regionCodes?.length) {
    conditions.push(
      sql`p.region_code = ANY(${params.regionCodes})`
    );
  }

  if (params.minPrice !== undefined) {
    conditions.push(sql`p.max_price >= ${params.minPrice}`);
  }

  if (params.maxPrice !== undefined) {
    conditions.push(sql`p.max_price <= ${params.maxPrice}`);
  }

  if (params.dateFrom) {
    conditions.push(sql`p.publish_date >= ${params.dateFrom}::timestamptz`);
  }

  if (params.dateTo) {
    conditions.push(sql`p.publish_date <= ${params.dateTo}::timestamptz`);
  }

  if (params.customerInn) {
    conditions.push(sql`o.inn = ${params.customerInn}`);
  }

  if (params.procedureType) {
    conditions.push(sql`p.procedure_type = ${params.procedureType}`);
  }

  if (params.documentType) {
    conditions.push(sql`p.document_type = ${params.documentType}`);
  }

  if (params.status) {
    conditions.push(sql`p.status ILIKE ${`%${params.status}%`}`);
  }

  if (params.okpd2Code) {
    conditions.push(sql`EXISTS (
      SELECT 1 FROM procurement_lots pl
      WHERE pl.procurement_id = p.id
      AND pl.okpd2_code LIKE ${params.okpd2Code + "%"}
    )`);
  }

  if (params.includeKeywords?.length) {
    for (const kw of params.includeKeywords) {
      conditions.push(sql`p.name ILIKE ${`%${kw}%`}`);
    }
  }

  if (params.excludeKeywords?.length) {
    for (const kw of params.excludeKeywords) {
      conditions.push(sql`p.name NOT ILIKE ${`%${kw}%`}`);
    }
  }

  return sql.join(conditions, sql` AND `);
}

function buildOrderClause(params: ProcurementSearchParams): SQL {
  const sortBy = params.sortBy ?? "publish_date";
  const order = params.sortOrder ?? "desc";

  const columnMap: Record<string, string> = {
    publish_date: "p.publish_date",
    max_price: "p.max_price",
    name: "p.name",
    end_date: "p.end_date",
  };

  const col = columnMap[sortBy] ?? "p.publish_date";
  return sql.raw(`${col} ${order.toUpperCase()} NULLS LAST`);
}

export async function searchProcurements(
  params: ProcurementSearchParams
): Promise<SearchResponse> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;
  const where = buildWhereClause(params);
  const order = buildOrderClause(params);

  const countResult = await db.execute<{ count: string }>(sql`
    SELECT COUNT(DISTINCT p.id)::text AS count
    FROM procurements p
    LEFT JOIN organizations o ON o.id = p.customer_id
    WHERE ${where}
  `);
  const total = parseInt(countResult[0]?.count ?? "0", 10);

  const rows = await db.execute<{
    id: string;
    reg_number: string;
    name: string;
    document_type: string;
    procedure_type: string | null;
    status: string | null;
    publish_date: string | null;
    end_date: string | null;
    max_price: string | null;
    currency: string | null;
    region_code: string | null;
    region_name: string | null;
    placing_way: string | null;
    href: string | null;
    customer_name: string | null;
    customer_inn: string | null;
    okpd2_codes: string[] | null;
  }>(sql`
    SELECT
      p.id,
      p.reg_number,
      p.name,
      p.document_type,
      p.procedure_type,
      p.status,
      p.publish_date::text,
      p.end_date::text,
      p.max_price::text,
      p.currency,
      p.region_code,
      r.name AS region_name,
      p.placing_way,
      p.href,
      o.full_name AS customer_name,
      o.inn AS customer_inn,
      ARRAY(
        SELECT DISTINCT pl.okpd2_code
        FROM procurement_lots pl
        WHERE pl.procurement_id = p.id AND pl.okpd2_code IS NOT NULL
      ) AS okpd2_codes
    FROM procurements p
    LEFT JOIN organizations o ON o.id = p.customer_id
    LEFT JOIN regions r ON r.code = p.region_code
    WHERE ${where}
    ORDER BY ${order}
    LIMIT ${pageSize}
    OFFSET ${offset}
  `);

  const items: ProcurementSearchResult[] = rows.map((row) => ({
    id: row.id,
    regNumber: row.reg_number,
    name: row.name,
    documentType: row.document_type,
    procedureType: row.procedure_type,
    status: row.status,
    publishDate: row.publish_date,
    endDate: row.end_date,
    maxPrice: row.max_price,
    currency: row.currency,
    regionCode: row.region_code,
    regionName: row.region_name,
    placingWay: row.placing_way,
    href: row.href,
    customerName: row.customer_name,
    customerInn: row.customer_inn,
    okpd2Codes: row.okpd2_codes ?? [],
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getProcurementByRegNumber(regNumber: string) {
  const rows = await db.execute(sql`
    SELECT
      p.*,
      o.full_name AS customer_name,
      o.inn AS customer_inn,
      o.kpp AS customer_kpp,
      o.legal_address AS customer_address,
      r.name AS region_name
    FROM procurements p
    LEFT JOIN organizations o ON o.id = p.customer_id
    LEFT JOIN regions r ON r.code = p.region_code
    WHERE p.reg_number = ${regNumber}
    LIMIT 1
  `);

  if (!rows.length) return null;

  const procurement = rows[0] as Record<string, unknown>;

  const lots = await db
    .select()
    .from(procurementLots)
    .where(sql`procurement_id = ${procurement.id as string}`);

  return { ...procurement, lots };
}

export async function getStats() {
  const result = await db.execute<{
    total_procurements: string;
    total_organizations: string;
    total_contracts: string;
    latest_sync: string | null;
    regions_with_data: string;
  }>(sql`
    SELECT
      (SELECT COUNT(*) FROM procurements)::text AS total_procurements,
      (SELECT COUNT(*) FROM organizations)::text AS total_organizations,
      (SELECT COUNT(*) FROM contracts)::text AS total_contracts,
      (SELECT MAX(finished_at)::text FROM sync_jobs WHERE status = 'completed') AS latest_sync,
      (SELECT COUNT(DISTINCT region_code) FROM procurements)::text AS regions_with_data
  `);

  return result[0];
}

export async function getRegions() {
  return db.select().from(regions).orderBy(regions.name);
}

export async function getRecentSyncJobs(limit = 20) {
  return db.execute(sql`
    SELECT id, job_type, status, region_code, target_date::text,
           document_type, records_found, records_saved, error_message,
           started_at::text, finished_at::text
    FROM sync_jobs
    ORDER BY created_at DESC
    LIMIT ${limit}
  `);
}
