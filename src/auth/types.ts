export type AuthUser = {
  id: number;
  name: string | null;
  email: string;
  phone: string | null;
  avatar: string | null;
  type: "admin" | "user";
  permissions: string[];
  status: "active" | "suspended" | "pending";
};

export type LoginCredentials =
  | {
      mode: "password";
      identifier: string;
      password: string;
    }
  | {
      mode: "otp";
      identifier: string;
      code: string;
    }
  | {
      mode: "social";
      provider: "google" | "apple";
      providerAccountId: string;
      email?: string;
      name?: string;
      avatar?: string;
    };
