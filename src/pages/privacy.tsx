import Link from "next/link";

export default function Privacy() {
  return (
    <main className="min-h-dvh bg-[var(--ink)] flex flex-col items-center justify-start px-6 py-16">
      <div className="max-w-lg w-full font-mono">
        <div className="text-xs tracking-[0.3em] text-[#444] mb-6">
          <Link href="/" className="hover:text-[var(--paper)]">STRANGERCALL.LIVE</Link>
          {" / "}PRIVACY
        </div>

        <h1 className="text-2xl text-[var(--paper)] mb-8">Privacy &amp; Safety</h1>

        <Section title="What we collect">
          <p>Nothing identifying. Each session generates a random ephemeral ID stored only in your browser&#39;s <code>sessionStorage</code>. It disappears when you close the tab.</p>
        </Section>

        <Section title="Audio">
          <p>Audio is transmitted directly peer-to-peer via WebRTC. No audio passes through our servers and none is recorded or stored.</p>
        </Section>

        <Section title="Signaling metadata">
          <p>To connect two users we relay small SDP/ICE messages through Supabase Realtime broadcast channels. These messages are <strong>never persisted</strong> to a database and exist only in memory for the duration of the connection setup.</p>
        </Section>

        <Section title="IP addresses">
          <p>In a standard WebRTC connection your IP address <em>may</em> be visible to your peer. To prevent this, a TURN server is needed (see our README). We do not log IP addresses on our signaling infrastructure.</p>
        </Section>

        <Section title="Reports">
          <p>When you submit a report, we store: a one-way hash of your session ID (not reversible), the room ID, and the report category. No names or IPs are stored with reports.</p>
        </Section>

        <Section title="No accounts, no tracking">
          <p>We do not use cookies, analytics, or any third-party tracking scripts.</p>
        </Section>

        <Link
          href="/"
          className="mt-10 inline-block text-xs text-[var(--signal)] hover:underline"
        >
          ← back
        </Link>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-xs tracking-widest text-[#444] mb-2 uppercase">{title}</h2>
      <div className="text-[#aaa] text-sm leading-relaxed">{children}</div>
    </div>
  );
}
