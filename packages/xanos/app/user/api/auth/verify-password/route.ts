import { context } from "xanix";
import { Auth } from "@/auth/session";
import { UserModel } from "xanos/db";

export async function POST() {
  const ctx = context();
  const sessionUser = Auth.data();
  if (!sessionUser?.id) {
    return Response.json(
      { ok: false, error: "You must be signed in to confirm." },
      { status: 401 },
    );
  }

  try {
    const raw = await ctx.body<{ password?: string }>();
    const password = String(raw?.password ?? "");
    if (!password) {
      return Response.json(
        { ok: false, error: "Password is required." },
        { status: 400 },
      );
    }

    const user = await UserModel.findOne({
      where: { id: Number(sessionUser.id) },
      select: { id: true, password: true },
    });

    if (!user) {
      return Response.json(
        { ok: false, error: "Account not found." },
        { status: 404 },
      );
    }
    if (!user.password) {
      return Response.json(
        {
          ok: false,
          error:
            "No password is set on your account yet. Set one in Account → Security first.",
        },
        { status: 400 },
      );
    }
    if (String(user.password) !== password) {
      return Response.json(
        { ok: false, error: "Incorrect password. Please try again." },
        { status: 403 },
      );
    }

    return Response.json({ ok: true, verified: true });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to verify password.",
      },
      { status: 500 },
    );
  }
}
