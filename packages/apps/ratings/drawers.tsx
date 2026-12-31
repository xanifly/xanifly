import { useEffect, useState } from "react";
import { useSync } from "xansync";
import {
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Flag,
  Loader2,
  MessageSquareReply,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  Auth,
  Confirm,
  extractRelationId,
  type AppDrawerConfig,
} from "xanos";
import { getRegisteredApps } from "xanos/apps";
import type {
  RatingsLoaderContext as AppRatingLoaderContext,
  RatingsTargetItem as AppRatingTargetItem,
} from "./types";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Textarea,
  toast,
} from "xanos/ui";
import {
  RatingModel,
  type RatingCriteriaItem,
  type RatingStatus,
} from "./db";
import { Ratings } from "./lib/ratings";
import {
  RATING_SCORE_LABELS,
  RATING_STATUS_META,
  clampStarRating,
  formatRatingAppName,
  formatShortDate,
  parseRatingCriteria,
} from "./lib/ratingsUtils";
import { ratingsPermission } from "./permission";

export interface RatingDrawerProps {
  rating?: any;
  item?: any;
  sourceApp?: string;
  entityType?: string;
  entityId?: number;
  entityName?: string;
  defaultCriteria?: string[];
  allowEdit?: boolean;
  onChanged?: () => void;
}

function StarPicker({
  value,
  onChange,
  disabled,
  size = "md",
}: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  const [hover, setHover] = useState(0);
  const active = hover || value;
  const iconCls = size === "sm" ? "size-4" : "size-6";

  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= active;
        return (
          <button
            key={star}
            type="button"
            disabled={disabled}
            onMouseEnter={() => !disabled && setHover(star)}
            onMouseLeave={() => setHover(0)}
            onClick={() => !disabled && onChange(star)}
            className="rounded p-0.5 transition-transform hover:scale-110 disabled:cursor-default disabled:hover:scale-100"
            aria-label={`${star} star`}
          >
            <Star
              className={`${iconCls} ${
                filled
                  ? "fill-amber-400 text-amber-400"
                  : "text-muted-foreground/35"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

function SearchableEntitySelect({
  orgId,
  branchId,
  valueId,
  valueLabel,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  loader,
  onSelect,
}: {
  orgId: number;
  branchId: number;
  valueId: number | null;
  valueLabel: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  loader: (ctx: AppRatingLoaderContext) => Promise<AppRatingTargetItem[]>;
  onSelect: (item: AppRatingTargetItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const itemsState = useSync(
    () =>
      orgId
        ? loader({ orgId, branchId, search: debouncedQuery })
        : Promise.resolve([]),
    [orgId, branchId, debouncedQuery, loader],
  );
  const items = itemsState.data ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="h-9 w-full justify-between px-3 text-left font-normal"
          />
        }
      >
        <span
          className={`truncate text-xs ${
            valueLabel ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {valueLabel || placeholder}
        </span>
        <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="flex items-center border-b px-2.5 py-2">
          <Search className="mr-2 size-3.5 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
          {itemsState.isLoading && (
            <Loader2 className="ml-2 size-3.5 shrink-0 animate-spin text-muted-foreground" />
          )}
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {itemsState.isLoading && items.length === 0 ? (
            <div className="py-5 text-center text-xs text-muted-foreground">
              Searching...
            </div>
          ) : items.length === 0 ? (
            <div className="py-5 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            items.map((item) => {
              const selected = valueId === item.id && valueLabel === item.name;
              return (
                <button
                  key={`${item.id}-${item.name}`}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? "bg-primary/10 font-medium text-foreground"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{item.name}</div>
                    {item.subtitle && (
                      <div className="truncate text-[10px] text-muted-foreground">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {selected && (
                    <Check className="size-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RatingDrawerContent({
  props,
  close,
  success,
}: {
  props?: RatingDrawerProps;
  close: () => void;
  success: () => void;
}) {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();
  const currentUserId = authUser?.id ?? 0;

  const existing = props?.rating ?? props?.item ?? null;
  const ratingId = Number(existing?.id ?? 0);
  const isEdit = ratingId > 0;

  const canRate = ratingsPermission.has("rate") || Boolean(props?.allowEdit);
  const canManage = ratingsPermission.has("manage") || Boolean(props?.allowEdit);
  const canDelete = ratingsPermission.has("delete");
  const canEditFields = isEdit ? canManage : canRate || canManage;

  const [score, setScore] = useState<number>(() =>
    clampStarRating(existing?.rating ?? 5),
  );
  const [title, setTitle] = useState<string>(String(existing?.title ?? ""));
  const [comment, setComment] = useState<string>(
    String(existing?.comment ?? ""),
  );
  const [entityName, setEntityName] = useState<string>(
    String(existing?.entityName ?? props?.entityName ?? ""),
  );
  const [ratedByName, setRatedByName] = useState<string>(
    String(
      existing?.ratedByName ??
        (isEdit ? "" : authUser?.name || authUser?.email || ""),
    ),
  );
  const [status, setStatus] = useState<RatingStatus>(
    (existing?.status as RatingStatus) ?? "published",
  );
  const [criteria, setCriteria] = useState<RatingCriteriaItem[]>(() => {
    const parsed = parseRatingCriteria(existing?.criteria);
    if (parsed.length > 0) return parsed;
    if (!isEdit && Array.isArray(props?.defaultCriteria)) {
      return props.defaultCriteria
        .map((label) => ({ label: label.trim(), score: 5 }))
        .filter((c) => c.label);
    }
    return [];
  });
  const [newCriterion, setNewCriterion] = useState("");
  const [responseNote, setResponseNote] = useState<string>(
    String(existing?.responseNote ?? ""),
  );
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const initialSourceApp = String(
    existing?.sourceApp ?? props?.sourceApp ?? "ratings",
  );
  const lockedEntityType = String(
    existing?.entityType ?? props?.entityType ?? "",
  );
  const ratingTargets = !isEdit && !props?.entityId
    ? getRegisteredApps()
        .filter((app) => Boolean(app.apps?.ratings))
        .map((app) => {
          const cfg = app.apps!.ratings!;
          return {
            sourceApp: app.id,
            entityType: String(cfg.entityType || app.id),
            label: String(cfg.label || app.name),
            defaultCriteria: Array.isArray(cfg.defaultCriteria)
              ? cfg.defaultCriteria.map(String)
              : [],
            loadTargets: cfg.loadTargets,
            loadRaters: cfg.loadRaters,
          };
        })
    : [];
  const [sourceApp, setSourceApp] = useState<string>(initialSourceApp);
  const [entityType, setEntityType] = useState<string>(lockedEntityType);
  const [entityId, setEntityId] = useState<number | null>(
    Number(existing?.entityId ?? props?.entityId ?? 0) || null,
  );
  const [raterId, setRaterId] = useState<number | null>(null);
  const [raterUserId, setRaterUserId] = useState<number | null>(
    currentUserId > 0 ? currentUserId : null,
  );
  const stMeta = RATING_STATUS_META[status];

  const activeTarget = ratingTargets.find((t) => t.sourceApp === sourceApp);
  const activeAppConfig = getRegisteredApps().find(
    (app) => app.id === sourceApp,
  )?.apps?.ratings;
  const targetLabel = String(activeTarget?.label ?? activeAppConfig?.label ?? "Target");
  const targetLoader = activeTarget?.loadTargets ?? activeAppConfig?.loadTargets;
  const raterLoader = activeTarget?.loadRaters ?? activeAppConfig?.loadRaters;

  useEffect(() => {
    if (isEdit || criteria.length > 0) return;
    const cfgCriteria = activeAppConfig?.defaultCriteria;
    if (Array.isArray(cfgCriteria) && cfgCriteria.length > 0) {
      setCriteria(cfgCriteria.map((label) => ({ label: String(label), score })));
    }
  }, [isEdit, sourceApp]);

  const handleSelectTarget = (selectedSourceApp: string) => {
    setSourceApp(selectedSourceApp);
    setEntityId(null);
    setEntityName("");
    setRaterId(null);
    if (selectedSourceApp === "ratings") {
      setEntityType("");
      return;
    }
    const found = ratingTargets.find((t) => t.sourceApp === selectedSourceApp);
    if (found) {
      setEntityType(found.entityType);
      if (found.loadRaters) {
        setRatedByName("");
        setRaterUserId(null);
      }
      if (found.defaultCriteria.length > 0) {
        setCriteria(
          found.defaultCriteria.map((label: string) => ({ label, score })),
        );
      }
    }
  };

  const handleAddCriterion = () => {
    const label = newCriterion.trim();
    if (!label) return;
    if (criteria.some((c) => c.label.toLowerCase() === label.toLowerCase())) {
      setNewCriterion("");
      return;
    }
    setCriteria((prev) => [...prev, { label, score }]);
    setNewCriterion("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFields && !(isEdit && canManage)) return;
    if (!entityId && !entityName.trim()) {
      toast.add({
        title: "Please enter who or what this rating is for.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const cleanCriteria = criteria.filter((c) => c.label.trim());
      if (isEdit) {
        await RatingModel.update({
          where: { id: ratingId },
          data: {
            rating: clampStarRating(score),
            title: title.trim() || null,
            comment: comment.trim() || null,
            entityName: entityName.trim() || null,
            criteria: (cleanCriteria.length > 0 ? cleanCriteria : null) as any,
            status,
            ...(responseNote.trim() !== String(existing?.responseNote ?? "").trim()
              ? {
                  responseNote: responseNote.trim() || null,
                  respondedBy: currentUserId > 0 ? currentUserId : null,
                  respondedAt: responseNote.trim() ? new Date() : null,
                }
              : {}),
          },
        });
        toast.add({ title: "Rating updated.", type: "success" });
      } else {
        await Ratings.create({
          organization: workspace.org.id,
          branch: workspace.branch.id,
          rating: score,
          title,
          comment,
          criteria: cleanCriteria,
          sourceApp,
          entityType: entityType || null,
          entityId,
          entityName: entityName || null,
          status: score <= 2 ? "flagged" : "published",
          ratedBy: raterLoader ? raterUserId : currentUserId > 0 ? currentUserId : null,
          ratedByName: ratedByName || null,
        });
        toast.add({ title: "Rating submitted.", type: "success" });
      }
      props?.onChanged?.();
      success();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save rating.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isEdit || !canDelete) return;
    void Confirm.danger({
      title: "Delete this rating?",
      description: "This rating and its feedback will be permanently removed.",
      onConfirm: async () => {
        await Ratings.delete(ratingId);
        toast.add({ title: "Rating deleted.", type: "success" });
        props?.onChanged?.();
        success();
      },
    });
  };

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      <div className="border-b px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-semibold">
              {isEdit ? "Rating Details" : "Submit Rating"}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {formatRatingAppName(sourceApp)}
              </Badge>
              {entityType && (
                <Badge variant="secondary" className="text-[10px] capitalize">
                  {entityType}
                </Badge>
              )}
              {isEdit && (
                <Badge
                  variant="outline"
                  className={`text-[10px] ${stMeta?.className ?? ""}`}
                >
                  {stMeta?.label ?? status}
                </Badge>
              )}
            </div>
          </div>
          {isEdit && canDelete && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={handleDelete}
              className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
              aria-label="Delete rating"
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          <div className="rounded-xl border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">
                  Overall Score
                </Label>
                <div className="mt-1.5 flex items-center gap-3">
                  <StarPicker
                    value={score}
                    onChange={setScore}
                    disabled={!canEditFields}
                  />
                  <span className="text-sm font-semibold">
                    {score}/5 · {RATING_SCORE_LABELS[score] ?? ""}
                  </span>
                </div>
              </div>
              {isEdit && (
                <div className="text-right text-[11px] text-muted-foreground">
                  {formatShortDate(existing?.createdAt)}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {!lockedEntityType && !isEdit && ratingTargets.length > 0 && (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label className="text-xs">App / Target Type</Label>
                <Select
                  value={sourceApp}
                  onValueChange={(v) => v && handleSelectTarget(String(v))}
                  disabled={!canEditFields}
                >
                  <SelectTrigger size="sm" className="w-full">
                    <SelectValue>
                      {sourceApp === "ratings"
                        ? "General / Service"
                        : (ratingTargets.find((t) => t.sourceApp === sourceApp)
                            ?.label ?? formatRatingAppName(sourceApp))}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ratings">General / Service</SelectItem>
                    {ratingTargets.map((t) => (
                      <SelectItem key={t.sourceApp} value={t.sourceApp}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              {!isEdit && !props?.entityId && targetLoader ? (
                <>
                  <Label className="text-xs">
                    Select {targetLabel} *
                  </Label>
                  <SearchableEntitySelect
                    orgId={workspace.org.id}
                    branchId={workspace.branch.id}
                    valueId={entityId}
                    valueLabel={entityName}
                    placeholder={`Search & select ${targetLabel}...`}
                    searchPlaceholder={`Search ${targetLabel.toLowerCase()}...`}
                    emptyText={`No ${targetLabel.toLowerCase()}s found`}
                    disabled={!canEditFields}
                    loader={targetLoader}
                    onSelect={(picked) => {
                      setEntityId(picked.id);
                      setEntityName(picked.name);
                    }}
                  />
                </>
              ) : (
                <>
                  <Label className="text-xs">
                    Rated For / Subject {!entityId && "*"}
                  </Label>
                  <Input
                    value={entityName}
                    onChange={(e) => setEntityName(e.target.value)}
                    placeholder="Who or what is this rating for?"
                    disabled={!canEditFields}
                    className="w-full"
                  />
                </>
              )}
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              {!isEdit && raterLoader ? (
                <>
                  <Label className="text-xs">Rated By</Label>
                  <SearchableEntitySelect
                    orgId={workspace.org.id}
                    branchId={workspace.branch.id}
                    valueId={raterId}
                    valueLabel={ratedByName}
                    placeholder="Search & select reviewer..."
                    searchPlaceholder="Search by name, phone, or code..."
                    emptyText="No reviewers found"
                    disabled={!canEditFields}
                    loader={raterLoader}
                    onSelect={(picked) => {
                      setRaterId(picked.id);
                      setRatedByName(picked.name);
                      setRaterUserId(
                        picked.userId && picked.userId > 0
                          ? picked.userId
                          : null,
                      );
                    }}
                  />
                </>
              ) : (
                <>
                  <Label className="text-xs">Rated By</Label>
                  <Input
                    value={ratedByName}
                    onChange={(e) => setRatedByName(e.target.value)}
                    placeholder="Reviewer name"
                    disabled={!canEditFields || isEdit}
                    className="w-full"
                  />
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Headline</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary (optional)"
              disabled={!canEditFields}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Feedback / Review</Label>
            <Textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share details about quality, speed, behavior, or service..."
              disabled={!canEditFields}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-xs">Criteria Breakdown (Optional)</Label>
            {criteria.length > 0 && (
              <div className="flex flex-col gap-2 rounded-xl border p-3">
                {criteria.map((item, idx) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-xs font-medium">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <StarPicker
                        size="sm"
                        value={item.score}
                        disabled={!canEditFields}
                        onChange={(next) =>
                          setCriteria((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, score: next } : c,
                            ),
                          )
                        }
                      />
                      {canEditFields && (
                        <button
                          type="button"
                          onClick={() =>
                            setCriteria((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={`Remove ${item.label}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {canEditFields && (
              <div className="flex gap-2">
                <Input
                  value={newCriterion}
                  onChange={(e) => setNewCriterion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCriterion();
                    }
                  }}
                  placeholder="Add criterion (e.g. Communication, Speed)"
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddCriterion}
                  className="h-8 shrink-0"
                >
                  <Plus className="mr-1 size-3.5" />
                  Add
                </Button>
              </div>
            )}
          </div>

          {isEdit && (
            <>
              <Separator />
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5 text-xs">
                    <MessageSquareReply className="size-3.5 text-muted-foreground" />
                    Follow-up & Status
                  </Label>
                  {canManage && (
                    <Select
                      value={status}
                      onValueChange={(v) => v && setStatus(v as RatingStatus)}
                    >
                      <SelectTrigger size="sm" className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="published">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-emerald-500" />
                            Published
                          </span>
                        </SelectItem>
                        <SelectItem value="flagged">
                          <span className="inline-flex items-center gap-1.5">
                            <Flag className="size-3.5 text-rose-500" />
                            Flagged
                          </span>
                        </SelectItem>
                        <SelectItem value="resolved">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-sky-500" />
                            Resolved
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <Textarea
                  rows={2}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  placeholder="Write an internal follow-up or resolution note..."
                  disabled={!canManage}
                  className="text-xs"
                />
                {extractRelationId(existing?.respondedBy) > 0 &&
                  existing?.respondedAt && (
                    <div className="text-[11px] text-muted-foreground">
                      Responded on {formatShortDate(existing.respondedAt)}
                    </div>
                  )}
              </div>
            </>
          )}
        </div>
      </ScrollArea>

      <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
        {canEditFields && (
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            {isEdit ? "Save Changes" : "Submit Rating"}
          </Button>
        )}
      </div>
    </form>
  );
}

export const ratingsDrawers: Record<string, AppDrawerConfig<any, any>> = {
  rate: {
    title: "Submit Rating",
    description: "Record star ratings, criteria breakdown, and feedback.",
    size: "md",
    component: RatingDrawerContent,
  },
};
