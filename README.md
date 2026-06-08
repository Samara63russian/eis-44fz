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
- **Telegram Mini App** — персональный поиск и настройка профиля
- **Telegram Bot** — команды, уведомления, быстрый поиск
- **VK Teams Bot** — аналогичный функционал для корпоративных пользователей
- **Персональные профили** — у каждого пользователя свои регионы и ключевые слова
- **Push-уведомления** — автоматическая рассылка при появлении подходящих закупок

## Telegram Mini App

1. Создайте бота через [@BotFather](https://t.me/BotFather)
2. Настройте Mini App URL: `https://your-domain.com/telegram`
3. Установите webhook:
   ```
   curl "https://api.telegram.org/bot{TOKEN}/setWebhook?url=https://your-domain.com/api/telegram/webhook&secret_token={SECRET}"
   ```

### Команды бота

| Команда | Описание |
|---------|----------|
| `/start` | Приветствие и кнопка Mini App |
| `/profile` | Текущий профиль поиска |
| `/search` | Найти закупки по профилю |
| `/regions` | Ваши регионы |
| `/keywords` | Ключевые слова |
| `/setregions 77,50` | Задать регионы |
| `/addword строительство` | Добавить ключевое слово |

## VK Teams Bot

1. Создайте бота через [Метабот](https://teams.vk.com/profile/70001) в VK Teams
2. Запустите poller:
   ```bash
   eis vkteams-poll
   ```
3. Poller пересылает события в `/api/vkteams/events`

## Персональные профили

Каждый пользователь настраивает свой точечный поиск:

- **Регионы** — только закупки из выбранных субъектов РФ
- **Ключевые слова** — все слова должны присутствовать в названии
- **Исключения** — закупки с этими словами отфильтровываются
- **Ценовой диапазон** — мин/макс НМЦК
- **Уведомления** — отдельно для Telegram и VK Teams

API профиля (требует Telegram initData в заголовке `Authorization: tma ...`):

```
GET  /api/v1/me/profiles
PUT  /api/v1/me/profiles  { id, regionCodes, includeKeywords, ... }
GET  /api/v1/me/matches   — закупки по вашему профилю
```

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
