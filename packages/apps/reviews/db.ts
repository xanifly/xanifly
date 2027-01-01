import { db } from "xanos/db";
import ReviewSchema, { type ReviewStatus } from "./schemas/ReviewSchema";

export const ReviewModel = db.model(ReviewSchema);

export type { ReviewStatus };

export type ReviewCriteriaItem = {
  label: string;
  score: number;
};
