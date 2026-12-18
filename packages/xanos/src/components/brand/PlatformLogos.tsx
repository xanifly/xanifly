import type { SVGProps } from "react";
import {
  Banknote,
  Globe,
  Mail,
  MessageSquareText,
  PhoneCall,
  Truck,
  Webhook,
} from "lucide-react";

type LogoProps = {
  className?: string;
};

function SvgIcon({
  children,
  viewBox = "0 0 40 40",
  className = "size-10 shrink-0",
  ...rest
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function WhatsAppLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="20" cy="20" r="18" fill="#25D366" />
      <path
        d="M20 9.5C14.2 9.5 9.5 14.08 9.5 19.73C9.5 21.84 10.16 23.85 11.33 25.54L10.13 29.85L14.62 28.68C16.23 29.66 18.08 30.18 20 30.18C25.8 30.18 30.5 25.6 30.5 19.95C30.5 14.3 25.8 9.5 20 9.5ZM25.92 24.33C25.67 25.03 24.47 25.67 23.88 25.75C23.36 25.82 22.7 25.86 21.97 25.63C21.52 25.49 20.95 25.3 20.22 24.99C17.13 23.66 15.12 20.53 14.96 20.32C14.81 20.11 13.7 18.65 13.7 17.13C13.7 15.61 14.49 14.87 14.77 14.56C15.05 14.25 15.39 14.17 15.6 14.17C15.81 14.17 16.02 14.18 16.2 14.19C16.39 14.2 16.65 14.12 16.9 14.72C17.16 15.35 17.78 16.87 17.86 17.03C17.94 17.19 17.99 17.37 17.89 17.58C17.79 17.79 17.74 17.92 17.58 18.1C17.42 18.28 17.25 18.51 17.11 18.65C16.96 18.81 16.8 18.98 16.98 19.29C17.16 19.6 17.78 20.61 18.7 21.43C19.88 22.48 20.88 22.81 21.19 22.97C21.5 23.13 21.68 23.1 21.86 22.89C22.04 22.68 22.64 21.98 22.85 21.67C23.06 21.36 23.27 21.41 23.56 21.52C23.85 21.63 25.39 22.38 25.7 22.54C26.01 22.7 26.22 22.77 26.3 22.9C26.38 23.03 26.38 23.63 25.92 24.33Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function MessengerLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <defs>
        <linearGradient
          id="messenger-grad"
          x1="20"
          y1="2"
          x2="20"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#00B2FF" />
          <stop offset="100%" stopColor="#006AFF" />
        </linearGradient>
      </defs>
      <path
        d="M20 3C10.43 3 3 10.02 3 19.04C3 23.76 5.04 27.97 8.42 30.9V36.5L13.78 33.56C15.75 34.11 17.83 34.41 20 34.41C29.57 34.41 37 27.39 37 18.37C37 9.35 29.57 3 20 3Z"
        fill="url(#messenger-grad)"
      />
      <path
        d="M21.72 22.96L17.39 18.34L8.94 22.96L18.23 13.09L22.66 17.71L31.01 13.09L21.72 22.96Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function FacebookLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="20" cy="20" r="18" fill="#1877F2" />
      <path
        d="M25.01 25.43L25.81 20.22H20.81V16.84C20.81 15.41 21.51 14.02 23.75 14.02H26.03V9.58C26.03 9.58 23.96 9.23 21.99 9.23C17.87 9.23 15.17 11.73 15.17 16.25V20.22H10.6V25.43H15.17V38C16.09 38.14 17.04 38.22 18 38.22C18.96 38.22 19.91 38.14 20.81 38V25.43H25.01Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function InstagramLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <defs>
        <radialGradient id="ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="5%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="10" fill="url(#ig-grad)" />
      <rect
        x="9.5"
        y="9.5"
        width="21"
        height="21"
        rx="6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
      />
      <circle cx="20" cy="20" r="5" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="26.3" cy="13.7" r="1.4" fill="#FFFFFF" />
    </SvgIcon>
  );
}

export function TikTokLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="20" cy="20" r="18" fill="#111111" />
      <path
        d="M25.8 14.5C24.2 13.5 23.1 11.8 22.9 9.8H19.4V23.9C19.4 25.6 18 27 16.3 27C14.6 27 13.2 25.6 13.2 23.9C13.2 22.2 14.6 20.8 16.3 20.8C16.7 20.8 17 20.9 17.3 21V17.4C17 17.3 16.6 17.3 16.3 17.3C12.6 17.3 9.7 20.3 9.7 23.9C9.7 27.5 12.6 30.5 16.3 30.5C20 30.5 22.9 27.5 22.9 23.9V16.6C24.4 17.7 26.2 18.3 28.1 18.3V14.8C27.3 14.8 26.5 14.7 25.8 14.5Z"
        fill="#25F4EE"
        transform="translate(-0.8 -0.8)"
      />
      <path
        d="M25.8 14.5C24.2 13.5 23.1 11.8 22.9 9.8H19.4V23.9C19.4 25.6 18 27 16.3 27C14.6 27 13.2 25.6 13.2 23.9C13.2 22.2 14.6 20.8 16.3 20.8C16.7 20.8 17 20.9 17.3 21V17.4C17 17.3 16.6 17.3 16.3 17.3C12.6 17.3 9.7 20.3 9.7 23.9C9.7 27.5 12.6 30.5 16.3 30.5C20 30.5 22.9 27.5 22.9 23.9V16.6C24.4 17.7 26.2 18.3 28.1 18.3V14.8C27.3 14.8 26.5 14.7 25.8 14.5Z"
        fill="#FE2C55"
        transform="translate(0.8 0.8)"
      />
      <path
        d="M25.8 14.5C24.2 13.5 23.1 11.8 22.9 9.8H19.4V23.9C19.4 25.6 18 27 16.3 27C14.6 27 13.2 25.6 13.2 23.9C13.2 22.2 14.6 20.8 16.3 20.8C16.7 20.8 17 20.9 17.3 21V17.4C17 17.3 16.6 17.3 16.3 17.3C12.6 17.3 9.7 20.3 9.7 23.9C9.7 27.5 12.6 30.5 16.3 30.5C20 30.5 22.9 27.5 22.9 23.9V16.6C24.4 17.7 26.2 18.3 28.1 18.3V14.8C27.3 14.8 26.5 14.7 25.8 14.5Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function TelegramLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="20" cy="20" r="18" fill="#26A5E4" />
      <path
        d="M28.6 12.9L25.4 27.9C25.16 28.97 24.53 29.23 23.64 28.73L18.8 25.16L16.47 27.4C16.21 27.66 15.99 27.88 15.49 27.88L15.84 22.94L24.83 14.82C25.22 14.47 24.75 14.28 24.23 14.63L13.12 21.62L8.33 20.12C7.29 19.79 7.27 19.08 8.55 18.58L27.27 11.37C28.13 11.06 28.89 11.58 28.6 12.9Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function PbxLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-emerald-600 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <PhoneCall className="size-5" />
    </div>
  );
}

export function LiveChatLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-indigo-600 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <Globe className="size-5" />
    </div>
  );
}

export function EmailChannelLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-amber-500 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <Mail className="size-5" />
    </div>
  );
}

export function CustomWebhookLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-orange-500 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <Webhook className="size-5" />
    </div>
  );
}

export function StripeLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#635BFF" />
      <path
        d="M18.92 16.45C18.92 15.54 19.67 15.19 20.9 15.19C22.66 15.19 24.89 15.72 26.65 16.67V11.22C24.73 10.46 22.83 10.15 20.9 10.15C16.21 10.15 13.09 12.6 13.09 16.69C13.09 23.06 21.86 22.04 21.86 24.79C21.86 25.87 20.92 26.22 19.61 26.22C17.67 26.22 15.19 25.42 13.23 24.35V29.88C15.4 30.81 17.6 31.21 19.61 31.21C24.42 31.21 27.72 28.83 27.72 24.69C27.7 17.81 18.92 19.04 18.92 16.45Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function BkashLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#E2136E" />
      <path
        d="M11 13L21 19L16 28L11 13ZM21 19L29 14L23 21L21 19ZM19 23L27 25L22 28L19 23Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function SslCommerzLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#1D4ED8" />
      <path
        d="M20 9.5L28.5 13V19.8C28.5 24.9 24.87 29.46 20 30.8C15.13 29.46 11.5 24.9 11.5 19.8V13L20 9.5ZM18.4 23.5L24.7 17.2L23.25 15.75L18.4 20.6L16.35 18.55L14.9 20L18.4 23.5Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function CourierBrandLogo({
  colorClass,
  color,
  label,
  className,
}: {
  colorClass?: string;
  color?: string;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl font-bold tracking-tight text-white ${colorClass ?? ""} ${className ?? "size-10 shrink-0"}`}
      style={color ? { backgroundColor: color } : undefined}
    >
      {label ? (
        <span className="text-xs">{label}</span>
      ) : (
        <Truck className="size-5" />
      )}
    </div>
  );
}

export function createCourierLogo(colorClass: string, label?: string) {
  return function CourierLogo({ className }: LogoProps) {
    return (
      <CourierBrandLogo
        colorClass={colorClass}
        label={label}
        className={className}
      />
    );
  };
}

export function NagadLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#F25C19" />
      <circle cx="20" cy="20" r="8.5" stroke="#FFFFFF" strokeWidth="2.6" />
      <path d="M16.5 23.5L23.5 16.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </SvgIcon>
  );
}

export function AamarPayLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#16A34A" />
      <path
        d="M20 11L27 28H23.6L22.2 24.4H17.8L16.4 28H13L20 11ZM18.8 21.6H21.2L20 18.2L18.8 21.6Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function CodLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-emerald-600 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <Banknote className="size-5" />
    </div>
  );
}

export function PaypalLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#003087" />
      <path
        d="M16.2 11.5H22.4C25.3 11.5 27.1 13.1 26.6 15.9C26.1 19.1 23.8 20.8 20.5 20.8H18.2L17.1 27.5H13.6L16.2 11.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M19.2 15.2H24.2C26.4 15.2 27.9 16.5 27.5 18.8C27 21.4 25.1 22.8 22.4 22.8H20.3L19.4 28.5H16.5L19.2 15.2Z"
        fill="#0079C1"
      />
    </SvgIcon>
  );
}

export function RazorpayLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#072654" />
      <path d="M21.8 10L16.5 29H12.8L16.7 15.2L21.8 10Z" fill="#3395FF" />
      <path d="M25.8 14.5L21.2 29H17.8L21.3 17.5L25.8 14.5Z" fill="#FFFFFF" />
    </SvgIcon>
  );
}

export function PaddleLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#18181B" />
      <path
        d="M14.5 11H21.2C24.7 11 27 13.1 27 16.2C27 19.4 24.7 21.5 21.2 21.5H18.1V28.5H14.5V11ZM18.1 14.2V18.3H20.9C22.4 18.3 23.4 17.5 23.4 16.25C23.4 15 22.4 14.2 20.9 14.2H18.1Z"
        fill="#FACC15"
      />
    </SvgIcon>
  );
}

export function SquareLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#111827" />
      <rect
        x="11"
        y="11"
        width="18"
        height="18"
        rx="4"
        stroke="#FFFFFF"
        strokeWidth="2.6"
      />
      <rect x="16.5" y="16.5" width="7" height="7" rx="1.5" fill="#FFFFFF" />
    </SvgIcon>
  );
}

export function SmsGatewayLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-amber-500 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <MessageSquareText className="size-5" />
    </div>
  );
}
