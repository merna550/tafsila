/** One request in the drawer: photos, name and time, the piece, the note, tags and the three actions (accept and price, ask on WhatsApp, decline). */
import type { IncomingRequest } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { requestAge, requestTags, type RequestAge, type RequestTag } from "../model/request-view";
import { RequestPhotos } from "./RequestPhotos";

/** Props for {@link RequestCard}. */
export interface RequestCardProps {
  /** The request. */
  readonly request: IncomingRequest;
  /** The current instant, so every card of a screen shares one clock. */
  readonly now: Date;
  /** Starts accepting and pricing. */
  readonly onAccept: () => void;
  /** Opens WhatsApp with the reply template. */
  readonly onAsk: () => void;
  /** Starts declining. */
  readonly onDecline: () => void;
}

/** Notes longer than this many characters get a "show more" button. */
const LONG_NOTE = 140;

/**
 * The translated age of a request ("2 hours ago").
 *
 * @param age - The age.
 * @returns The text.
 */
function useAgeText(age: RequestAge): string {
  const t = useTranslations("requests.card.ago");
  return age.unit === "now" ? t("now") : t(age.unit, { count: age.count });
}

/**
 * The translated text of one tag.
 *
 * @param tag - The tag.
 * @returns The text.
 */
function useTagText(tag: RequestTag): string {
  const t = useTranslations("requests.tags");
  const format = useFormatter();
  if (tag.kind === "photos") return t("photos", { count: tag.count });
  if (tag.kind === "measurements") return t("measurements");
  return t("neededBy", {
    date: format.dateTime(new Date(`${tag.date}T12:00:00`), { day: "numeric", month: "long" }),
  });
}

/**
 * One tag pill.
 *
 * @param props - The tag.
 * @returns The pill.
 */
function Tag({ tag }: Readonly<{ tag: RequestTag }>): ReactElement {
  return <li className="rounded-md bg-surface-hover px-2 py-1 text-xs text-muted">{useTagText(tag)}</li>;
}

/**
 * The note, cut to three lines with a button to read it all when it is long.
 *
 * @param props - The note.
 * @returns The paragraph, and the button when needed.
 */
function Note({ note }: Readonly<{ note: string }>): ReactElement {
  const t = useTranslations("requests.card");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-1">
      <p className={`whitespace-pre-line break-words text-sm text-muted ${open ? "" : "line-clamp-3"}`}>
        {note}
      </p>
      {note.length > LONG_NOTE ? (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="min-h-11 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          {open ? t("showLess") : t("showMore")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Renders a request card.
 *
 * @param props - The request and its three actions.
 * @returns The list item.
 */
export function RequestCard({
  request,
  now,
  onAccept,
  onAsk,
  onDecline,
}: Readonly<RequestCardProps>): ReactElement {
  const t = useTranslations("requests.card");
  const ago = useAgeText(requestAge(request.createdAt, now));
  const tags = requestTags(request);
  return (
    <li
      data-testid="request-card"
      className="flex flex-col gap-4 rounded-lg border border-transparent shadow-card bg-surface p-4 sm:flex-row"
    >
      <RequestPhotos request={request} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold text-text">{request.name}</h3>
          <span className="shrink-0 text-xs text-muted">{ago}</span>
        </div>
        <p className="text-base text-text">{request.piece}</p>
        {request.note ? <Note note={request.note} /> : null}
        {tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Tag key={tag.kind} tag={tag} />
            ))}
          </ul>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Button onClick={onAccept}>{t("accept")}</Button>
          <Button variant="secondary" onClick={onAsk}>
            {t("ask")}
          </Button>
          <Button variant="ghost" className="text-danger" onClick={onDecline}>
            {t("decline")}
          </Button>
        </div>
      </div>
    </li>
  );
}
