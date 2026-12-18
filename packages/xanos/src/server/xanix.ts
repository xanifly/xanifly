import type { Express } from "express";
import { Auth } from "../auth/session";
import { serve as serveXanix, type ServeOptions } from "xanix/server";
import type { XanosServeOptions } from "./types";

export const defaultResolveApp: NonNullable<ServeOptions["resolveApp"]> = (
  ctx,
) => {
  if (ctx.pathname.startsWith("/api/webhooks/")) {
    return "public";
  }
  const user = Auth.data();
  if (!user) return "public";
  return user.type === "admin" ? "admin" : "user";
};

export const defaultOnNotFound: NonNullable<ServeOptions["onNotFound"]> = ({
  pathname,
  renderLayout,
}) => {
  if (!Auth.data() || pathname === "/signup") {
    return new Response(null, {
      status: 302,
      headers: { Location: "/" },
    });
  }
  return renderLayout();
};

export function mountXanixRouter(
  app: Express,
  options: Pick<XanosServeOptions, "resolveApp" | "onNotFound" | "notFound">,
  routeOverrides: {
    resolveApp?: ServeOptions["resolveApp"];
    onNotFound?: ServeOptions["onNotFound"];
    notFound?: ServeOptions["notFound"];
  },
) {
  const notFound = options.notFound ?? routeOverrides.notFound;
  const xanixServeOptions: ServeOptions = {
    resolveApp:
      options.resolveApp ?? routeOverrides.resolveApp ?? defaultResolveApp,
    onNotFound:
      options.onNotFound ?? routeOverrides.onNotFound ?? defaultOnNotFound,
    ...(notFound !== undefined ? { notFound } : {}),
  };

  app.use(serveXanix(xanixServeOptions));
}
