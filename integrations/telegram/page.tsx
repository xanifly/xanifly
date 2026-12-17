export default function TelegramExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Telegram Bot
        </h2>
        <p>
          Connect a Telegram Bot in under two minutes to offer automated
          catalog answers, order status checks, and live support handoff.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Telegram Bot created via <code>@BotFather</code>.</li>
          <li>Bot username (<code>@your_business_bot</code>) and HTTP API token.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Bot username and token in Configuration.</li>
          <li>Set your Telegram Bot webhook using the Callback URL below.</li>
        </ol>
      </section>
    </article>
  );
}
