/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import Link from "next/link";
import { observer } from "mobx-react";
import { PageHead } from "@/components/core/page-title";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { PMSAccount } from "./account";
import { PMSTeammates } from "./teammates";
import { PMSBilling } from "./billing";
import { PMSCompany } from "./company";
import { PMSIntegrations } from "./integrations";
import { PMSPreferences } from "./preferences";

const settingsTabs = {
  account: { title: "Account", description: "Manage personal details and account security." },
  teammates: { title: "Teammates", description: "Manage access to projects and shared work." },
  billing: { title: "Billing", description: "Manage your plan, payments, and invoices." },
  company: { title: "Company", description: "Manage your business details used across PMS." },
  integrations: { title: "Integrations", description: "Connect the tools your team uses." },
  preferences: { title: "PMS Preferences", description: "Set preferences for tasks, calendar, and notifications." },
};

export const PMSSettings = observer(function PMSSettings({
  workspaceSlug,
  tab,
}: {
  workspaceSlug: string;
  tab: keyof typeof settingsTabs;
}) {
  const { getWorkspaceBySlug } = useWorkspace();
  const workspace = getWorkspaceBySlug(workspaceSlug);
  const teamAccess = tab === "teammates";
  const navigation = teamAccess
    ? ([
        { value: "company", title: "Organisation" },
        { value: "teammates", title: "Team & Access" },
        { value: "integrations", title: "Integrations" },
        { value: "preferences", title: "Defaults" },
      ] as const)
    : (["account", "teammates", "billing", "company", "integrations", "preferences"] as const).map((value) => ({
        value,
        title: settingsTabs[value].title,
      }));
  return (
    <div className="p-4 md:p-7">
      <PageHead title="PMS Settings" />
      <h1 className="mb-5 text-20 font-semibold">
        {teamAccess ? `PMS Settings${workspace?.name ? ` - ${workspace.name}` : ""}` : "Settings"}
      </h1>
      <section className="max-w-5xl rounded-lg border border-[#E2E6EF] bg-surface-1 p-4 md:p-6">
        {!teamAccess && (
          <>
            <h2 className="text-18 font-semibold">{settingsTabs[tab].title}</h2>
            <p className="mt-1 text-13 text-secondary">{settingsTabs[tab].description}</p>
          </>
        )}
        <nav
          aria-label="PMS settings"
          className={`${teamAccess ? "mb-7" : "my-5"} flex gap-5 overflow-x-auto border-b border-subtle`}
        >
          {navigation.map(({ value, title }) => (
            <Link
              key={value}
              href={`/${workspaceSlug}/pms-settings/${value}`}
              aria-current={tab === value ? "page" : undefined}
              className={`shrink-0 border-b-2 pb-3 text-13 font-medium ${tab === value ? "border-[#135DDD] text-[#135DDD]" : "border-transparent text-secondary hover:text-primary"}`}
            >
              {title}
            </Link>
          ))}
        </nav>
        {tab === "account" && <PMSAccount />}
        {tab === "teammates" && (
          <>
            <h2 className="mb-6 text-20 font-semibold">Team & Access</h2>
            <PMSTeammates key={workspaceSlug} workspaceSlug={workspaceSlug} />
          </>
        )}
        {tab === "billing" && <PMSBilling workspaceSlug={workspaceSlug} />}
        {tab === "company" && <PMSCompany key={workspaceSlug} workspaceSlug={workspaceSlug} />}
        {tab === "integrations" && <PMSIntegrations workspaceSlug={workspaceSlug} />}
        {tab === "preferences" && <PMSPreferences />}
      </section>
    </div>
  );
});
