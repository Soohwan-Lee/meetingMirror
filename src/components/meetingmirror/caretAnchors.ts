import type { Lang } from "@/i18n/messages";

/*
 * Where the insertion caret sits in each sample line, keyed by the line's
 * first open condition. The mark goes right after the phrase. Custom notes,
 * or a phrase that is missing or repeated, fall back to the end of the line.
 */
const CARET_AFTER: Record<string, Record<Lang, string>> = {
  "pilot-cond-1": { ko: "열기로 정하고", en: "in the office lounge" },
  "pilot-cond-2": { ko: "열기로 정하고", en: "in the office lounge" },
  "pilot-cond-3": { ko: "사내 라운지로 유지하고", en: "match Wednesday's date," },
  "pilot-cond-4": { ko: "순서로 정리하고", en: "to the demo booths" },
  "pilot-cond-5": { ko: "순서로 정리하고", en: "to the demo booths" },
  "critique-cond-1": { ko: "3단계 참여 안내를", en: "participation guide" },
  "critique-cond-2": { ko: "열자마자 띄우기로 함", en: "open the sale page" },
  "critique-cond-3": { ko: "작성해 공유하고", en: "one full draft pass" },
  "advisor-cond-1": { ko: "게임을 추가하기로 함", en: "evening team quiz game" },
  "advisor-cond-2": { ko: "모두 유지하고", en: "group discussion questions" },
  "advisor-cond-3": { ko: "전화해 확인하기로 마침", en: "about the hall change" },
  "incident-cond-1": { ko: "먼저 앞당기기로 하고", en: "moving up the order cutoff" },
  "incident-cond-2": { ko: "오늘 먼저 올리고", en: "cutoff notice today" },
  "incident-cond-3": { ko: "공유하기로 정리하고", en: "once the notice posts," },
};

/** Split a line at its caret: [before, after]. `after` is empty when the mark goes last. */
export function splitAtCaret(text: string, conditionId: string | undefined, lang: Lang): [string, string] {
  const phrase = conditionId ? CARET_AFTER[conditionId]?.[lang] : undefined;
  if (phrase) {
    const at = text.indexOf(phrase);
    if (at >= 0 && text.indexOf(phrase, at + 1) < 0) {
      const cut = at + phrase.length;
      return [text.slice(0, cut), text.slice(cut).trimStart()];
    }
  }
  return [text.trimEnd(), ""];
}
