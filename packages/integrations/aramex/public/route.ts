import { context } from "xanix";
import { Aramex } from "../events";

/** POST /api/webhooks/aramex?org=<orgId> */
export async function POST() {
  const ctx = context();
  const orgId = Number(ctx.query.get("org") ?? 0) || null;
  try {
    const body = (await ctx.body<Record<string, any>>()) ?? {};
    const val = body.Value ?? body;
    await Aramex.emit("status", {
      orgId,
      waybillNumber: val.WaybillNumber
        ? String(val.WaybillNumber)
        : body.waybillNumber
          ? String(body.waybillNumber)
          : null,
      status: String(val.UpdateDescription ?? body.status ?? ""),
      raw: body,
    });
    return Response.json({ ok: true, received: true });
  } catch (err) {
    console.error("[aramex-webhook]", err);
    return Response.json({ ok: false, error: "Invalid Aramex webhook payload." }, { status: 400 });
  }
}
