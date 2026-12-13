import type { ReactNode } from "react";
import "@/styles/globals.css";
import { Auth } from "@/auth/session";
import { AppShell } from "../include/shell/AppShell";

export default function UserLayout({
  children,
  notFound,
}: {
  children: ReactNode;
  notFound?: boolean;
}) {
  const user = Auth.data();
  if (!user || user.type !== "user") return null;

  return (
    <AppShell user={user} notFound={notFound}>
      {children}
    </AppShell>
  );
}
