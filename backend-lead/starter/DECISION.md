# Architectural Trade-Offs & Decisions

## 1. Concurrency & Overdraw Prevention (Locking Strategy)
**Decision:** I implemented pessimistic row-level locking (`SELECT FOR UPDATE` via Sequelize's `t.LOCK.UPDATE`) within database transactions for both the `FundingTx` and `Wallet` tables.
**Trade-off/Reasoning:** In a high-volume financial system, race conditions (like two identical webhooks arriving at the exact same millisecond, or a user rapidly clicking a wager button) are the biggest threat. By relying on the database engine to serialize these requests natively, the second thread is forced to wait until the first commits or rolls back. This provides ironclad protection against double-crediting and balance overdraws. The trade-off is a slight hit to latency during high contention on a single row, but it completely avoids the complexity and infrastructure overhead of introducing distributed locks (e.g., Redis) into the starter stack.

## 2. Immutable Ledger (`wallet_txs`)
**Decision:** Every mutation to a wallet's balance is paired with an append-only ledger entry recording the exact `amount`, `type` (CREDIT/DEBIT), and the `balanceAfter`.
**Trade-off/Reasoning:** Simply updating a balance column is highly dangerous in regulated environments. If a discrepancy occurs, we need an audit trail. This append-only design ensures that the current wallet balance is always reconstructible at any point in time (`SUM(CREDIT) - SUM(DEBIT)`). 

## 3. Handling Callback Discrepancies
**Decision:** If a PSP webhook reports an amount different from the initial deposit request, the platform credits the **actual received amount** reported by the PSP and proportionally scales the required turnover.
**Trade-off/Reasoning:** In the real world, PSPs frequently deduct unexpected routing fees or capture partial amounts. The PSP is the ultimate source of truth for settled funds. Rejecting the webhook due to a mismatch would result in un-reconciled ledgers, orphaned funds, and frustrated players.

## 4. Separation of Concerns (Service Layer)
**Decision:** I refactored the application logic to strictly separate HTTP transport (`routes`) from business/database logic (`services`).
**Trade-off/Reasoning:** Controllers should only parse HTTP payloads and handle status codes. Pushing the database locks and math into service classes makes the financial rules highly testable in isolation (without mocking Express request/response objects) and keeps the architecture clean as the platform scales.

---

## 6. Known Limitations & Future Improvements

Given the ~4-hour time budget, the core focus was strictly on **financial correctness, transaction safety, and concurrency**. However, if this were moving to a real production environment, I would address the following gaps:

* **Missing Client Idempotency (Wagers & Withdrawals):** While the PSP webhook is fully idempotent, the `POST /wagers` and `POST /withdrawals` endpoints are not. If a player's mobile app drops connection and retries the `POST` request, the system could double-charge them. I would introduce an `Idempotency-Key` header requirement cached in Redis.
* **Transaction Deadlocks under Extreme Load:** Under massive concurrent load on a single wallet, pessimistic locking can lead to Postgres deadlock exceptions. For extreme scale, I would transition to an asynchronous queueing model (like Kafka) where wallet mutations are processed sequentially by a single worker per `walletId`.
* **Missing The Outbox Pattern:** A successful deposit usually needs to trigger emails or notify affiliate systems. Doing this synchronously inside the webhook transaction is dangerous. I would implement the Transactional Outbox Pattern to reliably publish domain events to a message broker.
* **Dead Letter Queues (DLQ):** All failed webhooks should be caught and routed to a DLQ. This allows human operators to inspect the failed payload, fix the code, and manually replay the webhook without losing the player's funds.

---

## AI Disclosure & Ownership
In accordance with the challenge rules, I utilized an AI assistant during this exercise to maximize efficiency within the time budget. 

**What I used it for:**
- As a "smart autocomplete" to scaffold boilerplate code rapidly (e.g., generating the Sequelize model class syntax, setting up the Jest test suite structure, and writing standard Express route wrappers).
- To quickly troubleshoot a TypeScript/Sequelize shadowing warning related to the `declare` vs `public` keywords on models.

**What I explicitly drove and own:**
- The AI was acting strictly under my architectural direction. The critical design decisions—specifically the choice of **pessimistic DB locking** for concurrency, the **double-entry ledger** schema, the **centralized money library**, and the **Strategy Pattern adapter design** for Part B—are my own engineering choices. 

I have reviewed, validated, and take absolute ownership of every line of code, every test assertion, and every trade-off presented in this submission.