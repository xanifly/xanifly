export default function AamarPayExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About aamarPay
        </h2>
        <p>
          Accept online card payments, digital wallets, and instant payment
          links via aamarPay checkout integration.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved aamarPay merchant account.</li>
          <li>Store ID and Signature Key issued by aamarPay.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your Store ID and Signature Key.</li>
          <li>Enable Sandbox mode for test transactions or leave off for live billing.</li>
        </ol>
      </section>
    </article>
  );
}
