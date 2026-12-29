/** Drizzle mirror of public.pattern_documents and public.pattern_document_versions (supabase/migrations is the source of truth). */
import type {
  DocumentVersionKind,
  PatternCategory,
  PatternDocumentListItem,
  StoredPatternDocument,
} from "@tafsila/schemas";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** public.pattern_documents (users never update the owner, the origin or the source version) */
export const patternDocuments = pgTable("pattern_documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  title: text("title").notNull(),
  category: text("category").$type<PatternCategory>(),
  originKind: text("origin_kind").$type<PatternDocumentListItem["originKind"]>().notNull(),
  sourceVersionId: uuid("source_version_id"),
  document: jsonb("document").$type<StoredPatternDocument>().notNull(),
  revision: integer("revision").notNull().default(1),
  lastVersionNo: integer("last_version_no").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

/** public.pattern_document_versions (never updated) */
export const patternDocumentVersions = pgTable("pattern_document_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").notNull(),
  ownerId: uuid("owner_id").notNull(),
  versionNo: integer("version_no").notNull(),
  kind: text("kind").$type<DocumentVersionKind>().notNull(),
  document: jsonb("document").$type<StoredPatternDocument>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});
