export function CustomersDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Customers
        </h2>
        <p>
          Maintain customer profiles, contact details, loyalty balances, and
          full order and payment history across all branches.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Unify customer records from POS, Orders, and connected messaging
            channels.
          </li>
          <li>
            Review lifetime purchase value, outstanding dues, and recent
            activity.
          </li>
          <li>
            Segment customers for targeted promotions and loyalty rewards.
          </li>
        </ul>
      </section>
    </article>
  );
}
