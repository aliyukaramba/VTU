import { redirect } from "next/navigation";
import { getCurrentSession } from "./session";

/**
 * Use at the top of any page/layout Server Component that requires a signed-in user.
 * `loginPath` lets a section (e.g. /admin) send people to its own sign-in page.
 */
export async function requirePageSession(loginPath: string = "/login") {
  const session = await getCurrentSession();
  if (!session?.user?.id) {
    redirect(loginPath);
  }
  return session;
}
