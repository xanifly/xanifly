export function ProductsDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Products
        </h2>
        <p>
          Manage your complete product catalog including SKUs, variants,
          barcodes, unit pricing, and category organization across branches.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Organize single items and multi-variant products with dedicated SKUs
            and barcodes.
          </li>
          <li>
            Control branch-level availability and base pricing shared with POS
            and Orders.
          </li>
          <li>
            Assign granular view, create, edit, and delete permissions per team
            member.
          </li>
        </ul>
      </section>
    </article>
  );
}
