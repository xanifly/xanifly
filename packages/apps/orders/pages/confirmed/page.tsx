import OrdersListPage from "../list/page";

export default function ConfirmedOrdersPage() {
  return (
    <OrdersListPage
      lockedStatus="confirmed"
      title="Confirmed Orders"
      description="Ready for packing & shipment."
    />
  );
}
