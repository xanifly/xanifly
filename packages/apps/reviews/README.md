# `@xanos/reviews` — Universal Reviews & Feedback App

Shared organization-wide review and feedback engine for customer reviews, employee performance scores, order/delivery feedback, and product reviews across all apps.

## Exports
- `@xanos/reviews` / `./config` — `AppConfig`, context menu, AI models/navigation/actions
- `@xanos/reviews/db` — `ReviewModel`, `ReviewStatus`, `ReviewCriteriaItem`
- `@xanos/reviews/permission` — `reviewsPermission`
- `@xanos/reviews/drawers` — `reviewsDrawers` (`reviews:rate`)
- `@xanos/reviews/lib` — `Reviews` service (`create`, `setStatus`, `respond`, `delete`, `bulkDelete`, `listForEntity`, `getEntitySummary`)
- `@xanos/reviews/utils` — Score/status metadata, `computeAverageReview`, `buildReviewDistribution`, `parseReviewCriteria`, `formatReviewAppName`
- `@xanos/reviews/ui` — `EntityReviewsPanel` for embedding reviews directly inside any app

## Permissions (`reviewsPermission`, audience: `organization`)
- `reviews:view` — View reviews submitted by you and basic summary metrics
- `reviews:view_all` — View all reviews across the organization
- `reviews:rate` — Submit star reviews, criteria scores, and feedback
- `reviews:manage` — Edit reviews, reply with follow-up notes, and flag or resolve low reviews
- `reviews:delete` — Delete review records

## Database Schema (`packages/apps/reviews/schemas/ReviewSchema.ts`)
- `ReviewSchema` (`reviews`) — Universal review record with `.comment(...)` metadata on columns (`organization`, `branch`, `review`, `title`, `comment`, `criteria`, `sourceApp`, `entityType`, `entityId`, `entityName`, `status`, `ratedBy`, `ratedByName`, `responseNote`, `respondedBy`, `respondedAt`, `createdAt`, `updatedAt`)

## Global Drawer (`Drawer.open`)
- `reviews:rate` — Interactive 1–5 star picker, optional criteria breakdown (`defaultCriteria`), feedback text, status toggle (`published`, `flagged`, `resolved`), and follow-up response note

## Routes
- `/:org/:branch/reviews` — Overview KPIs, 1–5 star distribution, and recent feedback
- `/:org/:branch/reviews/list` — Server-side paginated `DataTable` with star, status, and source-app filters
- `/:org/:branch/reviews/flagged` — Flagged reviews needing follow-up or resolution

## Widgets
- `reviews:summary` — Dashboard widget showing average review and latest feedback

## Integreview Another App (`AppConfig.apps.reviews`)
Any app can register itself as a selectable target in `@xanos/reviews` (with custom criteria and server-side target/rater search) from its own `config.ts`:
```ts
apps: {
  reviews: {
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
