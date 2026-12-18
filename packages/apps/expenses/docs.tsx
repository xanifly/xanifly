export function ExpensesDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Expenses
        </h2>
        <p>
          Record and categorize branch operating costs, utility bills, vendor
          payouts, and staff reimbursements.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Log recurring and one-off expenses tagged by branch and category.
          </li>
          <li>
            Attach receipt references and keep an auditable expense ledger.
          </li>
          <li>
            Feed operating cost totals automatically into profit and margin
            reports.
          </li>
        </ul>
      </section>
    </article>
  );
}
