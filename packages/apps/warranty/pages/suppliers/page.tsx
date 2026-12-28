import { WarrantyListView } from "../../partials/WarrantyListView";

export default function WarrantySuppliersPage() {
  return (
    <WarrantyListView
      mode="suppliers"
      title="With Suppliers"
      description="Products currently sent to suppliers or service centers awaiting repair or replacement."
    />
  );
}
