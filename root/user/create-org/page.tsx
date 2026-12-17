import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  Boxes,
  Briefcase,
  Building2,
  Check,
  Cpu,
  Factory,
  GraduationCap,
  HeartPulse,
  Layers,
  Loader2,
  Plane,
  Search,
  Shirt,
  Sofa,
  Sprout,
  Store,
  Truck,
  UtensilsCrossed,
  type LucideIcon,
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
  BUSINESS_TYPES,
  DEFAULT_BUSINESS_TYPE,
  getGroupedBusinessTypes,
  getRequiredAppIdsForBusinessType,
  isValidBusinessType,
  type BusinessTypeKey,
} from "@/config/businessApps";
import { ACTIVE_CARD_RING_CLASS } from "@/lib/utils";
import { generateBranchId, generateOrgId } from "../../../xansql/main/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  UserSessionModel,
} from "../../../xansql/main";

const createOrgSchema = xv.object({
  name: xv.string().min(1),
  businessType: xv.string().min(1),
});

const BUSINESS_TYPE_ICONS: Record<BusinessTypeKey, LucideIcon> = {
  retail_ecommerce: Store,
  fashion_lifestyle: Shirt,
  electronics_tech: Cpu,
  home_living: Sofa,
  wholesale_distribution: Boxes,
  food_beverage: UtensilsCrossed,
  health_beauty: HeartPulse,
  travel_hospitality: Plane,
  professional_services: Briefcase,
  education_training: GraduationCap,
  manufacturing_production: Factory,
  construction_real_estate: Building2,
  transportation_logistics: Truck,
  agriculture_farming: Sprout,
  other: Layers,
};

export default function NewOrganizationPage() {
  const user = Auth.data()!;
  const groupedTypes = useMemo(() => getGroupedBusinessTypes(), []);

  const [name, setName] = useState("");
  const [typeQuery, setTypeQuery] = useState("");
  const [businessType, setBusinessType] =
    useState<BusinessTypeKey>(DEFAULT_BUSINESS_TYPE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredGroups = useMemo(() => {
    const q = typeQuery.trim().toLowerCase();
    if (!q) return groupedTypes;
    return groupedTypes
      .map((group) => ({
        ...group,
        types: group.types.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.keywords.some((kw) => kw.toLowerCase().includes(q)),
        ),
      }))
      .filter((group) => group.types.length > 0);
  }, [groupedTypes, typeQuery]);

  const timezone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  const selectedTypeLabel = BUSINESS_TYPES[businessType]?.label ?? businessType;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const parsed = createOrgSchema.parse({
        name: name.trim(),
        businessType,
      })!;

      if (!isValidBusinessType(parsed.businessType)) {
        throw new Error("Please select a business type");
      }

      const existingMembershipCount = await UserOrganizationModel.count({
        user: user.id,
        status: "active",
      });

      const oid = generateOrgId();
      const bid = generateBranchId();

      const [org] = await OrganizationModel.create({
        data: {
          oid,
          name: parsed.name,
          businessType: parsed.businessType,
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

      await UserOrganizationModel.create({
        data: {
          user: user.id,
          organization: org!.id,
          branch: branch!.id,
          permissions: ["*"],
          isDefault: existingMembershipCount === 0,
          status: "active",
        },
      });

      const requiredApps = getRequiredAppIdsForBusinessType(parsed.businessType);
      for (const appId of requiredApps) {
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

      navigate(
        `/create-org/quick-start?org=${encodeURIComponent(org!.oid)}`,
      );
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
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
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
                Enter your organization name and pick a business type to get
                started.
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

          <div className="mt-2 flex flex-col gap-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={typeQuery}
                onChange={(e) => setTypeQuery(e.target.value)}
                placeholder="Search business type (e.g. salon, pharmacy, restaurant, boutique, hotel, farm)..."
                className="h-10 bg-card pl-10"
              />
            </div>

            {filteredGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-card/50 p-6 text-center text-sm text-muted-foreground">
                No matching business type found for "{typeQuery}". You can clear the search or choose{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTypeQuery("");
                    setBusinessType("other");
                  }}
                  className="font-medium text-primary underline underline-offset-4"
                >
                  Other
                </button>
                .
              </div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.category} className="flex flex-col gap-2.5">
                  <div className="text-xs font-medium text-muted-foreground">
                    {group.label}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {group.types.map((item) => {
                      const selected = businessType === item.key;
                      const TypeIcon =
                        BUSINESS_TYPE_ICONS[item.key as BusinessTypeKey] ?? Layers;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setBusinessType(item.key as BusinessTypeKey)
                          }
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            selected
                              ? ACTIVE_CARD_RING_CLASS
                              : "border-border hover:border-foreground/25",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={cn(
                                "flex size-8 shrink-0 items-center justify-center rounded-lg border",
                                selected
                                  ? "border-primary/20 bg-primary/10 text-primary"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              <TypeIcon className="size-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-foreground">
                                {item.label}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {item.description}
                              </div>
                            </div>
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
              ))
            )}
          </div>
        </div>
      </ScrollArea>

      <div className="shrink-0 border-t bg-card px-4 py-3 md:px-6">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
          <div className="hidden min-w-0 truncate text-xs text-muted-foreground sm:block">
            Selected:{" "}
            <span className="font-medium text-foreground">
              {selectedTypeLabel}
            </span>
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
            <Button type="submit" disabled={submitting}>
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
