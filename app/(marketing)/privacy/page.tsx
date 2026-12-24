import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What SentinelCore Technologies collects, why, who we share it with, and your rights under Nigeria's Data Protection Act.",
};

export default function PrivacyPage() {
  return (
    <article className="max-w-[640px] pb-10 pt-10">
      <h1 className="font-display text-[34px] font-semibold">Privacy policy</h1>
      <p className="mt-2 text-[14px] text-ink-faint">Last updated 24 December 2026</p>

      <p className="mt-6 text-[16px] leading-relaxed text-ink-muted">
        SentinelCore Technologies (&ldquo;we&rdquo;, &ldquo;us&rdquo;) runs this platform and the SC Data mobile app. This policy
        explains what personal data we collect, why, and what you can do about it. We are based in Nigeria and follow
        the Nigeria Data Protection Act 2023.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Who we are</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        SentinelCore Technologies, No 15 Maigoro Plaza, Yandoka Road, Bauchi, Nigeria. Contact us at{" "}
        <a className="text-accent" href="mailto:support@sentinelcore.com">support@sentinelcore.com</a>.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">What we collect</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-ink-muted">
        <li>Account details: email address, phone number, name, date of birth and address, if you add them.</li>
        <li>Security details: your password and transaction PIN, stored only as irreversible hashes, and two-factor settings.</li>
        <li>Transaction records: the services you buy, amounts, dates, status, and the phone numbers you buy for.</li>
        <li>Wallet records: your funding, spending and balance history.</li>
        <li>Device and usage data: the app or browser you use, login times and IP address, and push notification tokens.</li>
        <li>Referral and send to many activity, if you use those features.</li>
      </ul>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Why we use it</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-ink-muted">
        <li>To open and run your account and wallet, and to deliver the services you buy.</li>
        <li>To keep the platform secure, prevent fraud, and meet our legal and financial record-keeping duties.</li>
        <li>To send you receipts, security alerts and service messages, and, if you allow it, promotions.</li>
        <li>To fix problems and improve the app.</li>
      </ul>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Who we share it with</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        We share only what each service needs. This includes telecom and bill-payment providers that deliver your
        purchases, payment processors that handle wallet funding, SMS and email providers that send your codes and
        receipts, and Firebase, which delivers push notifications and app analytics. We do not sell your personal data.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">How long we keep it</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        We keep your data while your account is open. When you delete your account, we remove your personal details
        after a 30-day grace period. We keep transaction amounts, dates and references for financial record-keeping,
        without your personal details.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Your rights</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        You can ask us to see, correct or delete your personal data, or to object to how we use it. You can delete your
        account in the app under Profile, Account. To make any other request, email{" "}
        <a className="text-accent" href="mailto:support@sentinelcore.com">support@sentinelcore.com</a>. You may also
        complain to the Nigeria Data Protection Commission.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Delete your account</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        In the app, go to Profile, Account, Delete account, and confirm with your password. Your account stays active for
        30 days, and you can sign in during that time to cancel. After 30 days, your personal details are removed and
        your login is closed.
      </p>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-muted">
        Without the app, email{" "}
        <a className="text-accent" href="mailto:support@sentinelcore.com?subject=Delete%20my%20account">support@sentinelcore.com</a>{" "}
        from the email address on your account, with the subject &ldquo;Delete my account&rdquo;. We will confirm the request
        and delete the account within 30 days. Transaction amounts, dates and references are kept without your personal
        details, as described above.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Keeping your data safe</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        We encrypt sensitive fields at rest, send data over HTTPS, and log access to sensitive records. No system is
        perfectly secure, so keep your password and PIN private and tell us at once if you think your account is at risk.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Children</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        The platform is for people aged 18 and over. We do not knowingly collect data from children.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Changes</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        If we change this policy, we will update the date above and tell you in the app for significant changes.
      </p>
    </article>
  );
}
