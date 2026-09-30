import { PageHeader } from "@/components/ui/PageHeader";
import { GlassCard } from "@/components/ui/GlassCard";

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="glass-card overflow-x-auto p-4 text-[12.5px] leading-relaxed text-ink-muted">
      <code>{children}</code>
    </pre>
  );
}

export default function DevelopersPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Developer API" backHref="/more" />

      <GlassCard>
        <p className="text-[14px] text-ink-muted">
          Generate API keys from a Business account under <span className="text-ink">Business mode</span>. Every
          request authenticates with <code>Authorization: Bearer &lt;key&gt;</code>.
        </p>
      </GlassCard>

      <section>
        <h2 className="font-display mb-2 text-[16px] font-semibold">Purchase data</h2>
        <CodeBlock>{`curl -X POST https://your-domain.com/api/v1/data/purchase \\
  -H "Authorization: Bearer vtu_live_..." \\
  -H "Idempotency-Key: order-12345" \\
  -H "Content-Type: application/json" \\
  -d '{
    "serviceProductId": "svc_...",
    "phoneNumber": "08012345678"
  }'`}</CodeBlock>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[16px] font-semibold">JavaScript</h2>
        <CodeBlock>{`const res = await fetch("https://your-domain.com/api/v1/data/purchase", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${API_KEY}\`,
    "Idempotency-Key": orderId,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ serviceProductId, phoneNumber }),
});
const data = await res.json();`}</CodeBlock>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[16px] font-semibold">Idempotency</h2>
        <p className="text-[14px] text-ink-muted">
          Always send a unique <code>Idempotency-Key</code> per order. Retrying the same key — even from two
          concurrent requests — is guaranteed to return the same transaction rather than creating a second one.
        </p>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[16px] font-semibold">Endpoints</h2>
        <GlassCard className="flex flex-col gap-2 text-[13px]">
          <p><code>POST /api/v1/data/purchase</code></p>
          <p><code>POST /api/v1/airtime/purchase</code></p>
          <p><code>GET /api/v1/data/plans</code></p>
          <p><code>GET /api/v1/wallet</code></p>
          <p><code>GET /api/v1/transactions/:id</code></p>
        </GlassCard>
      </section>

      <section>
        <h2 className="font-display mb-2 text-[16px] font-semibold">Webhooks</h2>
        <p className="text-[14px] text-ink-muted">
          Configure a webhook URL and secret when creating an API client. Events (<code>transaction.success</code>,
          <code>transaction.failed</code>, <code>transaction.pending</code>) are POSTed with an
          <code>X-Webhook-Signature</code> header — an HMAC-SHA256 of <code>{`{timestamp}.{body}`}</code> using your
          webhook secret. Verify it before trusting the payload.
        </p>
      </section>
    </div>
  );
}
