import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { getSessionId, getDisplayName } from "@/lib/session";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useSignaling } from "@/hooks/useSignaling";
import { useCallTimer } from "@/hooks/useCallTimer";

const ReportModal = dynamic(() => import("@/components/ReportModal"), { ssr: false });
const PrivacyNotice = dynamic(() => import("@/components/PrivacyNotice"), { ssr: false });

type Screen = "landing" | "waiting" | "call" | "done";

const MAX_DURATION = Number(process.env.NEXT_PUBLIC_MAX_CALL_DURATION ?? 1200);

export default function Home() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [micError, setMicError] = useState<string | null>(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [retried, setRetried] = useState(false);
  const callerRef = useRef(false);

  const rtc = useWebRTC();
  const { seconds, display: timerDisplay } = useCallTimer(screen === "call");

  // Reporter hash: SHA-256 of sessionId (non-reversible)
  const reporterHashRef = useRef("");

  useEffect(() => {
    const id = getSessionId();
    setSessionId(id);
    crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(id))
      .then((buf) => {
        reporterHashRef.current = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")
          .slice(0, 16);
      });
  }, []);

  // ── Signaling callbacks ─────────────────────────────────────────────────────

  // Called when a signal message arrives from the peer
  const handleSignal = useCallback(
    async (msg: import("@/hooks/useWebRTC").SignalMessage) => {
      if (msg.type === "offer") {
        const answer = await rtc.handleOffer(msg.offer);
        if (answer) {
          sendSignal({ type: "answer", answer });
          rtc.setStatus("connecting");
        }
      } else if (msg.type === "answer") {
        await rtc.handleAnswer(msg.answer);
      } else if (msg.type === "candidate") {
        await rtc.handleCandidate(msg.candidate);
      } else if (msg.type === "bye") {
        endCall(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Called when pairing succeeds
  const handlePaired = useCallback(
    async (rid: string, isCaller: boolean) => {
      setRoomId(rid);
      callerRef.current = isCaller;
      setScreen("call");
      rtc.setStatus("connecting");

      if (isCaller) {
        // Caller: send an offer once paired
        const offer = await rtc.createOffer();
        sendSignal({ type: "offer", offer });
      }
      // Callee waits for offer via handleSignal
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const { joinQueue, sendSignal, leaveRoom } = useSignaling({
    sessionId,
    onPaired: handlePaired,
    onSignal: handleSignal,
  });

  // Wire the WebRTC hook's signal emitter
  useEffect(() => {
    rtc.onSignal.current = sendSignal;
  }, [sendSignal, rtc.onSignal]);

  // ── Call lifecycle ──────────────────────────────────────────────────────────

  const startSearch = useCallback(async () => {
    setMicError(null);
    try {
      await rtc.init();
    } catch {
      setMicError(
        "Microphone access denied. Please allow mic access in your browser settings and try again."
      );
      return;
    }
    setScreen("waiting");
    joinQueue();
  }, [rtc, joinQueue]);

  const endCall = useCallback(
    (sendBye = true) => {
      if (sendBye) sendSignal({ type: "bye" });
      leaveRoom();
      rtc.hangup();
      setScreen("done");
    },
    [sendSignal, leaveRoom, rtc]
  );

  // Auto-end on max duration
  useEffect(() => {
    if (screen === "call" && seconds >= MAX_DURATION) endCall();
  }, [seconds, screen, endCall]);

  const retry = useCallback(async () => {
    if (retried) { setScreen("landing"); return; }
    setRetried(true);
    await startSearch();
  }, [retried, startSearch]);

  // ── Screen renderers ────────────────────────────────────────────────────────

  if (screen === "landing") {
    return (
      <Layout>
        <div className="fade-in flex flex-col items-center justify-center min-h-dvh gap-10 px-6 py-12">
          {/* Logo / title */}
          <div className="text-center">
            <div className="text-xs tracking-[0.3em] text-[#444] mb-2">STRANGERCALL.LIVE</div>
            <h1 className="text-4xl sm:text-5xl font-mono font-semibold text-[var(--paper)] leading-tight">
              talk to a<br />
              <span className="text-[var(--signal)]">stranger</span>
            </h1>
            <p className="mt-4 text-[#666] text-sm max-w-xs">
              anonymous voice calls with random strangers.<br />no accounts. no recordings.
            </p>
          </div>

          {/* CTA */}
          <button
            onClick={startSearch}
            className="group relative px-10 py-4 bg-[var(--signal)] text-[var(--ink)] font-mono font-semibold text-sm rounded-sm hover:bg-white transition-colors"
          >
            START CALL
          </button>

          {micError && (
            <div className="text-[var(--warn)] text-xs text-center max-w-xs">{micError}</div>
          )}

          <div className="flex gap-6 text-xs text-[#444]">
            <button onClick={() => setShowPrivacy((v) => !v)} className="hover:text-[var(--paper)] transition-colors">
              privacy
            </button>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--paper)] transition-colors">
              source
            </a>
          </div>

          {showPrivacy && (
            <div className="fade-in">
              <PrivacyNotice />
            </div>
          )}
        </div>
      </Layout>
    );
  }

  if (screen === "waiting") {
    return (
      <Layout>
        <div className="fade-in flex flex-col items-center justify-center min-h-dvh gap-8 px-6">
          {/* Pulsing rings */}
          <div className="relative w-24 h-24 flex items-center justify-center">
            <div className="ring-1 absolute inset-0 rounded-full border border-[var(--signal)] opacity-50" />
            <div className="ring-2 absolute inset-0 rounded-full border border-[var(--signal)] opacity-40" />
            <div className="ring-3 absolute inset-0 rounded-full border border-[var(--signal)] opacity-30" />
            <div className="w-10 h-10 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center text-2xl">
              🎧
            </div>
          </div>

          <div className="text-center">
            <p className="text-[var(--paper)] text-sm font-mono cursor">finding a stranger</p>
            <p className="text-[#444] text-xs mt-2">{getDisplayName(sessionId)}</p>
          </div>

          <button
            onClick={() => { leaveRoom(); rtc.hangup(); setScreen("landing"); }}
            className="text-xs text-[#444] hover:text-[var(--warn)] transition-colors"
          >
            cancel
          </button>
        </div>
      </Layout>
    );
  }

  if (screen === "call") {
    const connected = rtc.status === "connected";
    return (
      <Layout>
        <div className="fade-in flex flex-col items-center justify-center min-h-dvh gap-8 px-6">
          {/* Status bar */}
          <div className="flex items-center gap-2 text-xs">
            {connected ? (
              <>
                <div className="signal-dot" />
                <span className="text-[var(--signal)]">CONNECTED</span>
              </>
            ) : (
              <span className="text-[#666]">CONNECTING<span className="cursor" /></span>
            )}
          </div>

          {/* Avatar */}
          <div className="relative w-28 h-28">
            {connected && (
              <>
                <div className="ring-1 absolute inset-[-12px] rounded-full border border-[var(--signal)] opacity-20" />
                <div className="ring-2 absolute inset-[-20px] rounded-full border border-[var(--signal)] opacity-10" />
              </>
            )}
            <div className="w-28 h-28 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center text-5xl">
              👤
            </div>
          </div>

          {/* Timer */}
          <div className="text-2xl font-mono text-[var(--paper)] tabular-nums">
            {timerDisplay}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-6">
            {/* Mute */}
            <button
              onClick={rtc.toggleMute}
              title={rtc.muted ? "Unmute" : "Mute"}
              className={`w-14 h-14 rounded-full border flex items-center justify-center text-xl transition-colors ${
                rtc.muted
                  ? "border-[var(--warn)] text-[var(--warn)]"
                  : "border-[#2a2a2a] text-[var(--paper)] hover:border-[var(--paper)]"
              }`}
            >
              {rtc.muted ? "🔇" : "🎤"}
            </button>

            {/* End call */}
            <button
              onClick={() => endCall()}
              title="End call"
              className="w-16 h-16 rounded-full bg-[var(--warn)] hover:bg-red-600 flex items-center justify-center text-2xl transition-colors"
            >
              📵
            </button>

            {/* Report */}
            <button
              onClick={() => setShowReport(true)}
              title="Report"
              className="w-14 h-14 rounded-full border border-[#2a2a2a] hover:border-[var(--warn)] text-[#666] hover:text-[var(--warn)] flex items-center justify-center text-xl transition-colors"
            >
              🚩
            </button>
          </div>

          <p className="text-[#333] text-xs">
            {MAX_DURATION > 0
              ? `max ${Math.floor(MAX_DURATION / 60)} min`
              : "no time limit"}
          </p>
        </div>

        {showReport && (
          <ReportModal
            roomId={roomId}
            reporterHash={reporterHashRef.current}
            onClose={() => setShowReport(false)}
          />
        )}
      </Layout>
    );
  }

  // done / disconnected
  return (
    <Layout>
      <div className="fade-in flex flex-col items-center justify-center min-h-dvh gap-6 px-6">
        <div className="text-5xl">👋</div>
        <p className="text-[var(--paper)] text-sm font-mono">call ended</p>
        <div className="flex gap-4">
          <button
            onClick={retry}
            className="px-6 py-3 bg-[var(--signal)] text-[var(--ink)] font-mono text-sm font-semibold rounded-sm hover:bg-white transition-colors"
          >
            {retried ? "HOME" : "NEW CALL"}
          </button>
          <button
            onClick={() => { setScreen("landing"); setRetried(false); }}
            className="px-6 py-3 border border-[#2a2a2a] text-[#666] font-mono text-sm hover:text-[var(--paper)] hover:border-[var(--paper)] rounded-sm transition-colors"
          >
            HOME
          </button>
        </div>
      </div>
    </Layout>
  );
}

// Minimal layout wrapper
function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[var(--ink)] relative overflow-hidden">
      {/* Subtle grid background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div className="relative z-10">{children}</div>
    </main>
  );
}
