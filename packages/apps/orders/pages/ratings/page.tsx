import { RatingsListView } from "@xanos/ratings/list";

export default function OrderRatingsPage() {
  return (
    <RatingsListView
      mode="all"
      lockedSourceApp="orders"
      title="Order Ratings"
      description="Delivery, packaging, and accuracy reviews for orders."
    />
  );
}
