import type { CSSProperties } from "react";
import { Heading, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles } from "./EmailLayout";

export type OtpEmailProps = {
  code: string;
  purpose: "login" | "signup";
  expiresInMinutes?: number;
};

const codeSurfaceStyle: CSSProperties = {
  backgroundColor: "#f8fafc",
  borderRadius: "8px",
  padding: "20px 24px",
  textAlign: "center",
  margin: "0 0 24px",
};

const codeDigitsStyle: CSSProperties = {
  margin: 0,
  fontFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  fontSize: "32px",
  fontWeight: 600,
  letterSpacing: "0.34em",
  color: "#09090b",
  lineHeight: "36px",
  paddingLeft: "0.34em",
};

export function OtpEmail({
  code,
  purpose,
  expiresInMinutes = 10,
}: OtpEmailProps) {
  const isSignup = purpose === "signup";
  const headline = isSignup ? "Confirm your email" : "Your sign-in code";
  const intro = isSignup
    ? `Enter this code to verify your email and set up your Xanifly account. It expires in ${expiresInMinutes} minutes.`
    : `Enter this code to sign in to your Xanifly workspace. It expires in ${expiresInMinutes} minutes.`;

  return (
    <EmailLayout preview={`${code} is your Xanifly verification code`}>
      <Heading as="h1" style={emailStyles.heading}>
        {headline}
      </Heading>
      <Text style={emailStyles.subtitle}>{intro}</Text>

      <Section style={codeSurfaceStyle}>
        <Text style={codeDigitsStyle}>{code}</Text>
      </Section>

      <Text style={emailStyles.muted}>
        If you didn&apos;t request this code, you can ignore this email. No one
        can complete this action without it.
      </Text>
    </EmailLayout>
  );
}
