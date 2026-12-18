import { useRef, useState } from "react";
import { observer } from "mobx-react";
import { Plus } from "lucide-react";
import useSWR from "swr";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { checkEmailValidity } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";

export const TaskFormAssigneePicker = observer(function TaskFormAssigneePicker({
  slug,
  projectId,
  value,
  onChange,
  disabled,
  canInvite,
  onInvite,
}: {
  slug: string;
  projectId: string;
  value: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
  canInvite: boolean;
  onInvite: (email: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const {
    getUserDetails,
    project: { getProjectMemberIds, fetchProjectMembers },
    workspace: { isUserSuspended },
  } = useMember();
  const members = useSWR(
    open ? ["task-assignee-members", slug, projectId] : null,
    async () => {
      if (!getProjectMemberIds(projectId, false)) await fetchProjectMembers(slug, projectId);
      return true;
    },
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );
  const search = query.trim().toLowerCase();
  const ids = Array.from(new Set([...(getProjectMemberIds(projectId, false) ?? []), ...selected]));
  const matches = ids.filter((id) => {
    const member = getUserDetails(id);
    if (!search) return selected.includes(id);
    if (!member) return false;
    return `${member.display_name} ${member.first_name} ${member.last_name} ${member.email ?? ""}`
      .toLowerCase()
      .includes(search);
  });

  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(next) => {
        if (next) {
          setSelected(value);
          setQuery("");
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger
        disabled={disabled}
        render={
          <button
            type="button"
            aria-label="Edit assignees"
            className="grid size-6 place-items-center rounded-full border border-dashed border-[#135DDD] bg-[#EAF2FF] text-[#135DDD] hover:bg-[#DCEAFF] disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-3" />
          </button>
        }
      />
      <PopoverContent
        aria-label="Choose assignees"
        initialFocus={input}
        positionMethod="fixed"
        collisionPadding={12}
        data-prevent-outside-click
        onKeyDown={(event) => {
          if (event.key === "Escape") event.stopPropagation();
          if (event.key === "Enter") event.preventDefault();
        }}
      >
        <div className="w-[20.5rem] max-w-[calc(100vw-3rem)] space-y-3 text-13 text-primary">
          <input
            ref={input}
            type="search"
            aria-label="Search names or emails"
            placeholder="Search name(s) or email(s)"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded-md border border-[#D5DBE5] bg-transparent px-3 py-2 text-13 outline-none focus:ring-1 focus:ring-[#135DDD]"
          />
          {members.isLoading && <p role="status">Loading teammates...</p>}
          {members.error && (
            <p role="alert">
              Could not load teammates.{" "}
              <button type="button" className="text-[#135DDD] underline" onClick={() => void members.mutate()}>
                Retry
              </button>
            </p>
          )}
          {matches.length > 0 && (
            <div className="max-h-40 space-y-2 overflow-y-auto">
              {matches.map((id) => {
                const member = getUserDetails(id);
                const checked = selected.includes(id);
                return (
                  <label key={id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && isUserSuspended(id, slug)}
                      onChange={() =>
                        setSelected((previous) =>
                          checked ? previous.filter((item) => item !== id) : [...previous, id]
                        )
                      }
                      className="size-4 accent-[#135DDD]"
                    />
                    <span>{member?.display_name || member?.email || "Unknown teammate"}</span>
                  </label>
                );
              })}
            </div>
          )}
          {search && !members.isLoading && !members.error && matches.length === 0 && <p>No teammates found.</p>}
          {canInvite && (
            <button
              type="button"
              className="text-left text-[#135DDD] hover:underline"
              onClick={() => {
                setOpen(false);
                onInvite(checkEmailValidity(query.trim()) ? query.trim() : "");
              }}
            >
              {checkEmailValidity(query.trim()) ? `Invite: ${query.trim()}` : "Invite by email"}
            </button>
          )}
          <p>or / and</p>
          <fieldset disabled className="space-y-2">
            <legend className="mb-2 text-[#6B7E99]">Example teams (coming soon)</legend>
            {["Design & Development (4)", "Marketing (3)"].map((team) => (
              <label key={team} className="flex items-center gap-2">
                <input type="checkbox" className="size-4" />
                <span>{team}</span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="w-full rounded-full bg-[#135DDD] px-4 py-2 font-medium text-white hover:bg-[#0F4FBE]"
            onClick={() => {
              onChange(selected);
              setOpen(false);
            }}
          >
            Apply
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
});
