import type { ReactNode } from "react";
import "@/styles/globals.css";
import { Auth } from "@/auth/session";
import { AppShell } from "../include/shell/AppShell";

export default function AdminLayout({
  children,
  notFound,
}: {
  children: ReactNode;
  notFound?: boolean;
}) {
  const user = Auth.data();
  if (!user || user.type !== "admin") return null;

  return (
    <AppShell user={user} notFound={notFound}>
      {children}
    </AppShell>
  );
}
