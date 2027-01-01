import { ReviewsListView } from "@xanos/reviews/list";

export default function EmployeeReviewsPage() {
  return (
    <ReviewsListView
      mode="all"
      lockedSourceApp="employees"
      title="Employee Reviews"
      description="Performance reviews and feedback for employees."
    />
  );
}
