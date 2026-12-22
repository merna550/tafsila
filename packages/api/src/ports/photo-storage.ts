/** Photo storage port: signed upload and read URLs and removal for one private photo bucket (design-photos, order-photos). Used only after ownership is checked. */

/** A signed upload target for one object. */
export interface SignedUpload {
  readonly path: string;
  readonly signedUrl: string;
  readonly token: string;
}

/** A short-lived read URL for one object. */
export interface SignedRead {
  readonly path: string;
  readonly url: string;
}

/** Stores design photos. Paths are `<userId>/<designId>/<slot>.<ext>`. */
export interface PhotoStorage {
  /** Name of the bucket this storage serves; adapters set it so another storage can copy into it. */
  readonly bucket?: string;
  /**
   * Creates signed upload URLs; uploading to an existing path replaces the object.
   *
   * @param paths - Object paths.
   * @returns One signed target per path, in order.
   * @throws {Error} When storage fails.
   */
  createUploadUrls(paths: readonly string[]): Promise<SignedUpload[]>;
  /**
   * Creates short-lived read URLs. Paths with no object are left out.
   *
   * @param paths - Object paths.
   * @param expiresInSeconds - Lifetime of the URLs.
   * @returns The URLs of the objects that exist.
   * @throws {Error} When storage fails.
   */
  signedReadUrls(paths: readonly string[], expiresInSeconds: number): Promise<SignedRead[]>;
  /**
   * Removes objects; a missing object is success.
   *
   * @param paths - Object paths.
   * @throws {Error} When storage fails.
   */
  remove(paths: readonly string[]): Promise<void>;
  /**
   * Counts the objects under a folder prefix.
   *
   * @param prefix - Folder path without a trailing slash, e.g. `<userId>/portfolio`.
   * @returns The number of files.
   * @throws {Error} When storage fails.
   */
  countFiles(prefix: string): Promise<number>;
  /**
   * Copies one object to another path of the same bucket, or of another bucket when `destination` is given (the
   * copy has its own life: deleting the source keeps it).
   *
   * @param from - Source object path.
   * @param to - Destination object path.
   * @param destination - Storage of the bucket to copy into; both must be adapters of the same kind.
   * @throws {Error} When storage fails or the source is missing.
   */
  copy(from: string, to: string, destination?: PhotoStorage): Promise<void>;
  /**
   * Removes every object of one folder `<userId>/<folderId>/` (a design or an order).
   *
   * @param userId - Owner.
   * @param folderId - Design or order id.
   * @throws {Error} When storage fails.
   */
  removeFolder(userId: string, folderId: string): Promise<void>;
}
