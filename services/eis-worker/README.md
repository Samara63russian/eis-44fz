# EIS 44-FZ Worker

Python-воркер для загрузки закупок из ЕИС через официальный SOAP API `getDocsIP`.

## Быстрый старт

```bash
# 1. Получите токен на https://zakupki.gov.ru/pmd/auth/welcome
cp .env.example .env
# Заполните EIS_TOKEN

# 2. Установите
pip install -e '.[dev]'

# 3. Проверьте подключение
eis test-connection

# 4. Синхронизируйте регион
eis sync-region -r 77 -d 2026-06-07

# 5. Одна закупка по номеру
eis sync-one -n 0338100003724000064
```

## Команды CLI

| Команда | Описание |
|---------|----------|
| `eis sync-region -r 77 -d 2026-06-07` | Синхронизация региона за дату |
| `eis sync-one -n REG_NUMBER` | Одна закупка по реестровому номеру |
| `eis sync-all -d 3` | Все регионы за последние N дней |
| `eis sync-contracts -r 77 -d 2026-06-07` | Контракты (RPEC) |
| `eis test-connection` | Проверка SOAP-подключения |
| `eis list-document-types` | Список типов документов |
| `eis list-regions` | Коды регионов |

## Архитектура

```
SOAP getDocsIP → ZIP архив → XML парсеры → PostgreSQL
```

Поддерживаемые типы документов 44-ФЗ (подсистема PRIZ):
- Электронный аукцион (`epNotificationEF2020`)
- Запрос котировок (`epNotificationEZK2020`)
- Открытый конкурс (`epNotificationEOK2020`)
- И ещё 20+ типов извещений

Контракты (подсистема RPEC):
- `contract`, `contractProcedure`, `contractCancel`
