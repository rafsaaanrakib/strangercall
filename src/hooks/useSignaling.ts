/**
 * Signaling over Supabase Realtime broadcast channels.
 *
 * Flow:
 *  1. User joins the "queue" channel to find a partner.
 *  2. Two users are paired into a unique room UUID.
 *  3. They exchange WebRTC SDP/ICE over a room-specific channel.
 *  4. Room channel messages are ephemeral (broadcast only, never persisted).
 */
import { useCallback, useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { SignalMessage } from "./useWebRTC";

export type PairingStatus = "idle" | "waiting" | "paired";

interface UseSignalingOptions {
  sessionId: string;
  onPaired: (roomId: string, isCaller: boolean) => void;
  onSignal: (msg: SignalMessage) => void;
}

export function useSignaling({ sessionId, onPaired, onSignal }: UseSignalingOptions) {
  const queueChannelRef = useRef<RealtimeChannel | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const roomIdRef = useRef<string | null>(null);

  /** Join the global queue and wait for a partner */
  const joinQueue = useCallback(() => {
    // Leave any previous queue subscription
    if (queueChannelRef.current) {
      supabase.removeChannel(queueChannelRef.current);
    }

    const queueChannel = supabase.channel("queue", {
      config: { broadcast: { self: false } },
    });
    queueChannelRef.current = queueChannel;

    // Listen for pairing invitations from other users
    queueChannel.on("broadcast", { event: "pair_request" }, ({ payload }) => {
      if (payload.target !== sessionId) return;

      const roomId: string = payload.roomId;
      // Accept as callee
      queueChannel.send({
        type: "broadcast",
        event: "pair_accept",
        payload: { roomId, from: sessionId, target: payload.from },
      });

      leaveQueue();
      joinRoom(roomId, false); // callee
      onPaired(roomId, false);
    });

    // Listen for acceptance of our own pair request
    queueChannel.on("broadcast", { event: "pair_accept" }, ({ payload }) => {
      if (payload.target !== sessionId) return;
      const roomId: string = payload.roomId;
      leaveQueue();
      joinRoom(roomId, true); // caller
      onPaired(roomId, true);
    });

    // Track presence to know when someone else is waiting
    queueChannel
      .on("presence", { event: "join" }, ({ newPresences }) => {
        // When a new peer joins and we've been waiting, send a pair request
        for (const p of newPresences) {
          if (p["sessionId"] !== sessionId) {
            const roomId = crypto.randomUUID();
            queueChannel.send({
              type: "broadcast",
              event: "pair_request",
              payload: { from: sessionId, target: p["sessionId"], roomId },
            });
            break; // only invite the first one
          }
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await queueChannel.track({ sessionId });
        }
      });
  }, [sessionId, onPaired]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Join a private signaling room after pairing */
  const joinRoom = useCallback(
    (roomId: string, _isCaller: boolean) => {
      roomIdRef.current = roomId;
      const ch = supabase.channel(`room:${roomId}`, {
        config: { broadcast: { self: false } },
      });
      roomChannelRef.current = ch;

      // Relay all WebRTC signal messages to the caller hook
      ch.on("broadcast", { event: "signal" }, ({ payload }) => {
        onSignal(payload as SignalMessage);
      });

      ch.subscribe();
    },
    [onSignal]
  );

  /** Send a WebRTC signal message to the peer */
  const sendSignal = useCallback((msg: SignalMessage) => {
    roomChannelRef.current?.send({
      type: "broadcast",
      event: "signal",
      payload: msg,
    });
  }, []);

  const leaveQueue = useCallback(() => {
    if (queueChannelRef.current) {
      supabase.removeChannel(queueChannelRef.current);
      queueChannelRef.current = null;
    }
  }, []);

  /** Full cleanup on hangup */
  const leaveRoom = useCallback(() => {
    leaveQueue();
    if (roomChannelRef.current) {
      supabase.removeChannel(roomChannelRef.current);
      roomChannelRef.current = null;
    }
    roomIdRef.current = null;
  }, [leaveQueue]);

  // Clean up on unmount
  useEffect(() => () => leaveRoom(), [leaveRoom]);

  return { joinQueue, sendSignal, leaveRoom };
}
