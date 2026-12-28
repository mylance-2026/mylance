"use client";

import { CLIENT, FREELANCER, OWNER_ID } from "@/lib/demo/preview-seed";
import { mutate, useSession } from "@/lib/demo/store";

/** Preview site only: look at early sign-up as a new visitor, someone who joined, or the owner. */
export function SideSwitch() {
  const { user, ready } = useSession();
  const go = (id: string | null, to: string) => {
    mutate((d) => { d.sessionUserId = id; });
    document.cookie = `side=${id ?? ""};path=/`;
    location.assign(to);
  };
  const sides = [["New visitor", null, "/"], ["Client who joined", CLIENT, "/welcome"], ["Freelancer who joined", FREELANCER, "/welcome"], ["You (news list)", OWNER_ID, "/admin/news"]] as const;
  return (
    <div className="mx-3 mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-3xl border border-line bg-surface px-4 py-2 text-sm md:mx-auto md:w-[calc(100%-3rem)] md:max-w-[1344px] lg:w-[calc(100%-6rem)]">
      <p className="text-center text-xs text-muted md:text-sm"><strong className="text-fg">Preview with made-up people.</strong> No emails are sent. See Mylance as:</p>
      <div role="group" aria-label="See Mylance as" className="flex flex-wrap justify-center gap-1.5">
        {sides.map(([label, id, to]) => {
          const on = ready && (user?.id ?? null) === id;
          return <button key={label} type="button" aria-pressed={on} onClick={() => go(id, to)} className={`whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold md:text-sm ${on ? "bg-primary text-white" : "bg-fg/8 text-fg"}`}>{label}</button>;
        })}
      </div>
    </div>
  );
}
