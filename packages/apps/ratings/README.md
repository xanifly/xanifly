# `@xanos/ratings` — Universal Ratings & Feedback App

Shared organization-wide rating and feedback engine for customer reviews, employee performance scores, order/delivery feedback, and product ratings across all apps.

## Exports
- `@xanos/ratings` / `./config` — `AppConfig`, context menu, AI models/navigation/actions
- `@xanos/ratings/db` — `RatingModel`, `RatingStatus`, `RatingCriteriaItem`
- `@xanos/ratings/permission` — `ratingsPermission`
- `@xanos/ratings/drawers` — `ratingsDrawers` (`ratings:rate`)
- `@xanos/ratings/lib` — `Ratings` service (`create`, `setStatus`, `respond`, `delete`, `bulkDelete`, `listForEntity`, `getEntitySummary`)
- `@xanos/ratings/utils` — Score/status metadata, `computeAverageRating`, `buildRatingDistribution`, `parseRatingCriteria`, `formatRatingAppName`
- `@xanos/ratings/ui` — `EntityRatingsPanel` for embedding ratings directly inside any app

## Permissions (`ratingsPermission`, audience: `organization`)
- `ratings:view` — View ratings submitted by you and basic summary metrics
- `ratings:view_all` — View all ratings across the organization
- `ratings:rate` — Submit star ratings, criteria scores, and feedback
- `ratings:manage` — Edit ratings, reply with follow-up notes, and flag or resolve low ratings
- `ratings:delete` — Delete rating records

## Database Schema (`packages/apps/ratings/schemas/RatingSchema.ts`)
- `RatingSchema` (`ratings`) — Universal rating record with `.comment(...)` metadata on columns (`organization`, `branch`, `rating`, `title`, `comment`, `criteria`, `sourceApp`, `entityType`, `entityId`, `entityName`, `status`, `ratedBy`, `ratedByName`, `responseNote`, `respondedBy`, `respondedAt`, `createdAt`, `updatedAt`)

## Global Drawer (`Drawer.open`)
- `ratings:rate` — Interactive 1–5 star picker, optional criteria breakdown (`defaultCriteria`), feedback text, status toggle (`published`, `flagged`, `resolved`), and follow-up response note

## Routes
- `/:org/:branch/ratings` — Overview KPIs, 1–5 star distribution, and recent feedback
- `/:org/:branch/ratings/list` — Server-side paginated `DataTable` with star, status, and source-app filters
- `/:org/:branch/ratings/flagged` — Flagged ratings needing follow-up or resolution

## Widgets
- `ratings:summary` — Dashboard widget showing average rating and latest feedback

## Integrating Another App (`AppConfig.apps.ratings`)
Any app can register itself as a selectable target in `@xanos/ratings` (with custom criteria and server-side target/rater search) from its own `config.ts`:
```ts
apps: {
  ratings: {
    entityType: "order",
    label: "Order",
    defaultCriteria: ["Delivery Speed", "Packaging", "Accuracy"],
    async loadTargets({ orgId, branchId, search }) {
      return [{ id: 1, name: "ORD-1001", subtitle: "Customer Name" }];
    },
    async loadRaters({ orgId, branchId, search }) {
      return [{ id: 5, name: "Customer Name", subtitle: "017...", userId: null }];
    },
  },
}
```
