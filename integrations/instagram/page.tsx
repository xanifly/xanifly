export default function InstagramExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Instagram Messaging
        </h2>
        <p>
          Handle Instagram direct messages and story mention replies centrally
          without switching devices, with optional AI product lookup.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Instagram Professional (Business or Creator) account.</li>
          <li>Instagram account linked to your Facebook Page.</li>
          <li>Connected messages toggle enabled inside Instagram privacy settings.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Go to Configuration and add your Instagram handle and access token.</li>
          <li>Subscribe to Instagram messaging webhooks using the callback URL below.</li>
        </ol>
      </section>
    </article>
  );
}
