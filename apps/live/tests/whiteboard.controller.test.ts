/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import expressWs from "express-ws";
import { WebSocket } from "ws";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerController } from "@plane/decorators";
import { WhiteboardController } from "@/controllers/whiteboard.controller";

const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/env", () => ({ env: { API_BASE_URL: "http://api.test", CORS_ALLOWED_ORIGINS: "https://pms.test" } }));
vi.mock("@plane/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("axios", () => ({
  create: () => ({ post: mocks.post }),
  isAxiosError: (error: unknown) => Boolean(error && typeof error === "object" && "response" in error),
}));

describe("whiteboard connection failures", () => {
  let server: ReturnType<ReturnType<typeof express>["listen"]>;
  let base: string;
  const sockets: WebSocket[] = [];

  beforeEach(async () => {
    mocks.post.mockReset();
    const app = express();
    expressWs(app);
    const router = express.Router();
    registerController(router, WhiteboardController);
    app.use("/live", router);
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/live/whiteboards/`;
  });

  afterEach(async () => {
    await Promise.all(
      sockets.splice(0).map(async (socket) => {
        if (socket.readyState !== WebSocket.CLOSED) {
          const closed = once(socket, "close");
          socket.terminate();
          await closed;
        }
      })
    );
    await new Promise<void>((resolve, reject) =>
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      })
    );
  });

  function connect() {
    const socket = new WebSocket(`${base}?workspace=team&board=e0aaabda-bedc-4447-b22c-fdaa813ef438`, {
      headers: { Cookie: "sessionid=member", Origin: "https://pms.test" },
    });
    sockets.push(socket);
    return socket;
  }

  it.each([500, 503, undefined])("marks an initial API failure (%s) as retryable", async (status) => {
    mocks.post.mockRejectedValue(status ? { response: { status } } : new Error("Request timed out"));
    const socket = connect();
    const [code] = await once(socket, "close");
    expect(code).toBe(1013);
    expect(mocks.post).toHaveBeenCalledOnce();
  });

  it.each([401, 403, 404])("keeps denied initial sessions (%i) non-retryable", async (status) => {
    mocks.post.mockRejectedValue({ response: { status } });
    const socket = connect();
    const [code, reason] = await once(socket, "close");
    expect(code).toBe(1008);
    expect(reason.toString()).toBe("Whiteboard access expired");
  });
});
