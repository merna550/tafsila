"use client";
/** The /profile screen: a read view (header with computed stats, about, request link, work details, portfolio bento) and the edit form it opens. */
import { Button, PageHeader, useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactElement } from "react";
import { ApiError, type Locale } from "@/shared/api";
import { DataState } from "@/shared/data-state";
import { useApiErrorHandler } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { AboutCard } from "./components/AboutCard";
import { ProfileHeader } from "./components/ProfileHeader";
import { AboutView, RequestLinkView, WorkDetailsView } from "./components/ProfileCards";
import { PortfolioSection } from "./PortfolioSection";
import { useSaveWorkshopProfile, useWorkshopProfile, useWorkshopStats } from "./hooks/use-workshop-profile";
import {
  isDirty,
  toPatch,
  toValues,
  validateProfile,
  type ProfileField,
  type ProfileProblem,
  type ProfileValues,
} from "./model/profile-form";

/** Props for {@link ProfileScreen}. */
export interface ProfileScreenProps {
  /** Public request links are on in this environment (the page reads REQUEST_LINK_PUBLIC_ENABLED); the link switch is hidden when they are off. */
  readonly requestLinkAvailable: boolean;
}

/** What the profile form keeps and does. */
interface ProfileForm {
  readonly values: ProfileValues;
  readonly problems: Partial<Record<ProfileField, ProfileProblem>>;
  readonly refusal: string | null;
  readonly dirty: boolean;
  readonly saving: boolean;
  readonly edit: (changes: Partial<ProfileValues>) => void;
  readonly save: () => Promise<void>;
}

/**
 * Keeps the form values (loaded from the profile), checks them and saves.
 *
 * @param profile - The stored profile.
 * @returns The form.
 */
function useProfileForm(profile: NonNullable<ReturnType<typeof useWorkshopProfile>["data"]>): ProfileForm {
  const t = useTranslations("workshopProfile");
  const locale = useLocale() as Locale;
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const saveProfile = useSaveWorkshopProfile();
  const [values, setValues] = useState<ProfileValues>(() => toValues(profile));
  const [problems, setProblems] = useState<Partial<Record<ProfileField, ProfileProblem>>>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  useEffect(() => setValues(toValues(profile)), [profile]);
  return {
    values,
    problems,
    refusal,
    dirty: isDirty(values, profile),
    saving: saveProfile.isPending,
    edit: (changes) => {
      setValues((current) => ({ ...current, ...changes }));
      setRefusal(null);
    },
    save: async () => {
      const found = validateProfile(values);
      setProblems(found);
      if (Object.keys(found).length > 0) return;
      try {
        await saveProfile.mutateAsync(toPatch(values));
        setRefusal(null);
        showToast({ title: t("saved"), tone: "success" });
      } catch (error) {
        if (error instanceof ApiError && ["validation", "unknown"].includes(error.kind)) {
          setRefusal(error.localizedMessage(locale));
        } else handleError(error, "action");
      }
    },
  };
}

/** The profile type the screen works with. */
type Profile = NonNullable<ReturnType<typeof useWorkshopProfile>["data"]>;

/**
 * The edit form: the existing fields with the save button; "Done" goes back to the view.
 *
 * @param props - The profile, the link flag and the way back.
 * @returns The form page.
 */
function EditProfile({
  profile,
  requestLinkAvailable,
  onDone,
}: Readonly<{ profile: Profile; requestLinkAvailable: boolean; onDone: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile");
  const form = useProfileForm(profile);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("editTitle")}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={onDone}>
              {t("done")}
            </Button>
            <Button type="button" onClick={() => void form.save()} disabled={form.saving || !form.dirty}>
              {form.saving ? t("saving") : t("save")}
            </Button>
          </>
        }
      />
      {form.refusal ? (
        <p role="alert" className="text-danger">
          {form.refusal}
        </p>
      ) : null}
      <div className="max-w-3xl">
        <AboutCard
          values={form.values}
          problems={form.problems}
          onChange={form.edit}
          slugLocked={profile.slugLocked}
          requestLinkAvailable={requestLinkAvailable}
        />
      </div>
    </div>
  );
}

/**
 * The read view in the layout of the reference image: header, then the right column (about, portfolio) and the left one (request link, details).
 *
 * @param props - The profile, the link flag and the edit handler.
 * @returns The view.
 */
function ViewProfile({
  profile,
  requestLinkAvailable,
  onEdit,
}: Readonly<{ profile: Profile; requestLinkAvailable: boolean; onEdit: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile");
  const stats = useWorkshopStats();
  const on = requestLinkAvailable && profile.requestLinkEnabled;
  return (
    <div className="flex flex-col gap-6">
      <ProfileHeader
        profile={profile}
        stats={stats.data}
        onEdit={onEdit}
        previewHref={on ? `/w/${profile.slug}` : null}
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <AboutView profile={profile} onEdit={onEdit} />
          <PortfolioSection />
        </div>
        <div className="flex flex-col gap-6">
          <RequestLinkView profile={profile} requestLinkAvailable={requestLinkAvailable} onEdit={onEdit} />
          <WorkDetailsView profile={profile} onEdit={onEdit} />
          <p className="text-sm text-muted">{t("identity.statsNote")}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * The loaded screen: the view, or the edit form after an edit action.
 *
 * @param props - The profile and the link flag.
 * @returns The page body.
 */
function LoadedProfile({
  profile,
  requestLinkAvailable,
}: Readonly<{ profile: Profile } & ProfileScreenProps>): ReactElement {
  const [editing, setEditing] = useState(false);
  return editing ? (
    <EditProfile
      profile={profile}
      requestLinkAvailable={requestLinkAvailable}
      onDone={() => setEditing(false)}
    />
  ) : (
    <ViewProfile
      profile={profile}
      requestLinkAvailable={requestLinkAvailable}
      onEdit={() => setEditing(true)}
    />
  );
}

/**
 * Loads the profile and renders the screen, or the loading and error states.
 *
 * @param props - The link flag.
 * @returns The screen.
 */
export function ProfileScreen({ requestLinkAvailable }: Readonly<ProfileScreenProps>): ReactElement {
  const profile = useWorkshopProfile();
  const locale = useLocale() as AppLocale;
  return (
    <div dir={DIRECTION[locale]}>
      <DataState
        isPending={profile.isPending}
        error={profile.error}
        isEmpty={false}
        onRetry={() => void profile.refetch()}
      >
        {profile.data ? (
          <LoadedProfile profile={profile.data} requestLinkAvailable={requestLinkAvailable} />
        ) : null}
      </DataState>
    </div>
  );
}
