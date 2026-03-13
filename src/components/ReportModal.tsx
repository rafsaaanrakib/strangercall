import { useState } from "react";

const CATEGORIES = [
  { emoji: "🚫", label: "harassment" },
  { emoji: "📢", label: "spam" },
  { emoji: "⚠️", label: "inappropriate" },
  { emoji: "🤖", label: "bot/fake" },
  { emoji: "🔞", label: "explicit" },
];

interface ReportModalProps {
  roomId: string;
  reporterHash: string;
  onClose: () => void;
}

export default function ReportModal({ roomId, reporterHash, onClose }: ReportModalProps) {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (category: string) => {
    setLoading(true);
    try {
      await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, category, reporterHash }),
      });
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 fade-in">
      <div className="bg-[#111] border border-[#2a2a2a] rounded-lg p-6 w-[320px] max-w-full">
        <h2 className="text-[var(--paper)] text-sm font-mono mb-1">REPORT</h2>
        <p className="text-[#666] text-xs mb-5">Select a reason. Reports are anonymous.</p>

        {sent ? (
          <div className="text-[var(--signal)] text-sm text-center py-4">
            ✓ report received
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.label}
                disabled={loading}
                onClick={() => submit(c.label)}
                className="flex items-center gap-3 text-left px-4 py-2 rounded border border-[#2a2a2a] hover:border-[var(--signal)] text-[var(--paper)] text-xs transition-colors"
              >
                <span className="text-lg">{c.emoji}</span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        )}

        <button
          onClick={onClose}
          className="mt-5 w-full text-xs text-[#555] hover:text-[var(--paper)] transition-colors"
        >
          cancel
        </button>
      </div>
    </div>
  );
}
