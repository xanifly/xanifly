import { WarrantyListView } from "../../partials/WarrantyListView";

export default function WarrantyOverduePage() {
  return (
    <WarrantyListView
      mode="overdue"
      title="Overdue Returns"
      description="Warranty items that have passed their expected return date and are still open."
    />
  );
}
