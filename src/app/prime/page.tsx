"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PreMeetingPrime } from "@/components/PreMeetingPrime";
import { StageNav } from "@/components/StageNav";
import { useMeetingStore } from "@/context/MeetingStore";

export default function PrimePage() {
  const router = useRouter();
  const store = useMeetingStore();

  useEffect(() => {
    if (store.hydrated && !store.me) {
      router.replace("/onboarding");
    }
  }, [router, store.hydrated, store.me]);

  if (!store.hydrated || !store.me) {
    return null;
  }

  return (
    <section className="animate-rise mx-auto max-w-2xl py-6">
      <div className="mb-8">
        <StageNav current="before" />
      </div>
      <PreMeetingPrime />
    </section>
  );
}
