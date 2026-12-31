/** The side cards of the profile view: about the workshop, the request link, and the work details. */
import type { WorkshopProfile } from "@tafsila/schemas";
import { Badge, Button, ButtonLink, useToast } from "@tafsila/ui";
import { buildWhatsAppLink } from "@tafsila/utils";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { formatLead, formatPrice } from "../model/profile-view";

/**
 * A card with a heading and a small "Edit" link on the other side.
 *
 * @param props - Title, the edit handler and the content.
 * @returns The card.
 */
export function ViewCard({
  title,
  onEdit,
  className,
  children,
}: Readonly<{ title: string; onEdit?: () => void; className?: string; children: ReactNode }>): ReactElement {
  const t = useTranslations("workshopProfile");
  return (
    <section
      className={`flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 shadow-card ${className ?? ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold">{title}</h3>
        {onEdit ? (
          <Button type="button" variant="text" onClick={onEdit} aria-label={`${t("editLink")} · ${title}`}>
            {t("editLink")}
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/**
 * The "About the workshop" card.
 *
 * @param props - Profile and the edit handler.
 * @returns The card.
 */
export function AboutView({
  profile,
  onEdit,
}: Readonly<{ profile: WorkshopProfile; onEdit: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile.about");
  return (
    <ViewCard title={t("title")} onEdit={onEdit}>
      <p className={profile.bio ? "" : "text-muted"}>{profile.bio || t("noBio")}</p>
    </ViewCard>
  );
}

/**
 * The request link card: status, the link, copy and WhatsApp. When the link is off it says so and the edit link turns it on.
 *
 * @param props - The profile, whether links are available here, and the edit handler.
 * @returns The card.
 */
export function RequestLinkView({
  profile,
  requestLinkAvailable,
  onEdit,
}: Readonly<{ profile: WorkshopProfile; requestLinkAvailable: boolean; onEdit: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile.link");
  const { showToast } = useToast();
  const on = requestLinkAvailable && profile.requestLinkEnabled;
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/w/${profile.slug}`;
  /** Copies the full link and says so. */
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      showToast({ title: t("copied"), tone: "success" });
    } catch {
      showToast({ title: t("copyFailed"), tone: "danger" });
    }
  };
  return (
    <section
      className={`flex flex-col gap-3 rounded-lg border border-dashed p-5 ${on ? "border-saffron bg-accent-soft/40" : "border-line bg-surface"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold">{t("title")}</h3>
        <Badge tone={on ? "success" : "neutral"}>{on ? t("on") : t("off")}</Badge>
      </div>
      <p className="text-sm text-muted">{on ? t("hint") : t("offHint")}</p>
      {on ? (
        <>
          <p dir="ltr" className="break-all rounded-lg border border-line bg-surface px-3 py-3 text-start">
            {url.replace(/^https?:\/\//, "")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void copy()}>
              {t("copy")}
            </Button>
            <ButtonLink
              variant="secondary"
              href={buildWhatsAppLink(null, t("whatsappText", { link: url }))}
              target="_blank"
              rel="noreferrer"
            >
              {t("whatsapp")}
            </ButtonLink>
          </div>
        </>
      ) : (
        <div>
          <Button type="button" variant="secondary" onClick={onEdit}>
            {t("turnOn")}
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * One label and value row of the details card.
 *
 * @param props - Label and value.
 * @returns The row.
 */
function Row({ label, value }: Readonly<{ label: string; value: string }>): ReactElement {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/**
 * The "Work details" card: bulk orders, price range, lead time and visibility.
 *
 * @param props - Profile and the edit handler.
 * @returns The card.
 */
export function WorkDetailsView({
  profile,
  onEdit,
}: Readonly<{ profile: WorkshopProfile; onEdit: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile.details");
  const identity = useTranslations("workshopProfile.identity");
  const format = useFormatter();
  const none = identity("noData");
  return (
    <ViewCard title={t("title")} onEdit={onEdit}>
      <dl>
        <Row label={t("bulk")} value={profile.acceptsBulk ? t("yes") : t("no")} />
        <Row label={t("price")} value={formatPrice(profile, format.number, identity("currency")) ?? none} />
        <Row label={t("lead")} value={formatLead(profile, format.number, identity("days")) ?? none} />
        <Row label={t("visibility")} value={t("private")} />
      </dl>
    </ViewCard>
  );
}
