import type { ReactNode } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";
import { DISCOS } from "@/lib/providers/vtpass/discos";

const BASE_URL = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://your-domain.com"}/api/v1`;

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "authentication", label: "Authentication" },
  { id: "environments", label: "Test and live" },
  { id: "requests", label: "Requests and idempotency" },
  { id: "errors", label: "Errors" },
  { id: "rate-limits", label: "Rate limits" },
  { id: "endpoints", label: "Endpoints" },
  { id: "webhooks", label: "Webhooks" },
  { id: "reference", label: "Reference values" },
  { id: "changelog", label: "Changelog" },
];

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="glass-card overflow-x-auto p-4 text-[12.5px] leading-relaxed text-ink-muted">
      <code>{children}</code>
    </pre>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 flex flex-col gap-3">
      <h2 className="font-display text-[18px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Para({ children }: { children: ReactNode }) {
  return <p className="text-[14px] leading-relaxed text-ink-muted">{children}</p>;
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="glass-card overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead className="text-ink-faint">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-ink-muted">
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-white/5 align-top">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-2.5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Param = { name: string; type: string; required: boolean; description: string };

function Endpoint({
  method,
  path,
  permission,
  summary,
  headers,
  params,
  query,
  curl,
  response,
  errors,
}: {
  method: "GET" | "POST";
  path: string;
  permission: string;
  summary: string;
  headers?: string[];
  params?: Param[];
  query?: Param[];
  curl: string;
  response: string;
  errors: { status: number; meaning: string }[];
}) {
  return (
    <GlassCard className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="font-display text-[15px] font-semibold">
          <span className={method === "GET" ? "text-ink" : "text-emerald"}>{method}</span>{" "}
          <code className="text-[14px]">{path}</code>
        </p>
        <p className="text-[13px] text-ink-muted">{summary}</p>
        <p className="text-[12px] text-ink-faint">
          Permission: <code>{permission}</code>
        </p>
      </div>

      {headers && headers.length > 0 && (
        <div className="flex flex-col gap-1 text-[13px] text-ink-muted">
          <p className="font-medium text-ink">Headers</p>
          {headers.map((h) => (
            <p key={h}>
              <code>{h}</code>
            </p>
          ))}
        </div>
      )}

      {query && query.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-medium">Query parameters</p>
          <ParamTable params={query} />
        </div>
      )}

      {params && params.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-medium">Body (JSON)</p>
          <ParamTable params={params} />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium">Example request</p>
        <CodeBlock>{curl}</CodeBlock>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium">Example response</p>
        <CodeBlock>{response}</CodeBlock>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium">Errors</p>
        <ul className="flex flex-col gap-1 text-[13px] text-ink-muted">
          {errors.map((e) => (
            <li key={`${e.status}-${e.meaning}`}>
              <code>{e.status}</code> {e.meaning}
            </li>
          ))}
        </ul>
      </div>
    </GlassCard>
  );
}

function ParamTable({ params }: { params: Param[] }) {
  return (
    <Table
      head={["Name", "Type", "Required", "Description"]}
      rows={params.map((p) => [
        <code key="n">{p.name}</code>,
        p.type,
        p.required ? "Yes" : "No",
        p.description,
      ])}
    />
  );
}

const IDEMPOTENCY_HEADER = `Idempotency-Key: order-12345   # required on every POST that buys something`;

const DISCO_ROWS = Object.entries(DISCOS).map(([code, d]) => [<code key={code}>{code}</code>, d.label]);

export default function DevelopersPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="API documentation" backHref="/developers" />

      <nav aria-label="Documentation sections" className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="glass-card px-3 py-1.5 text-[12.5px] text-ink-muted hover:text-ink">
            {s.label}
          </a>
        ))}
      </nav>

      <Section id="overview" title="Overview">
        <Para>
          The SC Data Developer API lets your own system buy data, airtime, electricity tokens and cable subscriptions from
          your business wallet, check your balance, and read your transaction history. Every request is JSON over HTTPS.
        </Para>
        <Table
          head={["Item", "Value"]}
          rows={[
            ["Base URL", <code key="b">{BASE_URL}</code>],
            ["Format", "JSON request and response bodies (UTF-8)"],
            ["Currency", "Nigerian naira. Amounts in responses are integers in kobo (₦1 = 100 kobo). Amounts in requests are in naira unless the field name says Kobo."],
            ["Time", "ISO 8601 timestamps in UTC"],
          ]}
        />
      </Section>

      <Section id="authentication" title="Authentication">
        <Para>
          Create an API client and a key on the <Link href="/developers" className="text-ink underline">Developer API</Link> page. You need the
          MANAGE_API permission on the business. Each key is shown <strong className="text-ink">once</strong>. Store it
          in a server-side secret store; it cannot be retrieved later, only revoked and replaced.
        </Para>
        <CodeBlock>{`Authorization: Bearer vtu_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}</CodeBlock>
        <Para>Key format: <code>vtu_live_…</code> for live keys and <code>vtu_test_…</code> for test keys.</Para>
        <Para>
          A key carries one or more of these permissions. A request that needs a permission the key does not have is
          refused with 403.
        </Para>
        <Table
          head={["Permission", "Allows"]}
          rows={[
            [<code key="a">VIEW_WALLET</code>, "Read the business wallet balance"],
            [<code key="b">MAKE_TRANSACTION</code>, "Buy data, airtime, electricity and cable, and run the verification lookups"],
            [<code key="c">VIEW_TRANSACTIONS</code>, "List transactions and fetch one transaction"],
          ]}
        />
        <Para>
          Each API client can also have an IP allowlist. When one is set, requests from any other IP address get 403.
          Requests are read from the <code>x-forwarded-for</code> header, so the allowlist only works behind our hosting
          proxy.
        </Para>
        <Para>
          Revoking a key takes effect immediately. A deactivated API client rejects all of its keys.
        </Para>
      </Section>

      <Section id="environments" title="Test and live">
        <Para>
          Every key is either TEST or LIVE. The environment is fixed when the key is created.
        </Para>
        <Table
          head={["", "TEST key", "LIVE key"]}
          rows={[
            ["Purchases (data, airtime, electricity, cable)", "Return a simulated success. No provider is called and no money moves.", "Sent to the provider and debited from the business wallet."],
            ["Verification lookups (meter, smartcard)", "Real lookups against the provider. Read-only, nothing is charged.", "Real lookups against the provider."],
            ["Wallet, plans, transactions", "Your real business data.", "Your real business data."],
            ["Transaction IDs", <span key="t">Start with <code>sim_</code>. Not stored, so <code>GET /transactions/{"{id}"}</code> returns 404 for them.</span>, "Stored. Visible in the dashboard and in the transactions list."],
            ["Response field", <code key="e">{`environment: "TEST"`}</code>, <code key="f">{`environment: "LIVE"`}</code>],
            ["Webhooks", <span key="w">Sent, with <code>test: true</code> in the data.</span>, "Sent."],
          ]}
        />
        <Para>
          Build and test your integration with a TEST key first. Switching to LIVE only means changing the key; the
          requests are identical.
        </Para>
      </Section>

      <Section id="requests" title="Requests and idempotency">
        <Para>
          Send <code>Content-Type: application/json</code> with every request that has a body. Unknown body fields are
          ignored. Invalid input returns 422 with a <code>details</code> object listing the bad fields.
        </Para>
        <Para>
          Every <strong className="text-ink">POST that buys something</strong> requires an <code>Idempotency-Key</code>{" "}
          header: a unique string you create for each order (for example your own order ID). Up to 255 characters.
        </Para>
        <CodeBlock>{IDEMPOTENCY_HEADER}</CodeBlock>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-[14px] text-ink-muted">
          <li>If a request times out or you never see its response, send it again with the same key. The purchase will not be repeated.</li>
          <li>Retrying a key returns the result of the original purchase, even if the body differs. Use a new key for every new order.</li>
          <li>Two identical requests sent at the same time with one key produce one purchase.</li>
          <li>Keys are scoped to your business. Two businesses can use the same string safely.</li>
        </ul>
      </Section>

      <Section id="errors" title="Errors">
        <Para>
          Errors return a JSON body with an <code>error</code> message you can show to your staff. Validation errors also
          include <code>details</code>.
        </Para>
        <CodeBlock>{`{
  "error": "Invalid input",
  "details": { "phoneNumber": ["Required"] }
}`}</CodeBlock>
        <Table
          head={["Status", "Meaning", "What to do"]}
          rows={[
            [<code key="400">400</code>, "Missing or too-long Idempotency-Key", "Send a unique key (up to 255 characters)."],
            [<code key="401">401</code>, "Missing, unknown or revoked key, or the API client is inactive", "Check the key. Create a new one if it was revoked."],
            [<code key="402">402</code>, "Business wallet balance is too low for this purchase", "Fund the business wallet, then retry with a new key."],
            [<code key="403">403</code>, "Key lacks the permission, request IP is not allowlisted, or the business wallet is restricted", "Check the key's permissions and the allowlist, or contact support."],
            [<code key="404">404</code>, "Plan, package, or transaction not found or not available", "Refresh the plan list. The item may have been paused or removed."],
            [<code key="422">422</code>, "Invalid input, or a number the provider or our rules rejected (phone, meter, smartcard, minimum amount)", "Fix the field named in the message or in details."],
            [<code key="429">429</code>, "Rate limit exceeded for the API client", "Wait for the window to reset, then retry with the same key if it was a purchase."],
            [<code key="500">500</code>, "Unexpected internal error", "Retry the same request with the same Idempotency-Key. Contact support with the time of the request if it persists."],
            [<code key="503">503</code>, <span key="503m">Provider or service temporarily unavailable. Includes <code>retryable: true</code> and <code>charged: false</code> when the purchase was not attempted.</span>, "Retry later with the same key."],
          ]}
        />
      </Section>

      <Section id="rate-limits" title="Rate limits">
        <Para>
          Each API client is limited to 60 requests per minute by default. The limit is set per client by SC Data and
          applies across all of its keys. Exceeding it returns 429. Back off and retry.
        </Para>
      </Section>

      <Section id="endpoints" title="Endpoints">
        <Para>
          Paths below are relative to <code>{BASE_URL}</code>. Examples use <code>$KEY</code> for your API key.
        </Para>

        <Endpoint
          method="GET"
          path="/wallet"
          permission="VIEW_WALLET"
          summary="Returns the business wallet balance. spendableKobo is what you can spend now; reservedKobo is held for purchases in progress."
          curl={`curl ${BASE_URL}/wallet \\
  -H "Authorization: Bearer $KEY"`}
          response={`{
  "balanceKobo": 2500000,
  "reservedKobo": 0,
  "currency": "NGN"
}`}
          errors={[
            { status: 401, meaning: "Invalid key" },
            { status: 403, meaning: "Key lacks VIEW_WALLET" },
          ]}
        />

        <Endpoint
          method="GET"
          path="/data/plans"
          permission="Any valid key"
          summary="Lists data plans that are active and priced for API clients. Use an item's id as serviceProductId when buying. Plans without a price are left out."
          query={[{ name: "network", type: "MTN | GLO | AIRTEL | 9MOBILE", required: false, description: "Only return plans for this network." }]}
          curl={`curl "${BASE_URL}/data/plans?network=MTN" \\
  -H "Authorization: Bearer $KEY"`}
          response={`{
  "data": [
    {
      "id": "cmp1x0a2b0000",
      "network": "MTN",
      "name": "MTN 1GB 30 Days",
      "capacity": "1GB",
      "validity": "30 days",
      "priceKobo": 35000
    }
  ]
}`}
          errors={[
            { status: 401, meaning: "Invalid key" },
            { status: 422, meaning: "network is not one of the four supported networks" },
          ]}
        />

        <Endpoint
          method="POST"
          path="/data/purchase"
          permission="MAKE_TRANSACTION"
          summary="Buys a data plan for a phone number. The business wallet is charged the plan's API price."
          headers={["Authorization: Bearer <key>", IDEMPOTENCY_HEADER]}
          params={[
            { name: "serviceProductId", type: "string", required: true, description: "The id from GET /data/plans." },
            { name: "phoneNumber", type: "string", required: true, description: "Nigerian mobile number, 10 to 15 characters, e.g. 08012345678." },
            { name: "isPortedNumber", type: "boolean", required: false, description: "true if the number was ported from another network. Defaults to false." },
          ]}
          curl={`curl -X POST ${BASE_URL}/data/purchase \\
  -H "Authorization: Bearer $KEY" \\
  -H "Idempotency-Key: order-12345" \\
  -H "Content-Type: application/json" \\
  -d '{"serviceProductId":"cmp1x0a2b0000","phoneNumber":"08012345678"}'`}
          response={`{
  "transactionId": "txn_01J...",
  "status": "SUCCESS",
  "amountKobo": 35000,
  "environment": "LIVE",
  "message": "Purchase successful."
}`}
          errors={[
            { status: 400, meaning: "Idempotency-Key missing" },
            { status: 402, meaning: "Insufficient business wallet balance" },
            { status: 404, meaning: "Plan not found, paused, or not available" },
            { status: 422, meaning: "Invalid phone number or body" },
          ]}
        />

        <Endpoint
          method="POST"
          path="/airtime/purchase"
          permission="MAKE_TRANSACTION"
          summary="Sends airtime. The customer receives exactly amountNaira, and the business wallet is charged the same amount."
          headers={["Authorization: Bearer <key>", IDEMPOTENCY_HEADER]}
          params={[
            { name: "network", type: "MTN | GLO | AIRTEL | 9MOBILE", required: true, description: "The recipient's network." },
            { name: "phoneNumber", type: "string", required: true, description: "Nigerian mobile number, 10 to 15 characters." },
            { name: "amountNaira", type: "number", required: true, description: "Face value in naira, up to 2 decimal places, at most 50,000." },
          ]}
          curl={`curl -X POST ${BASE_URL}/airtime/purchase \\
  -H "Authorization: Bearer $KEY" \\
  -H "Idempotency-Key: order-12346" \\
  -H "Content-Type: application/json" \\
  -d '{"network":"MTN","phoneNumber":"08012345678","amountNaira":500}'`}
          response={`{
  "transactionId": "txn_01J...",
  "status": "SUCCESS",
  "amountKobo": 50000,
  "environment": "LIVE",
  "message": "Purchase successful."
}`}
          errors={[
            { status: 400, meaning: "Idempotency-Key missing" },
            { status: 402, meaning: "Insufficient business wallet balance" },
            { status: 422, meaning: "Invalid phone number, network or amount" },
          ]}
        />

        <Endpoint
          method="POST"
          path="/electricity/verify"
          permission="MAKE_TRANSACTION"
          summary="Looks up the customer name on a meter before you buy. Read-only. Always call this and show the name to your customer before purchasing."
          params={[
            { name: "discoCode", type: "string", required: true, description: "Electricity company code. See Reference values." },
            { name: "meterNumber", type: "string", required: true, description: "6 to 13 digits." },
            { name: "meterType", type: "PREPAID | POSTPAID", required: true, description: "Type of meter." },
          ]}
          curl={`curl -X POST ${BASE_URL}/electricity/verify \\
  -H "Authorization: Bearer $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"discoCode":"IKEDC","meterNumber":"12345678901","meterType":"PREPAID"}'`}
          response={`{
  "customerName": "JOHN DOE",
  "address": "12 Example Street, Ikeja",
  "minPurchaseNaira": 1000
}`}
          errors={[
            { status: 422, meaning: "The provider could not find this meter, or the input is invalid" },
            { status: 503, meaning: "The provider could not be reached. Retry shortly." },
          ]}
        />

        <Endpoint
          method="POST"
          path="/electricity/purchase"
          permission="MAKE_TRANSACTION"
          summary="Buys electricity units (a token) for a meter. On LIVE keys the meter is verified again server-side before any money moves, and the verified name is stored on the transaction."
          headers={["Authorization: Bearer <key>", IDEMPOTENCY_HEADER]}
          params={[
            { name: "discoCode", type: "string", required: true, description: "Electricity company code." },
            { name: "meterNumber", type: "string", required: true, description: "6 to 13 digits." },
            { name: "meterType", type: "PREPAID | POSTPAID", required: true, description: "Type of meter." },
            { name: "amountNaira", type: "integer", required: true, description: "Between 500 and 500,000. Must be at least the meter's minimum." },
            { name: "phoneNumber", type: "string", required: true, description: "The customer's phone number, required by the provider." },
          ]}
          curl={`curl -X POST ${BASE_URL}/electricity/purchase \\
  -H "Authorization: Bearer $KEY" \\
  -H "Idempotency-Key: order-12347" \\
  -H "Content-Type: application/json" \\
  -d '{"discoCode":"IKEDC","meterNumber":"12345678901","meterType":"PREPAID","amountNaira":2000,"phoneNumber":"08012345678"}'`}
          response={`{
  "transactionId": "txn_01J...",
  "status": "SUCCESS",
  "amountKobo": 200000,
  "environment": "LIVE",
  "message": "Purchase successful."
}`}
          errors={[
            { status: 400, meaning: "Idempotency-Key missing" },
            { status: 402, meaning: "Insufficient business wallet balance" },
            { status: 422, meaning: "Invalid meter, below the minimum amount, or invalid body" },
            { status: 503, meaning: "The provider could not be reached. No charge was made." },
          ]}
        />

        <Endpoint
          method="GET"
          path="/cable/packages"
          permission="Any valid key"
          summary="Lists the cable bouquets you can buy for one TV provider. Only active, priced bouquets are returned, sorted by price."
          query={[{ name: "provider", type: "DSTV | GOTV | STARTIMES", required: true, description: "The TV provider." }]}
          curl={`curl "${BASE_URL}/cable/packages?provider=DSTV" \\
  -H "Authorization: Bearer $KEY"`}
          response={`{
  "provider": "DSTV",
  "data": [
    { "id": "cmp2k9x1c0001", "name": "DStv Padi", "priceKobo": 450000 }
  ]
}`}
          errors={[
            { status: 422, meaning: "provider is not DSTV, GOTV or STARTIMES" },
          ]}
        />

        <Endpoint
          method="POST"
          path="/cable/verify"
          permission="MAKE_TRANSACTION"
          summary="Looks up the customer name on a smartcard or IUC number before you buy. Read-only."
          params={[
            { name: "cableProvider", type: "DSTV | GOTV | STARTIMES", required: true, description: "The TV provider." },
            { name: "smartcardNumber", type: "string", required: true, description: "Smartcard or IUC number, 8 to 12 digits." },
          ]}
          curl={`curl -X POST ${BASE_URL}/cable/verify \\
  -H "Authorization: Bearer $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"cableProvider":"DSTV","smartcardNumber":"1234567890"}'`}
          response={`{
  "customerName": "JANE DOE",
  "currentBouquet": "DStv Compact",
  "status": "Active"
}`}
          errors={[
            { status: 422, meaning: "The provider could not find this smartcard, or the input is invalid" },
            { status: 503, meaning: "The provider could not be reached. Retry shortly." },
          ]}
        />

        <Endpoint
          method="POST"
          path="/cable/purchase"
          permission="MAKE_TRANSACTION"
          summary="Subscribes a smartcard to a bouquet. The business wallet is charged the bouquet's API price."
          headers={["Authorization: Bearer <key>", IDEMPOTENCY_HEADER]}
          params={[
            { name: "cableProvider", type: "DSTV | GOTV | STARTIMES", required: true, description: "The TV provider." },
            { name: "smartcardNumber", type: "string", required: true, description: "Smartcard or IUC number, 8 to 12 digits." },
            { name: "packageId", type: "string", required: true, description: "The id from GET /cable/packages for this provider." },
            { name: "phoneNumber", type: "string", required: true, description: "The customer's phone number, required by the provider." },
          ]}
          curl={`curl -X POST ${BASE_URL}/cable/purchase \\
  -H "Authorization: Bearer $KEY" \\
  -H "Idempotency-Key: order-12348" \\
  -H "Content-Type: application/json" \\
  -d '{"cableProvider":"DSTV","smartcardNumber":"1234567890","packageId":"cmp2k9x1c0001","phoneNumber":"08012345678"}'`}
          response={`{
  "transactionId": "txn_01J...",
  "status": "SUCCESS",
  "amountKobo": 450000,
  "environment": "LIVE",
  "message": "Purchase successful."
}`}
          errors={[
            { status: 400, meaning: "Idempotency-Key missing" },
            { status: 402, meaning: "Insufficient business wallet balance" },
            { status: 404, meaning: "Package not found or not available" },
            { status: 422, meaning: "Invalid smartcard, phone number, or the package belongs to another provider" },
          ]}
        />

        <Endpoint
          method="GET"
          path="/transactions"
          permission="VIEW_TRANSACTIONS"
          summary="Lists your business's transactions, newest first. Simulated TEST purchases are not included."
          query={[
            { name: "limit", type: "integer", required: false, description: "1 to 100. Default 20." },
            { name: "offset", type: "integer", required: false, description: "Number of items to skip. Default 0." },
            { name: "status", type: "string", required: false, description: "SUCCESS, FAILED, PENDING, PROCESSING, PENDING_RECONCILIATION, REFUNDED or CANCELLED." },
            { name: "type", type: "string", required: false, description: "DATA, AIRTIME, ELECTRICITY, CABLE or REFUND." },
          ]}
          curl={`curl "${BASE_URL}/transactions?limit=10&status=SUCCESS" \\
  -H "Authorization: Bearer $KEY"`}
          response={`{
  "data": [
    {
      "id": "txn_01J...",
      "type": "AIRTIME",
      "service": "MTN_AIRTIME",
      "status": "SUCCESS",
      "amountKobo": 50000,
      "clientReference": "AIRTIME-20261214-...",
      "providerReference": "...",
      "createdAt": "2026-12-14T19:20:01.000Z",
      "completedAt": "2026-12-14T19:20:03.000Z"
    }
  ],
  "limit": 10,
  "offset": 0
}`}
          errors={[
            { status: 403, meaning: "Key lacks VIEW_TRANSACTIONS" },
            { status: 422, meaning: "Invalid query parameter" },
          ]}
        />

        <Endpoint
          method="GET"
          path="/transactions/{id}"
          permission="VIEW_TRANSACTIONS"
          summary="Fetches one transaction. Use this to check a purchase that returned PENDING_RECONCILIATION, or to read the final status of any purchase. Returns 404 for transactions that belong to another business."
          curl={`curl ${BASE_URL}/transactions/txn_01J... \\
  -H "Authorization: Bearer $KEY"`}
          response={`{
  "id": "txn_01J...",
  "type": "DATA",
  "service": "MTN_DATA",
  "status": "PENDING_RECONCILIATION",
  "amountKobo": 35000,
  "clientReference": "DATA-20261214-...",
  "providerReference": null,
  "createdAt": "2026-12-14T19:20:01.000Z",
  "completedAt": null
}`}
          errors={[
            { status: 403, meaning: "Key lacks VIEW_TRANSACTIONS" },
            { status: 404, meaning: "Not found, or not yours" },
          ]}
        />
      </Section>

      <Section id="webhooks" title="Webhooks">
        <Para>
          Webhooks push events to your server so you do not have to poll. Add a URL and choose the events on the{" "}
          <Link href="/developers" className="text-ink underline">Developer API</Link> page, under your API client. The URL must use HTTPS and
          must be publicly reachable. A signing secret is shown once when the webhook is created.
        </Para>

        <Table
          head={["Event", "When it is sent", "Data"]}
          rows={[
            [<code key="s">transaction.success</code>, "A purchase completed, either immediately or after it was confirmed following a pending result", "transactionId, status, amountKobo, environment, and resolvedAfterPending when it was confirmed later"],
            [<code key="f">transaction.failed</code>, "A purchase failed and the wallet was refunded, either immediately or after a pending result was confirmed as failed", "transactionId, status, amountKobo, environment, and resolvedAfterPending when it was confirmed later"],
            [<code key="p">transaction.pending</code>, "A purchase is still being confirmed with the provider", "transactionId, status, amountKobo, environment"],
            [<code key="l">wallet.low_balance</code>, "The business wallet dropped below the low-balance threshold. At most once every 6 hours.", "walletId, balanceKobo, thresholdKobo"],
            [<code key="r">transaction.refunded</code>, "A failed purchase was refunded by an admin", "transactionId, status (REFUNDED), amountKobo, environment, refundedKobo, scRefunded"],
          ]}
        />

        <Para>
          Pending purchases: when a purchase returns <code>PENDING_RECONCILIATION</code> (HTTP 202), you will get a{" "}
          <code>transaction.success</code> or <code>transaction.failed</code> webhook with the same{" "}
          <code>transactionId</code> once the provider confirms the outcome. Those events set{" "}
          <code>resolvedAfterPending: true</code>. An admin can also resolve a pending purchase by hand, which sends the
          same events.
        </Para>

        <Para>Each delivery is a POST with this body:</Para>
        <CodeBlock>{`{
  "event": "transaction.success",
  "data": {
    "transactionId": "txn_01J...",
    "status": "SUCCESS",
    "amountKobo": 35000,
    "environment": "LIVE"
  }
}`}</CodeBlock>

        <Para>Headers sent with each delivery:</Para>
        <Table
          head={["Header", "Value"]}
          rows={[
            [<code key="h1">Content-Type</code>, "application/json"],
            [<code key="h2">X-Webhook-Timestamp</code>, "Unix time in seconds when the request was signed"],
            [<code key="h3">X-Webhook-Signature</code>, <span key="sig">Hex HMAC-SHA256 of the text <code>{`{timestamp}.{raw body}`}</code>, keyed with your webhook secret</span>],
          ]}
        />

        <Para>
          <strong className="text-ink">Verify every delivery before you trust it.</strong> Compute the signature from the
          raw request body exactly as received (before JSON parsing), reject timestamps more than 5 minutes from your
          clock, and compare signatures in constant time.
        </Para>

        <p className="text-[13px] font-medium">Node.js</p>
        <CodeBlock>{`import crypto from "crypto";

export function verifyWebhook(rawBody, timestamp, signature, secret) {
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signature ?? "");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}`}</CodeBlock>

        <p className="text-[13px] font-medium">Python</p>
        <CodeBlock>{`import hmac, hashlib, time

def verify_webhook(raw_body: bytes, timestamp: str, signature: str, secret: str) -> bool:
    if abs(time.time() - int(timestamp)) > 300:
        return False
    message = f"{timestamp}.".encode() + raw_body
    expected = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)`}</CodeBlock>

        <Para>
          <strong className="text-ink">Respond quickly.</strong> Return any 2xx status within 10 seconds. Do the heavy work
          after responding. Redirects are not followed, so the URL itself must answer.
        </Para>
        <Para>
          <strong className="text-ink">Retries.</strong> A delivery that gets no 2xx is retried up to 6 times in total, at
          about 1 minute, 5 minutes, 30 minutes, 2 hours, 6 hours and 24 hours. Your handler should therefore be idempotent
          and treat repeated <code>transactionId</code>s as already processed.
        </Para>
      </Section>

      <Section id="reference" title="Reference values">
        <p className="text-[13px] font-medium">Networks (for data and airtime)</p>
        <Para>MTN, GLO, AIRTEL, 9MOBILE</Para>

        <p className="text-[13px] font-medium">TV providers (for cable)</p>
        <Para>DSTV, GOTV, STARTIMES</Para>

        <p className="text-[13px] font-medium">Meter types (for electricity)</p>
        <Para>PREPAID, POSTPAID</Para>

        <p className="text-[13px] font-medium">Electricity company codes (discoCode)</p>
        <Table head={["Code", "Company"]} rows={DISCO_ROWS} />

        <p className="text-[13px] font-medium">Transaction statuses</p>
        <Table
          head={["Status", "Meaning"]}
          rows={[
            [<code key="1">SUCCESS</code>, "Delivered. Final."],
            [<code key="2">FAILED</code>, "Not delivered. The wallet was refunded. Final."],
            [<code key="3">PENDING_RECONCILIATION</code>, "The provider has not confirmed the outcome yet. Check again later."],
            [<code key="4">PENDING, PROCESSING</code>, "In progress."],
            [<code key="5">REFUNDED, CANCELLED</code>, "Refunded or cancelled."],
          ]}
        />

        <p className="text-[13px] font-medium">Transaction types</p>
        <Para>DATA, AIRTIME, ELECTRICITY, CABLE, REFUND</Para>
      </Section>

      <Section id="changelog" title="Changelog">
        <Table
          head={["Date", "Change"]}
          rows={[
            ["2026-12-14", "Webhooks now fire when a pending purchase is confirmed as delivered or failed, and when an admin refunds a failed purchase. Rebuilt the API around one purchase path. TEST keys now simulate purchases and never move money. Added electricity, cable, transaction list and per-network plan filter. Electricity and cable purchases now honour Idempotency-Key. Full documentation."],
            ["Earlier", "Initial endpoints: wallet, data plans, data purchase, airtime purchase, transaction lookup, webhooks."],
          ]}
        />
      </Section>
    </div>
  );
}
