import { server } from "xanix";
import { Mail } from "@/lib/Mail";
import db, {
  AuthTokenModel,
  UserModel,
  UserProfileModel,
  WalletModel,
} from "../../xansql/main";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function hashToken(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomOtpCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function randomHexToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function issueAuthToken(params: {
  user?: number | null;
  identifier: string;
  channel: "email" | "phone";
  type:
    | "login_otp"
    | "register_otp"
    | "email_verification"
    | "phone_verification"
    | "password_reset";
  secret: string;
  ttlMs: number;
}) {
  const tokenHash = await hashToken(`${params.identifier}:${params.secret}`);
  await AuthTokenModel.create({
    data: {
      user: params.user ?? null,
      identifier: params.identifier,
      channel: params.channel,
      type: params.type,
      tokenHash,
      expiresAt: new Date(Date.now() + params.ttlMs),
    },
  });
}

async function consumeAuthToken(params: {
  identifier: string;
  type:
    | "login_otp"
    | "register_otp"
    | "email_verification"
    | "phone_verification"
    | "password_reset";
  secret: string;
}) {
  const tokenHash = await hashToken(`${params.identifier}:${params.secret}`);
  const row = await AuthTokenModel.findOne({
    where: {
      identifier: params.identifier,
      type: params.type,
      tokenHash,
      usedAt: null,
    },
    order: { id: "desc" },
  });

  if (!row || new Date(row.expiresAt) < new Date()) {
    return null;
  }

  await AuthTokenModel.update({
    where: { id: row.id },
    data: { usedAt: new Date() },
  });

  return row;
}

export const sendOtpAction = server(
  async (rawArgs?: { identifier?: string }) => {
    const normalized = (rawArgs?.identifier ?? "").trim().toLowerCase();
    if (!normalized) {
      throw new Error("Please enter an email address or phone number");
    }

    const channel = normalized.includes("@") ? "email" : "phone";
    const existingUser = await UserModel.findOne({
      where: channel === "email" ? { email: normalized } : { phone: normalized },
    });

    if (!existingUser) {
      throw new Error("No account found. Please sign up first.");
    }

    const code = randomOtpCode();
    await issueAuthToken({
      user: existingUser.id,
      identifier: normalized,
      channel,
      type: "login_otp",
      secret: code,
      ttlMs: 10 * 60 * 1000,
    });

    let delivered = false;
    if (channel === "email") {
      const res = await Mail.sendOtp({
        to: normalized,
        code,
        purpose: "login",
      });
      delivered = res.delivered;
    }

    if (IS_DEV && !delivered) {
      console.log(`[Xanifly OTP] ${normalized} -> ${code}`);
    }

    return {
      sent: true,
      channel,
      devCode: IS_DEV && !delivered ? code : undefined,
    };
  },
);

export const sendSignupOtpAction = server(
  async (rawArgs?: { email?: string }) => {
    const cleanEmail = (rawArgs?.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      throw new Error("Please enter a valid email address");
    }

    const existing = await UserModel.findOne({ where: { email: cleanEmail } });
    if (existing) {
      throw new Error("An account with this email already exists");
    }

    const code = randomOtpCode();
    await issueAuthToken({
      identifier: cleanEmail,
      channel: "email",
      type: "register_otp",
      secret: code,
      ttlMs: 10 * 60 * 1000,
    });

    const mailRes = await Mail.sendOtp({
      to: cleanEmail,
      code,
      purpose: "signup",
    });

    if (IS_DEV && !mailRes.delivered) {
      console.log(`[Xanifly Signup OTP] ${cleanEmail} -> ${code}`);
    }

    return {
      sent: true,
      devCode: IS_DEV && !mailRes.delivered ? code : undefined,
    };
  },
);

export const verifySignupOtpAction = server(
  async (rawArgs?: { email?: string; code?: string }) => {
    const cleanEmail = (rawArgs?.email ?? "").trim().toLowerCase();
    const cleanCode = (rawArgs?.code ?? "").trim();

    if (!EMAIL_RE.test(cleanEmail)) {
      throw new Error("Please enter a valid email address");
    }
    if (!cleanCode) {
      throw new Error("Please enter the verification code");
    }

    const row = await consumeAuthToken({
      identifier: cleanEmail,
      type: "register_otp",
      secret: cleanCode,
    });
    if (!row) {
      throw new Error("Invalid or expired verification code");
    }

    const signupToken = randomHexToken();
    await issueAuthToken({
      identifier: cleanEmail,
      channel: "email",
      type: "email_verification",
      secret: signupToken,
      ttlMs: 15 * 60 * 1000,
    });

    return { verified: true, signupToken };
  },
);

export const completeSignupAction = server(
  async (rawArgs?: {
    email?: string;
    signupToken?: string;
    name?: string;
    phone?: string;
    designation?: string;
    password?: string;
  }) => {
    const cleanEmail = (rawArgs?.email ?? "").trim().toLowerCase();
    const signupToken = (rawArgs?.signupToken ?? "").trim();
    const cleanName = (rawArgs?.name ?? "").trim();
    const cleanPhone = (rawArgs?.phone ?? "").trim() || null;
    const cleanDesignation = (rawArgs?.designation ?? "").trim() || null;
    const cleanPassword = (rawArgs?.password ?? "").trim() || null;

    if (!EMAIL_RE.test(cleanEmail)) {
      throw new Error("Please enter a valid email address");
    }
    if (!signupToken) {
      throw new Error("Please verify your email first");
    }
    if (!cleanName) {
      throw new Error("Full name is required");
    }
    if (cleanPassword && cleanPassword.length < 8) {
      throw new Error("Password must be at least 8 characters");
    }

    const existingEmail = await UserModel.findOne({
      where: { email: cleanEmail },
    });
    if (existingEmail) {
      throw new Error("An account with this email already exists");
    }

    if (cleanPhone) {
      const existingPhone = await UserModel.findOne({
        where: { phone: cleanPhone },
      });
      if (existingPhone) {
        throw new Error("An account with this phone number already exists");
      }
    }

    const verifiedRow = await consumeAuthToken({
      identifier: cleanEmail,
      type: "email_verification",
      secret: signupToken,
    });
    if (!verifiedRow) {
      throw new Error("Verification session expired. Please verify your email again.");
    }

    const createdUser = await db.transaction(async () => {
      const [user] = await UserModel.create({
        data: {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          password: cleanPassword,
          type: "user",
          status: "active",
          emailVerifiedAt: new Date(),
        },
      });

      const [firstName, ...rest] = cleanName.split(/\s+/);
      await UserProfileModel.create({
        data: {
          user: user!.id,
          firstName: firstName ?? cleanName,
          lastName: rest.join(" ") || null,
          designation: cleanDesignation,
        },
      });

      await WalletModel.create({
        data: {
          user: user!.id,
          balance: 2,
          currency: "USD",
          status: "active",
        },
      });

      return user!;
    });

    const loginCode = randomOtpCode();
    await issueAuthToken({
      user: createdUser.id,
      identifier: cleanEmail,
      channel: "email",
      type: "login_otp",
      secret: loginCode,
      ttlMs: 5 * 60 * 1000,
    });

    return { id: createdUser.id, loginCode };
  },
);
