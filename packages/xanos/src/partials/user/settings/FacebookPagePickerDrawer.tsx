import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import type { WorkspaceBranch } from "@/hooks";
import type { ConnectedIntegrationConfig } from "@/lib/integrationRegistry";
import { IntegrationBranchSelect } from "@/partials/user/settings/IntegrationBranchSelect";

type OAuthFacebookPage = {
  id: string;
  name: string;
  category: string;
  pictureUrl: string | null;
  alreadyConnected: boolean;
  connectedInOtherOrg?: boolean;
};

type PageDraft = {
  selected: boolean;
  label: string;
  branchId: string;
};

type FacebookPagePickerDrawerProps = {
  oauthKey: string | null;
  orgOid: string;
  branches: WorkspaceBranch[];
  defaultBranchId: string;
  onClose: () => void;
  onConnected: (connections: ConnectedIntegrationConfig[]) => void;
};

export function FacebookPagePickerDrawer({
  oauthKey,
  orgOid,
  branches,
  defaultBranchId,
  onClose,
  onConnected,
}: FacebookPagePickerDrawerProps) {
  const [pages, setPages] = useState<OAuthFacebookPage[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PageDraft>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!oauthKey || !orgOid) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(
      `/api/integrations/facebook/pages?oauth=${encodeURIComponent(oauthKey)}&org=${encodeURIComponent(orgOid)}`,
    )
      .then(async (res) => {
        const json = (await res.json()) as {
          ok?: boolean;
          pages?: OAuthFacebookPage[];
          error?: string;
        };
        if (!res.ok || !json.ok || !json.pages) {
          throw new Error(json.error || "Could not load your Facebook Pages.");
        }
        return json.pages;
      })
      .then((list) => {
        if (cancelled) return;
        setPages(list);
        const anyNew = list.some(
          (p) => !p.alreadyConnected && !p.connectedInOtherOrg,
        );
        const initial: Record<string, PageDraft> = {};
        for (const page of list) {
          initial[page.id] = {
            selected: page.connectedInOtherOrg
              ? false
              : anyNew
                ? !page.alreadyConnected
                : true,
            label: page.name,
            branchId: defaultBranchId || "all",
          };
        }
        setDrafts(initial);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load Facebook Pages.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [oauthKey, orgOid, defaultBranchId]);

  const selectedCount = pages.filter((p) => drafts[p.id]?.selected).length;

  const updateDraft = (pageId: string, patch: Partial<PageDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [pageId]: {
        ...(prev[pageId] ?? {
          selected: true,
          label: "",
          branchId: defaultBranchId || "all",
        }),
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthKey || selectedCount === 0) return;

    setSubmitting(true);
    setError(null);
    try {
      const selections = pages
        .filter((p) => drafts[p.id]?.selected)
        .map((p) => ({
          pageId: p.id,
          label: drafts[p.id]?.label?.trim() || p.name,
          branchId: drafts[p.id]?.branchId || "all",
        }));

      const res = await fetch("/api/integrations/facebook/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oauth: oauthKey,
          orgOid,
          selections,
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        connections?: ConnectedIntegrationConfig[];
        warnings?: string[];
        error?: string;
      };

      if (!res.ok || !json.ok || !json.connections) {
        throw new Error(json.error || "Failed to connect selected Pages.");
      }

      onConnected(json.connections);
      toast.add({
        title: `${json.connections.length} Facebook ${json.connections.length === 1 ? "Page" : "Pages"} connected.`,
        type: "success",
      });
      if (json.warnings?.length) {
        toast.add({
          title: json.warnings[0],
          type: "warning",
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save selected Facebook Pages.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={Boolean(oauthKey)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !submitting) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Select Facebook Pages</SheetTitle>
          <SheetDescription>
            Choose which Facebook Pages to connect and assign each Page to a
            branch.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-5 animate-spin" />
                <span>Loading your Facebook Pages...</span>
              </div>
            ) : pages.length === 0 && !error ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No Facebook Pages available from this authorization session.
              </p>
            ) : (
              pages.map((page) => {
                const draft = drafts[page.id] ?? {
                  selected: false,
                  label: page.name,
                  branchId: defaultBranchId || "all",
                };
                const blockedByOtherOrg = Boolean(page.connectedInOtherOrg);

                return (
                  <div
                    key={page.id}
                    className={`flex flex-col gap-3 rounded-lg border p-3.5 ${
                      blockedByOtherOrg ? "bg-muted/30 opacity-75" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id={`fb-page-${page.id}`}
                        checked={blockedByOtherOrg ? false : draft.selected}
                        disabled={blockedByOtherOrg}
                        onCheckedChange={(checked) =>
                          !blockedByOtherOrg &&
                          updateDraft(page.id, { selected: Boolean(checked) })
                        }
                        className="mt-1"
                      />

                      <Avatar className="size-10 shrink-0 border">
                        {page.pictureUrl && (
                          <AvatarImage src={page.pictureUrl} alt={page.name} />
                        )}
                        <AvatarFallback>
                          {page.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>

                      <label
                        htmlFor={`fb-page-${page.id}`}
                        className={`flex min-w-0 flex-1 flex-col gap-0.5 ${
                          blockedByOtherOrg ? "cursor-not-allowed" : "cursor-pointer"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {page.name}
                          </span>
                          {blockedByOtherOrg ? (
                            <Badge variant="destructive" className="text-[11px]">
                              Connected in another org
                            </Badge>
                          ) : (
                            page.alreadyConnected && (
                              <Badge variant="secondary" className="text-[11px]">
                                Connected
                              </Badge>
                            )
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {page.category} ·{" "}
                          <span className="font-mono">{page.id}</span>
                        </span>
                        {blockedByOtherOrg && (
                          <span className="pt-0.5 text-[11px] text-destructive">
                            This page is already connected to another
                            organization. Disconnect it there first to connect
                            it here.
                          </span>
                        )}
                      </label>
                    </div>

                    {draft.selected && (
                      <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor={`fb-label-${page.id}`}>
                            Channel label
                          </Label>
                          <Input
                            id={`fb-label-${page.id}`}
                            value={draft.label}
                            onChange={(e) =>
                              updateDraft(page.id, { label: e.target.value })
                            }
                            placeholder={page.name}
                            required
                          />
                        </div>

                        <IntegrationBranchSelect
                          label="Branch"
                          value={draft.branchId}
                          onChange={(branchId) =>
                            updateDraft(page.id, { branchId })
                          }
                          branches={branches}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <SheetFooter className="flex-row items-center justify-between gap-2 border-t px-6 py-4">
            <span className="text-xs text-muted-foreground">
              {selectedCount} {selectedCount === 1 ? "page" : "pages"} selected
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading || submitting || selectedCount === 0}
              >
                {submitting && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Connect Selected
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
