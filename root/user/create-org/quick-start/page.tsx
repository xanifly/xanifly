import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Building2,
  Check,
  Loader2,
} from "lucide-react";
import { navigate, searchParams } from "xanix";
import { useSync } from "xansync";
import { xv } from "xanv";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Auth } from "@/auth/session";
import { getRegisteredApps } from "@/lib/appRegistry";
import {
  ACTIVE_CARD_RING_CLASS,
  extractOwnerId,
  orgBranchHref,
  resolveMediaUrl,
} from "@/lib/utils";
import {
  QuickStartDetailsStep,
  type QuickStartDetailsValues,
} from "@/partials/user/create-org/QuickStartDetailsStep";
import {
  QuickStartInviteStep,
  type QuickStartInviteItem,
} from "@/partials/user/create-org/QuickStartInviteStep";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationInvitationModel,
  OrganizationModel,
} from "../../../../xansql/main";

type QuickStartStep = 1 | 2;

const STEPS: Array<{ step: QuickStartStep; title: string; subtitle: string }> = [
  { step: 1, title: "Business Details", subtitle: "Logo, contact & defaults" },
  { step: 2, title: "Invite Team", subtitle: "Add members" },
];

const detailsSchema = xv.object({
  email: xv.string().optional(),
  phone: xv.string().optional(),
  address: xv.string().optional(),
  city: xv.string().optional(),
  country: xv.string().optional(),
  currency: xv.string().min(1),
  timezone: xv.string().min(1),
});

export default function OrganizationQuickStartPage() {
  const user = Auth.data()!;
  const orgSlug = searchParams().get("org")?.trim() ?? "";
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [step, setStep] = useState<QuickStartStep>(1);
  const [completedSteps, setCompletedSteps] = useState<Set<QuickStartStep>>(
    () => new Set(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | undefined>(undefined);
  const [removeLogo, setRemoveLogo] = useState(false);

  const [details, setDetails] = useState<QuickStartDetailsValues>({
    email: "",
    phone: "",
    address: "",
    city: "",
    country: "",
    currency: "USD",
    timezone: "UTC",
  });

  const { data, isLoading, reload } = useSync(async () => {
    if (!orgSlug) return null;

    const orgRow = await OrganizationModel.findOne({
      where: { slug: orgSlug, status: "active" },
    });
    if (!orgRow || extractOwnerId(orgRow.owner) !== user.id) {
      return null;
    }

    const [branchRow, orgApps, inviteRows] = await Promise.all([
      BranchModel.findOne({
        where: { organization: orgRow.id, status: "active" },
        order: { isMain: "desc", id: "asc" },
      }),
      OrganizationAppModel.find({
        where: { organization: orgRow.id },
      }),
      OrganizationInvitationModel.find({
        where: { organization: orgRow.id, status: "pending" },
        order: { id: "desc" },
      }),
    ]);

    if (!branchRow) return null;

    const installedIds = (orgApps as any[]).map((a) => String(a.app));
    const invites: QuickStartInviteItem[] = (inviteRows as any[]).map(
      (inv) => ({
        id: Number(inv.id),
        email: inv.email ?? null,
        phone: inv.phone ?? null,
        permissions: Array.isArray(inv.permissions) ? inv.permissions : [],
        expiresAt:
          inv.expiresAt instanceof Date
            ? inv.expiresAt.toISOString()
            : String(inv.expiresAt),
      }),
    );

    return {
      org: {
        id: Number(orgRow.id),
        name: String(orgRow.name),
        slug: String(orgRow.slug),
        logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
        email: orgRow.email ?? "",
        phone: orgRow.phone ?? "",
        address: orgRow.address ?? "",
        country: orgRow.country ?? "",
        currency: orgRow.currency || "USD",
        timezone: orgRow.timezone || "UTC",
      },
      branch: {
        id: Number(branchRow.id),
        name: String(branchRow.name),
        code: String(branchRow.code),
        city: branchRow.city ?? "",
      },
      installedApps: installedIds,
      invites,
    };
  }, [orgSlug, user.id]);

  useEffect(() => {
    if (!data) return;
    if (!logoFile && !removeLogo) {
      setLogoPreview(resolveMediaUrl(data.org.logo));
    }
    setDetails((prev) => ({
      email: prev.email || data.org.email,
      phone: prev.phone || data.org.phone,
      address: prev.address || data.org.address,
      city: prev.city || data.branch.city,
      country: prev.country || data.org.country,
      currency: data.org.currency || prev.currency,
      timezone: data.org.timezone || prev.timezone,
    }));
  }, [data?.org.id, data?.org.logo]);

  const defaultAppPermissions = useMemo(() => {
    if (!data) return [];
    return registeredApps
      .filter((app) => data.installedApps.includes(app.id))
      .map((app) => app.requiredPermission);
  }, [registeredApps, data?.installedApps]);

  const finishHref = data
    ? orgBranchHref(data.org.slug, data.branch.code)
    : "/";

  const markCompleted = (s: QuickStartStep) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      next.add(s);
      return next;
    });
  };

  const handleFinish = () => {
    navigate(finishHref);
  };

  const handleSkipStep = () => {
    setError(null);
    if (step < 2) {
      setStep(2);
    } else {
      handleFinish();
    }
  };

  const handleNext = async () => {
    if (!data) return;
    setError(null);

    if (step === 1) {
      setSaving(true);
      try {
        const parsed = detailsSchema.parse({
          email: details.email.trim() || undefined,
          phone: details.phone.trim() || undefined,
          address: details.address.trim() || undefined,
          city: details.city.trim() || undefined,
          country: details.country.trim() || undefined,
          currency: details.currency.trim() || "USD",
          timezone: details.timezone.trim() || "UTC",
        })!;

        if (parsed.email) {
          xv.string().email().parse(parsed.email);
        }

        await Promise.all([
          OrganizationModel.update({
            where: { id: data.org.id },
            data: {
              email: parsed.email ?? null,
              phone: parsed.phone ?? null,
              address: parsed.address ?? null,
              country: parsed.country ?? null,
              currency: parsed.currency,
              timezone: parsed.timezone,
              ...(logoFile
                ? { logo: logoFile }
                : removeLogo
                  ? { logo: null }
                  : {}),
            },
          }),
          BranchModel.update({
            where: { id: data.branch.id },
            data: {
              email: parsed.email ?? null,
              phone: parsed.phone ?? null,
              address: parsed.address ?? null,
              city: parsed.city ?? null,
              country: parsed.country ?? null,
              timezone: parsed.timezone,
            },
          }),
        ]);

        setLogoFile(null);
        setRemoveLogo(false);
        await reload();
        markCompleted(1);
        setStep(2);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not save organization details",
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    markCompleted(2);
    handleFinish();
  };

  if (isLoading && !data) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ScrollArea className="min-h-0 flex-1">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-8 w-56" />
              </div>
              <Skeleton className="h-8 w-24" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </ScrollArea>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-4 md:p-6">
        <Empty className="max-w-md border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>Organization not found</EmptyTitle>
            <EmptyDescription>
              This setup session is unavailable or you do not have permission to
              configure this workspace.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" onClick={() => navigate("/")}>
              <ArrowLeft data-icon="inline-start" />
              Back to organizations
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{data.org.name}</Badge>
                <span className="text-xs text-muted-foreground">
                  Step {step} of {STEPS.length}
                </span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Quick Start Setup
              </h1>
              <p className="text-sm text-muted-foreground">
                Complete the essentials now or skip any step to jump straight
                into your workspace.
              </p>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleFinish}
              disabled={saving}
            >
              Skip &amp; finish
            </Button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {STEPS.map((item) => {
              const isCurrent = step === item.step;
              const isDone = completedSteps.has(item.step);
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(item.step);
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5 text-left transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    isCurrent
                      ? ACTIVE_CARD_RING_CLASS
                      : "border-border hover:border-foreground/25",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                      isCurrent
                        ? "border-primary bg-primary text-primary-foreground"
                        : isDone
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-muted text-muted-foreground",
                    )}
                  >
                    {isDone && !isCurrent ? (
                      <Check className="size-3.5" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {item.title}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {step === 1 && (
            <QuickStartDetailsStep
              orgName={data.org.name}
              logoPreview={logoPreview}
              onSelectLogo={(file, previewUrl) => {
                setLogoFile(file);
                setLogoPreview(previewUrl);
                setRemoveLogo(false);
              }}
              onRemoveLogo={() => {
                setLogoFile(null);
                setLogoPreview(undefined);
                setRemoveLogo(true);
              }}
              onError={setError}
              values={details}
              onChange={(field, value) =>
                setDetails((prev) => ({ ...prev, [field]: value }))
              }
            />
          )}

          {step === 2 && (
            <QuickStartInviteStep
              orgId={data.org.id}
              orgName={data.org.name}
              branchId={data.branch.id}
              branchName={data.branch.name}
              inviterId={user.id}
              inviterName={user.name ?? user.email ?? "Owner"}
              defaultAppPermissions={defaultAppPermissions}
              invites={data.invites}
              onReload={async () => {
                await reload();
              }}
              onError={setError}
            />
          )}
        </div>
      </ScrollArea>

      <div className="shrink-0 border-t bg-card px-4 py-3 md:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div>
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
                disabled={saving}
              >
                <ArrowLeft data-icon="inline-start" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={handleFinish}
                disabled={saving}
              >
                Skip setup
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 2 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSkipStep}
                disabled={saving}
              >
                Skip
              </Button>
            )}
            <Button type="button" onClick={handleNext} disabled={saving}>
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {step === 2 ? "Finish setup" : "Save & continue"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
