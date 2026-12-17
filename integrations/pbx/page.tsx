export default function PbxExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About SIP / Cloud PBX
        </h2>
        <p>
          Connect your existing Asterisk, FreePBX, 3CX, or cloud SIP trunk to
          handle inbound and outbound customer calls directly inside Xanifly,
          route extensions by branch, and enable AI voice screening.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>SIP server hostname or public IP with port (5060, 5061, or WSS).</li>
          <li>Active SIP extension username and authentication secret.</li>
          <li>Assigned DID / Caller ID number for outbound calls.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open the Configuration tab and choose the target branch.</li>
          <li>Enter SIP Server domain, port, and transport (use WSS for browser calling).</li>
          <li>Provide SIP username, password, and optional Caller ID / DID.</li>
          <li>Point your PBX CDR / call-event webhook to the callback URL below.</li>
        </ol>
      </section>
    </article>
  );
}
