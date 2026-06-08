import { Filter, Globe, LineChart, BellRing, Bot, Database } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
  {
    icon: Database,
    title: "Официальные данные ЕИС",
    description:
      "Загрузка через SOAP getDocsIP с int.zakupki.gov.ru. 23+ типов извещений, контракты, справочники.",
  },
  {
    icon: Filter,
    title: "Точечный поиск",
    description:
      "Персональные профили: регионы, ключевые слова, ОКПД2, ценовой диапазон. У каждого пользователя — свои критерии.",
  },
  {
    icon: BellRing,
    title: "Умные уведомления",
    description:
      "Push в Telegram и VK Teams при появлении подходящей закупки. Без спама — только релевантное.",
  },
  {
    icon: Bot,
    title: "Боты и Mini App",
    description:
      "Команды /search, /profile, /setregions. Mini App для настройки фильтров прямо в Telegram.",
  },
  {
    icon: LineChart,
    title: "Аналитика",
    description:
      "Дашборд с KPI, графиками по регионам и типам процедур. Экспорт в CSV для Excel.",
  },
  {
    icon: Globe,
    title: "89 регионов РФ",
    description:
      "Полнотекстовый поиск на русском, фильтры по всем субъектам федерации.",
  },
];

export function Features() {
  return (
    <section className="px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold text-zinc-900 dark:text-white">
            Всё для тендерного отдела
          </h2>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">
            От сбора данных до персональных уведомлений — в одной платформе
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} hover>
              <CardHeader>
                <div className="mb-3 inline-flex rounded-lg bg-blue-50 p-2.5 dark:bg-blue-950">
                  <f.icon className="h-5 w-5 text-blue-600" />
                </div>
                <CardTitle>{f.title}</CardTitle>
              </CardHeader>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {f.description}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
