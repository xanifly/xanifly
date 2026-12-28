import { WarrantyListView } from "../partials/WarrantyListView";

export default function WarrantyPage() {
  return (
    <WarrantyListView
      mode="all"
      title="Warranty Claims"
      description="Track products sent to suppliers or received from customers for warranty, with return dates and overdue alerts."
    />
  );
}
