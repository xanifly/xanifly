import { useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Check,
  Loader2,
} from "lucide-react";
import { navigate } from "xanix";
import { xv } from "xanv";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Auth } from "@/auth/session";
import {
  getRequiredAppsForSolutions,
  SOLUTIONS,
} from "@/config/solutions";
import { ACTIVE_CARD_RING_CLASS } from "@/lib/utils";
import { generateBranchId, generateOrgId } from "xanos/db/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  OrganizationSolutionModel,
  OrganizationTeamModel,
  UserOrganizationModel,
  UserSessionModel,
} from "xanos/db";

const MAX_INITIAL_SOLUTIONS = 2;

const createOrgSchema = xv.object({
  name: xv.string().min(1),
});

export default function NewOrganizationPage() {
  const user = Auth.data()!;

  const [name, setName] = useState("");
  const [selectedSolutions, setSelectedSolutions] = useState<string[]>([
    "ecommerce_omnichannel",
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSolution = (key: string) => {
    setSelectedSolutions((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= MAX_INITIAL_SOLUTIONS) return prev;
      return [...prev, key];
    });
  };

  const timezone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const parsed = createOrgSchema.parse({ name: name.trim() })!;

      if (selectedSolutions.length === 0) {
        throw new Error("Please select at least one solution");
      }

      const existingMembershipCount = await UserOrganizationModel.count({
        user: user.id,
        status: "active",
      });

      const oid = generateOrgId();
      const bid = generateBranchId();
      const primarySolution = selectedSolutions[0] ?? "ecommerce_omnichannel";

      const [org] = await OrganizationModel.create({
        data: {
          oid,
          name: parsed.name,
          businessType: primarySolution,
          currency: "USD",
          timezone,
          owner: user.id,
          status: "active",
        },
      });

      const [branch] = await BranchModel.create({
        data: {
          organization: org!.id,
          bid,
          name: "Main Branch",
          timezone,
          isMain: true,
          status: "active",
        },
      });

      const createdMembership = await UserOrganizationModel.create({
        data: {
          user: user.id,
          organization: org!.id,
          branch: branch!.id,
          permissions: ["*"],
          isDefault: existingMembershipCount === 0,
          status: "active",
        },
      });
      const memberRow = Array.isArray(createdMembership)
        ? createdMembership[0]
        : createdMembership;
      const memberId = Number((memberRow as any)?.id ?? 0);
      if (memberId > 0) {
        await OrganizationTeamModel.create({
          data: {
            organization: org!.id,
            branch: branch!.id,
            member: memberId,
            name: String(user.name || user.email || "Owner"),
            email: user.email ?? null,
            phone: user.phone ?? null,
            status: "active",
          },
        });
      }

      // Install selected solutions as primary (locked from uninstall)
      for (const solKey of selectedSolutions) {
        await OrganizationSolutionModel.create({
          data: {
            organization: org!.id,
            solution: solKey,
            isPrimary: true,
            installedBy: user.id,
          },
        });
      }

      // Install deduplicated union of fixed apps belonging to selected solutions
      const appsToInstall = getRequiredAppsForSolutions(selectedSolutions);
      for (const appId of appsToInstall) {
        await OrganizationAppModel.create({
          data: {
            organization: org!.id,
            app: appId,
            installedBy: user.id,
          },
        });
      }

      const activeSession = await UserSessionModel.findOne({
        where: { user: user.id, revokedAt: null },
        order: { id: "desc" },
      });
      if (activeSession) {
        await UserSessionModel.update({
          where: { id: activeSession.id },
          data: {
            activeOrganization: org!.id,
            activeBranch: branch!.id,
          },
        });
      }

      navigate(`/create-org/quick-start?org=${encodeURIComponent(org!.oid)}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create organization",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleCreate}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
          <div className="flex flex-col gap-3">
            <div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate("/")}
              >
                <ArrowLeft data-icon="inline-start" />
                Back to organizations
              </Button>
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">
                Create Organization
              </h1>
              <p className="text-sm text-muted-foreground">
                Name your workspace and choose up to {MAX_INITIAL_SOLUTIONS}{" "}
                <span className="font-medium text-foreground">Solutions</span>.
                Shared apps are installed only once, and you can add more
                anytime in Settings.
              </p>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Input
              id="create-org-name"
              placeholder="Organization name (e.g. Xanifly Retail Ltd)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12 bg-card px-4 text-base md:text-base"
              autoFocus
              required
            />
          </div>

          <div className="mt-1 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-foreground">
                Select Solutions
              </h2>
              <span className="text-xs text-muted-foreground">
                {selectedSolutions.length} / {MAX_INITIAL_SOLUTIONS} selected
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SOLUTIONS.map((item) => {
              const selected = selectedSolutions.includes(item.key);
              const limitReached =
                !selected && selectedSolutions.length >= MAX_INITIAL_SOLUTIONS;
              const Icon = item.icon;

              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={limitReached}
                  onClick={() => toggleSolution(item.key)}
                  className={cn(
                    "group flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    selected
                      ? ACTIVE_CARD_RING_CLASS
                      : limitReached
                        ? "cursor-not-allowed border-border opacity-50"
                        : "border-border hover:border-foreground/25 hover:bg-muted/20",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        selected
                          ? "border-primary/25 bg-primary/10 text-primary"
                          : "border-border bg-muted/60 text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <span className="truncate text-sm font-medium text-foreground">
                      {item.label}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-transparent",
                    )}
                  >
                    <Check className="size-3" />
                  </span>
                </button>
              );
            })}
            </div>
          </div>
        </div>
      </ScrollArea>

      <div className="shrink-0 border-t bg-card px-4 py-3 md:px-6">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
          <div className="hidden min-w-0 text-xs text-muted-foreground sm:block">
            <span className="font-medium text-foreground">
              {selectedSolutions.length}
            </span>{" "}
            / {MAX_INITIAL_SOLUTIONS} selected
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/")}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || selectedSolutions.length === 0}
            >
              {submitting && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Create Organization
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
