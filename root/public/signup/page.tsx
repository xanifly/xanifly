import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Auth } from "@/auth/session";
import {
  completeSignupAction,
  sendSignupOtpAction,
  verifySignupOtpAction,
} from "../../include/actions";

type SignupStep = "email" | "otp" | "details";

export default function SignUpPage() {
  const [step, setStep] = useState<SignupStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [signupToken, setSignupToken] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (step === "email") {
        setInfoMsg(null);
        const res = await sendSignupOtpAction({ email });
        setStep("otp");
        setInfoMsg(
          `Verification code sent to ${email.trim().toLowerCase()}.${res.devCode ? ` (Dev OTP: ${res.devCode})` : ""}`,
        );
        return;
      }

      if (step === "otp") {
        const res = await verifySignupOtpAction({ email, code });
        setSignupToken(res.signupToken);
        setInfoMsg(null);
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

  const subheading =
    step === "email"
      ? "Enter your email address to receive a verification code."
      : step === "otp"
        ? `Enter the 6-digit code sent to ${email.trim().toLowerCase()}.`
        : "Add your details to finish setting up your account.";

  const submitLabel =
    step === "email"
      ? "Send OTP"
      : step === "otp"
        ? "Verify OTP"
        : "Create account";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {heading}
        </h1>
        <p className="text-xs text-muted-foreground">{subheading}</p>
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
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="signup-otp">Verification code</Label>
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto p-0 text-xs text-muted-foreground"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setError(null);
                  setInfoMsg(null);
                }}
              >
                Change
              </Button>
            </div>
            <Input
              id="signup-otp"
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
                placeholder="+8801..."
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

        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </form>
    </div>
  );
}
