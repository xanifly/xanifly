import { db } from "xanos/db";
import RatingSchema, { type RatingStatus } from "./schemas/RatingSchema";

export const RatingModel = db.model(RatingSchema);

export type { RatingStatus };

export type RatingCriteriaItem = {
  label: string;
  score: number;
};
