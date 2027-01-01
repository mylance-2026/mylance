"use client";

import { CLIENT, FREELANCER, previewSeed } from "@/lib/demo/preview-seed";
import { mutate, useSession } from "@/lib/demo/store";

/** Preview site only: look at Mylance as a new visitor, a client or a freelancer. */
export function SideSwitch() {
  const { user, ready } = useSession();
  const go = (id: string | null, fresh = false) => {
    mutate((d) => { if (fresh) Object.assign(d, previewSeed()); d.sessionUserId = id; });
    if (fresh) localStorage.removeItem("mylance.preview.two-step");
    location.assign(id ? "/home" : "/");
  };
  const sides = [["New visitor", null], ["Client", CLIENT], ["Freelancer", FREELANCER]] as const;
  return (
    <div className="mx-3 mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-3xl border border-line bg-surface px-4 py-2 text-sm md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]">
      <p className="text-center text-xs text-muted md:text-sm"><strong className="text-fg">Preview with made-up people.</strong> Any email, password and 6 digits work. See Mylance as:</p>
      <div role="group" aria-label="See Mylance as" className="flex gap-1.5">
        {sides.map(([label, id]) => {
          const on = ready && (user?.id ?? null) === id;
          return <button key={label} type="button" aria-pressed={on} onClick={() => go(id)} className={`whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold md:text-sm ${on ? "bg-primary text-white" : "bg-fg/8 text-fg"}`}>{label}</button>;
        })}
      </div>
      <button type="button" onClick={() => go(user?.id === CLIENT || user?.id === FREELANCER ? user.id : null, true)} className="text-xs font-semibold text-accent">Start over</button>
    </div>
  );
}
