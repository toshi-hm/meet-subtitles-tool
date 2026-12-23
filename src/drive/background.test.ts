import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRIVE_SYNC_MESSAGE, type DriveSyncMessage } from "./messages";

const getAuthToken = vi.fn();
const removeCachedAuthToken = vi.fn(async () => undefined);
const removeStorage = vi.fn(async () => undefined);
const onMessage = vi.fn();
const onInstalled = vi.fn();
const fetcher = vi.fn<typeof fetch>();

const message: DriveSyncMessage = {
  type: DRIVE_SYNC_MESSAGE,
  interactive: false,
  payload: {
    session: {
      id: "session-1",
      meetingKey: "meeting-1",
      startedAt: 0,
      status: "active",
      driveFileId: "file-1",
      driveFolderId: "folder-1",
    } as DriveSyncMessage["payload"]["session"],
    entries: [],
    filename: "captions.txt",
  },
};

describe("background", () => {
  beforeEach(async () => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubGlobal("defineBackground", (main: () => void) => main());
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("browser", {
      identity: { getAuthToken, removeCachedAuthToken },
      runtime: {
        onInstalled: { addListener: onInstalled },
        onMessage: { addListener: onMessage },
      },
      storage: { local: { remove: removeStorage } },
    });
    await import("../../entrypoints/background");
  });

  afterEach(() => vi.unstubAllGlobals());

  it("discards the rejected token and retries once after a 401", async () => {
    getAuthToken
      .mockResolvedValueOnce({ token: "expired" })
      .mockResolvedValueOnce({ token: "fresh" });
    fetcher
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    await expect(onMessage.mock.calls[0]?.[0](message)).resolves.toEqual({
      ok: true,
      fileId: "file-1",
      folderId: "folder-1",
    });
    expect(removeCachedAuthToken).toHaveBeenCalledExactlyOnceWith({
      token: "expired",
    });
    expect(fetcher.mock.calls[1]?.[1]?.headers).toMatchObject({
      Authorization: "Bearer fresh",
    });
  });

  it("stops after one retry when Drive keeps returning 401", async () => {
    getAuthToken.mockResolvedValue({ token: "revoked" });
    fetcher.mockImplementation(async () => new Response("{}", { status: 401 }));

    await expect(onMessage.mock.calls[0]?.[0](message)).resolves.toMatchObject({
      ok: false,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("deletes tokens and the Client ID stored by older versions", () => {
    onInstalled.mock.calls[0]?.[0]();
    expect(removeStorage).toHaveBeenCalledWith([
      "driveOAuthTokens",
      "driveOAuthClientId",
    ]);
  });
});
