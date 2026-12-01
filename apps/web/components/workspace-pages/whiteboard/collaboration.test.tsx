/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWhiteboardCollaboration } from "./collaboration";
import type { TBoardSession } from "./collaboration";

vi.mock("@plane/constants", () => ({ LIVE_URL: "http://localhost:3100/live" }));

class TestSocket extends EventTarget {
  static OPEN = 1;
  static instances: TestSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  constructor(public url: URL) {
    super();
    TestSocket.instances.push(this);
  }
  send(value: string) {
    this.sent.push(value);
  }
  close(code = 1006, reason = "") {
    this.readyState = 3;
    this.dispatchEvent(new CloseEvent("close", { code, reason }));
  }
  message(value: unknown) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(value) }));
  }
}

function state(revision = 1): TBoardSession {
  return {
    revision,
    role: "editor",
    scene: { elements: [] },
    participants: [],
    presenter: null,
    user: { id: "member", display_name: "Member", first_name: "Member", last_name: "", avatar_url: null },
  };
}

describe("whiteboard live session", () => {
  let root: ReturnType<typeof createRoot>;
  let host: HTMLDivElement;
  let session: ReturnType<typeof useWhiteboardCollaboration>;
  function Harness() {
    session = useWhiteboardCollaboration("workspace", "board");
    return null;
  }
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("WebSocket", TestSocket);
    TestSocket.instances = [];
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(() => root.render(<Harness />));
  });
  afterEach(async () => {
    await act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens a workspace-scoped websocket and ignores out-of-order state", async () => {
    const ws = TestSocket.instances[0];
    expect(ws.url.toString()).toBe("ws://localhost:3100/live/whiteboards/?workspace=workspace&board=board");
    expect(session.connected).toBe(false);
    await act(() => ws.message({ type: "state", state: state(5), clientId: "tab" }));
    await act(() => ws.message({ type: "state", state: state(2), clientId: "tab" }));
    expect(session.connected).toBe(true);
    expect(session.state?.revision).toBe(5);
  });

  it("waits for server acknowledgement and surfaces rejected updates", async () => {
    const ws = TestSocket.instances[0];
    await act(() => ws.message({ type: "state", state: state(), clientId: "tab" }));
    const saved = session.send({ action: "scene", scene: { elements: [] } });
    await act(() => ws.message({ type: "ack", state: state(2), clientId: "tab" }));
    await expect(saved).resolves.toBeUndefined();
    const failed = session.send({ action: "scene" });
    const rejected = expect(failed).rejects.toThrow("Viewer access");
    await act(() => ws.message({ type: "error", message: "Viewer access" }));
    await rejected;
    expect(session.error).toBe("Viewer access");
  });

  it("rejects pending writes on disconnect and creates a fresh session on reconnect", async () => {
    const ws = TestSocket.instances[0];
    await act(() => ws.message({ type: "state", state: state(), clientId: "tab" }));
    const failed = session.send({ action: "scene" });
    const rejected = expect(failed).rejects.toThrow("connection lost");
    await act(() => ws.close());
    await rejected;
    expect(session.connected).toBe(false);
    await act(() => session.reconnect());
    expect(TestSocket.instances).toHaveLength(2);
    await act(() =>
      TestSocket.instances[1].message({ type: "state", state: { ...state(10), role: "viewer" }, clientId: "new-tab" })
    );
    expect(session.clientId).toBe("new-tab");
    expect(session.state?.role).toBe("viewer");
    await act(() => vi.advanceTimersByTime(20000));
    expect(TestSocket.instances).toHaveLength(2);
    expect(session.connected).toBe(true);
  });

  it("automatically rejoins after a temporary drop and waits for fresh state before enabling editing", async () => {
    const ws = TestSocket.instances[0];
    await act(() => ws.message({ type: "state", state: state(5), clientId: "tab" }));
    const failed = session.send({ action: "scene" });
    const rejected = expect(failed).rejects.toThrow("connection lost");
    await act(() => ws.close());
    await rejected;
    expect(session.connected).toBe(false);
    expect(session.error).toBe("");
    expect(session.state?.revision).toBe(5);
    await act(() => vi.advanceTimersByTime(999));
    expect(TestSocket.instances).toHaveLength(1);
    await act(() => vi.advanceTimersByTime(1));
    expect(TestSocket.instances).toHaveLength(2);
    expect(session.connected).toBe(false);
    await act(() => ws.message({ type: "state", state: state(100), clientId: "stale" }));
    expect(session.connected).toBe(false);
    await act(() => TestSocket.instances[1].message({ type: "state", state: state(6), clientId: "new-tab" }));
    expect(session.connected).toBe(true);
    expect(session.clientId).toBe("new-tab");
    expect(session.state?.revision).toBe(6);
    expect(session.error).toBe("");
    const saved = session.send({ action: "scene" });
    await act(() => TestSocket.instances[1].message({ type: "ack", state: state(7), clientId: "new-tab" }));
    await expect(saved).resolves.toBeUndefined();
  });

  it("backs off unsuccessful connections, stops after five retries, and allows a fresh manual retry", async () => {
    // Each attempt depends on the preceding socket closing.
    /* oxlint-disable no-await-in-loop */
    for (const [index, delay] of [1000, 2000, 4000, 8000, 16000].entries()) {
      await act(() => TestSocket.instances[index].close(1013));
      await act(() => vi.advanceTimersByTime(delay - 1));
      expect(TestSocket.instances).toHaveLength(index + 1);
      await act(() => vi.advanceTimersByTime(1));
      expect(TestSocket.instances).toHaveLength(index + 2);
    }
    /* oxlint-enable no-await-in-loop */
    await act(() => TestSocket.instances[5].close());
    expect(session.error).toContain("Reconnect to continue");
    await act(() => vi.advanceTimersByTime(60000));
    expect(TestSocket.instances).toHaveLength(6);
    await act(() => session.reconnect());
    expect(TestSocket.instances).toHaveLength(7);
    await act(() => TestSocket.instances[6].close());
    await act(() => vi.advanceTimersByTime(1000));
    expect(TestSocket.instances).toHaveLength(8);
  });

  it.each([1002, 1003, 1007, 1008, 1009])("does not automatically retry terminal close code %i", async (code) => {
    await act(() => TestSocket.instances[0].close(code, "Whiteboard access expired"));
    expect(session.connected).toBe(false);
    expect(session.error).toBe("Whiteboard access expired");
    await act(() => vi.advanceTimersByTime(60000));
    expect(TestSocket.instances).toHaveLength(1);
  });

  it("retries connections that never receive an initial session and resets backoff after successful recovery", async () => {
    await act(() => vi.advanceTimersByTime(20000));
    expect(session.connected).toBe(false);
    await act(() => vi.advanceTimersByTime(1000));
    expect(TestSocket.instances).toHaveLength(2);
    await act(() => TestSocket.instances[1].close());
    await act(() => vi.advanceTimersByTime(2000));
    await act(() => TestSocket.instances[2].message({ type: "state", state: state(), clientId: "tab" }));
    await act(() => vi.advanceTimersByTime(20000));
    expect(session.connected).toBe(true);
    await act(() => TestSocket.instances[2].close());
    await act(() => vi.advanceTimersByTime(1000));
    expect(TestSocket.instances).toHaveLength(4);
  });

  it("cancels automatic retries when the board is unmounted", async () => {
    await act(() => TestSocket.instances[0].close());
    await act(() => root.render(null));
    await act(() => vi.advanceTimersByTime(60000));
    expect(TestSocket.instances).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("preserves protocol errors without automatically retrying malformed session responses", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await act(() => TestSocket.instances[0].message({ type: "state" }));
    expect(session.connected).toBe(false);
    expect(session.error).toBe("Unable to read the whiteboard session. Reconnect to retry.");
    await act(() => vi.advanceTimersByTime(60000));
    expect(TestSocket.instances).toHaveLength(1);
  });
});
