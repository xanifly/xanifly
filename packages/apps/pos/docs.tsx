export function PosDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Point of Sale
        </h2>
        <p>
          Run fast in-store counter checkouts with barcode scanning, receipt
          printing, discounts, and cash register shift tracking.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Quickly search or scan products and apply customer-specific
            pricing.
          </li>
          <li>
            Accept cash, card, and local mobile payments across active shifts.
          </li>
          <li>
            Sync branch stock automatically with Inventory on every completed
            sale.
          </li>
        </ul>
      </section>
    </article>
  );
}
