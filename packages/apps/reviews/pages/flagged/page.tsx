import { ReviewsListView } from "../../partials/ReviewsListView";

export default function ReviewsHiddenPage() {
  return (
    <ReviewsListView
      mode="hidden"
      title="Hidden Reviews"
      description="Reviews hidden from public display."
    />
  );
}
