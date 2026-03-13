export default function PrivacyNotice() {
  return (
    <div className="text-[#444] text-xs leading-relaxed space-y-1 max-w-xs">
      <p>⚡ Calls are peer-to-peer. No audio is stored on any server.</p>
      <p>🔒 Session IDs are ephemeral and discarded after the call.</p>
      <p>🌐 Without a TURN server, calls may fail on strict firewalls.</p>
      <p>⚠️ Anonymity is not absolute — your IP may be visible to your peer.</p>
    </div>
  );
}
