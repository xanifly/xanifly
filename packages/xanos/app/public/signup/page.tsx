import { useEffect, useState } from "react";
import { AlertCircleIcon, InfoIcon, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Auth } from "@/auth/session";
import {
  completeSignupAction,
  sendSignupOtpAction,
  verifySignupOtpAction,
} from "@/auth/actions";

type SignupStep = "email" | "otp" | "details";

export default function SignUpPage() {
  const [step, setStep] = useState<SignupStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [resending, setResending] = useState(false);
  const [signupToken, setSignupToken] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const handleResend = async () => {
    if (resendIn > 0 || resending) return;
    setError(null);
    setInfoMsg(null);
    setResending(true);
    try {
      const res = await sendSignupOtpAction({ email });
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
      if (step === "email") {
        setInfoMsg(null);
        const res = await sendSignupOtpAction({ email });
        if (!res || !res.ok) {
          setError(
            res?.error ?? "Request failed. Please reload and try again.",
          );
          return;
        }
        setStep("otp");
        setResendIn(30);
        if (res.devCode) {
          setInfoMsg(`Dev OTP: ${res.devCode}`);
        }
        return;
      }

      if (step === "otp") {
        if (code.length < 6) {
          setError("Please enter the 6-digit verification code");
          return;
        }
        const res = await verifySignupOtpAction({ email, code });
        if (!res || !res.ok) {
          setError(
            res?.error ?? "Request failed. Please reload and try again.",
          );
          return;
        }
        setSignupToken(res.signupToken);
        setInfoMsg(null);
        setResendIn(0);
        setStep("details");
        return;
      }

      const res = await completeSignupAction({
        email,
        signupToken,
        name,
        phone,
        designation,
        password,
      });
      if (!res || !res.ok) {
        setError(res?.error ?? "Request failed. Please reload and try again.");
        return;
      }
      await Auth.login({
        mode: "otp",
        identifier: email.trim().toLowerCase(),
        code: res.loginCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const heading =
    step === "email"
      ? "Create your account"
      : step === "otp"
        ? "Verify your email"
        : "Complete your profile";

  const submitLabel =
    step === "email"
      ? "Send OTP"
      : step === "otp"
        ? "Verify OTP"
        : "Create account";

  return (
    <div className="flex flex-col gap-5">
      <div className="mb-2 flex flex-col gap-1.5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {heading}
        </h1>
        {step === "otp" ? (
          <p className="text-sm text-muted-foreground">
            We sent a 6-digit code to{" "}
            <span className="font-medium text-foreground">
              {email.trim().toLowerCase()}
            </span>{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => {
                setStep("email");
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
            {step === "email"
              ? "Enter your email address to receive a verification code."
              : "Add your details to finish setting up your account."}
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
        {step === "email" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        )}

        {step === "otp" && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="signup-otp">Verification code</Label>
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
              id="signup-otp"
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
        )}

        {step === "details" && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signup-name">Full name</Label>
              <Input
                id="signup-name"
                type="text"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signup-phone">Phone</Label>
              <Input
                id="signup-phone"
                type="tel"
                placeholder="+1 555 019 2834"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signup-designation">Designation (optional)</Label>
              <Input
                id="signup-designation"
                type="text"
                placeholder="Founder, Manager, etc."
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="signup-password">Password (optional)</Label>
              <Input
                id="signup-password"
                type="password"
                placeholder="Min 8 characters"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={loading || (step === "otp" && code.length < 6)}
        >
          {loading && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </form>
    </div>
  );
}
