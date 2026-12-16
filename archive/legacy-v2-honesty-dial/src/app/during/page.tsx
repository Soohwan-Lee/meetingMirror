"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DuringMeeting } from "@/components/DuringMeeting";
import { useMeetingStore } from "@/context/MeetingStore";

export default function DuringPage() {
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

  return <DuringMeeting />;
}
