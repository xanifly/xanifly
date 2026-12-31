import { RatingsListView } from "@xanos/ratings/list";

export default function ProductRatingsPage() {
  return (
    <RatingsListView
      mode="all"
      lockedSourceApp="products"
      title="Product Ratings"
      description="Quality and customer reviews for catalog products."
    />
  );
}
