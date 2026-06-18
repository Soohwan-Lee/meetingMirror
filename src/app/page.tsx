import { FrameForm } from "@/components/meetingmirror/sections";

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <details
        open
        className="border border-stone-200 bg-[#fdfbf7] [&_summary::-webkit-details-marker]:hidden"
      >
        <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-semibold text-stone-950">
          New here? How MeetingMirror works
          <span className="text-xs font-normal text-stone-500">tap to hide</span>
        </summary>
        <div className="space-y-3 border-t border-stone-200 px-4 py-3 text-sm leading-6 text-stone-700">
          <p>
            Paste a meeting transcript and pick <strong>one person to focus
            on</strong>. MeetingMirror then gives you two things:
          </p>
          <ol className="ml-4 list-decimal space-y-1">
            <li>
              <strong>An honest read</strong> — how that person came across in
              the meeting. A starting point, not a final verdict.
            </li>
            <li>
              <strong>A profile you build yourself</strong> — you go through the
              key moments and tell the AI whether it read each one right
              (confirm, revise, or reject). Your answers shape the profile.
            </li>
          </ol>
          <p>
            Six quick steps, shown in the bar at the top. Nothing is final until
            you shape it — so there are no wrong answers, just your perspective.
          </p>
        </div>
      </details>
      <FrameForm />
    </div>
  );
}
