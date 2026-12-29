/** Domain errors: every code lives in ERROR_CATALOGUE with bilingual messages; the error handler maps them to HTTP (ADR-030). */

import type { MeasurementIssueDto, ValidationReport } from "@tafsila/schemas";
import type { CsvProblem } from "@tafsila/utils";

/** One entry of the error catalogue: what the user sees and what the team needs to fix it. */
export interface ErrorDefinition {
  /** HTTP status the error maps to. */
  readonly status: number;
  /** Default message shown to Arabic users. */
  readonly messageAr: string;
  /** Default message shown to English users and written to logs. */
  readonly messageEn: string;
}

/**
 * The single list of error codes the API may return. Add a code here, then add its row to docs/errors.md;
 * the catalogue test fails when a thrown code is missing from either place.
 */
export const ERROR_CATALOGUE = {
  VALIDATION_FAILED: {
    status: 400,
    messageAr: "في بيانات غير صحيحة، راجعي الحقول وحاولي مرة أخرى",
    messageEn: "Some fields are invalid",
  },
  UNAUTHENTICATED: {
    status: 401,
    messageAr: "انتهت الجلسة، سجّلي الدخول مرة أخرى",
    messageEn: "Sign-in required or session expired",
  },
  FORBIDDEN: {
    status: 403,
    messageAr: "ليس لديك صلاحية لهذا الإجراء",
    messageEn: "You do not have permission for this action",
  },
  MEASUREMENTS_INVALID: {
    status: 422,
    messageAr: "القياسات غير منطقية، راجعي القياسات المحددة وحاولي مرة أخرى",
    messageEn: "The measurements are impossible, check the highlighted values",
  },
  PATTERN_INVALID: {
    status: 422,
    messageAr: "التصميم مع هذه القياسات لا يمكن رسمه كباترون، راجعي تقرير التحقق",
    messageEn: "The pattern engine refused this design with these measurements, see the validation report",
  },
  NOT_FOUND: {
    status: 404,
    messageAr: "العنصر المطلوب غير موجود",
    messageEn: "Resource not found",
  },
  ORDER_PAID_TOO_HIGH: {
    status: 422,
    messageAr: "المبلغ المدفوع لا يمكن أن يزيد عن سعر الطلب",
    messageEn: "The paid amount cannot be more than the order price",
  },
  PAID_FIELD_MOVED: {
    status: 422,
    messageAr: "المدفوع لا يتغير من تعديل الطلب. سجّلي دفعة جديدة من صفحة الطلب",
    messageEn:
      "The paid amount is no longer edited on the order; record a payment with POST /api/orders/{id}/payments",
  },
  CHANGE_REQUEST_REQUIRED: {
    status: 422,
    messageAr: "الطلب موافَق عليه. أي تغيير في السعر أو الموعد أو القماش يحتاج طلب تغيير وموافقة جديدة",
    messageEn:
      "The client approved this order; changing the price, due date, fabric or pattern version needs a change request (POST /api/orders/{id}/change-requests)",
  },
  ORDER_ALREADY_APPROVED: {
    status: 409,
    messageAr: "الطلب موافَق عليه بالفعل. أي تغيير يتم من طلب تغيير وليس برابط جديد",
    messageEn:
      "The order is already approved; make a change request (POST /api/orders/{id}/change-requests) instead of a new link",
  },
  CHANGE_REQUEST_NOT_NEEDED: {
    status: 409,
    messageAr: "الطلب لسه ما اتوافقش عليه. عدّلي الطلب مباشرة وابعتي رابط جديد",
    messageEn: "The order is not approved yet; edit it directly (PATCH /api/orders/{id}) and send a new link",
  },
  REPORT_NOT_FOUND: {
    status: 404,
    messageAr: "التقرير غير موجود",
    messageEn: "Report not found",
  },
  STOCK_ITEM_NOT_FOUND: {
    status: 404,
    messageAr: "الصنف غير موجود في المخزن",
    messageEn: "Stock item not found",
  },
  STOCK_NOT_ENOUGH: {
    status: 409,
    messageAr: "الكمية في المخزن أقل من المطلوب",
    messageEn: "The item holds less than the movement takes",
  },
  STOCK_ITEM_HAS_MOVEMENTS: {
    status: 409,
    messageAr: "الصنف له حركات سابقة ولا يمكن حذفه، أخفيه بدلاً من ذلك",
    messageEn: "The item has movements and cannot be deleted; archive it instead (PATCH with archived: true)",
  },
  STOCK_ITEM_ARCHIVED: {
    status: 409,
    messageAr: "الصنف مخفي، أعيدي إظهاره قبل تسجيل حركة عليه",
    messageEn: "The item is archived; restore it before recording a movement",
  },
  ORDER_PAYMENT_NOT_FOUND: {
    status: 404,
    messageAr: "الدفعة غير موجودة",
    messageEn: "Payment not found",
  },
  ORDER_PAYMENT_VOIDED: {
    status: 409,
    messageAr: "هذه الدفعة ملغاة بالفعل",
    messageEn: "This payment is already voided",
  },
  PAYMENT_DATE_IN_FUTURE: {
    status: 422,
    messageAr: "تاريخ الدفعة لا يمكن أن يكون في المستقبل",
    messageEn: "The payment date cannot be in the future",
  },
  WORKSHOP_SLUG_TAKEN: {
    status: 409,
    messageAr: "رابط الورشة ده مستخدم، اختاري رابطًا آخر",
    messageEn: "This workshop link is already taken, choose another",
  },
  WORKSHOP_SLUG_INVALID: {
    status: 422,
    messageAr:
      "رابط الورشة لازم يكون من 3 إلى 30 حرفًا إنجليزيًا صغيرًا أو أرقامًا أو شرطة، وليس كلمة محجوزة",
    messageEn:
      "The workshop link must be 3 to 30 lower case letters, digits or hyphens, and not a reserved word",
  },
  WORKSHOP_SLUG_LOCKED: {
    status: 409,
    messageAr: "رابط الورشة لا يتغير بعد تشغيل رابط الطلبات، حتى لا تتعطل الروابط المشاركة",
    messageEn:
      "The workshop link cannot change once the request link has been on, so shared links keep working",
  },
  CLIENT_HAS_ORDERS: {
    status: 409,
    messageAr: "لا يمكن حذف عميلة لها طلبات. احذفي طلباتها أولاً",
    messageEn: "A client with orders cannot be deleted; delete the orders first",
  },
  CLIENT_PHONE_INVALID: {
    status: 422,
    messageAr: "رقم الهاتف غير صحيح. اكتبي رقم محمول مصري مثل 010 1234 5678 أو رقمًا دوليًا يبدأ بـ +",
    messageEn: "Enter an Egyptian mobile such as 010 1234 5678, or an international number starting with +",
  },
  CLIENT_PHONE_TAKEN: {
    status: 409,
    messageAr: "يوجد عميلة أخرى بنفس رقم الهاتف",
    messageEn: "Another client already has this phone number",
  },
  CLIENT_LIMIT_REACHED: {
    status: 409,
    messageAr: "وصلتِ لحد العميلات في باقتك. اختاري عددًا أقل أو رقّي الباقة",
    messageEn: "This would go over your plan's client limit; import fewer or upgrade",
  },
  SIZE_CHART_NOT_FOUND: {
    status: 404,
    messageAr: "جدول المقاسات غير متاح حالياً",
    messageEn: "No default size chart is available",
  },
  AUTH_INVALID_CREDENTIALS: {
    status: 401,
    messageAr: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    messageEn: "The email or password is incorrect",
  },
  AUTH_EMAIL_NOT_CONFIRMED: {
    status: 401,
    messageAr: "لم يتم تأكيد البريد الإلكتروني بعد. يمكن فتح الرابط الذي وصل إلى البريد",
    messageEn: "The email is not confirmed yet. Open the link we sent to your inbox",
  },
  AUTH_EMAIL_TAKEN: {
    status: 409,
    messageAr: "هذا البريد الإلكتروني مسجّل بطريقة أخرى. يمكن تسجيل الدخول بحساب Google",
    messageEn: "This email is registered another way. Try signing in with Google",
  },
  AUTH_WEAK_PASSWORD: {
    status: 400,
    messageAr: "كلمة المرور قصيرة. يلزم 8 أحرف على الأقل",
    messageEn: "The password is too short. Use at least 8 characters",
  },
  AUTH_LINK_INVALID: {
    status: 400,
    messageAr: "الرابط غير صالح أو انتهت صلاحيته. يمكن طلب رابط جديد",
    messageEn: "The link is invalid or has expired. Request a new one",
  },
  PHONE_INVALID: {
    status: 400,
    messageAr: "رقم الهاتف غير صحيح. يُكتب رقم محمول مصري يبدأ بـ 010 أو 011 أو 012 أو 015",
    messageEn: "Enter an Egyptian mobile number starting with 010, 011, 012 or 015",
  },
  PHONE_TEST_ONLY: {
    status: 400,
    messageAr: "تُقبل أرقام الاختبار فقط في هذه البيئة",
    messageEn: "Only test numbers work in this environment",
  },
  PHONE_ALREADY_USED: {
    status: 409,
    messageAr: "هذا الرقم مستخدم في حساب آخر. لكل رقم تجربة مجانية واحدة",
    messageEn: "This number is used by another account. Each number gets one free trial",
  },
  PHONE_ALREADY_VERIFIED: {
    status: 409,
    messageAr: "رقم الهاتف مؤكَّد بالفعل",
    messageEn: "Your phone number is already verified",
  },
  PHONE_CODE_INVALID: {
    status: 400,
    messageAr: "رمز التأكيد غير صحيح أو انتهت صلاحيته",
    messageEn: "The code is wrong or has expired",
  },
  PHONE_RESEND_TOO_SOON: {
    status: 429,
    messageAr: "يمكن طلب رمز جديد بعد دقيقة",
    messageEn: "You can ask for a new code in a minute",
  },
  PHONE_TOO_MANY_ATTEMPTS: {
    status: 429,
    messageAr: "محاولات كثيرة. يمكن المحاولة مرة أخرى بعد قليل",
    messageEn: "Too many attempts. Try again later",
  },
  PHONE_SEND_FAILED: {
    status: 502,
    messageAr: "تعذّر إرسال الرمز. يمكن المحاولة مرة أخرى",
    messageEn: "We could not send the code. Try again",
  },
  ACCOUNT_DELETE_FORBIDDEN: {
    status: 403,
    messageAr: "لا يمكن حذف حساب المشرف من التطبيق",
    messageEn: "An admin account cannot be deleted from the app",
  },
  SIZE_CHART_INVALID: {
    status: 422,
    messageAr: "جدول المقاسات فيه قيم غير منطقية، راجعي الخانات المحددة",
    messageEn: "The size chart has impossible values, check the highlighted cells",
  },
  SIZE_CHART_CSV_INVALID: {
    status: 422,
    messageAr: "ملف المقاسات فيه أخطاء، راجعي السطور المذكورة",
    messageEn: "The size chart file has errors; check the listed lines",
  },
  FABRIC_NOT_FOUND: {
    status: 404,
    messageAr: "الخامة غير موجودة في الكتالوج",
    messageEn: "That fabric is not in the catalogue",
  },
  FABRIC_RULE_NOT_FOUND: {
    status: 404,
    messageAr: "قاعدة الترشيح غير موجودة",
    messageEn: "That recommendation rule does not exist",
  },
  FABRIC_RULE_INVALID: {
    status: 422,
    messageAr: "القاعدة فيها شرط غير معروف، راجعي الحقول المحددة",
    messageEn: "The rule has an unknown path or value, check the highlighted fields",
  },
  FABRIC_CALC_INVALID: {
    status: 422,
    messageAr: "حساب القماش غير صالح: الأطوال تكون بالمتر وبمضاعفات 0.1",
    messageEn: "The fabric calculation is invalid: lengths are positive metres in steps of 0.1",
  },
  FABRIC_ID_TAKEN: {
    status: 409,
    messageAr: "يوجد عنصر بنفس الرمز بالفعل، اختاري رمزا آخر",
    messageEn: "An item with this id already exists, choose another id",
  },
  RATE_LIMITED: {
    status: 429,
    messageAr: "طلبات كتير، حاولي مرة أخرى بعد شوية",
    messageEn: "Too many requests, retry later",
  },
  REQUESTS_LIMIT_REACHED: {
    status: 429,
    messageAr: "الورشة وصلت للحد اليومي من الطلبات، جربي بكرة",
    messageEn: "This workshop reached today's limit of requests, try again tomorrow",
  },
  REQUEST_ALREADY_HANDLED: {
    status: 409,
    messageAr: "الطلب ده اتقبل أو اتعتذر عنه قبل كده",
    messageEn: "This request was already accepted or declined",
  },
  PHOTO_FRONT_REQUIRED: {
    status: 422,
    messageAr: "الصورة الأمامية مطلوبة، أضيفي صورة أمامية للقطعة",
    messageEn: "A front photo is required, add a front photo of the garment",
  },
  PHOTO_TOO_LARGE: {
    status: 413,
    messageAr: "حجم الصورة كبير، الحد الأقصى 10 ميجابايت",
    messageEn: "The photo is too large, the limit is 10 MB",
  },
  PHOTO_TYPE_NOT_ALLOWED: {
    status: 415,
    messageAr: "نوع الصورة غير مدعوم، استخدمي JPG أو PNG أو WebP",
    messageEn: "This photo type is not supported, use JPG, PNG or WebP",
  },
  PHOTO_LIMIT_REACHED: {
    status: 422,
    messageAr: "الحد الأقصى 3 صور لكل تصميم",
    messageEn: "A design holds at most 3 photos",
  },
  PHOTO_NOT_FOUND: {
    status: 404,
    messageAr: "الصورة غير موجودة",
    messageEn: "That photo does not exist",
  },
  ORDER_PHOTO_LIMIT: {
    status: 409,
    messageAr: "الحد الأقصى 6 صور لكل طلب، احذفي صورة قبل إضافة غيرها",
    messageEn: "An order holds at most 6 photos, remove one before adding another",
  },
  FIT_NO_PATTERN: {
    status: 409,
    messageAr: "الطلب غير مربوط بباترون، يمكن حفظ التعديلات كملاحظة فقط",
    messageEn: "This order has no linked pattern, so corrections can only be saved as notes",
  },
  FIT_CORRECTIONS_CHANGED: {
    status: 409,
    messageAr: "تغيّرت التعديلات أثناء التطبيق، حدّثي الصفحة وحاولي مرة أخرى",
    messageEn: "The corrections changed while they were being applied, reload and try again",
  },
  FIT_NOTHING_TO_APPLY: {
    status: 409,
    messageAr: "لا توجد تعديلات لتطبيقها على الباترون",
    messageEn: "There are no pending corrections to apply to the pattern",
  },
  FIT_PHOTO_NOT_FOUND: {
    status: 404,
    messageAr: "صورة البروفة غير موجودة",
    messageEn: "That fitting photo does not exist",
  },
  ORDER_PHOTO_NOT_FOUND: {
    status: 404,
    messageAr: "صورة الطلب غير موجودة",
    messageEn: "That order photo does not exist",
  },
  PORTFOLIO_LIMIT: {
    status: 409,
    messageAr: "الحد الأقصى 24 صورة في معرض الأعمال، يمكن حذف صورة قبل إضافة غيرها",
    messageEn: "A portfolio holds at most 24 photos, remove one before adding another",
  },
  PORTFOLIO_DUPLICATE: {
    status: 409,
    messageAr: "هذه الصورة موجودة بالفعل في معرض الأعمال",
    messageEn: "That photo is already in the portfolio",
  },
  CATEGORY_NOT_SUPPORTED: {
    status: 422,
    messageAr: "النوع ده لسه مش متاح، هنضيفه قريبا. جربي فستان أو جيبة أو بلوزة",
    messageEn: "This garment type is coming soon. Try a dress, a skirt or a blouse",
  },
  ANALYSIS_IN_PROGRESS: {
    status: 409,
    messageAr: "التحليل شغال بالفعل لهذا التصميم، استني النتيجة",
    messageEn: "An analysis is already running for this design, wait for its result",
  },
  AI_DAILY_LIMIT: {
    status: 429,
    messageAr: "وصلتي للحد اليومي من تحليل الصور، جربي بكرة",
    messageEn: "You reached today's limit of photo analyses, try again tomorrow",
  },
  EXPLAIN_DAILY_LIMIT: {
    status: 429,
    messageAr: "وصلتي للحد اليومي من شرح الأقمشة، جربي بكرة",
    messageEn: "You reached today's limit of fabric explanations, try again tomorrow",
  },
  AI_EXPLAIN_FAILED: {
    status: 502,
    messageAr: "تعذر كتابة الشرح الآن، حاولي مرة أخرى",
    messageEn: "The explanation could not be written right now, try again",
  },
  CHAT_QUOTA_EXCEEDED: {
    status: 429,
    messageAr: "وصلتي للحد الأقصى من رسائل التعديل لهذا الباترون",
    messageEn: "You used all the edit messages of this pattern",
  },
  CHAT_DAILY_LIMIT: {
    status: 429,
    messageAr: "وصلتي للحد اليومي من رسائل التعديل، جربي بكرة",
    messageEn: "You reached today's limit of edit messages, try again tomorrow",
  },
  CHAT_PROPOSAL_STALE: {
    status: 409,
    messageAr: "التصميم اتغير بعد هذا الاقتراح، اطلبي التعديل مرة أخرى على النسخة الحالية",
    messageEn: "The design changed after this proposal, ask again on the current version",
  },
  CHAT_NOTHING_TO_APPLY: {
    status: 422,
    messageAr: "هذه الرسالة ليس فيها تعديل لتطبيقه",
    messageEn: "This message has no change to apply",
  },
  AI_CHAT_FAILED: {
    status: 502,
    messageAr: "تعذر فهم طلب التعديل الآن، حاولي مرة أخرى",
    messageEn: "The edit request could not be processed right now, try again",
  },
  PATTERN_DOCUMENT_INVALID: {
    status: 422,
    messageAr: "ملف الباترون فيه بيانات غير صحيحة ولا يمكن حفظه",
    messageEn: "The pattern document breaks a rule of its format, see details.fields",
  },
  PATTERN_DOCUMENT_TOO_NEW: {
    status: 409,
    messageAr: "الباترون محفوظ بنسخة أحدث من التطبيق، حدّثي الصفحة وحاولي مرة أخرى",
    messageEn: "The pattern was saved by a newer version of the app, reload the page",
  },
  PATTERN_DOCUMENT_CONFLICT: {
    status: 409,
    messageAr: "الباترون اتغيّر من صفحة أو جهاز آخر، ولم يتم حفظ هذه النسخة فوقه",
    messageEn: "The pattern was changed in another page or device, so this save was refused",
  },
  PATTERN_DOCUMENT_ORIGIN_LOCKED: {
    status: 422,
    messageAr: "مصدر الباترون لا يمكن تغييره",
    messageEn:
      "The origin of a pattern cannot change; an engine pattern is made from a saved version (versionId) or copied from another document (copyOf)",
  },
  PATTERN_DOCUMENT_TOO_LARGE: {
    status: 413,
    messageAr: "الباترون كبير جدًا ولا يمكن حفظه، الحد الأقصى 1 ميجابايت",
    messageEn: "The pattern document is too large, the limit is 1 MB",
  },
  PATTERN_DOCUMENT_VERSION_LIMIT: {
    status: 409,
    messageAr: "الحد الأقصى 50 نسخة محفوظة لكل باترون، احذفي نسخة قبل حفظ غيرها",
    messageEn: "A pattern holds at most 50 kept versions, delete one before keeping another",
  },
  PATTERN_DOCUMENT_STORAGE_FULL: {
    status: 409,
    messageAr: "مساحة حفظ الباترونات امتلأت، احذفي باترونات أو نسخًا قديمة ثم حاولي مرة أخرى",
    messageEn: "The storage for patterns is full, delete old patterns or versions and try again",
  },
  PATTERN_DOCUMENT_START_LOCKED: {
    status: 409,
    messageAr: "النسخة الأولى من الباترون لا يمكن حذفها",
    messageEn: "The first version of a pattern cannot be deleted",
  },
  PAYMENT_GATEWAY_UNAVAILABLE: {
    status: 502,
    messageAr: "تعذر الاتصال ببوابة الدفع الآن، حاولي مرة أخرى بعد قليل",
    messageEn: "The payment provider is unreachable or refused the request, try again shortly",
  },
  INTERNAL_ERROR: {
    status: 500,
    messageAr: "حدث خطأ غير متوقع، حاولي مرة أخرى",
    messageEn: "Unexpected error, please try again",
  },
} as const satisfies Record<string, ErrorDefinition>;

/** Every error code the API can return. */
export type ErrorCode = keyof typeof ERROR_CATALOGUE;

/** Extra data an error can carry; `fields` maps a field path to a message for the FormField error slot. */
export interface ErrorDetails {
  /** Field path (e.g. "chest_mm") to the message to show under that field. */
  readonly fields?: Readonly<Record<string, string>>;
  /** Bilingual measurement problems from the engine (MEASUREMENTS_INVALID), so the UI picks the language. */
  readonly issues?: readonly (MeasurementIssueDto & { readonly size?: string })[];
  /** Problems of a chart CSV file, each with a `kind` and the line, size or measurement it is about (SIZE_CHART_CSV_INVALID). */
  readonly problems?: readonly CsvProblem[];
  /** The failed validation report of the engine (PATTERN_INVALID). */
  readonly report?: ValidationReport;
  /** Seconds until the caller may try again (429 phone codes); also sent as the Retry-After header. */
  readonly retryAfterSeconds?: number;
  /** The client limit, how many clients she has and how many the import wanted to add (CLIENT_LIMIT_REACHED). */
  readonly clientLimit?: {
    readonly maxClients: number;
    readonly current: number;
    readonly requested: number;
  };
  /** Messages used and allowed (CHAT_QUOTA_EXCEEDED). */
  readonly quota?: { readonly used: number; readonly limit: number };
}

/** Optional overrides when throwing an error. */
export interface AppErrorOptions {
  /** English message more specific than the catalogue default (logs and English users). */
  readonly messageEn?: string;
  /** Arabic message more specific than the catalogue default. */
  readonly messageAr?: string;
  /** Machine-readable extras, such as per-field validation messages. */
  readonly details?: ErrorDetails;
}

/** Base class for expected business errors that the API reports to users. */
export class AppError extends Error {
  /** HTTP status taken from the catalogue. */
  public readonly status: number;
  /** Message shown to Arabic users. */
  public readonly messageAr: string;
  /** Message shown to English users and in logs. */
  public readonly messageEn: string;
  /** Machine-readable extras, if any. */
  public readonly details?: ErrorDetails;

  /**
   * Creates an application error from a catalogue code.
   *
   * @param code - A key of ERROR_CATALOGUE.
   * @param options - Message overrides and details.
   */
  constructor(
    public readonly code: ErrorCode,
    options: AppErrorOptions = {},
  ) {
    const definition: ErrorDefinition = ERROR_CATALOGUE[code];
    super(options.messageEn ?? definition.messageEn);
    this.name = "AppError";
    this.status = definition.status;
    this.messageAr = options.messageAr ?? definition.messageAr;
    this.messageEn = options.messageEn ?? definition.messageEn;
    this.details = options.details;
  }
}

/** Raised when a requested resource does not exist or belongs to another user. */
export class NotFoundError extends AppError {
  /**
   * Creates a not-found error for a resource type.
   *
   * @param resource - Name of the resource, e.g. "route" or "design".
   */
  constructor(resource: string) {
    super("NOT_FOUND", { messageEn: `${resource} not found` });
  }
}

/** Raised when input fails validation; carries per-field messages for the form. */
export class ValidationError extends AppError {
  /**
   * Creates a validation error.
   *
   * @param fields - Field path to message, shown under each field.
   */
  constructor(fields: Readonly<Record<string, string>>) {
    super("VALIDATION_FAILED", { details: { fields } });
  }
}

/** Raised when measurements are impossible (engine errors); the set is not saved. */
export class MeasurementsInvalidError extends AppError {
  /**
   * Creates the error from the engine's blocking issues.
   *
   * @param issues - Blocking issues, both languages.
   */
  constructor(issues: readonly MeasurementIssueDto[]) {
    const fields: Record<string, string> = {};
    for (const issue of issues) for (const field of issue.fields) fields[field] ??= issue.message_en;
    super("MEASUREMENTS_INVALID", { details: { fields, issues } });
  }
}

/** Raised when the engine refuses a design with the given measurements; nothing is saved. */
export class PatternInvalidError extends AppError {
  /**
   * Creates the error from the engine's failed report.
   *
   * @param report - Validation report with status `fail`.
   */
  constructor(report: ValidationReport) {
    super("PATTERN_INVALID", { details: { report } });
  }
}

/** Raised when a size in the admin's chart has impossible measurements; the chart is not saved. */
export class SizeChartInvalidError extends AppError {
  /**
   * Creates the error from the blocking issues of every size.
   *
   * @param issues - Blocking issues, each tagged with its size label.
   */
  constructor(issues: readonly (MeasurementIssueDto & { readonly size: string })[]) {
    const fields: Record<string, string> = {};
    for (const issue of issues)
      for (const field of issue.fields) fields[`${issue.size}.${field}`] ??= issue.message_en;
    super("SIZE_CHART_INVALID", { details: { fields, issues } });
  }
}

/** Raised when a chart CSV file cannot be read; nothing is saved. */
export class SizeChartCsvInvalidError extends AppError {
  /**
   * Creates the error from the reader's problems.
   *
   * @param problems - Everything wrong with the file, in file order.
   */
  constructor(problems: readonly CsvProblem[]) {
    super("SIZE_CHART_CSV_INVALID", { details: { problems } });
  }
}

/** Raised when a rule from an admin names a path or value the engine does not know; nothing is saved. */
export class FabricRuleInvalidError extends AppError {
  /**
   * Creates the error from the problems of each condition.
   *
   * @param fields - Field path (`when.<index>`) to the problem text.
   */
  constructor(fields: Readonly<Record<string, string>>) {
    super("FABRIC_RULE_INVALID", { details: { fields } });
  }
}

/** Raised when a fabric calculation from the browser has a wrong shape or length; nothing is saved. */
export class FabricCalcInvalidError extends AppError {
  /**
   * Creates the error from the schema issues.
   *
   * @param fields - Field path in the result to the problem text.
   */
  constructor(fields: Readonly<Record<string, string>>) {
    super("FABRIC_CALC_INVALID", { details: { fields } });
  }
}
