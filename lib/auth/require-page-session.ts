import { redirect } from "next/navigation";
import { getCurrentSession } from "./session";

/** Use at the top of any page/layout Server Component that requires a signed-in user. */
export async function requirePageSession() {
  const session = await getCurrentSession();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session;
}
