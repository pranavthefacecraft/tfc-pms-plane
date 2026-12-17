/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactElement } from "react";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@makeplane/propel/components/menu";
import type { TIssuePriorities } from "@plane/types";
import { PRIORITY_LABELS, taskPriorityColors } from "@/components/projects/project-list.helpers";

const priorityOptions = ["none", "low", "medium", "high", "urgent"] as const satisfies readonly TIssuePriorities[];

export function TaskPriorityMenu({
  value,
  onChange,
  disabled,
  children,
}: {
  value: TIssuePriorities;
  onChange: (value: TIssuePriorities) => void;
  disabled?: boolean;
  children: ReactElement;
}) {
  return (
    <Menu>
      <MenuTrigger disabled={disabled} render={children} />
      <MenuContent align="start">
        <MenuGroup>
          <MenuLabel>
            <span className="text-14 leading-5 font-semibold text-primary">Set Priority</span>
          </MenuLabel>
          <MenuRadioGroup
            value={value}
            onValueChange={(next) => {
              const priority = priorityOptions.find((option) => option === next);
              if (priority && priority !== value) onChange(priority);
            }}
          >
            {priorityOptions.map((option) => (
              <div
                key={option}
                className="[&>[role=menuitemradio]:focus-visible]:outline-accent-primary mx-2 mb-2 last:mb-0 [&_.truncate]:sr-only [&>[role=menuitemradio]]:h-auto [&>[role=menuitemradio]]:bg-transparent! [&>[role=menuitemradio]]:p-0 [&>[role=menuitemradio]:focus-visible]:outline-2 [&>[role=menuitemradio][data-highlighted]>[data-unchecked]]:visible"
              >
                <MenuRadioItem
                  value={option}
                  label={option === "none" ? "No Priority" : PRIORITY_LABELS[option]}
                  icon={
                    <span
                      aria-hidden="true"
                      className={`shrink-0 rounded-md py-1 leading-5 ${option === "none" ? "text-14 text-primary" : `px-[11px] text-12 ${taskPriorityColors[option]}`}`}
                    >
                      {option === "none" ? "No Priority" : PRIORITY_LABELS[option]}
                    </span>
                  }
                  closeOnClick
                />
              </div>
            ))}
          </MenuRadioGroup>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
