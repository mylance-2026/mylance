import Image from "next/image";
import Link from "next/link";

/**
 * The Mylance mark (two people forming an M). The black half sits on a dark page, so a soft
 * light glow behind it, and a thin bright edge, keep its outline readable.
 */
export function LogoMark({ className = "h-9", priority }: { className?: string; priority?: boolean }) {
  return (
    <span className={`relative inline-block aspect-[600/413] shrink-0 ${className}`}>
      <span aria-hidden className="absolute -inset-[18%] rounded-full bg-[radial-gradient(closest-side,rgba(147,197,253,0.38),rgba(96,165,250,0.12)_55%,transparent)]" />
      <Image
        src="/logo.png"
        alt=""
        width={600}
        height={413}
        priority={priority}
        className="relative h-full w-full object-contain [filter:drop-shadow(0_0_1px_rgba(255,255,255,0.55))_drop-shadow(0_0_10px_rgba(96,165,250,0.45))]"
      />
    </span>
  );
}

/** The "mylance" wordmark in the brand font, lowercase, as in the logo. */
export function Wordmark({ className = "" }: { className?: string }) {
  return <span translate="no" className={`wordmark notranslate ${className}`}>mylance</span>;
}

export function Logo({ mark = true }: { mark?: boolean }) {
  return (
    <Link href="/" translate="no" className="notranslate inline-flex shrink-0 items-center gap-2.5" aria-label="Mylance home">
      {mark && <LogoMark className="h-8" priority />}
      <span className={`wordmark leading-none ${mark ? "text-[1.55rem]" : "text-[1.7rem] translate-y-[-1px]"}`}>mylance</span>
    </Link>
  );
}
