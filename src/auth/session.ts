import { session } from "xanix";
import {
  AuthTokenModel,
  SocialAccountModel,
  UserModel,
  UserSessionModel,
  WalletModel,
} from "../../xansql/main";
import type { AuthUser, LoginCredentials } from "./types";

export type { AuthUser, LoginCredentials };

async function hashOtp(identifier: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`${identifier}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const Auth = session<AuthUser>("xanix_auth", {
  secret: IS_SSR ? (process.env.SESSION_SECRET ?? "") : "",
  expires: 60 * 60 * 24 * 30,

  validate: async (info: LoginCredentials) => {
    if (info.mode === "password") {
      const identifier = info.identifier.trim();
      const user = await UserModel.findOne({
        where: {
          ...(identifier.includes("@")
            ? { email: identifier.toLowerCase() }
            : { phone: identifier }),
          password: info.password,
        },
      });
      if (!user) throw new Error("Invalid credentials");
      if (user.status === "suspended") throw new Error("Account is suspended");

      await UserModel.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
      return user.id;
    }

    if (info.mode === "otp") {
      const identifier = info.identifier.trim().toLowerCase();
      const tokenHash = await hashOtp(identifier, info.code.trim());
      const tokenRow = await AuthTokenModel.findOne({
        where: { identifier, tokenHash, usedAt: null },
        order: { id: "desc" },
      });

      if (!tokenRow || new Date(tokenRow.expiresAt) < new Date()) {
        throw new Error("Invalid or expired verification code");
      }

      await AuthTokenModel.update({
        where: { id: tokenRow.id },
        data: { usedAt: new Date() },
      });

      const isEmail = identifier.includes("@");
      if (tokenRow.user) {
        await UserModel.update({
          where: { id: tokenRow.user },
          data: {
            lastLoginAt: new Date(),
            ...(isEmail
              ? { emailVerifiedAt: new Date() }
              : { phoneVerifiedAt: new Date() }),
          },
        });
        return tokenRow.user;
      }

      const existing = await UserModel.findOne({
        where: isEmail ? { email: identifier } : { phone: identifier },
      });
      if (!existing) {
        throw new Error("No account found. Please sign up first.");
      }

      await UserModel.update({
        where: { id: existing.id },
        data: {
          lastLoginAt: new Date(),
          ...(isEmail
            ? { emailVerifiedAt: new Date() }
            : { phoneVerifiedAt: new Date() }),
        },
      });
      return existing.id;
    }

    if (info.mode === "social") {
      const account = await SocialAccountModel.findOne({
        where: {
          provider: info.provider,
          providerAccountId: info.providerAccountId,
        },
      });
      if (account) {
        await UserModel.update({
          where: { id: account.user },
          data: { lastLoginAt: new Date() },
        });
        return account.user;
      }

      const email = info.email?.trim().toLowerCase();
      if (!email) {
        throw new Error("Email is required for social sign-in");
      }
      let user = await UserModel.findOne({ where: { email } });

      if (!user) {
        const [created] = await UserModel.create({
          data: {
            name: info.name ?? null,
            email,
            type: "user",
            status: "active",
            emailVerifiedAt: new Date(),
            lastLoginAt: new Date(),
          },
        });
        user = created!;
        await WalletModel.create({
          data: { user: user.id, balance: 2, status: "active" },
        });
      }

      await SocialAccountModel.create({
        data: {
          user: user.id,
          provider: info.provider,
          providerAccountId: info.providerAccountId,
          email,
          name: info.name ?? null,
          avatar: info.avatar ?? null,
        },
      });
      return user.id;
    }

    throw new Error("Unsupported login method");
  },

  getUser: async (id) => {
    const user = await UserModel.findById(id, { cache: true });
    if (!user) throw new Error("User not found");

    return {
      id: user.id,
      name: user.name ?? null,
      email: user.email ?? null,
      phone: user.phone ?? null,
      avatar: user.avatar ?? null,
      type: user.type,
      permissions: user.permissions ?? [],
      status: user.status,
    };
  },

  onLogin: async ({ user_id }) => {
    await UserSessionModel.create({
      data: {
        user: user_id,
        token: generateSessionToken(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  },

  onLogout: async ({ user_id }) => {
    const resolvedId =
      typeof user_id === "object" && user_id !== null
        ? (user_id as { id?: number }).id
        : user_id;
    if (typeof resolvedId !== "number") return;

    await UserSessionModel.update({
      where: { user: resolvedId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
});
