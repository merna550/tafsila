"use client";
/** The client's approval page: the spec she is asked to agree to, "approve, start cutting", "I have a note", and the states after. No account, no shell. */
import { ApiError } from "@/shared/api";
import { isValidApprovalToken } from "@tafsila/schemas";
import { Button, Card, EmptyState, Skeleton } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { NoteForm } from "./components/NoteForm";
import { SpecRows } from "./components/SpecRows";
import { useApprovalStep, usePublicApproval } from "./hooks/use-client-approval";

/** Props for {@link ClientApprovalScreen}. */
export interface ClientApprovalScreenProps {
  /** The token from the URL. */
  readonly token: string;
}

/**
 * The "link no longer valid" state: a wrong, malformed, expired or replaced link all read the same.
 *
 * @returns The message.
 */
function InvalidLink(): ReactElement {
  const t = useTranslations("clientApproval.invalid");
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-6">
      <EmptyState title={t("title")} description={t("body")} />
    </main>
  );
}

/**
 * Renders the page for one link; a text that cannot be a token never reaches the API.
 *
 * @param props - The token.
 * @returns The page content.
 */
export function ClientApprovalScreen({ token }: Readonly<ClientApprovalScreenProps>): ReactElement {
  return isValidApprovalToken(token) ? <ApprovalContent token={token} /> : <InvalidLink />;
}

/**
 * Loads the link and renders its spec or its failure.
 *
 * @param props - A well-formed token.
 * @returns The page content.
 */
function ApprovalContent({ token }: Readonly<ClientApprovalScreenProps>): ReactElement {
  const t = useTranslations("clientApproval");
  const query = usePublicApproval(token);
  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (query.isError || !query.data) {
    if (query.error instanceof ApiError && query.error.code === "NOT_FOUND") return <InvalidLink />;
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-6">
        <EmptyState title={t("error.title")} description={t("error.body")} />
      </main>
    );
  }
  const { status, snapshot, photoUrl, workshopName } = query.data;
  const approved = status === "approved";
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
      <p className="text-sm text-muted">{workshopName}</p>
      <h1 className="text-2xl font-bold text-text">{approved ? t("approved.title") : t("title")}</h1>
      <Card>
        {photoUrl ? (
          <img src={photoUrl} alt={t("photoAlt")} className="max-h-72 w-full rounded-md object-cover" />
        ) : null}
        <SpecRows snapshot={snapshot} />
      </Card>
      {approved ? (
        <div role="status" className="rounded-lg border border-border bg-surface p-4 text-text">
          {t("approved.body", { workshop: workshopName })}
        </div>
      ) : (
        <Actions token={token} noted={status === "noted"} />
      )}
      <p className="text-sm text-muted">{t("caution")}</p>
    </main>
  );
}

/** Props for {@link Actions}. */
interface ActionsProps {
  readonly token: string;
  /** Whether a note was already sent. */
  readonly noted: boolean;
}

/**
 * The two things the client can do: approve, or leave a note.
 *
 * @param props - The token and whether a note was sent.
 * @returns The buttons and the note form.
 */
function Actions({ token, noted }: Readonly<ActionsProps>): ReactElement {
  const t = useTranslations("clientApproval");
  const approve = useApprovalStep(token, "approve");
  const note = useApprovalStep(token, "note");
  const [noteOpen, setNoteOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Button type="button" disabled={approve.isPending} onClick={() => approve.mutate("")}>
        {approve.isPending ? t("approving") : t("approve")}
      </Button>
      {approve.isError ? (
        <p role="alert" className="text-sm text-danger">
          {t("approveFailed")}
        </p>
      ) : null}
      {noted ? (
        <p role="status" className="text-sm font-semibold text-text">
          {t("note.thanks")}
        </p>
      ) : null}
      {noteOpen ? (
        <NoteForm onSend={(text) => note.mutate(text)} pending={note.isPending} failed={note.isError} />
      ) : (
        <Button type="button" variant="secondary" onClick={() => setNoteOpen(true)}>
          {t("note.open")}
        </Button>
      )}
    </div>
  );
}
