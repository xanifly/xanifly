import type { CSSProperties } from "react";
import {
  Button,
  Column,
  Heading,
  Link,
  Row,
  Section,
  Text,
} from "@react-email/components";
import { EmailLayout, emailStyles } from "./EmailLayout";

export type WelcomeEmailProps = {
  name: string;
  email: string;
  dashboardUrl?: string;
  starterCredit?: string;
};

const dividerRowStyle: CSSProperties = {
  borderTop: "1px solid #ececee",
  paddingTop: "10px",
  marginTop: "10px",
};

export function WelcomeEmail({
  name,
  email,
  dashboardUrl = "https://xanifly.com",
  starterCredit = "USD 2.00",
}: WelcomeEmailProps) {
  return (
    <EmailLayout
      preview={`Welcome to Xanifly, ${name}. Your account is ready.`}
      footerNote={`Registered with ${email}.`}
    >
      <Heading as="h1" style={emailStyles.heading}>
        Welcome, {name}
      </Heading>
      <Text style={emailStyles.subtitle}>
        Your Xanifly account is verified. Set up your organization, add
        branches, and turn on the apps your team needs.
      </Text>

      <Section style={emailStyles.panel}>
        <Row>
          <Column>
            <Text style={emailStyles.label}>Account</Text>
          </Column>
          <Column>
            <Text style={emailStyles.value}>{email}</Text>
          </Column>
        </Row>
        <Row style={dividerRowStyle}>
          <Column style={{ paddingTop: "10px" }}>
            <Text style={emailStyles.label}>Starter credit</Text>
          </Column>
          <Column style={{ paddingTop: "10px" }}>
            <Text style={emailStyles.value}>{starterCredit}</Text>
          </Column>
        </Row>
      </Section>

      <Section>
        <Button href={dashboardUrl} style={emailStyles.button}>
          Open workspace
        </Button>
      </Section>

      <Text style={emailStyles.fallbackWrap}>
        <Link href={dashboardUrl} style={emailStyles.fallbackLink}>
          {dashboardUrl}
        </Link>
      </Text>
    </EmailLayout>
  );
}
