import OrdersListPage from "../list/page";

export default function PendingOrdersPage() {
  return (
    <OrdersListPage
      lockedStatus="pending"
      title="Pending Orders"
      description="Orders waiting for confirmation."
    />
  );
}
