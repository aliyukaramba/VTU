import type { Metadata } from "next";
import { GlassCard } from "@/components/ui/GlassCard";

export const metadata: Metadata = {
  title: "Services",
  description: "Mobile data, airtime, electricity, cable TV and bulk send to many.",
};

const SERVICES = [
  { name: "Mobile data", body: "MTN, Glo, Airtel and 9mobile plans, priced live." },
  { name: "Airtime", body: "Top up any Nigerian number in seconds." },
  { name: "Electricity", body: "Prepaid and postpaid meter payments across distribution companies." },
  { name: "Cable TV", body: "DStv, GOtv and Startimes subscriptions." },
  { name: "Send to many", body: "Send airtime or data to a whole list of recipients in one transaction." },
  { name: "Developer API", body: "Resell any of the above from your own product with an API key." },
];

export default function ServicesPage() {
  return (
    <div className="pt-10">
      <h1 className="font-display text-[34px] font-semibold">Services</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {SERVICES.map((s) => (
          <GlassCard key={s.name}>
            <h2 className="font-display text-[18px] font-semibold">{s.name}</h2>
            <p className="mt-1 text-[14px] text-ink-muted">{s.body}</p>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
