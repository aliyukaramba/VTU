import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using the SC Data platform, including accounts, the wallet, purchases, and account deletion.",
};

export default function TermsPage() {
  return (
    <article className="max-w-[640px] pb-10 pt-10">
      <h1 className="font-display text-[34px] font-semibold">Terms of use</h1>
      <p className="mt-2 text-[14px] text-ink-faint">Last updated 24 December 2026</p>

      <p className="mt-6 text-[16px] leading-relaxed text-ink-muted">
        These terms apply to the SC Data platform and mobile app, run by SentinelCore Technologies, No 15 Maigoro Plaza,
        Yandoka Road, Bauchi, Nigeria. By creating an account or using the service, you agree to them.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Your account</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        You must give accurate details and keep your password, transaction PIN and sign-in codes private. You are
        responsible for everything done through your account. Tell us at once if you think it has been used without
        your permission.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Your wallet</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        You fund your wallet and spend it on services. The wallet balance is a record of value held on the platform,
        not a bank deposit, and it earns no interest. Prices, including any margin, are shown before you pay.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Purchases</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        Purchases are delivered by third-party providers. If a purchase fails, or we are not able to confirm that it was
        delivered, the amount is refunded to your wallet once it is confirmed. Check the phone number or meter number
        before you pay: we cannot reverse a purchase delivered to the number you entered.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Acceptable use</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        Do not use the service for fraud, money laundering, or any unlawful activity. Do not resell access, automate
        requests without our permission, or try to interfere with the platform or other users.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Suspension and closure</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        We may suspend or close an account that breaks these terms, is used for fraud, or must be closed by law. We will
        tell you why, unless the law stops us.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Deleting your account</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        You can ask to delete your account in the app. Deletion takes effect after a 30-day grace period, during which
        you can sign in and cancel. After that, your personal details are removed. Any wallet balance that remains is
        forfeited when the account is deleted, and you are asked to confirm this before you request deletion.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Liability</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        We work hard to keep the service running, but it depends on third-party providers and networks that we do not
        control. To the extent the law allows, we are not liable for losses caused by outages or provider failures. Our
        liability to you is limited to the amount you paid for the service in question.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Governing law</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        These terms are governed by the laws of the Federal Republic of Nigeria.
      </p>

      <h2 className="font-display mt-8 text-[20px] font-semibold">Contact</h2>
      <p className="mt-2 text-[16px] leading-relaxed text-ink-muted">
        Questions about these terms: <a className="text-accent" href="mailto:support@sentinelcore.com">support@sentinelcore.com</a>.
      </p>
    </article>
  );
}
