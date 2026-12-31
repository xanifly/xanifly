import { RatingsListView } from "@xanos/ratings/list";

export default function EmployeeRatingsPage() {
  return (
    <RatingsListView
      mode="all"
      lockedSourceApp="employees"
      title="Employee Ratings"
      description="Performance ratings and feedback for employees."
    />
  );
}
