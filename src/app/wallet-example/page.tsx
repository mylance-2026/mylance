import type { Metadata } from "next";
import { Example } from "./example";

// Preview branch only: the wallet filled with made-up figures. Never merge this into the live branch.
export const metadata: Metadata = { title: "Wallet example", robots: { index: false, follow: false } };
export const instant = false;
export default function Page() { return <Example />; }
