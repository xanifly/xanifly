import { useEffect, useState, type ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { navigate, pathname } from "xanix";
import "@/styles/globals.css";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { XaniflyLogo } from "@/components/brand/XaniflyLogo";

export default function PublicLayout({ children }: { children: ReactNode }) {
  const currentPath = pathname();
  const isSignup = currentPath.is("/signup");
  const [socialMsg, setSocialMsg] = useState<string | null>(null);

  useEffect(() => {
    setSocialMsg(null);
  }, [isSignup]);

  const handleSocialClick = (provider: "Google" | "Facebook") => {
    setSocialMsg(
      `${provider} OAuth can be connected to Auth.login({ mode: "social", ... }) in your callback route.`,
    );
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-card px-4 py-10">
      <div className="flex w-full max-w-[360px] flex-col gap-6">
        <div className="flex justify-center">
          <XaniflyLogo size="sm" showText />
        </div>

        {socialMsg && (
          <Alert>
            <InfoIcon />
            <AlertDescription>{socialMsg}</AlertDescription>
          </Alert>
        )}

        {children}

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-[11px] font-medium text-muted-foreground uppercase">
            OR
          </span>
          <Separator className="flex-1" />
        </div>

        <div className="flex w-full flex-row items-center gap-2">
          <Button
            type="button"
            variant="default"
            className="flex-1 shrink gap-2"
            onClick={() => handleSocialClick("Google")}
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24Z"
              />
            </svg>
            Google
          </Button>

          <Button
            type="button"
            variant="default"
            className="flex-1 shrink gap-2"
            onClick={() => handleSocialClick("Facebook")}
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="currentColor"
                d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073Z"
              />
            </svg>
            Facebook
          </Button>
        </div>

        <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <span>
            {isSignup ? "Already have an account?" : "Don't have an account?"}
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-xs font-medium text-foreground"
            onClick={() => navigate(isSignup ? "/" : "/signup")}
          >
            {isSignup ? "Sign in" : "Sign up"}
          </Button>
        </div>
      </div>
    </div>
  );
}
