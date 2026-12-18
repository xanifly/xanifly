export function ReportsDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Reports
        </h2>
        <p>
          Analyze sales performance, product margins, tax summaries, and
          cross-branch operational trends in real time.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Compare daily, weekly, and monthly revenue across all branches.
          </li>
          <li>
            Identify top-selling products, slow-moving stock, and gross profit
            margins.
          </li>
          <li>
            Export clean financial summaries for accounting and tax filing.
          </li>
        </ul>
      </section>
    </article>
  );
}
