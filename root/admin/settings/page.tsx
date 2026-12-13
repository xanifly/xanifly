import { Auth } from "@/auth/session";
import { AdminSettings } from "../../include/settings/AdminSettings";

export default function AdminSettingsPage() {
  const user = Auth.data();
  if (!user) return null;

  return <AdminSettings user={user} />;
}
