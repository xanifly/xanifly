export function SuppliersDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Suppliers
        </h2>
        <p>
          Organize vendor directories, purchase agreements, supply lead times, and
          supplier payable balances.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Store supplier contacts, tax identifiers, and payment terms in one
            place.
          </li>
          <li>
            Link incoming stock purchases directly to inventory replenishment.
          </li>
          <li>
            Track vendor dues and settlement history across branches.
          </li>
        </ul>
      </section>
    </article>
  );
}
