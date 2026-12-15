import { AlertTriangle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  resolveUninstallInfo,
  type CatalogAppItem,
} from "@/partials/user/settings/appsCatalog";

export type PendingAppAction = {
  mode: "install" | "uninstall";
  item: CatalogAppItem;
};

export function AppActionDialogs({
  orgName,
  pendingAction,
  busy,
  onClose,
  onConfirm,
}: {
  orgName: string;
  pendingAction: PendingAppAction | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const uninstallInfo =
    pendingAction?.mode === "uninstall"
      ? resolveUninstallInfo(pendingAction.item)
      : null;

  return (
    <Dialog
      open={Boolean(pendingAction)}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md shadow-none">
        {pendingAction && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40"
                  style={{ color: pendingAction.item.color }}
                >
                  <pendingAction.item.icon className="size-5" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <DialogTitle>
                    {pendingAction.mode === "install"
                      ? `Install ${pendingAction.item.name}`
                      : `Uninstall ${pendingAction.item.name}`}
                  </DialogTitle>
                  <DialogDescription>
                    {pendingAction.item.description}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {pendingAction.mode === "install" ? (
              <div className="rounded-lg border bg-muted/30 p-3.5 text-sm text-muted-foreground">
                Install{" "}
                <span className="font-medium text-foreground">
                  {pendingAction.item.name}
                </span>{" "}
                for{" "}
                <span className="font-medium text-foreground">{orgName}</span>?
                It will appear in your branch dock and become available for team
                permissions.
              </div>
            ) : (
              <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-sm">
                <div className="flex items-start gap-2.5 text-destructive">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <p className="leading-relaxed">{uninstallInfo?.message}</p>
                </div>

                {uninstallInfo && uninstallInfo.tables.length > 0 && (
                  <div className="flex flex-col gap-1.5 border-t border-destructive/20 pt-2.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Data &amp; tables that will be deleted:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {uninstallInfo.tables.map((tbl) => (
                        <Badge
                          key={tbl}
                          variant="outline"
                          className="border-destructive/30 font-mono text-xs text-destructive"
                        >
                          {tbl}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={
                  pendingAction.mode === "uninstall" ? "destructive" : "default"
                }
                disabled={busy}
                onClick={onConfirm}
              >
                {busy && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                {pendingAction.mode === "install" ? "Install" : "Uninstall"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
