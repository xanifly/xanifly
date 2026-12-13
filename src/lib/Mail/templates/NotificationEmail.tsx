import { Button, Heading, Link, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles } from "./EmailLayout";

export type NotificationEmailProps = {
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
};

export function NotificationEmail({
  title,
  message,
  actionUrl,
  actionLabel = "View details",
}: NotificationEmailProps) {
  return (
    <EmailLayout preview={title}>
      <Heading as="h1" style={emailStyles.heading}>
        {title}
      </Heading>
      <Text style={emailStyles.subtitle}>{message}</Text>
      {actionUrl && (
        <>
          <Section>
            <Button href={actionUrl} style={emailStyles.button}>
              {actionLabel}
            </Button>
          </Section>
          <Text style={emailStyles.fallbackWrap}>
            <Link href={actionUrl} style={emailStyles.fallbackLink}>
              {actionUrl}
            </Link>
          </Text>
        </>
      )}
    </EmailLayout>
  );
}
