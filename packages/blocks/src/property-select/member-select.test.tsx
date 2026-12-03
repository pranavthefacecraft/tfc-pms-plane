/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSelectContext } from "../select/context";
import { MemberSelect } from "./member-select";
import type { MemberOption } from "./member-select";

// CE parity: the legacy member dropdown listed suspended workspace members as disabled rows with a
// "Suspended" badge, and still showed one who was already assigned.

const ADA: MemberOption = { id: "ada", display_name: "Ada" };
const BOB: MemberOption = { id: "bob", display_name: "Bob", suspended: true };
const CY: MemberOption = { id: "cy", display_name: "Cy" };

const getValues = () => Promise.resolve({ results: [ADA, BOB, CY], next_page_results: false });

const popup = () => within(document.body);

async function openMembers(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(name) }));
  await popup().findByRole("option", { name: /Ada/ });
}

function InviteFooter({ onInvite }: { onInvite: () => void }) {
  const { close } = useSelectContext();
  return (
    <button
      type="button"
      onClick={() => {
        close();
        onInvite();
      }}
    >
      Invite by email
    </button>
  );
}

describe("MemberSelect suspended members", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
  });

  afterEach(async () => {
    cleanup();
    try {
      await act(() => vi.runOnlyPendingTimersAsync());
    } finally {
      vi.useRealTimers();
    }
  });

  it("lists a suspended member as a disabled row with the Suspended badge", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MemberSelect getValues={getValues} value={null} onChange={onChange} variant="pill-sm" placeholder="Lead" />
    );

    await openMembers(user, "Lead");
    const row = popup().getByRole("option", { name: /Bob/ });
    expect(row.getAttribute("aria-disabled")).toBe("true");
    expect(within(row).getByText("Suspended")).toBeDefined();
    expect(within(popup().getByRole("option", { name: /Ada/ })).queryByText("Suspended")).toBeNull();

    await user.click(row);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("skips a suspended member on the keyboard", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MemberSelect getValues={getValues} value={null} onChange={onChange} variant="pill-sm" placeholder="Lead" />
    );

    await openMembers(user, "Lead");
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(popup().getByRole("option", { name: /Cy/ }).getAttribute("data-highlighted")).not.toBeNull()
    );
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("cy");
  });

  it("uses the caller's suspended label", async () => {
    const user = userEvent.setup();
    render(
      <MemberSelect
        getValues={getValues}
        value={null}
        onChange={vi.fn()}
        variant="pill-sm"
        placeholder="Lead"
        suspendedLabel="Deactivated"
      />
    );

    await openMembers(user, "Lead");
    expect(within(popup().getByRole("option", { name: /Bob/ })).getByText("Deactivated")).toBeDefined();
  });

  it("offers a clickable invitation action using the unmatched search email", async () => {
    const user = userEvent.setup();
    const invite = vi.fn();
    render(
      <MemberSelect
        getValues={async ({ search }) => ({ results: search ? [] : [ADA], next_page_results: false })}
        value={null}
        onChange={vi.fn()}
        variant="select-ghost-md"
        placeholder="Assignee"
        emptyMessage={(query) => (
          <button type="button" onClick={() => invite(query)}>
            Invite: {query}
          </button>
        )}
      />
    );
    await openMembers(user, "Assignee");
    const search = popup().getByRole("combobox", { name: "Search members..." });
    await user.type(search, "new@example.com");
    await user.click(await popup().findByRole("button", { name: "Invite: new@example.com" }));
    expect(invite).toHaveBeenCalledWith("new@example.com");
  });

  it("shows the invite footer below the roster and closes the dropdown on activation", async () => {
    const user = userEvent.setup();
    const onInvite = vi.fn();
    const onChange = vi.fn();
    render(
      <MemberSelect
        getValues={getValues}
        multiple
        value={[]}
        onChange={onChange}
        variant="select-ghost-md"
        placeholder="Assignee"
        footer={<InviteFooter onInvite={onInvite} />}
      />
    );
    expect(screen.queryByRole("button", { name: "Invite by email" })).toBeNull();
    await openMembers(user, "Assignee");
    const roster = popup().getByRole("listbox");
    const invite = popup().getByRole("button", { name: "Invite by email" });
    expect(roster.compareDocumentPosition(invite)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await user.click(invite);
    expect(onInvite).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(popup().queryByRole("listbox")).toBeNull());
  });

  it("opens a multi-select with an icon-only trigger even when members are selected", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MemberSelect
        getValues={getValues}
        multiple
        value={[ADA]}
        onChange={onChange}
        variant="icon-sm"
        placeholder="Edit assignees"
        triggerIcon={<span aria-hidden="true">+</span>}
      />
    );
    const trigger = screen.getByRole("button", { name: /Edit assignees/ });
    expect(trigger.textContent).toBe("+");
    await user.click(trigger);
    const row = await popup().findByRole("option", { name: /Cy/ });
    expect(popup().getByRole("combobox", { name: "Search members..." })).toBeDefined();
    await user.click(row);
    expect(onChange).toHaveBeenCalledWith(["ada", "cy"]);
  });

  it("still shows an assigned suspended member and lets them be removed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<MemberSelect multiple getValues={getValues} value={[BOB]} onChange={onChange} variant="pill-sm" />);

    // The trigger names the assigned member even though they can no longer be picked.
    const trigger = screen.getByRole("button", { name: /Bob/ });
    expect(trigger).toBeDefined();

    await openMembers(user, "Bob");
    const row = popup().getByRole("option", { name: /Bob/ });
    expect(row.getAttribute("aria-disabled")).not.toBe("true");
    await user.click(row);
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
