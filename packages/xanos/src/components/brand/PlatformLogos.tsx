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
      <defs>
        <linearGradient id="sslc-bg" x1="3" y1="3" x2="37" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#003E78" />
          <stop offset="100%" stopColor="#275CAB" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="url(#sslc-bg)" />
      {/* SSLCOMMERZ stylized double-swoosh mark */}
      <path
        d="M27.8 14.3C26.2 12.1 23.4 10.8 20 10.8C15.1 10.8 11.7 13.3 11.7 16.9C11.7 20.1 14.1 21.7 18.6 22.4L20.8 22.8C23.1 23.2 24.1 23.9 24.1 25.1C24.1 26.6 22.5 27.5 19.9 27.5C17.1 27.5 14.9 26.4 13.4 24.5L10.7 27.1C12.8 29.7 16 31.1 20 31.1C25.3 31.1 28.7 28.5 28.7 24.7C28.7 21.2 26.1 19.6 21.3 18.8L19.1 18.4C17 18.1 16.2 17.5 16.2 16.4C16.2 15.1 17.7 14.2 20 14.2C22.2 14.2 24 15.1 25.3 16.6L27.8 14.3Z"
        fill="#FFFFFF"
      />
      {/* Signature SSL sky-blue accent arc */}
      <path
        d="M11.5 11.6C13.8 9.9 16.8 9 20 9C23.6 9 26.9 10.2 29.3 12.4L27.4 14.2C25.5 12.5 22.9 11.5 20 11.5C17.3 11.5 14.9 12.3 13 13.6L11.5 11.6Z"
        fill="#00AEEF"
      />
      <rect x="11.5" y="32.2" width="17" height="2" rx="1" fill="#00AEEF" />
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
      <defs>
        <linearGradient id="nagad-bg" x1="6" y1="3" x2="34" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F7941D" />
          <stop offset="55%" stopColor="#F25C19" />
          <stop offset="100%" stopColor="#ED1C24" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="url(#nagad-bg)" />
      {/* Nagad emblem: white circular base + layered flame/ribbon petals */}
      <circle cx="20" cy="20.5" r="10.2" fill="#FFFFFF" />
      <path
        d="M20 11.6C16.2 13.6 13.9 16.9 13.9 20.6C13.9 24.1 16.4 27 20 27.6C17.9 25.7 16.9 23.2 17.4 20.4C17.9 17.7 19.6 15.5 22.1 14C21.6 13 20.9 12.2 20 11.6Z"
        fill="#ED1C24"
      />
      <path
        d="M22.9 13.3C20.4 15.4 19 18.1 19 21.1C19 24 20.5 26.5 22.9 28.2C25.5 26.9 27.1 24.2 27.1 21C27.1 17.6 25.5 14.8 22.9 13.3Z"
        fill="#F7941D"
      />
      <path
        d="M20 10.2C22.4 11.1 24.1 12.9 24.6 15.3C22.8 14.6 21.2 14.6 19.6 15.3C19.1 13.4 19.3 11.7 20 10.2Z"
        fill="#F7941D"
      />
      <circle cx="20" cy="20.5" r="2.2" fill="#FFFFFF" />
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

export function SteadfastLogo({ className }: LogoProps) {
  return (
    <SvgIcon viewBox="298 826 348 348" className={className}>
      <path
        className="fill-foreground"
        d="M640.36,856.8v170.38c0,4.02-5.75,4.71-6.69.8-9.97-41.71-30.1-79.47-57.65-110.5-1.2-1.35-1.15-3.38.12-4.66l58.42-58.42c2.14-2.14,5.8-.62,5.8,2.4Z"
      />
      <path
        className="fill-foreground"
        d="M617.45,837.29l-58.43,58.42c-1.27,1.27-3.31,1.32-4.66.12-31.03-27.55-68.79-47.69-110.5-57.65-3.91-.93-3.23-6.69.8-6.69h170.39c3.03,0,4.54,3.66,2.4,5.8Z"
      />
      <path
        fill="#00BF6F"
        d="M537.08,917.65l-147.3,147.3c-2.14,2.14-5.8.62-5.8-2.4v-203.78c0-1.89,1.55-3.44,3.44-3.41,57.22.83,109.43,22.32,149.52,57.34,1.48,1.29,1.54,3.58.15,4.96Z"
      />
      <path
        fill="#00BF6F"
        d="M613.1,1087.86h-203.8c-3.03,0-4.54-3.66-2.4-5.8l147.3-147.3c1.39-1.39,3.67-1.33,4.96.15,35.02,40.09,56.52,92.29,57.35,149.52.03,1.89-1.52,3.44-3.41,3.44Z"
      />
      <path
        fill="#00BF6F"
        d="M383.97,1091.26v73.85c0,3.03-3.66,4.54-5.8,2.4l-28.36-28.36-45.49-45.49c-2.14-2.14-.62-5.8,2.4-5.8h73.85c1.88,0,3.4,1.52,3.4,3.4Z"
      />
    </SvgIcon>
  );
}

export function PathaoLogo({ className }: LogoProps) {
  return (
    <SvgIcon viewBox="0 0 39 39" className={className}>
      <path
        d="M39 19.5C39 30.2696 30.2695 39 19.5 39C8.73044 39 0 30.2696 0 19.5C0 8.73045 8.73044 0 19.5 0C30.2695 0 39 8.73045 39 19.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M19.4997 0C13.4698 0 8.07986 2.73862 4.50325 7.03788C5.15391 10.2712 6.08256 13.1571 7.26854 15.6231C6.86988 16.6617 6.57522 17.7217 6.42189 18.7183L5.48724 23.7936C3.69394 21.615 1.94397 18.735 0.541324 14.9404C0.190663 16.4044 0 17.9297 0 19.4997C0 24.4116 1.81997 28.8955 4.81725 32.3248L7.29587 18.867C7.41787 18.0757 7.63453 17.2437 7.92186 16.4177C7.95986 16.3077 7.99719 16.1984 8.03853 16.0871C8.09119 15.9457 8.14786 15.8044 8.20452 15.6637C8.24319 15.5677 8.28252 15.4717 8.32385 15.3751C8.38519 15.2311 8.44919 15.0884 8.51452 14.9471C8.56185 14.8444 8.61118 14.7424 8.66118 14.6397C8.72585 14.5071 8.79118 14.3744 8.85918 14.2444C8.93184 14.1051 9.00984 13.9664 9.08851 13.8271C9.14184 13.7324 9.19251 13.6358 9.24784 13.5431C11.1031 10.4118 14.3564 7.5252 19.5677 7.5252C19.575 7.5252 19.581 7.5252 19.5877 7.5252C24.4702 7.53187 28.7535 10.4732 30.5008 15.0157C32.2814 19.6457 31.0255 24.6602 27.2222 28.1035C23.6709 31.3175 18.0624 31.9235 12.9351 29.6475C12.7298 29.5562 12.5091 29.4522 12.2811 29.3382L13.4158 23.1796C14.0311 23.5909 14.6697 23.9489 15.3337 24.2436C18.327 25.5729 21.4376 25.3656 23.2556 23.7203C25.2342 21.929 25.8802 19.4677 24.9842 17.1377C24.2976 15.3511 22.5163 13.4404 19.5803 13.4364C19.577 13.4364 19.573 13.4364 19.5697 13.4364C14.3064 13.4364 13.2384 19.1583 13.1338 19.8117L13.1191 19.897L10.0505 36.5567C12.8504 38.1113 16.0717 39 19.5017 39C30.2715 39 39.0013 30.2695 39.0013 19.5003C39 8.73052 30.2695 0 19.4997 0Z"
        fill="#E83330"
      />
    </SvgIcon>
  );
}

export function RedxLogo({ className }: LogoProps) {
  return (
    <SvgIcon viewBox="-2 -3 32.5 32.5" className={className}>
      <g fill="#EB2127" fillRule="nonzero">
        <path d="M16.802 13.348L9.558 26.553 0.101 26.553 7.385 13.327 0.121 0.102 9.558 0.102 16.822 13.327z" />
        <path d="M20.122 13.327L15.877 5.607 18.895 0.102 28.353 0.102 21.088 13.327 28.353 26.553 18.915 26.553 15.877 21.027 20.102 13.348z" />
      </g>
    </SvgIcon>
  );
}

export function EcourierLogo({ className }: LogoProps) {
  return (
    <SvgIcon viewBox="-1 -1 20 21" className={className}>
      <path
        d="M16.2334 0C15.8147 0 15.4596 0.150189 15.1666 0.450567C14.8737 0.750945 14.7272 1.11508 14.7272 1.5444C14.7272 1.97371 14.8737 2.33785 15.1666 2.63822C15.4596 2.9386 15.8147 3.08879 16.2334 3.08879C16.6521 3.08879 17.0072 2.9386 17.3001 2.63822C17.5931 2.33785 17.7395 1.97371 17.7395 1.5444C17.7395 1.11508 17.5931 0.750945 17.3001 0.450567C17.0086 0.150189 16.6521 0 16.2334 0Z"
        fill="#56C4CF"
      />
      <path
        d="M4.44945 4.9603C2.64344 5.69849 1.35698 6.98077 0.591462 8.80429C-0.174055 10.6292 -0.196164 12.4683 0.523754 14.3202C1.24367 16.1735 2.49282 17.4926 4.27258 18.2775C6.05234 19.0625 7.84453 19.0866 9.65193 18.347C11.4593 17.6088 12.7444 16.3279 13.5099 14.503L13.5182 14.4817C13.5182 14.4817 14.0543 12.9005 12.685 12.4386C11.3667 11.9937 10.7532 13.2476 10.7477 13.259C10.7477 13.259 10.7477 13.259 10.7477 13.2604L10.7435 13.2703C10.3815 14.1317 9.75971 14.8671 8.94306 15.2908C7.77682 15.8958 6.61749 15.9439 5.46369 15.4367C4.78246 15.1363 4.23665 14.6957 3.82764 14.1162C3.81797 14.102 3.82349 14.0807 3.83869 14.0751L13.0152 10.326C13.5182 10.1206 13.7849 9.53681 13.5873 9.01965C13.5831 9.00974 13.579 8.99982 13.5762 8.98848C12.8591 7.13379 11.6099 5.81609 9.8288 5.02973C8.05042 4.24619 6.25684 4.22211 4.44945 4.9603ZM9.49993 8.43732L3.11601 11.0458C3.09667 11.0529 3.07594 11.0373 3.08008 11.016C3.11739 10.7681 3.18096 10.5187 3.26939 10.2679C3.69775 9.06358 4.66363 8.11427 5.85336 7.72179C6.78607 7.41433 7.71326 7.46392 8.63768 7.87198C8.96103 8.01509 9.2512 8.18795 9.50684 8.39056C9.52204 8.40331 9.51789 8.43023 9.49993 8.43732Z"
        fill="#602D90"
      />
      <path
        d="M13.6563 13.8628C13.6563 14.7242 12.9751 15.4213 12.1363 15.4213C11.2962 15.4213 10.6164 14.7228 10.6164 13.8628C10.6164 13.0013 11.2976 12.3042 12.1363 12.3042C12.9751 12.3042 13.6563 13.0027 13.6563 13.8628Z"
        fill="#FFF242"
      />
    </SvgIcon>
  );
}

export function PaperflyLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#0284C7" />
      <path
        d="M29.5 11.2L10.2 18.7L16.8 21.5L25.4 14.8L19.1 22.8L25.1 27.8L29.5 11.2Z"
        fill="#FFFFFF"
      />
      <path d="M16.8 21.5V28.5L20.4 24.1L16.8 21.5Z" fill="#BAE6FD" />
    </SvgIcon>
  );
}

export function FedexLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#4D148C" />
      <path
        d="M9.5 14H18.2V17.1H13.1V19H17.6V22H13.1V26H9.5V14Z"
        fill="#FFFFFF"
      />
      <path
        d="M19.8 14H29.8L26.6 17.1H23.4V18.8H28.5V21.6H23.4V22.9H29.8V26H19.8V14Z"
        fill="#FF6600"
      />
    </SvgIcon>
  );
}

export function DhlLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#FFCC00" />
      <path
        d="M6.5 17.8H11.2L10.5 19.6H5.8L6.5 17.8ZM5.8 20.8H10.5L9.8 22.6H5.1L5.8 20.8ZM29.8 17.8H34.5L33.8 19.6H29.1L29.8 17.8ZM29.1 20.8H33.8L33.1 22.6H28.4L29.1 20.8Z"
        fill="#D40511"
      />
      <path
        d="M12.4 15.6H16.8C19.3 15.6 20.6 17.2 20 19.8C19.4 22.4 17.5 23.8 14.9 23.8H10.7L12.4 15.6ZM14.2 21.3H15.3C16.5 21.3 17.3 20.7 17.5 19.7C17.8 18.6 17.2 18.1 16 18.1H14.9L14.2 21.3ZM21.5 15.6H24.2L23.5 18.8H25.7L26.4 15.6H29.1L27.4 23.8H24.7L25.4 20.7H23.1L22.5 23.8H19.8L21.5 15.6Z"
        fill="#D40511"
      />
    </SvgIcon>
  );
}

export function UpsLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <path
        d="M20 4L34 8.5V19.5C34 27.6 28 33.4 20 36C12 33.4 6 27.6 6 19.5V8.5L20 4Z"
        fill="#351C15"
        stroke="#FFB500"
        strokeWidth="2.4"
      />
      <path
        d="M7.5 11.5C13.5 9.2 26.5 9.2 32.5 11.5V14.2C26.5 12 13.5 12 7.5 14.2V11.5Z"
        fill="#FFB500"
      />
      <path
        d="M12.5 17.5V22.4C12.5 24.3 13.9 25.7 15.8 25.7C17.7 25.7 19 24.3 19 22.4V17.5H16.8V22.2C16.8 23.1 16.4 23.7 15.75 23.7C15.1 23.7 14.7 23.1 14.7 22.2V17.5H12.5ZM20.8 17.5V27.5H23V24.6C23.6 25.3 24.4 25.7 25.4 25.7C27.1 25.7 28.3 24.3 28.3 21.6C28.3 19 27.1 17.4 25.2 17.4C24.2 17.4 23.4 17.9 22.9 18.6V17.5H20.8ZM23 21.6C23 20 23.7 19.3 24.6 19.3C25.6 19.3 26.1 20.1 26.1 21.6C26.1 23.1 25.6 23.8 24.6 23.8C23.7 23.8 23 23 23 21.6Z"
        fill="#FFB500"
      />
    </SvgIcon>
  );
}

export function AramexLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#DC291E" />
      <path
        d="M24.2 13.2H17.8C14.7 13.2 12.6 15 12.2 17.7H16.2C16.5 16.5 17.3 15.9 18.7 15.9H22.2L21.7 18.5H17.2C13.7 18.5 11.5 20.3 11.5 23.1C11.5 25.6 13.4 27.3 16.3 27.3C18.3 27.3 19.9 26.4 20.9 25.1L20.6 27H24.4L26.5 16.8C26.9 14.6 25.8 13.2 24.2 13.2ZM21 21.3L20.6 23.1C20 24.1 18.9 24.7 17.6 24.7C16.2 24.7 15.4 24 15.4 22.9C15.4 21.8 16.4 21.2 18 21.2H21V21.3Z"
        fill="#FFFFFF"
      />
    </SvgIcon>
  );
}

export function ShippoLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#0F766E" />
      <path d="M20 10.5L29 15.2L20 19.9L11 15.2L20 10.5Z" fill="#FFFFFF" />
      <path
        d="M11 18.2L20 22.9L29 18.2V24.8L20 29.5L11 24.8V18.2Z"
        fill="#99F6E4"
        opacity="0.92"
      />
    </SvgIcon>
  );
}

export function EasypostLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#4F46E5" />
      <path
        d="M12 13H24.5L28 16.5L24.5 20H15.5V22.5H27.5V26.5H12V13Z"
        fill="#FFFFFF"
      />
      <rect x="15.5" y="16" width="6.5" height="2" fill="#4F46E5" />
    </SvgIcon>
  );
}

export function ManualCourierLogo({ className }: LogoProps) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl bg-zinc-600 text-white ${className ?? "size-10 shrink-0"}`}
    >
      <Truck className="size-5" />
    </div>
  );
}

export function ResendLogo({ className }: LogoProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="3" width="34" height="34" rx="9" fill="#000000" />
      <g transform="translate(10.4 10.4) scale(0.8)">
        <path
          d="M14.679 0c4.648 0 7.413 2.765 7.413 6.434s-2.765 6.434-7.413 6.434H12.33L24 24h-8.245l-8.88-8.44c-.636-.588-.93-1.273-.93-1.86c0-.831.587-1.565 1.713-1.883l4.574-1.224c1.737-.465 2.936-1.81 2.936-3.572c0-2.153-1.761-3.4-3.939-3.4H0V0z"
          fill="#FFFFFF"
        />
      </g>
    </SvgIcon>
  );
}
