import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  // If the user is not logged in
  if (!session) {
    redirect("/login?next=/admin");
  }

  // If the user is logged in but is not an admin
  if (session.role !== "admin") {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
