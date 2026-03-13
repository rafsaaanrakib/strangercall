import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-[var(--ink)] flex flex-col items-center justify-center gap-6 font-mono px-6">
      <div className="text-6xl">📻</div>
      <div className="text-center">
        <p className="text-xs tracking-[0.3em] text-[#444] mb-2">404</p>
        <h1 className="text-2xl text-[var(--paper)]">no signal here</h1>
        <p className="text-[#555] text-sm mt-2">this page doesn&apos;t exist</p>
      </div>
      <Link
        href="/"
        className="px-6 py-3 bg-[var(--signal)] text-[var(--ink)] text-sm font-semibold rounded-sm hover:bg-white transition-colors"
      >
        GO HOME
      </Link>
    </main>
  );
}
