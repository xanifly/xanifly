import { Auth } from "@/auth/session";
import { AdminSettings } from "@/components/settings/AdminSettings";

export default function AdminSettingsPage() {
  const user = Auth.data();
  if (!user) return null;

  return <AdminSettings user={user} />;
}
