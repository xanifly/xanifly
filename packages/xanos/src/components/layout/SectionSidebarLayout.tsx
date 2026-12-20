import {
  createContext,
  useContext,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Menu } from "lucide-react";
import { navigate, pathname } from "xanix";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export type SectionSidebarItem = {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string; "data-icon"?: string }>;
  exact?: boolean;
  /** Heading shown in the mobile sub-header bar when this item is active */
  title?: string;
  /** Subheading shown in the mobile sub-header bar when this item is active */
  description?: string;
};

export type SectionSidebarGroup = {
  label: string;
  items: SectionSidebarItem[];
};

export type SectionSidebarLayoutProps = {
  navGroups: SectionSidebarGroup[];
  showSidebar?: boolean;
  drawerTitle?: string;
  drawerDescription?: string;
  defaultTitle?: string;
  defaultDescription?: string;
  backAction?: {
    label: string;
    onClick: () => void;
  };
  disableScroll?: boolean;
  scrollContainerClassName?: string;
  contentClassName?: string;
  sidebarExtra?:
    | ReactNode
    | ((ctx: { closeDrawer: () => void; isDrawer: boolean }) => ReactNode);
  children: ReactNode;
};

const SectionActionsContext = createContext<HTMLDivElement | null>(null);

export type SectionPageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  mobileActions?: ReactNode;
  headingAs?: "h1" | "h2";
  titleClassName?: string;
  children?: ReactNode;
};

/**
 * Page header that renders full title/description/actions on desktop (`md+`)
 * and avoids duplicating the title/description on mobile (`< md`), projecting
 * action buttons directly into the SectionSidebarLayout mobile sub-header bar.
 */
export function SectionPageHeader({
  title,
  description,
  actions,
  mobileActions,
  headingAs = "h1",
  titleClassName = "text-lg font-semibold tracking-tight",
  children,
}: SectionPageHeaderProps) {
  const host = useContext(SectionActionsContext);
  const Heading = headingAs;
  const mobileSlot = mobileActions ?? actions;

  return (
    <>
      <div className="hidden items-center justify-between gap-3 md:flex">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Heading className={titleClassName}>{title}</Heading>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {(actions || children) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {children}
            {actions}
          </div>
        )}
      </div>

      {children && (
        <div className="flex flex-wrap items-center gap-2 md:hidden">
          {children}
        </div>
      )}

      {mobileSlot && host ? createPortal(mobileSlot, host) : null}
    </>
  );
}

/**
 * Responsive section layout with a desktop vertical sidebar and a mobile
 * sub-header bar that opens a slide-out navigation drawer.
 */
export function SectionSidebarLayout({
  navGroups,
  showSidebar = true,
  drawerTitle = "Navigation",
  drawerDescription,
  defaultTitle = "Overview",
  defaultDescription,
  backAction,
  disableScroll = false,
  scrollContainerClassName = "p-4 md:p-6",
  contentClassName = "flex w-full flex-col gap-6",
  sidebarExtra,
  children,
}: SectionSidebarLayoutProps) {
  const currentPath = pathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileActionsHost, setMobileActionsHost] =
    useState<HTMLDivElement | null>(null);

  const flatItems = navGroups.flatMap((group) => group.items);
  const activeItem =
    flatItems.find((item) => currentPath.is(item.href, { exact: item.exact })) ??
    flatItems[0];

  const activeTitle = activeItem?.title ?? activeItem?.label ?? defaultTitle;
  const activeDescription = activeItem?.description ?? defaultDescription;

  const renderNavContent = (isDrawer: boolean) => (
    <div className="flex flex-col gap-5 px-3 py-4">
      {backAction && (
        <Button
          type="button"
          variant="ghost"
          size={isDrawer ? "default" : "sm"}
          onClick={() => {
            if (isDrawer) setDrawerOpen(false);
            backAction.onClick();
          }}
          className="w-full justify-start text-muted-foreground"
        >
          <ArrowLeft data-icon="inline-start" />
          {backAction.label}
        </Button>
      )}

      {navGroups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1.5">
          <div className="px-3 pb-1 text-xs font-medium text-muted-foreground/75">
            {group.label}
          </div>
          <nav className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = currentPath.is(item.href, { exact: item.exact });
              return (
                <Button
                  key={item.href}
                  type="button"
                  variant={active ? "secondary" : "ghost"}
                  size={isDrawer ? "default" : "sm"}
                  onClick={() => {
                    if (isDrawer) setDrawerOpen(false);
                    navigate(item.href);
                  }}
                  className={cn(
                    "w-full justify-start",
                    active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon
                    data-icon="inline-start"
                    className={cn(
                      active ? "text-foreground" : "text-muted-foreground/80",
                    )}
                  />
                  {item.label}
                </Button>
              );
            })}
          </nav>
        </div>
      ))}

      {typeof sidebarExtra === "function"
        ? sidebarExtra({ closeDrawer: () => setDrawerOpen(false), isDrawer })
        : sidebarExtra}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {showSidebar && (
        <>
          {/* Mobile sub-header bar with page heading/subheading + drawer trigger */}
          <div className="flex w-full shrink-0 items-center justify-between gap-3 border-b bg-card px-4 py-2.5 md:hidden">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold leading-tight text-foreground">
                {activeTitle}
              </div>
              {activeDescription && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {activeDescription}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div
                ref={setMobileActionsHost}
                className="flex shrink-0 items-center gap-1.5 empty:hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setDrawerOpen(true)}
                className="size-8 shrink-0"
                aria-label={`Open ${drawerTitle} menu`}
              >
                <Menu className="size-4.5" />
              </Button>
            </div>
          </div>

          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetContent
              side="right"
              className="w-72 max-w-[85vw] gap-0 p-0 md:hidden"
            >
              <SheetHeader className="border-b px-4 py-3.5 pr-12">
                <SheetTitle className="text-base">{drawerTitle}</SheetTitle>
                {drawerDescription && (
                  <SheetDescription className="text-xs">
                    {drawerDescription}
                  </SheetDescription>
                )}
              </SheetHeader>
              <ScrollArea className="min-h-0 flex-1">
                {renderNavContent(true)}
              </ScrollArea>
            </SheetContent>
          </Sheet>

          {/* Desktop grouped vertical sidebar */}
          <aside className="hidden h-full w-60 shrink-0 border-r bg-card md:flex md:flex-col">
            <ScrollArea className="min-h-0 flex-1">
              {renderNavContent(false)}
            </ScrollArea>
          </aside>
        </>
      )}

      <SectionActionsContext.Provider value={mobileActionsHost}>
        {disableScroll ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {children}
          </div>
        ) : (
          <ScrollArea className="min-h-0 min-w-0 flex-1">
            <div className={cn("min-w-0", scrollContainerClassName)}>
              <div className={cn("min-w-0", contentClassName)}>{children}</div>
            </div>
          </ScrollArea>
        )}
      </SectionActionsContext.Provider>
    </div>
  );
}
