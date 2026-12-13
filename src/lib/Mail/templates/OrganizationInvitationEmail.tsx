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

export type OrganizationInvitationEmailProps = {
  organizationName: string;
  branchName?: string | null;
  inviterName?: string | null;
  acceptUrl: string;
};

const dividerRowStyle: CSSProperties = {
  borderTop: "1px solid #ececee",
  paddingTop: "10px",
  marginTop: "10px",
};

export function OrganizationInvitationEmail({
  organizationName,
  branchName,
  inviterName,
  acceptUrl,
}: OrganizationInvitationEmailProps) {
  const inviter = inviterName?.trim() || "A team administrator";

  return (
    <EmailLayout
      preview={`You're invited to join ${organizationName} on Xanifly`}
      footerNote="If you weren't expecting this invitation, you can ignore this email."
    >
      <Heading as="h1" style={emailStyles.heading}>
        Join {organizationName}
      </Heading>
      <Text style={emailStyles.subtitle}>
        <strong>{inviter}</strong> invited you to collaborate inside{" "}
        <strong>{organizationName}</strong> on Xanifly.
      </Text>

      <Section style={emailStyles.panel}>
        <Row>
          <Column>
            <Text style={emailStyles.label}>Organization</Text>
          </Column>
          <Column>
            <Text style={emailStyles.value}>{organizationName}</Text>
          </Column>
        </Row>
        {branchName && (
          <Row style={dividerRowStyle}>
            <Column style={{ paddingTop: "10px" }}>
              <Text style={emailStyles.label}>Branch</Text>
            </Column>
            <Column style={{ paddingTop: "10px" }}>
              <Text style={emailStyles.value}>{branchName}</Text>
            </Column>
          </Row>
        )}
        <Row style={dividerRowStyle}>
          <Column style={{ paddingTop: "10px" }}>
            <Text style={emailStyles.label}>Invited by</Text>
          </Column>
          <Column style={{ paddingTop: "10px" }}>
            <Text style={emailStyles.value}>{inviter}</Text>
          </Column>
        </Row>
      </Section>

      <Section>
        <Button href={acceptUrl} style={emailStyles.button}>
          Accept invitation
        </Button>
      </Section>

      <Text style={emailStyles.fallbackWrap}>
        <Link href={acceptUrl} style={emailStyles.fallbackLink}>
          {acceptUrl}
        </Link>
      </Text>
    </EmailLayout>
  );
}
