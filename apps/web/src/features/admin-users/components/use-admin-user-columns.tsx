/** The columns of the users table: name with a LTR e-mail, phone with badge, sign-up date, client count and last sign-in. */
import { Avatar, Badge, type TableColumn } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/shared/i18n";
import { displayName, type AdminUserRowView } from "../model/user-view";
import { EMPTY_CELL } from "./PhoneCell";

/**
 * Describes the table columns with translated headers.
 *
 * @returns The columns, in display order.
 */
export function useAdminUserColumns(): readonly TableColumn<AdminUserRowView>[] {
  const t = useTranslations("admin.users");
  return [
    {
      id: "name",
      header: t("columns.name"),
      rowHeader: true,
      card: "title",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <Avatar alt="" initials={displayName(row).slice(0, 1).toUpperCase()} className="size-9 text-sm" />
          <div className="flex min-w-0 flex-col">
            <Link href={`/admin/users/${row.id}`} className="font-semibold text-primary underline">
              {displayName(row)}
            </Link>
            {row.name && row.email ? (
              <span dir="ltr" className="text-start text-sm text-muted">
                {row.email}
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: "phone",
      header: t("columns.phone"),
      cell: (row) =>
        row.phone ? <span dir="ltr">{row.phone}</span> : <span className="text-muted">{EMPTY_CELL}</span>,
    },
    {
      id: "verified",
      header: t("columns.verified"),
      cell: (row) => (
        <Badge tone={row.phoneVerified ? "success" : "neutral"}>
          {t(row.phoneVerified ? "phone.verified" : "phone.unverified")}
        </Badge>
      ),
    },
    {
      id: "joined",
      header: t("columns.joined"),
      cell: (row) => <span className="text-muted">{row.joined}</span>,
    },
    { id: "clients", header: t("columns.clients"), cell: (row) => row.clientCount },
    {
      id: "lastSignIn",
      header: t("columns.lastSignIn"),
      cell: (row) => <span className="text-muted">{row.lastSignIn ?? EMPTY_CELL}</span>,
    },
  ];
}
