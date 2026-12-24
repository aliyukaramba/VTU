/**
 * Renders this page on each request, so Next can put the per-request nonce from middleware on its scripts.
 * A prerendered page has no nonce, and the Content-Security-Policy blocks its scripts, so the form never loads.
 */
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
