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
  ReviewsLoaderContext as AppReviewLoaderContext,
  ReviewsTargetItem as AppReviewTargetItem,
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
  ReviewModel,
  type ReviewCriteriaItem,
  type ReviewStatus,
} from "./db";
import { Reviews } from "./lib/reviews";
import {
  REVIEW_SCORE_LABELS,
  REVIEW_STATUS_META,
  clampStarReview,
  formatReviewAppName,
  formatShortDate,
  parseReviewCriteria,
} from "./lib/reviewsUtils";
import { reviewsPermission } from "./permission";

export interface ReviewDrawerProps {
  review?: any;
  item?: any;
  sourceApp?: string;
  lockSourceApp?: boolean;
  entityType?: string;
  entityId?: number;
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
  loader: (ctx: AppReviewLoaderContext) => Promise<AppReviewTargetItem[]>;
  onSelect: (item: AppReviewTargetItem) => void;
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
          className={`truncate text-sm ${
            valueLabel ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {valueLabel || placeholder}
        </span>
        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="flex items-center border-b px-3 py-2">
          <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {itemsState.isLoading && (
            <Loader2 className="ml-2 size-4 shrink-0 animate-spin text-muted-foreground" />
          )}
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {itemsState.isLoading && items.length === 0 ? (
            <div className="py-5 text-center text-sm text-muted-foreground">
              Searching...
            </div>
          ) : items.length === 0 ? (
            <div className="py-5 text-center text-sm text-muted-foreground">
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
                  className={`flex w-full items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                    selected
                      ? "bg-primary/10 font-medium text-foreground"
                      : "hover:bg-muted/60"
                  }`}
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="size-7 shrink-0 rounded-full border object-cover"
                    />
                  ) : (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-muted text-[11px] font-semibold text-muted-foreground">
                      {item.name.trim().slice(0, 1).toUpperCase() || "?"}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{item.name}</div>
                    {item.subtitle && (
                      <div className="truncate text-xs text-muted-foreground">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {selected && (
                    <Check className="size-4 shrink-0 text-primary" />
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

function ReviewDrawerContent({
  props,
  close,
  success,
}: {
  props?: ReviewDrawerProps;
  close: () => void;
  success: () => void;
}) {
  const workspace = useUserBranchWorkspace();
  const authUser = Auth.data();
  const currentUserId = authUser?.id ?? 0;

  const existing = props?.review ?? props?.item ?? null;
  const reviewId = Number(existing?.id ?? 0);
  const isEdit = reviewId > 0;

  const canRate = reviewsPermission.has("rate") || Boolean(props?.allowEdit);
  const canManage = reviewsPermission.has("manage") || Boolean(props?.allowEdit);
  const canDelete = reviewsPermission.has("delete");
  const canEditFields = isEdit ? canManage : canRate || canManage;

  const [score, setScore] = useState<number>(() =>
    clampStarReview(existing?.review ?? 5),
  );
  const [title, setTitle] = useState<string>(String(existing?.title ?? ""));
  const [comment, setComment] = useState<string>(
    String(existing?.comment ?? ""),
  );
  const [selectedTargetName, setSelectedTargetName] = useState<string>("");
  const [ratedByName, setRatedByName] = useState<string>(
    String(
      existing?.ratedByName ??
        (isEdit ? "" : authUser?.name || authUser?.email || ""),
    ),
  );
  const [status, setStatus] = useState<ReviewStatus>(
    (existing?.status as ReviewStatus) ?? "published",
  );
  const [criteria, setCriteria] = useState<ReviewCriteriaItem[]>(() => {
    const parsed = parseReviewCriteria(existing?.criteria);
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
    existing?.sourceApp ?? props?.sourceApp ?? "reviews",
  );
  const lockedEntityType = String(
    existing?.entityType ?? props?.entityType ?? "",
  );
  const reviewTargets = !isEdit && !props?.entityId
    ? getRegisteredApps()
        .filter((app) => Boolean(app.apps?.reviews))
        .map((app) => {
          const cfg = app.apps!.reviews!;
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
  const isSourceLocked = Boolean(props?.lockSourceApp);
  const [sourceApp, setSourceApp] = useState<string>(initialSourceApp);
  const [entityType, setEntityType] = useState<string>(
    lockedEntityType ||
      (isSourceLocked
        ? (reviewTargets.find((t) => t.sourceApp === initialSourceApp)
            ?.entityType ?? initialSourceApp)
        : ""),
  );
  const [entityId, setEntityId] = useState<number | null>(
    Number(existing?.entityId ?? props?.entityId ?? 0) || null,
  );
  const [raterId, setRaterId] = useState<number | null>(null);
  const [raterUserId, setRaterUserId] = useState<number | null>(
    currentUserId > 0 ? currentUserId : null,
  );
  const stMeta = REVIEW_STATUS_META[status];

  const activeTarget = reviewTargets.find((t) => t.sourceApp === sourceApp);
  const activeAppConfig = getRegisteredApps().find(
    (app) => app.id === sourceApp,
  )?.apps?.reviews;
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
    setSelectedTargetName("");
    setRaterId(null);
    if (selectedSourceApp === "reviews") {
      setEntityType("");
      return;
    }
    const found = reviewTargets.find((t) => t.sourceApp === selectedSourceApp);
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
    if (!isEdit && targetLoader && !entityId) {
      toast.add({
        title: `Please select a ${targetLabel.toLowerCase()}.`,
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const cleanCriteria = criteria.filter((c) => c.label.trim());
      if (isEdit) {
        await ReviewModel.update({
          where: { id: reviewId },
          data: {
            review: clampStarReview(score),
            title: title.trim() || null,
            comment: comment.trim() || null,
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
        toast.add({ title: "Review updated.", type: "success" });
      } else {
        await Reviews.create({
          organization: workspace.org.id,
          branch: workspace.branch.id,
          review: score,
          title,
          comment,
          criteria: cleanCriteria,
          sourceApp,
          entityType: entityType || null,
          entityId,
          status: score <= 2 ? "flagged" : "published",
          ratedBy: raterLoader ? raterUserId : currentUserId > 0 ? currentUserId : null,
          ratedByName: ratedByName || null,
        });
        toast.add({ title: "Review submitted.", type: "success" });
      }
      props?.onChanged?.();
      success();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save review.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isEdit || !canDelete) return;
    void Confirm.danger({
      title: "Delete this review?",
      description: "This review and its feedback will be permanently removed.",
      onConfirm: async () => {
        await Reviews.delete(reviewId);
        toast.add({ title: "Review deleted.", type: "success" });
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
              {isEdit ? "Review Details" : "Submit Review"}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {formatReviewAppName(sourceApp)}
              </Badge>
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
                    {score}/5 · {REVIEW_SCORE_LABELS[score] ?? ""}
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
            {!isSourceLocked &&
              !lockedEntityType &&
              !isEdit &&
              reviewTargets.length > 0 && (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label className="text-xs">App / Target Type</Label>
                <Select
                  value={sourceApp}
                  onValueChange={(v) => v && handleSelectTarget(String(v))}
                  disabled={!canEditFields}
                >
                  <SelectTrigger size="sm" className="w-full">
                    <SelectValue>
                      {sourceApp === "reviews"
                        ? "General / Service"
                        : (reviewTargets.find((t) => t.sourceApp === sourceApp)
                            ?.label ?? formatReviewAppName(sourceApp))}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reviews">General / Service</SelectItem>
                    {reviewTargets.map((t) => (
                      <SelectItem key={t.sourceApp} value={t.sourceApp}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {!isEdit && !props?.entityId && targetLoader && (
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label className="text-xs">
                  Select {targetLabel} *
                </Label>
                <SearchableEntitySelect
                  orgId={workspace.org.id}
                  branchId={workspace.branch.id}
                  valueId={entityId}
                  valueLabel={selectedTargetName}
                  placeholder={`Search & select ${targetLabel}...`}
                  searchPlaceholder={`Search ${targetLabel.toLowerCase()}...`}
                  emptyText={`No ${targetLabel.toLowerCase()}s found`}
                  disabled={!canEditFields}
                  loader={targetLoader}
                  onSelect={(picked) => {
                    setEntityId(picked.id);
                    setSelectedTargetName(picked.name);
                  }}
                />
              </div>
            )}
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
                      onValueChange={(v) => v && setStatus(v as ReviewStatus)}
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

      <div className="flex items-center justify-between gap-2 border-t px-5 py-3">
        <div>
          {isEdit && canDelete && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
            >
              <Trash2 className="mr-1.5 size-3.5" />
              Delete
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          {canEditFields && (
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {isEdit ? "Save Changes" : "Submit Review"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

export const reviewsDrawers: Record<string, AppDrawerConfig<any, any>> = {
  rate: {
    title: "Submit Review",
    description: "Record star reviews, criteria breakdown, and feedback.",
    size: "md",
    component: ReviewDrawerContent,
  },
};
