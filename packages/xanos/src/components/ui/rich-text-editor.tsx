import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import { cn } from "cn";

export interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  minHeightClassName?: string;
  expandedTitle?: string;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeBasicHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

type ToolbarButtonDef = {
  key: string;
  label: string;
  icon: typeof Bold;
  cmd: string;
};

const TOOLBAR_BUTTONS: ToolbarButtonDef[] = [
  { key: "bold", label: "Bold", icon: Bold, cmd: "bold" },
  { key: "italic", label: "Italic", icon: Italic, cmd: "italic" },
  { key: "underline", label: "Underline", icon: Underline, cmd: "underline" },
  { key: "ul", label: "Bullet list", icon: List, cmd: "insertUnorderedList" },
  {
    key: "ol",
    label: "Numbered list",
    icon: ListOrdered,
    cmd: "insertOrderedList",
  },
];

function EditorSurface({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  className,
  minHeightClassName,
  maxHeightClassName,
  expanded,
  onToggleExpand,
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder: string;
  disabled: boolean;
  className?: string;
  minHeightClassName: string;
  maxHeightClassName: string;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState(false);

  // Sync external value changes (switching products, expanding/minimizing, resetting form)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const next = value || "";
    if (el.innerHTML !== next) {
      el.innerHTML = next;
    }
  }, [value]);

  // Auto-focus when expanding inside drawer
  useEffect(() => {
    if (expanded) {
      editorRef.current?.focus();
    }
  }, [expanded]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const raw = el.innerHTML;
    const cleaned = stripHtml(raw) ? raw : "";
    onChange(cleaned);
  };

  const exec = (cmd: string, arg?: string) => {
    if (disabled) return;
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, arg);
      emitChange();
    } catch {
      // Ignore unsupported commands
    }
  };

  const handleLink = () => {
    if (disabled) return;
    const url = window.prompt("Enter URL (https://...)");
    if (!url || !url.trim()) return;
    const safeUrl = /^https?:\/\//i.test(url.trim())
      ? url.trim()
      : `https://${url.trim()}`;
    exec("createLink", safeUrl);
  };

  const isEmpty = !stripHtml(value || "");

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-input bg-transparent transition-[color,box-shadow] dark:bg-input/30",
        focused && "border-ring ring-3 ring-ring/50",
        disabled && "pointer-events-none opacity-60",
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-input bg-muted/40 px-1.5 py-1">
        <div className="flex flex-wrap items-center gap-0.5">
          {TOOLBAR_BUTTONS.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.key}
                type="button"
                tabIndex={-1}
                title={btn.label}
                aria-label={btn.label}
                onMouseDown={(e) => {
                  e.preventDefault();
                  exec(btn.cmd);
                }}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              >
                <Icon className="size-3.5" />
              </button>
            );
          })}
          <span className="mx-1 h-4 w-px bg-border" />
          <button
            type="button"
            tabIndex={-1}
            title="Insert link"
            aria-label="Insert link"
            onMouseDown={(e) => {
              e.preventDefault();
              handleLink();
            }}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          >
            <Link2 className="size-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            title="Clear formatting"
            aria-label="Clear formatting"
            onMouseDown={(e) => {
              e.preventDefault();
              exec("removeFormat");
            }}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          >
            <RemoveFormatting className="size-3.5" />
          </button>
        </div>

        <button
          type="button"
          tabIndex={-1}
          title={expanded ? "Exit full drawer" : "Expand in drawer"}
          aria-label={expanded ? "Exit full drawer" : "Expand in drawer"}
          onMouseDown={(e) => {
            e.preventDefault();
            onToggleExpand();
          }}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        >
          {expanded ? (
            <Minimize2 className="size-3.5" />
          ) : (
            <Maximize2 className="size-3.5" />
          )}
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {isEmpty && (
          <div className="pointer-events-none absolute inset-x-3 top-2.5 text-sm text-muted-foreground">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          id={id}
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emitChange}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            emitChange();
          }}
          className={cn(
            "h-full overflow-y-auto px-3 py-2.5 text-sm leading-relaxed outline-none [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
            minHeightClassName,
            maxHeightClassName,
          )}
        />
      </div>
    </div>
  );
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write details...",
  disabled = false,
  className,
  minHeightClassName = "min-h-[110px]",
  expandedTitle = "Description",
}: RichTextEditorProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const handleExpand = () => {
    const sheetEl = wrapperRef.current?.closest(
      '[data-slot="sheet-content"]',
    ) as HTMLElement | null;
    setPortalTarget(sheetEl);
    setExpanded(true);
  };

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [expanded]);

  const expandedOverlay = expanded ? (
    <div
      className={cn(
        "flex flex-col gap-3 bg-popover p-4 sm:p-5",
        portalTarget
          ? "absolute inset-0 z-40"
          : "fixed inset-0 z-[90]",
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-sm font-semibold">{expandedTitle}</span>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        >
          <Minimize2 className="size-3.5" />
          Done
        </button>
      </div>
      <EditorSurface
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        minHeightClassName="min-h-0"
        maxHeightClassName="max-h-none"
        expanded
        onToggleExpand={() => setExpanded(false)}
        className="min-h-0 flex-1"
      />
    </div>
  ) : null;

  return (
    <div ref={wrapperRef}>
      <EditorSurface
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        className={className}
        minHeightClassName={minHeightClassName}
        maxHeightClassName="max-h-60"
        expanded={false}
        onToggleExpand={handleExpand}
      />

      {expanded &&
        expandedOverlay &&
        createPortal(expandedOverlay, portalTarget ?? document.body)}
    </div>
  );
}
