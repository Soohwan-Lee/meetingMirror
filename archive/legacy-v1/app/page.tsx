import { FrameForm } from "@/components/meetingmirror/sections";
import { FrameIntro } from "@/components/meetingmirror/FrameIntro";

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <FrameIntro />
      <FrameForm />
    </div>
  );
}
