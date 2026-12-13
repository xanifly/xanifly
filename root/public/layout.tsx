import { useEffect, useState, type ReactNode } from "react";
import { navigate, pathname } from "xanix";
import "@/styles/globals.css";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { XaniflyLogo } from "../include/brand/XaniflyLogo";

export default function PublicLayout({ children }: { children: ReactNode }) {
  const currentPath = pathname();
  const isSignup = currentPath.is("/signup");
  const [socialMsg, setSocialMsg] = useState<string | null>(null);

  useEffect(() => {
    setSocialMsg(null);
  }, [isSignup]);

  const handleSocialClick = (provider: "Google" | "Apple") => {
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
          <div className="rounded-md border bg-muted px-3 py-2 text-xs text-foreground">
            {socialMsg}
          </div>
        )}

        {children}

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-[11px] font-medium text-muted-foreground uppercase">
            OR
          </span>
          <Separator className="flex-1" />
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="default"
            className="w-full gap-2"
            onClick={() => handleSocialClick("Google")}
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24Z"
              />
            </svg>
            Continue with Google
          </Button>

          <Button
            type="button"
            variant="default"
            className="w-full gap-2"
            onClick={() => handleSocialClick("Apple")}
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path
                fill="currentColor"
                d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z"
              />
            </svg>
            Continue with Apple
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
