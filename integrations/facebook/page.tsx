export default function FacebookExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Facebook Page &amp; Messenger
        </h2>
        <p>
          Connect your Facebook Business Pages directly via Meta OAuth to manage
          Messenger DMs, post comments, automated private replies, and AI
          replies across one or multiple branches.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Click <strong>Get started</strong> (or <strong>Add connection</strong>
            ) to authorize with Facebook and select the Pages you want to link.
          </li>
          <li>
            Assign each connected Page to <strong>All branches</strong> or a
            specific branch inside the Page Picker drawer.
          </li>
          <li>
            Alternatively, use the manual Configuration form below with a Page ID
            and Page Access Token.
          </li>
        </ol>
      </section>
    </article>
  );
}
