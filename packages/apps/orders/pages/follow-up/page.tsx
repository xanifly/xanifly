import OrdersListPage from "../list/page";

export default function FollowUpOrdersPage() {
  return (
    <OrdersListPage
      lockedStatus="no_response"
      title="No Response Orders"
      description="Calls not answered yet."
    />
  );
}
