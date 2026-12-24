import { BandSkeleton } from "@/components/page-band";
import { ResultsSkeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 md:pt-6 lg:px-12">
      <BandSkeleton large />
      <div className="py-6"><ResultsSkeleton /></div>
    </div>
  );
}
