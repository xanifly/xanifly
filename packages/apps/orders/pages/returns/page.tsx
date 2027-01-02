import OrdersListPage from "../list/page";

export default function ReturnedOrdersPage() {
  return (
    <OrdersListPage
      lockedStatus="returned"
      title="Returned Orders"
      description="Returned & refunded orders."
    />
  );
}
