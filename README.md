# ЕИС 44-ФЗ — Платформа мониторинга госзакупок

Production-ready SaaS для загрузки, поиска и мониторинга закупок по 44-ФЗ из ЕИС (zakupki.gov.ru) с персональными профилями, аналитикой и уведомлениями в Telegram / VK Teams.

## Возможности

| Модуль | Описание |
|--------|----------|
| **ETL Worker** | SOAP getDocsIP, 23+ типов извещений, контракты, дедупликация |
| **Поиск** | Полнотекстовый FTS, 15+ фильтров, экспорт CSV |
| **Аналитика** | KPI, графики по регионам и типам процедур |
| **Telegram** | Mini App + бот с командами и push-уведомлениями |
| **VK Teams** | Бот + long-polling, те же команды |
| **Профили** | Персональные регионы, ключевые слова, ОКПД2, цена |

## Быстрый старт

```bash
cp .env.example .env
make db                    # PostgreSQL + Redis (миграции 001 + 002)
make install               # Python worker
npm install && npm run dev # http://localhost:3000
```

```bash
# Синхронизация из ЕИС (нужен EIS_TOKEN)
eis sync-region -r 77 -d 2026-06-07

# VK Teams bot poller
eis vkteams-poll
```

## Страницы

| URL | Описание |
|-----|----------|
| `/` | Landing + дашборд + поиск |
| `/procurements/{regNumber}` | Детальная карточка закупки |
| `/telegram` | Telegram Mini App |

## API

```
GET  /api/health
GET  /api/v1/procurements?q=...&region=77
GET  /api/v1/procurements/export        → CSV
GET  /api/v1/procurements/{regNumber}
GET  /api/v1/analytics                  → KPI + charts
GET  /api/v1/me/profiles                → Auth: tma {initData}
POST /api/telegram/webhook
POST /api/vkteams/events
```

## Архитектура

```
int.zakupki.gov.ru → Python Worker → PostgreSQL → Next.js 16
                                        ↓
                              Telegram / VK Teams bots
```

## Стек

- **Frontend:** Next.js 16, React 19, Tailwind 4, Recharts, Lucide
- **Backend:** Drizzle ORM, PostgreSQL 16 (pg_trgm, tsvector)
- **Worker:** Python 3.12, httpx, lxml, SQLAlchemy, Click CLI
- **Bots:** Telegram Bot API, VK Teams Bot API (api.icq.net)

## Тесты

```bash
npm run build
npm run lint
npm run worker:test    # 8 Python tests
```

CI: `.github/workflows/ci.yml`
