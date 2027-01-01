import { ReviewModel, type ReviewCriteriaItem, type ReviewStatus } from "../db";
import {
  buildReviewDistribution,
  clampStarReview,
  computeAverageReview,
} from "./reviewsUtils";

export interface CreateReviewInput {
  organization: number;
  branch?: number | null;
  review: number;
  title?: string | null;
  comment?: string | null;
  criteria?: ReviewCriteriaItem[] | null;
  sourceApp?: string;
  entityType?: string | null;
  entityId?: number | null;
  status?: ReviewStatus;
  ratedBy?: number | null;
  ratedByName?: string | null;
}

export interface EntityReviewQuery {
  organization: number;
  sourceApp?: string;
  entityType: string;
  entityId: number;
}

export const Reviews = {
  async create(input: CreateReviewInput) {
    const score = clampStarReview(input.review);
    const sourceApp = input.sourceApp?.trim() || "reviews";
    const entityType = input.entityType?.trim() || null;
    const entityId = input.entityId ?? null;
    const ratedBy = input.ratedBy && input.ratedBy > 0 ? input.ratedBy : null;
    const ratedByName = input.ratedByName?.trim() || null;

    // Prevent the same user from submitting multiple reviews on the same target
    if (entityType && entityId && (ratedBy || ratedByName)) {
      const existing = await ReviewModel.findOne({
        where: {
          organization: input.organization,
          sourceApp,
          entityType,
          entityId,
          ...(ratedBy ? { ratedBy } : { ratedByName }),
        },
        select: { id: true },
      }).catch(() => null);
      if (existing) {
        throw new Error(
          "This user has already submitted a review for this item.",
        );
      }
    }

    const criteriaList = Array.isArray(input.criteria)
      ? input.criteria.filter((c) => c.label.trim())
      : [];

    return ReviewModel.create({
      data: {
        organization: input.organization,
        branch: input.branch ?? null,
        review: score,
        title: input.title?.trim() || null,
        comment: input.comment?.trim() || null,
        criteria: (criteriaList.length > 0 ? criteriaList : null) as any,
        sourceApp,
        entityType,
        entityId,
        status: input.status ?? "published",
        ratedBy,
        ratedByName,
      },
    });
  },

  async setStatus(id: number, status: ReviewStatus) {
    if (!id) return;
    await ReviewModel.update({
      where: { id },
      data: { status },
    });
  },

  async respond(
    id: number,
    responseNote: string,
    respondedBy?: number | null,
    nextStatus?: ReviewStatus,
  ) {
    if (!id) return;
    await ReviewModel.update({
      where: { id },
      data: {
        responseNote: responseNote.trim() || null,
        respondedBy: respondedBy && respondedBy > 0 ? respondedBy : null,
        respondedAt: new Date(),
        ...(nextStatus ? { status: nextStatus } : {}),
      },
    });
  },

  async delete(id: number) {
    if (!id) return;
    await ReviewModel.delete({ where: { id } });
  },

  async bulkDelete(ids: number[]) {
    const valid = ids.filter((id) => id > 0);
    if (valid.length === 0) return;
    await ReviewModel.delete({ where: { id: { in: valid } } });
  },

  async listForEntity(query: EntityReviewQuery) {
    if (!query.organization || !query.entityType || !query.entityId) return [];
    return ReviewModel.find({
      where: {
        organization: query.organization,
        entityType: query.entityType,
        entityId: query.entityId,
        ...(query.sourceApp ? { sourceApp: query.sourceApp } : {}),
      },
      order: { id: "desc" },
      limit: { take: 200 },
    });
  },

  async getEntitySummary(query: EntityReviewQuery) {
    const rows = (await Reviews.listForEntity(query)) as any[];
    return {
      total: rows.length,
      average: computeAverageReview(rows),
      distribution: buildReviewDistribution(rows),
      rows,
    };
  },
};
