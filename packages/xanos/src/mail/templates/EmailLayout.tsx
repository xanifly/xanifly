import type { CSSProperties, ReactNode } from "react";
import {
  Body,
  Column,
  Container,
  Font,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";

type EmailLayoutProps = {
  preview: string;
  children: ReactNode;
  footerNote?: string;
};

export const emailStyles = {
  heading: {
    margin: "0 0 8px",
    fontSize: "24px",
    fontWeight: 600,
    letterSpacing: "-0.03em",
    color: "#09090b",
    lineHeight: "32px",
  } satisfies CSSProperties,
  subtitle: {
    margin: "0 0 24px",
    fontSize: "14px",
    lineHeight: "22px",
    color: "#52525b",
  } satisfies CSSProperties,
  muted: {
    margin: 0,
    fontSize: "13px",
    lineHeight: "20px",
    color: "#71717a",
  } satisfies CSSProperties,
  panel: {
    backgroundColor: "#f8fafc",
    borderRadius: "8px",
    padding: "16px 20px",
    margin: "0 0 24px",
  } satisfies CSSProperties,
  label: {
    margin: 0,
    fontSize: "12px",
    lineHeight: "18px",
    color: "#71717a",
  } satisfies CSSProperties,
  value: {
    margin: 0,
    fontSize: "13px",
    fontWeight: 500,
    lineHeight: "18px",
    color: "#09090b",
    textAlign: "right",
  } satisfies CSSProperties,
  button: {
    display: "inline-block",
    backgroundColor: "#09090b",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: 500,
    textDecoration: "none",
    padding: "11px 22px",
    borderRadius: "6px",
    lineHeight: "18px",
  } satisfies CSSProperties,
  fallbackWrap: {
    margin: "18px 0 0",
    fontSize: "12px",
    lineHeight: "18px",
    color: "#a1a1aa",
    wordBreak: "break-all",
  } satisfies CSSProperties,
  fallbackLink: {
    color: "#2563eb",
    textDecoration: "none",
  } satisfies CSSProperties,
};

const bodyStyle: CSSProperties = {
  margin: 0,
  padding: "48px 16px",
  backgroundColor: "#fafafa",
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  color: "#09090b",
};

const cardStyle: CSSProperties = {
  maxWidth: "460px",
  margin: "0 auto",
  backgroundColor: "#ffffff",
  border: "1px solid #ececee",
  borderRadius: "10px",
  padding: "40px 36px 32px",
};

const brandRowStyle: CSSProperties = {
  marginBottom: "28px",
};

const brandTextStyle: CSSProperties = {
  margin: 0,
  fontSize: "16px",
  fontWeight: 600,
  letterSpacing: "-0.025em",
  color: "#09090b",
  lineHeight: "20px",
};

const dividerStyle: CSSProperties = {
  borderColor: "#f1f1f4",
  margin: "32px 0 18px",
};

const footerNoteStyle: CSSProperties = {
  margin: "0 0 6px",
  fontSize: "12px",
  lineHeight: "18px",
  color: "#71717a",
};

const footerMetaStyle: CSSProperties = {
  margin: 0,
  fontSize: "12px",
  lineHeight: "18px",
  color: "#a1a1aa",
};

const footerLinkStyle: CSSProperties = {
  color: "#71717a",
  textDecoration: "none",
};

export function EmailLayout({
  preview,
  children,
  footerNote,
}: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        <Font
          fontFamily="Inter"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiA.woff2",
            format: "woff2",
          }}
          fontWeight={400}
          fontStyle="normal"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={bodyStyle}>
        <Container style={cardStyle}>
          <Section style={brandRowStyle}>
            <Row>
              <Column style={{ width: "26px", verticalAlign: "middle" }}>
                <table
                  cellPadding="0"
                  cellSpacing="0"
                  role="presentation"
                  style={{ borderCollapse: "separate" }}
                >
                  <tbody>
                    <tr>
                      <td
                        style={{
                          width: "8px",
                          height: "8px",
                          backgroundColor: "#2563eb",
                          borderRadius: "2px",
                        }}
                      />
                      <td style={{ width: "2px" }} />
                      <td
                        style={{
                          width: "8px",
                          height: "8px",
                          backgroundColor: "#4f46e5",
                          borderRadius: "2px",
                        }}
                      />
                    </tr>
                    <tr>
                      <td colSpan={3} style={{ height: "2px" }} />
                    </tr>
                    <tr>
                      <td style={{ width: "8px", height: "8px" }} />
                      <td style={{ width: "2px" }} />
                      <td
                        style={{
                          width: "8px",
                          height: "8px",
                          backgroundColor: "#0ea5e9",
                          borderRadius: "2px",
                        }}
                      />
                    </tr>
                  </tbody>
                </table>
              </Column>
              <Column style={{ verticalAlign: "middle" }}>
                <Text style={brandTextStyle}>Xanifly</Text>
              </Column>
            </Row>
          </Section>

          {children}

          <Hr style={dividerStyle} />

          {footerNote && <Text style={footerNoteStyle}>{footerNote}</Text>}
          <Text style={footerMetaStyle}>
            <Link href="https://xanifly.com" style={footerLinkStyle}>
              xanifly.com
            </Link>{" "}
            &middot; Business OS
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
