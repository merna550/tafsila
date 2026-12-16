/** Sends a public request: the browser scales the photos, the API stores the request and signs uploads, the photos go straight to storage. */
import { createIncomingRequestResponseSchema, type CreateIncomingRequestInput } from "@tafsila/schemas";
import { apiRequest, uploadToSignedUrl } from "@/shared/api";
import { preparePhoto } from "@/shared/image-prepare";

/** What the screen learns once the request is stored. */
export interface SendResult {
  /** Photos that could not be uploaded (the request itself arrived). */
  readonly photosFailed: number;
}

/**
 * Sends the request. Photos are scaled first so their real type and size are declared; a photo that fails to upload
 * does not undo the request, which is already stored, so it is only counted.
 *
 * @param body - Checked form values.
 * @param files - Photos picked (at most 3).
 * @param slug - The workshop's link name.
 * @returns How many photos failed to upload.
 * @throws {ImagePrepareError} When a photo cannot be read or scaled (nothing was sent).
 * @throws {ApiError} When the request is refused.
 */
export async function sendRequest(
  body: Omit<CreateIncomingRequestInput, "photos">,
  files: readonly File[],
  slug: string,
): Promise<SendResult> {
  const blobs = await Promise.all(files.map((file) => preparePhoto(file)));
  const response = await apiRequest(`/public/workshops/${slug}/requests`, {
    method: "POST",
    body: { ...body, photos: blobs.map((blob) => ({ contentType: blob.type, sizeBytes: blob.size })) },
    schema: createIncomingRequestResponseSchema,
  });
  const outcomes = await Promise.allSettled(
    response.uploadUrls.map(({ index, signedUrl }) => uploadToSignedUrl(signedUrl, blobs[index] as Blob)),
  );
  const uploaded = outcomes.filter((outcome) => outcome.status === "fulfilled").length;
  return { photosFailed: blobs.length - uploaded };
}
