import { cn } from "cn";

type XaniflyLogoProps = {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  className?: string;
};

export function XaniflyLogo({
  size = "md",
  showText = false,
  className,
}: XaniflyLogoProps) {
  const iconSize =
    size === "sm" ? "size-6" : size === "lg" ? "size-9" : "size-7";

  return (
    <div className={cn("inline-flex items-center gap-2 select-none", className)}>
      <svg
        viewBox="4 4 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0", iconSize)}
        aria-hidden="true"
      >
        <path
          d="M6 17.5V8.5C6 7.12 7.12 6 8.5 6H17.5C18.33 6 19 6.67 19 7.5V9C19 9.83 18.33 10.5 17.5 10.5H11.5C10.95 10.5 10.5 10.95 10.5 11.5V17.5C10.5 18.33 9.83 19 9 19H7.5C6.67 19 6 18.33 6 17.5Z"
          className="fill-blue-600 dark:fill-blue-400"
        />
        <path
          d="M26 14.5V23.5C26 24.88 24.88 26 23.5 26H14.5C13.67 26 13 25.33 13 24.5V23C13 22.17 13.67 21.5 14.5 21.5H20.5C21.05 21.5 21.5 21.05 21.5 20.5V14.5C21.5 13.67 22.17 13 23 13H24.5C25.33 13 26 13.67 26 14.5Z"
          className="fill-sky-500 dark:fill-sky-400"
        />
        <rect
          x="13"
          y="13"
          width="6"
          height="6"
          rx="2"
          className="fill-indigo-600 dark:fill-indigo-400"
        />
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight text-foreground">
          Xanifly
        </span>
      )}
    </div>
  );
}
