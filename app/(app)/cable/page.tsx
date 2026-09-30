import { redirect } from "next/navigation";

// Not offered: the only provider (Amigo) sells data only.
export default function DisabledServicePage() {
  redirect("/dashboard");
}
