import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDesignPhotos } from "./use-design-photos";

/** The options the hook hands to `useQuery`. */
interface Options {
  queryKey: unknown;
  staleTime: number;
  refetchInterval: number;
  refetchOnWindowFocus: boolean;
  queryFn: (context: { signal: undefined }) => Promise<unknown>;
}
const mocks = vi.hoisted(() => ({ useQuery: vi.fn(), apiRequest: vi.fn() }));
/**
 * Reads the options of the last `useQuery` call.
 *
 * @returns The options().
 */
const options = (): Options => mocks.useQuery.mock.calls[0]![0] as Options;
vi.mock("@tanstack/react-query", () => ({ useQuery: mocks.useQuery }));
vi.mock("@/shared/api", () => ({ apiRequest: mocks.apiRequest }));

beforeEach(() => vi.resetAllMocks());

describe("useDesignPhotos", () => {
  it("refreshes the signed URLs before the 5 minutes are over and when the tab gets focus", () => {
    useDesignPhotos("d1");
    expect(options().queryKey).toEqual(["designs", "d1", "photos"]);
    expect(options().staleTime).toBeLessThan(300_000);
    expect(options().refetchInterval).toBeLessThan(300_000);
    expect(options().refetchOnWindowFocus).toBe(true);
  });

  it("reads the list of the design through the photos endpoint", async () => {
    mocks.apiRequest.mockResolvedValue({ photos: [] });
    useDesignPhotos("d1");
    await options().queryFn({ signal: undefined });
    expect(mocks.apiRequest).toHaveBeenCalledWith("/designs/d1/photos", expect.objectContaining({}));
  });
});
