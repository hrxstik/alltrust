# Установка и запуск

```bash
cp .env.example .env
npm install
npm run dev
```

Сервер: `http://localhost:3000`

Демо-мерчанты: `merchant-demo` (3%), `merchant-zero-fee` (0%).

```bash
npm run build
npm start
npx tsx src/seed.ts   # опционально
```

## Тесты

```bash
npm test
npm run test:verbose
npm run test:log
```

### Покрытие сценариев

#### `tests/money.test.ts` — расчёт денег (без HTTP)

| Сценарий                   | Что проверяем                                  |
| -------------------------- | ---------------------------------------------- |
| Комиссия 3% на 1000        | `fee=30`, `amountToReceive=970`, minor-единицы |
| Дробная сумма 10.55 × 2.5% | Нет дрейфа float, сумма minor сходится         |
| Нулевая комиссия           | `fee=0`, полная сумма мерчанту                 |
| amount ≤ 0                 | Ошибка валидации                               |

#### `tests/signature.test.ts` — HMAC (без HTTP)

| Сценарий                   | Что проверяем            |
| -------------------------- | ------------------------ |
| Валидная подпись           | `verifySignature` → true |
| Подмена тела после подписи | false                    |
| Другой секрет              | false                    |
| Невалидный hex подписи     | false                    |

#### `tests/api.test.ts` — HTTP (supertest)

| Сценарий                | Вход (суть)                | Ожидание                   |
| ----------------------- | -------------------------- | -------------------------- |
| Создание invoice        | amount 1000, merchant-demo | 201, fee 30, pending       |
| Неизвестный merchant    | merchantId unknown         | 404                        |
| Невалидная сумма        | amount -1                  | 400                        |
| GET invoice             | существующий id            | 200, pending               |
| GET unknown id          | случайный ObjectId         | 404                        |
| Нет заголовков webhook  | только body                | 401                        |
| Битая подпись           | X-Signature: deadbeef      | 401                        |
| Чужой секрет            | HMAC не от WEBHOOK_SECRET  | 401                        |
| Подмена тела            | подпись paid, тело failed  | 401                        |
| Replay nonce            | два запроса, один nonce    | 1-й 200, 2-й **409**       |
| Просроченный timestamp  | старше 5 мин               | 401                        |
| Webhook unknown invoice | несуществующий id          | 404                        |
| status failed           | webhook failed             | failed, balance 0          |
| failed после paid       | сначала paid, потом failed | остаётся paid, credited    |
| Повторный paid          | два nonce, один invoice    | 1 кредит, alreadyProcessed |
| Параллельный paid       | Promise.all, 2 nonce       | 1 кредит, гонка            |

Хелперы в `tests/helpers.ts` используют **`signPayload` из production** — подпись в тестах та же, что у платёжки.

## Допущения

- Валюты с 2 знаками после запятой (USD, EUR, RUB).
- При запуске проекта инфраструктура уже имеется.
