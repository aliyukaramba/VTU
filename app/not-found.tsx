import { ErrorLink, ErrorScreen } from "@/components/ui/ErrorScreen";

export default function NotFound() {
  return (
    <ErrorScreen
      kind="missing"
      title="We couldn't find that page"
      actions={
        <>
          <ErrorLink href="/dashboard" primary>
            Go to your dashboard
          </ErrorLink>
          <ErrorLink href="/">Go to the home page</ErrorLink>
        </>
      }
    >
      The link may be old, or the page may have moved. Check the address, or head back and pick up where you left off.
    </ErrorScreen>
  );
}
