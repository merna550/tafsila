/** Form schema of the create/edit client dialog. Messages are keys of `clients.form.errors` in `messages/`, translated by the form. */
import { z } from "zod";

/** Longest name and notes; the same limits as the API contract in `@tafsila/schemas` (`clients.ts`). */
export const MAX_NAME_LENGTH = 120;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_AREA_LENGTH = 60;
export const MAX_TAG_LENGTH = 30;
export const MAX_TAGS = 5;

/** Keys of `clients.form.errors` that the schema uses as messages. */
export type ClientFormErrorKey =
  "nameRequired" | "nameTooLong" | "notesTooLong" | "areaTooLong" | "tagsInvalid";

/**
 * Tells whether a message is one of the schema's keys (otherwise it is text that came from the API).
 *
 * @param message - A field error message.
 * @returns True for a key of `clients.form.errors`.
 */
export function isFormErrorKey(message: string): message is ClientFormErrorKey {
  return (
    message === "nameRequired" ||
    message === "nameTooLong" ||
    message === "notesTooLong" ||
    message === "areaTooLong" ||
    message === "tagsInvalid"
  );
}

/**
 * Splits the tags field ("VIP, bride") into trimmed labels; commas (Latin or Arabic) separate them.
 *
 * @param text - The field text.
 * @returns The non-empty labels, in order.
 */
export function parseTags(text: string): string[] {
  return text
    .split(/[,،]/)
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

/** The dialog's fields. Optional ones are plain strings in the form ("" means none); tags are one comma-separated text. */
export const clientFormSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(MAX_NAME_LENGTH, "nameTooLong"),
  notes: z.string().trim().max(MAX_NOTES_LENGTH, "notesTooLong"),
  phone: z.string().trim(),
  area: z.string().trim().max(MAX_AREA_LENGTH, "areaTooLong"),
  tags: z.string().refine((text) => {
    const tags = parseTags(text);
    return tags.length <= MAX_TAGS && tags.every((tag) => tag.length <= MAX_TAG_LENGTH);
  }, "tagsInvalid"),
});

/** Values of the dialog. */
export type ClientFormValues = z.infer<typeof clientFormSchema>;

/** Starting values of an empty dialog. */
export const EMPTY_CLIENT_FORM: ClientFormValues = { name: "", notes: "", phone: "", area: "", tags: "" };

/** Body of POST /api/clients: only the fields that have a value. */
export interface CreateClientBody {
  name: string;
  notes?: string;
  phone?: string;
  area?: string;
  tags?: string[];
}

/**
 * Turns form values into the body of POST /api/clients (empty fields are left out).
 *
 * @param values - Validated form values.
 * @returns The create body.
 */
export function toCreateBody(values: ClientFormValues): CreateClientBody {
  const tags = parseTags(values.tags);
  return {
    name: values.name,
    ...(values.notes === "" ? {} : { notes: values.notes }),
    ...(values.phone === "" ? {} : { phone: values.phone }),
    ...(values.area === "" ? {} : { area: values.area }),
    ...(tags.length === 0 ? {} : { tags }),
  };
}

/** Body of PATCH /api/clients/{id}: empty fields clear the stored value. */
export interface UpdateClientBody {
  name: string;
  notes: string | null;
  phone: string | null;
  area: string | null;
  tags: string[];
}

/**
 * Turns form values into the body of PATCH /api/clients/{id} (empty fields clear: null, or [] for tags).
 *
 * @param values - Validated form values.
 * @returns The update body.
 */
export function toUpdateBody(values: ClientFormValues): UpdateClientBody {
  return {
    name: values.name,
    notes: values.notes === "" ? null : values.notes,
    phone: values.phone === "" ? null : values.phone,
    area: values.area === "" ? null : values.area,
    tags: parseTags(values.tags),
  };
}
