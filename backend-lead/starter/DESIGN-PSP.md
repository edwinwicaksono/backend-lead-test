Markdown
# DESIGN-PSP.md: Scaling to 50+ Payment Providers

## Core Philosophy
Real PSPs are hostile infrastructure. To scale to dozens of providers safely, we must rigorously protect our core ledger from vendor-specific chaos (unusual vocabularies, minor units, unexpected payloads). 

Our architecture relies on the **Strategy Pattern**. We define a strict internal boundary. Everything before the boundary is vendor-specific translation (the "Adapter"); everything after the boundary is pure, normalized financial logic (the "Core Engine").

---

## 1. Architectural Sketch

```text
[Incoming Webhook: POST /psp/callbacks/:provider]
       │
       ▼
[Dynamic Router & Factory] ───loads──▶ [Provider Config (Secrets)]
       │
       ▼
[Specific PSP Adapter (e.g., StripeAdapter, AdyenAdapter)]
       │
       ├── 1. verifySignature(headers, rawBody) ──(Invalid?)──▶ [HTTP 401]
       │
       ├── 2. normalizeWebhook(rawBody) 
       │      (Converts cents to dollars, maps "SETTLED" to "COMPLETED")
       │
       ▼
[NormalizedCallback Object]
       │
       ▼
[Core PspService.processCallback(NormalizedCallback)]
(Handles row-locking, idempotency, ledger entries, and turnover)
```

## 2. The Interface & Abstraction
To add a new PSP, a junior engineer never touches the core database locks or money-movement code. They only need to implement a single, strict TypeScript interface:
```

export interface NormalizedCallback {
  pspRef: string;
  status: 'COMPLETED' | 'FAILED' | 'PENDING';
  amount: string; // Always parsed into major units (e.g., "100.50", never "10050" cents)
  currency: string;
}

export interface IPspAdapter {
  readonly providerName: string;
  
  // Validates cryptographic signatures to prevent spoofing
  verifySignature(headers: Record<string, string>, rawBody: string | Buffer, secret: string): boolean;

  normalizeWebhook(rawPayload: any): NormalizedCallback;
}
```

## 3. Verification & Normalization
Where it lives: Entirely inside the specific IPspAdapter implementation (e.g., src/adapters/stripe.adapter.ts).

Normalization Rules: If a provider sends amounts in minor units (cents), the adapter divides by 100. If a provider uses a proprietary status like "SETTLED", the adapter maps it to our internal "COMPLETED".

Handling Quirks (e.g., Out-of-Order Webhooks): Providers that send "success" before "pending" are handled natively by our core engine's Idempotency rules. If a COMPLETED webhook arrives first, the ledger updates. If a PENDING webhook arrives 5 minutes later, the core engine ignores it because the transaction is already explicitly marked as complete.

## 4. Configuration Driven
Adapters must be stateless. They do not hardcode API keys or secrets.

We maintain a central config registry (backed by AWS Secrets Manager, HashiCorp Vault, or simply .env for local development).

When the POST /psp/callbacks/:provider route is hit, a PspFactory looks up the :provider string, instantiates the correct adapter class, and injects the specific webhook secret into the verifySignature method.

## 5. Testing Strategy (CI without Real PSPs)
Calling real PSP sandboxes in CI pipelines is a massive anti-pattern—they rate-limit, go down, and cause flaky builds. Instead, we use Contract Testing via Golden Master Fixtures.

The Process for the Junior Engineer:

Gather Fixtures: The engineer goes to the vendor's API documentation and copies the exact JSON/XML payloads and headers for a successful payment, a failed payment, and a tampered signature. These are saved locally as stripe-success.json, stripe-tampered.json, etc.

Unit Test the Adapter: The CI pipeline runs these JSON fixtures strictly against the adapter's normalizeWebhook and verifySignature methods.

Assertion: Does feeding stripe-success.json into the adapter produce the exact NormalizedCallback object we expect?

Mock Outbound Calls (If necessary): If the PSP requires an outbound API call to fetch a public key to verify a signature, the test suite uses nock or WireMock to intercept the HTTP request and serve a deterministic mock response.

If the adapter correctly translates the vendor's official fixture into our internal NormalizedCallback, the integration is functionally safe, and the junior engineer can deploy it with confidence.