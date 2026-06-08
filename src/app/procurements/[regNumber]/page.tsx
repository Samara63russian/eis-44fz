import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
  Banknote,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { getProcurementByRegNumber } from "@/lib/eis/search";
import { formatDate, formatDateTime, formatPrice, getProcedureLabel } from "@/lib/format";

export default async function ProcurementDetailPage({
  params,
}: {
  params: Promise<{ regNumber: string }>;
}) {
  const { regNumber } = await params;
  const data = await getProcurementByRegNumber(regNumber);

  if (!data) notFound();

  const p = data as Record<string, unknown>;
  const lots = (p.lots as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link
          href="/#search"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад к поиску
        </Link>

        <div className="animate-fade-in space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge>44-ФЗ</Badge>
              {typeof p.procedure_type === "string" && p.procedure_type && (
                <Badge variant="muted">
                  {getProcedureLabel(p.procedure_type)}
                </Badge>
              )}
              {typeof p.status === "string" && p.status && (
                <Badge variant="outline">{p.status}</Badge>
              )}
            </div>
            <h1 className="text-2xl font-bold leading-tight text-zinc-900 dark:text-white">
              {String(p.name)}
            </h1>
            <p className="mt-2 font-mono text-sm text-zinc-400">№ {regNumber}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <div className="flex items-center gap-3">
                <Banknote className="h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-xs text-zinc-400">НМЦК</p>
                  <p className="text-lg font-bold">{formatPrice(p.max_price as string)}</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-xs text-zinc-400">Публикация</p>
                  <p className="font-semibold">{formatDate(p.publish_date as string)}</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-xs text-zinc-400">Окончание подачи</p>
                  <p className="font-semibold">{formatDateTime(p.end_date as string)}</p>
                </div>
              </div>
            </Card>
            <Card>
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-violet-600" />
                <div>
                  <p className="text-xs text-zinc-400">Регион</p>
                  <p className="font-semibold">{String(p.region_name ?? "—")}</p>
                </div>
              </div>
            </Card>
          </div>

          {(p.customer_name as string) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Заказчик
                </CardTitle>
              </CardHeader>
              <div className="space-y-1 text-sm">
                <p className="font-medium">{String(p.customer_name)}</p>
                {typeof p.customer_inn === "string" && p.customer_inn && (
                  <p className="text-zinc-500">ИНН {p.customer_inn}</p>
                )}
                {typeof p.customer_address === "string" && p.customer_address && (
                  <p className="text-zinc-500">{p.customer_address}</p>
                )}
              </div>
            </Card>
          )}

          {lots.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Лоты ({lots.length})</CardTitle>
              </CardHeader>
              <div className="space-y-3">
                {lots.map((lot) => (
                  <div
                    key={String(lot.id)}
                    className="rounded-lg border border-zinc-100 p-4 dark:border-zinc-800"
                  >
                    <div className="flex justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">
                          Лот {String(lot.lot_number)}: {String(lot.name ?? "—")}
                        </p>
                        {typeof lot.okpd2_code === "string" && lot.okpd2_code && (
                          <p className="mt-1 text-xs text-zinc-500">
                            ОКПД2: {lot.okpd2_code}
                            {typeof lot.okpd2_name === "string" && lot.okpd2_name
                              ? ` — ${lot.okpd2_name}`
                              : ""}
                          </p>
                        )}
                      </div>
                      <p className="shrink-0 font-semibold">
                        {formatPrice(lot.max_price as string)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {typeof p.href === "string" && p.href && (
            <a
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Открыть в ЕИС
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
