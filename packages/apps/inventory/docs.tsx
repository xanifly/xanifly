export function InventoryDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Inventory
        </h2>
        <p>
          Monitor real-time stock quantities across branches and warehouses with
          stock transfers, adjustments, and low-stock alerts.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Track available, reserved, and incoming stock per branch location.
          </li>
          <li>
            Record stock transfers, audit adjustments, and damaged write-offs.
          </li>
          <li>
            Receive alerts before fast-moving SKUs run out of stock.
          </li>
        </ul>
      </section>
    </article>
  );
}
