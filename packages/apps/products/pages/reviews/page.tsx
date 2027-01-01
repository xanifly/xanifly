import { ReviewsListView } from "@xanos/reviews/list";

export default function ProductReviewsPage() {
  return (
    <ReviewsListView
      mode="all"
      lockedSourceApp="products"
      title="Product Reviews"
      description="Quality and customer reviews for catalog products."
    />
  );
}
