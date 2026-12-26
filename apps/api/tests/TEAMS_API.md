# Workspace teams API

Apply database migration `db.0146_team_membership` before using these endpoints.
To populate a profile Teams card, an admin creates a team with `member_ids`
containing the user's UUID, or replaces `member_ids` on an existing team.

Workspace admins can manage teams in **PMS Settings > Team & Access > Teams**.
The table shows actual memberships, with Create Team and per-team Edit/Delete
actions. The member picker uses active organisation members; deleting a team
requires confirmation. Changes refresh both the settings list and profile Teams
cards. People and project invitation controls remain available in their tabs.

These session-authenticated endpoints require an active, undeleted workspace membership.
Team management requires the workspace admin role (20) or workspace ownership.
Guests and members can read their own teams. Teams cannot be created or updated in
personal workspaces.

- `GET /api/workspaces/{slug}/teams/me/` returns a plain array of `{ "id": UUID,
"name": string }` for the caller's active, undeleted memberships in undeleted
  teams. Personal workspaces return `[]`.
- `GET /api/workspaces/{slug}/teams/` returns an array of teams for admins.
- `POST /api/workspaces/{slug}/teams/` creates a team (201). Supply `name`
  (nonblank, up to 255 characters), optional `description`, `logo_props`, and
  `member_ids` (array of user UUIDs).
- `PATCH /api/workspaces/{slug}/teams/{team_id}/` updates the same fields (200).
  When supplied, `member_ids` replaces the complete membership; `[]` removes all
  members, while omission leaves memberships unchanged.
- `DELETE /api/workspaces/{slug}/teams/{team_id}/` removes the team and its
  memberships (204).

Management responses contain `id`, `name`, `description`, `logo_props`, and
`member_ids`. Only active memberships belonging to active workspace members are
listed. Every submitted member must be an active, undeleted member of the same
workspace; duplicate IDs, malformed IDs, duplicate team names and invalid fields
return 400. A personal-workspace write returns 400. Unauthenticated requests are
rejected; nonmembers and non-admin management requests return 403. A team absent
from the specified workspace returns 404. Changes are atomic.
