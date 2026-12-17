export default function FacebookExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Facebook Page &amp; Messenger
        </h2>
        <p>
          Connect your Facebook Business Page once to manage Messenger DMs,
          post comments, automated private replies, and Lead Ads directly
          inside your branch workspace.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Admin role on the target Facebook Business Page.</li>
          <li>Numeric Facebook Page ID and Page Access Token.</li>
          <li>
            Meta App webhook permissions for <code>messages</code>,{" "}
            <code>messaging_postbacks</code>, <code>feed</code>, and{" "}
            <code>leadgen</code>.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Click <strong>Get started</strong> or scroll to Configuration to
            choose a branch and enter your Page credentials.
          </li>
          <li>
            Register the Webhook Endpoint URL below in your Meta App Dashboard.
          </li>
        </ol>
      </section>
    </article>
  );
}
