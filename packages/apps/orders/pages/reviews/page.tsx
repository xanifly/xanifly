import { ReviewsListView } from "@xanos/reviews/list";

export default function OrderReviewsPage() {
  return (
    <ReviewsListView
      mode="all"
      lockedSourceApp="orders"
      title="Order Reviews"
      description="Delivery, packaging, and accuracy reviews for orders."
    />
  );
}
