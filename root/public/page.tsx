import { useEffect, useState } from "react";
import { AlertCircleIcon, InfoIcon, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Auth } from "@/auth/session";
import { sendOtpAction } from "@/auth/actions";

export default function SignInPage() {
  const [method, setMethod] = useState<"otp" | "password">("otp");
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const switchMethod = (next: "otp" | "password") => {
    setError(null);
    setInfoMsg(null);
    setOtpStep("request");
    setCode("");
    setResendIn(0);
    setMethod(next);
  };

  const handleResend = async () => {
    if (resendIn > 0 || resending) return;
    setError(null);
    setInfoMsg(null);
    setResending(true);
    try {
      const res = await sendOtpAction({ identifier });
      if (!res || !res.ok) {
        setError(res?.error ?? "Request failed. Please reload and try again.");
        return;
      }
      setCode("");
      setResendIn(30);
      setInfoMsg(
        res.devCode ? `Dev OTP: ${res.devCode}` : "A new code has been sent.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend OTP");
    } finally {
      setResending(false);
    }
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
        if (!res || !res.ok) {
          setError(
            res?.error ?? "Request failed. Please reload and try again.",
          );
          return;
        }
        setOtpStep("verify");
        setResendIn(30);
        if (res.devCode) {
          setInfoMsg(`Dev OTP: ${res.devCode}`);
        }
        return;
      }

      if (code.length < 6) {
        setError("Please enter the 6-digit verification code");
        return;
      }

      await Auth.login({ mode: "otp", identifier, code });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      setError(
        msg === "Failed to login: Unauthorized"
          ? method === "otp"
            ? "Invalid or expired verification code"
            : "Invalid credentials"
          : msg,
      );
    } finally {
      setLoading(false);
    }
  };

  const isVerifyStep = method === "otp" && otpStep === "verify";
  const submitLabel =
    method === "otp" && otpStep === "request" ? "Send OTP" : "Login";

  return (
    <div className="flex flex-col gap-5">
      <div className="mb-2 flex flex-col gap-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {isVerifyStep ? "Enter verification code" : "Sign in to your account"}
        </h1>
        {isVerifyStep ? (
          <p className="text-sm text-muted-foreground">
            We sent a 6-digit code to{" "}
            <span className="font-medium text-foreground">
              {identifier.trim()}
            </span>{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => {
                setOtpStep("request");
                setCode("");
                setError(null);
                setInfoMsg(null);
              }}
              className="h-auto p-0 text-sm font-medium text-foreground underline underline-offset-4"
            >
              Change
            </Button>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Welcome back! Please enter your details.
          </p>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {infoMsg && (
        <Alert>
          <InfoIcon />
          <AlertDescription>{infoMsg}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {isVerifyStep ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-otp">Verification code</Label>
              <Button
                type="button"
                variant="link"
                size="xs"
                disabled={resendIn > 0 || resending}
                className="h-auto p-0 text-xs text-muted-foreground"
                onClick={handleResend}
              >
                {resending
                  ? "Sending..."
                  : resendIn > 0
                    ? `Resend (${resendIn}s)`
                    : "Resend"}
              </Button>
            </div>
            <Input
              id="login-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              className="text-center font-mono tracking-[0.3em]"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError(null);
              }}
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

        <Button
          type="submit"
          className="w-full"
          disabled={loading || (isVerifyStep && code.length < 6)}
        >
          {loading && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </form>
    </div>
  );
}
