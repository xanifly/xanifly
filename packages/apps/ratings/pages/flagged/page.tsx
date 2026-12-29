import { RatingsListView } from "../../partials/RatingsListView";

export default function RatingsFlaggedPage() {
  return (
    <RatingsListView
      mode="flagged"
      title="Flagged & Follow-up"
      description="Low scores and flagged ratings requiring review or resolution."
    />
  );
}
