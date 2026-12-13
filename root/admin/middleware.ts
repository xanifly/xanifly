import { context, redirect } from "xanix";
import { Auth } from "@/auth/session";

export default async function middleware() {
  const user = Auth.data();
  if (!user) {
    return redirect("/");
  }
  if (user.type !== "admin") {
    return context().error("Admin access required", { status: 403 });
  }
}
