import { z } from "zod";

export const searchParamsSchema = z.object({
  q: z.string().optional(),
  region: z.string().length(2).optional(),
  regions: z.string().optional(),
  okpd2: z.string().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  customerInn: z.string().optional(),
  procedureType: z.string().optional(),
  documentType: z.string().optional(),
  status: z.string().optional(),
  include: z.string().optional(),
  exclude: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z
    .enum(["publish_date", "max_price", "name", "end_date"])
    .default("publish_date"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type SearchParams = z.infer<typeof searchParamsSchema>;

export function parseSearchParams(
  searchParams: URLSearchParams
): SearchParams {
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  return searchParamsSchema.parse(raw);
}
