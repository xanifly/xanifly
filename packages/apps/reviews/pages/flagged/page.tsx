import { ReviewsListView } from "../../partials/ReviewsListView";

export default function ReviewsFlaggedPage() {
  return (
    <ReviewsListView
      mode="flagged"
      title="Flagged & Follow-up"
      description="Low scores and flagged reviews requiring review or resolution."
    />
  );
}
