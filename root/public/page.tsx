import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Auth } from "@/auth/session";
import { sendOtpAction } from "../include/actions";

export default function SignInPage() {
  const [method, setMethod] = useState<"otp" | "password">("otp");
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMethod = (next: "otp" | "password") => {
    setError(null);
    setInfoMsg(null);
    setOtpStep("request");
    setCode("");
    setMethod(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (method === "password") {
        await Auth.login({ mode: "password", identifier, password });
        return;
      }

      if (otpStep === "request") {
        setInfoMsg(null);
        const res = await sendOtpAction({ identifier });
        setOtpStep("verify");
        setInfoMsg(
          `Verification code sent to your ${res.channel}.${res.devCode ? ` (Dev OTP: ${res.devCode})` : ""}`,
        );
        return;
      }

      await Auth.login({ mode: "otp", identifier, code });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const submitLabel =
    method === "otp" && otpStep === "request" ? "Send OTP" : "Login";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Sign in to your account
        </h1>
        <p className="text-xs text-muted-foreground">
          Welcome back! Please enter your details.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-md border bg-muted px-3 py-2 text-xs text-foreground">
          {infoMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {method === "otp" && otpStep === "verify" ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="otp-code">Verification code</Label>
              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-auto p-0 text-xs text-muted-foreground"
                  onClick={() => {
                    setOtpStep("request");
                    setCode("");
                    setError(null);
                    setInfoMsg(null);
                  }}
                >
                  Change
                </Button>
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-auto p-0 text-xs text-muted-foreground"
                  onClick={() => switchMethod("password")}
                >
                  Use password
                </Button>
              </div>
            </div>
            <Input
              id="otp-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              className="font-mono"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-identifier">Email or phone</Label>
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto p-0 text-xs text-muted-foreground"
                onClick={() =>
                  switchMethod(method === "otp" ? "password" : "otp")
                }
              >
                {method === "otp" ? "Use password" : "Use OTP"}
              </Button>
            </div>
            <Input
              id="login-identifier"
              type="text"
              placeholder="Email or phone"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>
        )}

        {method === "password" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        )}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </form>
    </div>
  );
}
