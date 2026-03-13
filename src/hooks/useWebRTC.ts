/**
 * useWebRTC — manages the RTCPeerConnection lifecycle.
 *
 * Signaling flow:
 *  1. init()             — request mic, create PeerConnection
 *  2. createOffer()      — caller generates SDP offer
 *  3. handleOffer()      — callee receives offer, creates answer
 *  4. handleAnswer()     — caller receives answer
 *  5. handleCandidate()  — both sides trickle ICE candidates
 *  6. hangup()           — close and release all resources
 */
import { useCallback, useRef, useState } from "react";

export type RTCStatus =
  | "idle"
  | "waiting"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

// Public STUN servers – free, no credentials needed
const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

// Inject optional TURN server from env
function getIceServers(): RTCIceServer[] {
  const servers = [...ICE_SERVERS];
  const turn = process.env.NEXT_PUBLIC_TURN_URL;
  if (turn) {
    servers.push({
      urls: turn,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return servers;
}

export function useWebRTC() {
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<RTCStatus>("idle");
  const [muted, setMuted] = useState(false);

  // Expose a callback so signaling layer can feed ICE candidates / SDP
  const onSignal = useRef<((msg: SignalMessage) => void) | null>(null);

  /** Acquire mic and create peer connection */
  const init = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      pcRef.current = pc;

      // Add local audio track
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      // Play remote audio in a hidden <audio> element
      pc.ontrack = (e) => {
        let audio = document.getElementById("__rc_audio") as HTMLAudioElement | null;
        if (!audio) {
          audio = document.createElement("audio");
          audio.id = "__rc_audio";
          audio.autoplay = true;
          audio.hidden = true;
          document.body.appendChild(audio);
        }
        audio.srcObject = e.streams[0];
      };

      // Forward ICE candidates to signaling layer
      pc.onicecandidate = (e) => {
        if (e.candidate && onSignal.current) {
          onSignal.current({ type: "candidate", candidate: e.candidate.toJSON() });
        }
      };

      pc.onconnectionstatechange = () => {
        const s = pc.connectionState;
        if (s === "connected") setStatus("connected");
        if (s === "failed" || s === "closed") setStatus("disconnected");
      };

      return pc;
    } catch (err) {
      console.error("getUserMedia error", err);
      setStatus("error");
      throw err;
    }
  }, []);

  /** Caller: create offer */
  const createOffer = useCallback(async () => {
    const pc = pcRef.current!;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    return offer;
  }, []);

  /** Callee: receive offer, create answer */
  const handleOffer = useCallback(async (offer: RTCSessionDescriptionInit) => {
    const pc = pcRef.current!;
    
    // Check if we're already processing an offer
    if (pc.signalingState !== "stable") {
      console.warn("Cannot handle offer - peer connection not in stable state:", pc.signalingState);
      return null;
    }
    
    await pc.setRemoteDescription(offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer;
  }, []);

  /** Caller: receive answer */
  const handleAnswer = useCallback(async (answer: RTCSessionDescriptionInit) => {
    const pc = pcRef.current;
    if (!pc) return;
    
    // Only set remote description if we're waiting for an answer
    if (pc.signalingState !== "have-local-offer") {
      console.warn("Cannot handle answer - peer connection not in have-local-offer state:", pc.signalingState);
      return;
    }
    
    await pc.setRemoteDescription(answer);
  }, []);

  /** Both sides: receive ICE candidate */
  const handleCandidate = useCallback(async (candidate: RTCIceCandidateInit) => {
    try {
      await pcRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (_) {
      // Ignore benign race-condition errors
    }
  }, []);

  /** Toggle microphone mute */
  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => (t.enabled = !t.enabled));
    setMuted((m) => !m);
  }, []);

  /** Clean up everything */
  const hangup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    const audio = document.getElementById("__rc_audio") as HTMLAudioElement | null;
    if (audio) { audio.srcObject = null; audio.remove(); }
    setStatus("idle");
    setMuted(false);
  }, []);

  return {
    status,
    setStatus,
    muted,
    init,
    createOffer,
    handleOffer,
    handleAnswer,
    handleCandidate,
    toggleMute,
    hangup,
    onSignal,
  };
}

export interface SignalMessage {
  type: "offer" | "answer" | "candidate" | "bye";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
