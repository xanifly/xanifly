import { useEffect } from "react";
import { Auth } from "../auth";
import { useUserBranchWorkspace } from "../hooks";
import { Socket } from "./client";

/**
 * Mount once inside root user / admin layouts.
 * Automatically connects the generic WebSocket client and keeps the active
 * user, orgId, and admin scope synchronized without apps passing orgId manually.
 */
export function SocketHost({
  path = "/ws",
  scopeOverride,
}: {
  path?: string;
  scopeOverride?: "org" | "admin";
}) {
  const user = Auth.data();
  const branchWorkspace = useUserBranchWorkspace();

  const userId = user?.id ? Number(user.id) : null;
  const isAdmin =
    scopeOverride === "admin" ? true : Boolean(user?.type === "admin");
  const orgId =
    scopeOverride === "admin" ? null : (branchWorkspace?.org.id ?? null);

  useEffect(() => {
    Socket.setContext({
      userId,
      orgId,
      isAdmin,
      path,
    });
  }, [userId, orgId, isAdmin, path]);

  useEffect(() => {
    return () => {
      Socket.disconnect();
    };
  }, []);

  return null;
}
