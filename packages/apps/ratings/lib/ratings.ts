import { RatingModel, type RatingCriteriaItem, type RatingStatus } from "../db";
import {
  buildRatingDistribution,
  clampStarRating,
  computeAverageRating,
} from "./ratingsUtils";

export interface CreateRatingInput {
  organization: number;
  branch?: number | null;
  rating: number;
  title?: string | null;
  comment?: string | null;
  criteria?: RatingCriteriaItem[] | null;
  sourceApp?: string;
  entityType?: string | null;
  entityId?: number | null;
  entityName?: string | null;
  status?: RatingStatus;
  ratedBy?: number | null;
  ratedByName?: string | null;
}

export interface EntityRatingQuery {
  organization: number;
  sourceApp?: string;
  entityType: string;
  entityId: number;
}

export const Ratings = {
  async create(input: CreateRatingInput) {
    const score = clampStarRating(input.rating);
    const criteriaList = Array.isArray(input.criteria)
      ? input.criteria.filter((c) => c.label.trim())
      : [];

    return RatingModel.create({
      data: {
        organization: input.organization,
        branch: input.branch ?? null,
        rating: score,
        title: input.title?.trim() || null,
        comment: input.comment?.trim() || null,
        criteria: (criteriaList.length > 0 ? criteriaList : null) as any,
        sourceApp: input.sourceApp?.trim() || "ratings",
        entityType: input.entityType?.trim() || null,
        entityId: input.entityId ?? null,
        entityName: input.entityName?.trim() || null,
        status: input.status ?? (score <= 2 ? "flagged" : "published"),
        ratedBy: input.ratedBy ?? null,
        ratedByName: input.ratedByName?.trim() || null,
      },
    });
  },

  async setStatus(id: number, status: RatingStatus) {
    if (!id) return;
    await RatingModel.update({
      where: { id },
      data: { status },
    });
  },

  async respond(
    id: number,
    responseNote: string,
    respondedBy?: number | null,
    nextStatus?: RatingStatus,
  ) {
    if (!id) return;
    await RatingModel.update({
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
    await RatingModel.delete({ where: { id } });
  },

  async bulkDelete(ids: number[]) {
    const valid = ids.filter((id) => id > 0);
    if (valid.length === 0) return;
    await RatingModel.delete({ where: { id: { in: valid } } });
  },

  async listForEntity(query: EntityRatingQuery) {
    if (!query.organization || !query.entityType || !query.entityId) return [];
    return RatingModel.find({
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

  async getEntitySummary(query: EntityRatingQuery) {
    const rows = (await Ratings.listForEntity(query)) as any[];
    return {
      total: rows.length,
      average: computeAverageRating(rows),
      distribution: buildRatingDistribution(rows),
      rows,
    };
  },
};
