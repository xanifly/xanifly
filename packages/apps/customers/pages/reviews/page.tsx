import { ReviewsListView } from "@xanos/reviews/list";

export default function CustomerReviewsPage() {
  return (
    <ReviewsListView
      mode="all"
      lockedSourceApp="customers"
      title="Customer Reviews"
      description="Reviews and satisfaction scores linked to customers."
    />
  );
}
