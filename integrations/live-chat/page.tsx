export default function LiveChatExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Website Live Chat
        </h2>
        <p>
          Embed a lightweight real-time chat widget on your storefront or
          website so visitors can ask questions 24/7 with AI assistance and
          seamless staff handoff.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Live website or storefront domain URL.</li>
          <li>Access to add a small embed snippet in your site header.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your website URL and greeting message in Configuration.</li>
          <li>Assign the branch where incoming website chats should route.</li>
        </ol>
      </section>
    </article>
  );
}
