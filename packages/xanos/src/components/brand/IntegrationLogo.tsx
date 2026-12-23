import { Layers } from "lucide-react";
import {
  AamarPayLogo,
  AramexLogo,
  BkashLogo,
  CodLogo,
  CourierBrandLogo,
  CustomWebhookLogo,
  DhlLogo,
  EasypostLogo,
  EcourierLogo,
  EmailChannelLogo,
  FacebookLogo,
  FedexLogo,
  InstagramLogo,
  LiveChatLogo,
  ManualCourierLogo,
  NagadLogo,
  PaddleLogo,
  PaperflyLogo,
  PathaoLogo,
  PaypalLogo,
  PbxLogo,
  RazorpayLogo,
  RedxLogo,
  ResendLogo,
  ShippoLogo,
  SmsGatewayLogo,
  SquareLogo,
  SslCommerzLogo,
  SteadfastLogo,
  StripeLogo,
  TelegramLogo,
  TikTokLogo,
  UpsLogo,
  WhatsAppLogo,
} from "@/components/brand/PlatformLogos";
import type {
  IntegrationConfig,
  IntegrationLogoComponent,
} from "@/types/integration";

const INTEGRATION_LOGO_MAP: Record<string, IntegrationLogoComponent> = {
  pbx: PbxLogo,
  whatsapp: WhatsAppLogo,
  facebook: FacebookLogo,
  instagram: InstagramLogo,
  tiktok: TikTokLogo,
  telegram: TelegramLogo,
  sms_gateway: SmsGatewayLogo,
  live_chat: LiveChatLogo,
  email: EmailChannelLogo,
  resend: ResendLogo,
  custom_webhook: CustomWebhookLogo,
  bkash: BkashLogo,
  nagad: NagadLogo,
  sslcommerz: SslCommerzLogo,
  aamarpay: AamarPayLogo,
  cod: CodLogo,
  stripe: StripeLogo,
  paypal: PaypalLogo,
  paddle: PaddleLogo,
  razorpay: RazorpayLogo,
  square: SquareLogo,
  steadfast: SteadfastLogo,
  pathao: PathaoLogo,
  redx: RedxLogo,
  ecourier: EcourierLogo,
  paperfly: PaperflyLogo,
  manual_courier: ManualCourierLogo,
  dhl: DhlLogo,
  fedex: FedexLogo,
  ups: UpsLogo,
  aramex: AramexLogo,
  shippo: ShippoLogo,
  easypost: EasypostLogo,
};

export function IntegrationLogo({
  integration,
  className = "size-10 shrink-0",
}: {
  integration: Pick<IntegrationConfig, "id" | "icon"> &
    Partial<Pick<IntegrationConfig, "name" | "color">>;
  className?: string;
}) {
  if (typeof integration.icon === "function") {
    const CustomIcon = integration.icon;
    return <CustomIcon className={className} />;
  }

  const key =
    typeof integration.icon === "string" ? integration.icon : integration.id;
  const BrandLogo =
    INTEGRATION_LOGO_MAP[key] ?? INTEGRATION_LOGO_MAP[integration.id];
  if (BrandLogo) {
    return <BrandLogo className={className} />;
  }

  if (integration.color) {
    const label = integration.name
      ? integration.name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("")
      : undefined;
    return (
      <CourierBrandLogo
        color={integration.color}
        label={label}
        className={className}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-xl border bg-muted text-muted-foreground ${className}`}
    >
      <Layers className="size-5" />
    </div>
  );
}
