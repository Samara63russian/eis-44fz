# ЕИС 44-ФЗ — Система парсинга госзакупок

Production-ready решение для загрузки, хранения и поиска закупок по 44-ФЗ из Единой информационной системы (zakupki.gov.ru).

## Архитектура

```
┌─────────────────────────────────────────────────┐
│           Next.js 16 (UI + REST API)            │
│   Поиск · Фильтры · ОКПД2 · Статистика         │
└────────────────────┬────────────────────────────┘
                     │ PostgreSQL
┌────────────────────▼────────────────────────────┐
│              PostgreSQL 16 + pg_trgm             │
│   procurements · lots · contracts · orgs        │
└────────────────────▲────────────────────────────┘
                     │
┌────────────────────┴────────────────────────────┐
│         Python EIS Worker (SOAP getDocsIP)      │
│   Синхронизация · XML парсинг · 23+ типов      │
└────────────────────┬────────────────────────────┘
                     │ HTTPS + SOAP
┌────────────────────▼────────────────────────────┐
│    int.zakupki.gov.ru/eis-integration/          │
└─────────────────────────────────────────────────┘
```

## Быстрый старт

### 1. Инфраструктура

```bash
cp .env.example .env
make db          # PostgreSQL + Redis
```

### 2. Python-воркер

```bash
# Получите токен: https://zakupki.gov.ru/pmd/auth/welcome
# Заполните EIS_TOKEN в services/eis-worker/.env

make install
make test-connection
make sync-region REGION=77 DATE=2026-06-07
```

### 3. Next.js

```bash
npm install
npm run dev
# → http://localhost:3000
```

## API

### Поиск закупок

```
GET /api/v1/procurements?q=программное+обеспечение&region=77&minPrice=100000&page=1
```

Параметры: `q`, `region`, `okpd2`, `minPrice`, `maxPrice`, `dateFrom`, `dateTo`, `customerInn`, `procedureType`, `include`, `exclude`, `sortBy`, `sortOrder`, `page`, `pageSize`

### Детали закупки

```
GET /api/v1/procurements/{regNumber}
```

### Статистика

```
GET /api/v1/stats
```

## Возможности

- **Официальный SOAP API** `getDocsIP` — легальный канал данных
- **23+ типов извещений** 44-ФЗ (аукционы, конкурсы, котировки)
- **Полнотекстовый поиск** на русском (PostgreSQL tsvector)
- **Фильтры**: регион, ОКПД2, цена, даты, ИНН заказчика, ключевые слова
- **Контракты** (подсистема RPEC)
- **Идемпотентная синхронизация** с дедупликацией по хешу
- **Аудит** всех загруженных документов

## Структура проекта

```
├── src/                          # Next.js приложение
│   ├── app/api/v1/               # REST API
│   ├── components/               # UI компоненты
│   └── lib/eis/                  # Поисковый движок
├── services/eis-worker/          # Python ETL воркер
│   └── src/eis_worker/
│       ├── soap/                 # SOAP клиент getDocsIP
│       ├── parsers/              # XML парсеры 44-ФЗ
│       └── sync/                 # Оркестратор синхронизации
├── db/migrations/                # SQL схема
└── docker-compose.yml            # PostgreSQL + Redis
```
