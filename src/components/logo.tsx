import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" translate="no" className="notranslate inline-flex shrink-0 items-center gap-2.5 font-bold tracking-tight" aria-label="Mylance home">
      <span aria-hidden className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#8dbbff] via-primary to-[#1d4ed8] text-sm font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_6px_18px_-6px_rgba(59,130,246,0.9)]">
        M
      </span>
      <span className="text-lg tracking-[0.08em]">MYLANCE</span>
    </Link>
  );
}
