import { RatingsListView } from "@xanos/ratings/list";

export default function CustomerRatingsPage() {
  return (
    <RatingsListView
      mode="all"
      lockedSourceApp="customers"
      title="Customer Ratings"
      description="Reviews and satisfaction scores linked to customers."
    />
  );
}
