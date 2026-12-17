import type { ReactElement, ReactNode } from "react";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@makeplane/propel/components/menu";

export function TaskStatusMenu({
  value,
  options,
  onChange,
  disabled,
  open,
  onOpenChange,
  fallback,
  children,
}: {
  value: string;
  options: readonly { id: string; name: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  fallback?: ReactNode;
  children: ReactElement;
}) {
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuTrigger disabled={disabled} render={children} />
      <MenuContent align="start">
        <MenuGroup>
          <MenuLabel>Set Status</MenuLabel>
          {fallback ?? (
            <MenuRadioGroup
              value={value}
              onValueChange={(next) => {
                if (next !== value && options.some((option) => option.id === next)) onChange(next);
              }}
            >
              {options.map((option) => (
                <MenuRadioItem key={option.id} value={option.id} label={option.name} closeOnClick />
              ))}
            </MenuRadioGroup>
          )}
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
