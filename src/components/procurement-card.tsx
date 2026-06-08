import Link from "next/link";
import { ExternalLink, MapPin, Building2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDate, formatPrice, getProcedureLabel } from "@/lib/format";
import type { ProcurementSearchResult } from "@/lib/eis/search";

export function ProcurementCard({ item }: { item: ProcurementSearchResult }) {

  return (
    <Card hover className="animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <Badge>44-ФЗ</Badge>
            {item.procedureType && (
              <Badge variant="muted">{getProcedureLabel(item.procedureType)}</Badge>
            )}
            {item.endDate && (
              <Badge variant="warning">
                <Clock className="mr-1 inline h-3 w-3" />
                до {formatDate(item.endDate)}
              </Badge>
            )}
          </div>

          <Link
            href={`/procurements/${item.regNumber}`}
            className="group/title block"
          >
            <h3 className="text-base font-semibold leading-snug text-zinc-900 transition group-hover/title:text-blue-600 dark:text-zinc-100 dark:group-hover/title:text-blue-400">
              {item.name}
            </h3>
          </Link>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-zinc-500">
            <span className="font-mono text-xs">№ {item.regNumber}</span>
            {item.regionName && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {item.regionName}
              </span>
            )}
            {item.customerName && (
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {item.customerName}
              </span>
            )}
            {item.okpd2Codes.length > 0 && (
              <span className="text-xs">ОКПД2: {item.okpd2Codes.join(", ")}</span>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div className="text-xl font-bold text-zinc-900 dark:text-white">
            {formatPrice(item.maxPrice)}
          </div>
          <div className="mt-1 text-xs text-zinc-400">
            {formatDate(item.publishDate)}
          </div>
          {item.href && (
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400"
            >
              ЕИС <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}
