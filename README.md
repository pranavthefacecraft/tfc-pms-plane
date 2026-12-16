<br /><br />

<p align="center">
<a href="https://plane.so">
  <img src="https://media.docs.plane.so/logo/plane_github_readme.png" alt="Plane Logo" width="400">
</a>
</p>
<p align="center"><b>Modern project management for all teams</b></p>

<p align="center">
    <a href="https://plane.so/"><b>Website</b></a> •
    <a href="https://forum.plane.so"><b>Forum</b></a> •
    <a href="https://x.com/planepowers"><b>X</b></a> •
    <a href="https://docs.plane.so/"><b>Documentation</b></a>
</p>

<p>
    <a href="https://app.plane.so/#gh-light-mode-only" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-top.webp"
        alt="Plane Screens"
        width="100%"
      />
    </a>
</p>

Meet [Plane](https://plane.so/), an open-source project management tool to track issues, run ~sprints~ cycles, and manage product roadmaps without the chaos of managing the tool itself. 🧘‍♀️

> Plane is evolving every day. Your suggestions, ideas, and reported bugs help us immensely. Do not hesitate to join in the conversation on [Forum](https://forum.plane.so) or raise a GitHub issue. We read everything and respond to most.

## 🚀 Installation

Getting started with Plane is simple. Choose the setup that works best for you:

- **Plane Cloud**
  Sign up for a free account on [Plane Cloud](https://app.plane.so)—it's the fastest way to get up and running without worrying about infrastructure.

- **Self-host Plane**
  Prefer full control over your data and infrastructure? Install and run Plane on your own servers. Follow our detailed [deployment guides](https://developers.plane.so/self-hosting/overview) to get started.

| Installation methods | Docs link                                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker               | [![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)](https://developers.plane.so/self-hosting/methods/docker-compose)         |
| Kubernetes           | [![Kubernetes](https://img.shields.io/badge/kubernetes-%23326ce5.svg?style=for-the-badge&logo=kubernetes&logoColor=white)](https://developers.plane.so/self-hosting/methods/kubernetes) |

`Instance admins` can configure instance settings with [God mode](https://developers.plane.so/self-hosting/govern/instance-admin).

## 🌟 Features

- **Work Items**
  Efficiently create and manage tasks with a robust rich text editor that supports file uploads. Enhance organization and tracking by adding sub-properties and referencing related issues.

- **Cycles**
  Maintain your team’s momentum with Cycles. Track progress effortlessly using burn-down charts and other insightful tools.

- **Modules**
  Simplify complex projects by dividing them into smaller, manageable modules.

- **Views**
  Customize your workflow by creating filters to display only the most relevant issues. Save and share these views with ease.

- **Pages**
  Capture and organize ideas using Plane Pages, complete with AI capabilities and a rich text editor. Format text, insert images, add hyperlinks, or convert your notes into actionable items.

- **Analytics**
  Access real-time insights across all your Plane data. Visualize trends, remove blockers, and keep your projects moving forward.

## 🛠️ Local development

See [CONTRIBUTING](./CONTRIBUTING.md)

Text files use LF line endings, enforced by [`.gitattributes`](./.gitattributes),
including on Windows. Keep LF when saving files so `pnpm check` agrees with
the repository formatter. Run `pnpm build` to validate production builds.

## TFC PMS email branding

Web sign-in, sign-up, and password-recovery headers use the supplied Clevdex
logo. The web favicon and touch/installed-app icons use the matching Clevdex
symbol. Login/sign-up welcome text, the new-user prompt, and shared authentication
page titles use Clevdex. This does not change God Mode product copy.
Password sign-in shows "Welcome Back" and "Sign in to your Clevdex account.",
with editable Email and Password fields on one screen, a password-visibility
toggle, Keep me signed in, and a Sign In button. Forgot password carries over
the entered email; without SMTP, it explains that reset emails are unavailable.
Existing email-code accounts and optional code sign-in keep their verification flow.
Google and Microsoft icons appear below the form; unconfigured Google and
unsupported Microsoft sign-in stay disabled. Create Account is shown only when
sign-up is enabled.
Login and sign-up use a centered logo above a narrow white card with rounded corners and a soft shadow,
left-aligned heading and supporting text, and an account-switch link below.
Password-recovery pages retain their existing header layout.
Password sign-up collects Full Name, Email and Password on one screen, with required
terms agreement and the existing password-strength and CSRF checks. The name is
saved to the new user's first/last-name fields. Configured OAuth providers appear
below the form; Microsoft is disabled until backend support is added. Instances
without password authentication keep the existing magic-code/OAuth flow.
Password sign-up sends a six-digit email code before creating the account. The
verification screen supports paste, Resend Code and Change Email. Codes expire
after 10 minutes, allow five incorrect attempts, and are consumed atomically;
resends have a 60-second cooldown and a three-per-hour limit. SMTP must be
configured; failures leave the draft intact and create no account. Passwords
remain only in the form's memory until verification, never in browser storage.
The password sign-up backend also requires a valid code, so direct form posts
cannot bypass verification. OAuth and magic-code signup keep their existing
provider-based verification.
God Mode sign-in uses the same centered Clevdex logo, light background, rounded
white card, and blue pill-shaped button. Its email/password admin sign-in,
CSRF handling, error messages, and instance setup flow are unchanged.
Shared web loading screens use the supplied stacked Clevdex logo with a
reduced-motion-aware pulse, without inverting its brand colors in light mode.
God Mode loading screens use the same Clevdex logo and animation.
The God Mode sidebar uses the PMS by Clevdex lockup in place of its old icon
and Instance admin title; account and collapsed-sidebar menus remain unchanged.

### Manual production web deployment through GitHub Actions

[Deploy TFC web manually](.github/workflows/deploy-tfc-web.yml) is an alternative
release path on an authorized GitHub-hosted Linux runner. It does not disable
Windows security or modify local commit hooks. It deploys **web only**; API,
workers, admin, storage and database services are not restarted.

One-time setup by a repository/server administrator:

1. Publish the reviewed workflow, [deployment script](deployments/tfc/deploy-web.sh)
   and application changes on `preview` using an authorized environment where
   the normal commit hooks pass. Local uncommitted changes are not available
   to GitHub Actions. Do not skip hooks to bootstrap this workflow.
2. Enable GitHub Actions and create a `production` environment in repository
   Settings > Environments. Restrict its deployment branch to `preview` and
   configure required reviewers where the repository plan supports them.
3. Configure these **environment secrets**, never source files or chat:
   `TFCPMS_SSH_HOST`, `TFCPMS_SSH_USER`, `TFCPMS_SSH_PRIVATE_KEY`,
   `TFCPMS_SSH_KNOWN_HOSTS`. Use a dedicated approved deployment key, not a
   copied personal SSH key. Obtain and verify the server's SSH host-key
   fingerprint through a trusted channel before saving its known-hosts entry.
   The workflow enforces host-key checking and uses SSH port 22.
4. Authorize the deployment account to access `/opt/tfcpms` and execute the
   existing Docker Compose deployment. Docker access is effectively root
   access; provision this account under your organization's security policy.
   Ensure the firewall permits the authorized runner to reach SSH. The server
   requires Bash, `flock`, Docker Compose v2 and `curl`.
5. Add the **repository secrets** `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`
   for Docker Hub image pulls. Use a token with public repository read-only
   access; never put the token in source files or chat.

To release: select Actions > Deploy TFC web manually > Run workflow, choose
`preview`, and enter `deploy-web`. Approve the production job if required.
The runner installs locked dependencies, runs commit-equivalent checks on the
selected commit (rejecting automatic fixes), web format/lint/type checks and
unit tests, then builds an image tagged with that exact commit SHA. A failing
check stops deployment. The verified image artifact is retained for three days.

The deployment saves `tfcpms/plane-frontend:rollback-<commit-sha>`, restarts only
the web service, checks its image ID and Docker health, and checks public web
and API availability. Identity checks accept the verified archive's configuration
or manifest digest to support both classic and containerd Docker image stores;
the original checksummed archive is transferred without re-exporting it.
Artifact verification supports direct OCI image manifests and BuildKit indexes
with provenance, verifying the Linux amd64 image configuration and manifest checksums.
Detected deployment failures attempt to restore the
previous image and still fail the workflow. A lost SSH connection or runner
termination can require manual recovery: inspect the running web image and
health before retrying. To restore manually, tag the saved rollback image as
`tfcpms/plane-frontend:latest`, then run
`docker compose up -d --no-deps --no-build --pull never web` in `/opt/tfcpms`.
The script intentionally requires the current web service to use the `latest`
tag; deployments using `APP_RELEASE` need a separately reviewed release path.

Application emails use the supplied blue Clevdex email logo on a white header,
with Clevdex product text, subjects, and footers across all templates. The logo is
loaded from `${WEB_URL}/clevdex-email.png`; `WEB_URL` must be the public web
application URL. Email clients may block remote images until the recipient
allows them. Login codes, reset links and invitation links are unchanged.
Deploy both the web asset and API/worker templates when updating email branding.

Credential and email-code forms include a required signup agreement checkbox and
a **Keep me signed in** option for sign-in. Unchecked sign-in creates a browser-session
cookie; checked sign-in uses the configured `SESSION_COOKIE_AGE`. Older clients,
OAuth, and admin/space authentication retain their existing session behavior.
The sign-in card omits the legal footer; signup keeps its agreement checkbox and policy notice.
Legal links share the existing terms/privacy configuration; its `#` placeholders
must be replaced with published policy URLs before relying on them as legal documents.

## TFCPMS navigation

The sidebar groups joined projects under expandable **Organizations**, with a
private **Personal** organization first and other organizations newest first.
Each signed-in user receives one empty Personal organization when opening the
sidebar; provisioning is idempotent and existing organizations and projects are
not moved. Personal organizations cannot be deleted or invite other members.
The plus action opens project creation in the selected organization, after its
workspace context loads. Existing organization roles still control creation.
**All Projects** lists accessible, non-archived projects across organizations,
with project-name search; unjoined projects link to their organization's project
browser. Tasks and subtasks stay inside their original projects.
Apply API migration `db.0143_workspace_is_personal` before serving this frontend.

**View Profile** opens `/:workspaceSlug/profile/:userId?view=profile`, separate
from the existing **My Tasks** view at that route without the query parameter.
The profile shows the signed-in user's name, saved role and email, tasks across
their organizations, organization memberships, and their three most recently
visited projects. Task completion uses the existing permission-checked APIs;
View All Tasks expands the preview. Edit Profile opens account settings.
Teams displays an unavailable state until team management is implemented;
no sample memberships or projects are inserted. Other users' profile views
remain unchanged.

The workspace top bar uses `#FAFAFA` in light mode and includes a Create menu for work
items, projects, pages, whiteboards, and workspace invitations. Existing creation
flows and workspace permissions apply: invitations are admin-only, and work items
require a joined project. The sidebar New work item action remains available.
The top-bar search closes on outside pointer presses (mouse, touch, or pen),
including sidebar controls, unrelated popup menus, and controls that stop event
propagation, while interactions inside its results remain available.
Search temporarily hides the Documentation, Join our Forum, and Report a bug
help commands using their visibility predicates. Their definitions and links are
retained for future use; Open keyboard shortcuts remains visible.
Shared-whiteboard visitors use their own workspace's navigation and creation
actions, never the board owner's workspace actions.

The sidebar **Projects** list shows each project as a single row that opens its
Board and is highlighted while you are inside it. Project cards, search results,
creation/join flows and shared project links also open Board by default.
Overview and the other project tabs remain directly accessible. The per-project sub-menu
(Overview, Work items, Analytics, Modules, Views, Settings, Intake) and its chevron
are hidden with `SHOW_PROJECT_SUB_MENU` in
`apps/web/components/workspace/sidebar/projects-list-item.tsx`; the project page tabs
and the settings gear cover those links, and the pages themselves are unchanged.

The main PMS content background is `#f2f2f2` in light mode, using the shared
`bg-pms-content` utility across project pages, Activity, My Tasks, Tools and settings.
Sidebar, top-bar, card and authentication surfaces, and existing dark-mode backgrounds,
are unchanged.

Scheduling date pickers (work items/drafts, Intake, cycles, modules, snooze
and token expiry) disable dates before the user's local today. Custom date
fields use the same lower bound. Existing past dates remain displayed and
can be cleared; editing them requires today or later. Existing stricter date
bounds still apply. Historical filters and calendar browsing are unchanged.

Workspace layouts have no outer left, right or bottom padding; page-specific
content spacing is unchanged.

The supplied PMS by Clevdex SVG logo sits above the workspace switcher in the
project sidebar, with a white backing to preserve its colors in either theme.
On desktop, the sidebar expand/collapse control sits midway down its right edge
and remains accessible beside the collapsed icon rail. It appears on hover or
keyboard focus, including when a mouse is used in browser touch/device emulation;
it stays hidden when neither is active. On mobile, the control stays beside the logo.
Help Center and Logout Account are pinned below the scrollable sidebar navigation.
Help Center opens https://docs.plane.so/ in a new tab; Logout Account uses the
existing sign-out flow and displays an error notification if sign-out fails.
Logout text and icons use `#D50000`.
The Home navigation entry and dashboard breadcrumb are labeled Activity with a
pulse icon. Activity uses blue text and icon on hover/selection with the existing
light-blue sidebar highlight. The sidebar Activity link always opens `/activity/`,
outside any organisation or project. This reuses the existing Overview,
Today's Activity table, and Day/Week/Month calendar across all accessible
organisations; it does not display a notifications feed.
The dashboard Activity/Manage widgets header row is temporarily hidden, with
its component and widget-settings actions retained. The sidebar Activity link
and dashboard widgets remain visible.
The workspace dashboard at `/<workspace>/` retains its scoped Overview and
Monday-first Day/Week/Month calendar. The global Activity page shows the current
user's private personal tasks and assigned or self-created project tasks from every
accessible organisation, with organisation-specific filtering and source-correct
task links, edits, sharing, and deletion. Workspace-only sidebar links and new
tasks use Personal by default; creating a project uses Personal or the first
organisation where the user can create.
When Today's Activity is empty, workspace admins and members see **Let's Get Started**
with **Add Task** and **Create Project**, even if projects or future tasks exist.
Loading and error states remain distinct, and guests are not offered creation actions.
The Activity task menu's **Share** action opens project-task access settings:
project admins can invite by name or email as an Editor or Viewer, review project
members, and confirm removing a teammate from the whole project. Invitations grant
project-wide access, not task-only access. By default, copied task links require
existing project access. Admins can opt into **Anyone with the link (view only)**;
this exposes only the selected task's name, plain-text description, priority, dates,
and completion status, without authentication or editing. Returning to project-only
access revokes the old public link; enabling it again generates a new link.
Personal-task sharing is unchanged. The project-task public-link feature requires
API migration `0142_issue_public_sharing` before use.
The legacy greeting/date and quickstart guide below the calendar are hidden.
Quicklinks and Recents are visually hidden; their components, stored data,
and widget functionality are retained.
The My tasks widget below the calendar is also visually hidden but remains mounted;
this does not disable the sidebar My tasks page.
The sidebar My tasks destination opens a grouped List of private personal tasks
and assigned project tasks across accessible organisations. Both List and Board
use fixed date groups: Overdue, Due Today, Due Soon (1–3 days), Later (more than
3 days), and No Due Date. All tasks, including completed tasks, are grouped by
due date in the user's timezone. List groups can be collapsed; sorting applies within
each group. Each expanded group offers Add Task with a matching due date preselected.
In Default order, drag handles reorder tasks and subtasks in a private account-wide
order. A task-name preview and blue insertion line show the drag destination.
Dragging a task to another date group changes its due date using the same
rules as Board. Subtasks can be moved to another parent in the same project;
parent and due-date changes are shared with project members. Manual ordering is
disabled when another sort is selected. Apply API migration `0145_profile_my_task_order`
before using this feature.
Project tasks show nonzero attachment, comment and subtask counts; subtasks can be
expanded to open their details. Board cards show priority and status, and allow
permitted project members to add or complete subtasks. Board sorting applies within
each date group. Tasks open and update in their source organisation.
Board, Task Calendar, Timeline and Files also include tasks
from accessible organisations; calendar entries require a date in the displayed period.
The page includes search and a checkbox Filter panel, applied with Apply and cleared
with Reset. Organisation checkboxes select project tasks from each organisation;
Personal selects private tasks regardless of their owning organisation. All are
selected by default. Task filters combine: Completion Status selects incomplete
tasks, Assigned To selects tasks assigned to the current user (including private
tasks), Status selects tasks with a status set, Due Date selects tasks due in 1–3
days, and Project selects project tasks. PMS and Clevdex source filters are
unavailable until source data is supported. The page also includes editable due
dates, project assignees, priority and status, completion/reopen
actions and the existing task editors. Project statuses use the project's Status
custom field. Personal statuses are independent of completion and can be No Status,
On Track, Needs Attention, At Risk, Blocked, On Hold or Completed. Moving a personal
task with a status requires a matching project status option; otherwise clear the
status first. Personal tasks remain private and cannot be assigned to teammates.
Apply API migration `0144_personal_task_status` before using this feature.
Assigned tasks are loaded in paginated requests without a 100-task display cap.
List, Board, Task Calendar, Timeline and Files tabs are implemented. Dragging a
Board card changes its due date to yesterday, today, tomorrow, four days from
today, or clears it, respectively. A move before the task's start date is rejected;
dragging does not change task completion or project sections. Board groups cannot
be added, renamed, reordered or deleted. Filters and search apply to all tabs.
Task Calendar shows the same tasks on a
Monday-first Month grid (with Week and Day views, Previous/Next and Today): each task
spans its start date through its due date, PMS tasks are green and personal tasks
blue, and selecting a task opens its details. Undated tasks stay in List and Board
and are counted below the calendar. Timeline reuses the project work-item timeline
(Week/Month/Quarter, Today, full screen, task sidebar with durations): bars use the
project state colour (personal tasks are blue), dragging or resizing a bar saves the
task's start/due dates, and undated tasks can be given dates by clicking their row.
Files collects the attachments and links of your assigned project tasks (newest
first, up to 300 per organisation) as Asana-style cards with image previews; cards open the file or
link in a new tab, the task name opens the task, and All/Images/Documents/Links plus
the page filters and search (by file, link or task name) narrow the list. Personal
tasks have no attachments, so they contribute no files.
Personal tasks are only editable by their owner. Existing assigned/created/subscribed/activity profile routes remain;
the original self-profile Summary is available with `?view=summary`. Other users'
profile pages retain their original layout. The self-profile's Frequent collaborators
card combines organisations and ranks people by the number of tasks assigned to
both them and the current user. Inviting teammates requires choosing an organisation.
Today's Activity includes tasks due today and unfinished overdue tasks in the
user's timezone, plus tasks due on or before today that were completed today.
Overdue due dates appear in red. Its task table shows the task and project name, blue assignee
initials, PMS source badge, scheduled date, and an actions menu. Task names,
assignee-edit buttons, and Edit use the existing task details/editor.
The three-dot menu offers Edit, Share, and Delete. Delete asks for confirmation;
project deletion is available only to the creator/project admin and remains
enforced by the API. Share copies project links with existing access restrictions.
Personal sharing is opt-in: the owner can enable a read-only public link and
stop sharing to revoke it. Anyone with that link can see the task name,
description, priority, dates, and completion status, but not owner/workspace
details or other tasks. Deleting or moving the task disables its public link.
Re-enabling after revocation creates a different token. Deploy migration
0135_personal_task_sharing before using these sharing endpoints.
Private tasks show their owner only. Task schedules have dates, not times;
the Time column displays the due date without inventing appointment times.
The table scrolls within its card on small screens.
The Activity filter dropdown includes Sources (PMS, Clevdex), Organization
(Personal and the workspace name), and Activity Types (Task, Meeting,
Appointment, Other). Personal means private personal tasks; the workspace name
means project tasks. Activity currently contains only PMS tasks, so Clevdex,
Meeting, Appointment, and Other are reserved options that match nothing yet.
Checkbox changes apply only after Apply; Reset selects all options in the draft.
Clear filters restores all results immediately. Filters affect Today's Activity
only, not the calendar, and reset when the page is left/reloaded.
Activity sorting supports default order, earliest or latest due date, activity
name, and the displayed organization name; it does not change the calendar.
Calendar entries appear once, on their due date (or start date when no due date
is set); multi-day tasks are not repeated across every day they span. New personal
tasks with neither date set default to a due date of
today in the user's timezone. Previously undated personal tasks appear on their
creation day in the calendar without changing their saved dates.
User's Calendar uses segmented Day/Week/Month controls, a month/date heading,
Today/previous/next navigation, and green PMS task cards with date labels.
Today resets the displayed date and switches to Day view, showing only tasks
scheduled for today in the user's timezone.
Crowded week/month days show two cards and an expandable "+ more" control.
The calendar's "+ New schedule" button opens an Add Task dialog with basic and
advanced details; it is hidden for guests. Personal schedules are private;
workspace schedules require a project. Appointment and Other activity types
and comments in the creation form are unavailable. Project tasks support
dependencies, files, and subtasks; private tasks do not. Meeting/bookings and
Clevdex schedule feeds are not connected, so their colors and appointment
times are not fabricated.
Explicit start/due dates are preserved, and all tasks remain available in My tasks. Task entries open the
existing personal-task editor or project-task peek; Add task retains the option
to create a personal task or a project task. Add task opens a full-height,
right-side panel (half-width on desktop, full-width on mobile), without dimming
the dashboard; switching to project creation stays in the panel. Other project
creation dialogs and personal-task editing keep their existing presentation.
The New Task panel follows the Assigned to, Due date, Link to Project,
Dependencies, Priority, Stage, Status, Attach File, Description, and Subtasks
layout, with task name, optional start date, and an explicit Save button.
No project creates a private personal task; choosing a joined project enables
project members, blocked-by and blocking dependencies, attachments, and new subtasks.
The assignee picker supports **Invite: email** when searching and **Invite by email**
for project admins (including workspace admins who belong to the project).
Saving adds existing eligible workspace editors immediately; new teammates receive
the standard workspace/project invitation and are assigned after accepting.
Invitations require configured SMTP and a running Celery worker. Declined or revoked
invitations, removed inviters, suspended/viewer accounts, and removed tasks do not
receive pending assignments. A private task must first be linked to a project before
assigning or inviting someone else; choosing an email alone never shares a private task.
Normal priority maps to the existing medium priority. Stage uses a project's
single-select Stage custom field when present, otherwise its workflow state.
Personal tasks support **To do**, **In progress**, and **Done** in creation and editing;
Done and the existing completion checkbox stay synchronized. Moving an In progress
personal task to a project requires a Started-group workflow state.
Clicking the date text or its adjacent calendar icon opens the date picker, with
start/due date bounds and an explicit clear action.
Status uses the project's single-select Status custom field; if absent, the
form explains that it is not configured rather than inventing a value.
Changing projects resets project-specific selections while preserving name,
description, dates, and priority. Confirmed save steps are retained in the open
panel so a retry after a detail failure does not repeat completed operations.
Personal-task saves show confirmation only after the API succeeds, with a
reminder that private tasks live in My tasks under Personal tasks. The form
explains that a task name is required and new personal tasks default to today
when both dates are empty.
Meetings and bookings are not yet
connected. Loading and request errors are shown separately from empty states.
These task-panel changes require the updated API/worker and migration
`db.0140_personal_stages_pending_assignees`; it backfills completed personal tasks
to Done and stores pending email assignments.
The left-sidebar workspace switcher is temporarily hidden, not removed; its
component and functionality are retained for future use. The top-bar switcher
in collapsed mode is unchanged. The top Projects heading and customization icon
are also temporarily hidden; the customization dialog, handlers, and project
navigation links remain intact. The sidebar New work item button and entire
Workspace group (including Projects and More) are temporarily hidden, not
removed; their components, handlers, and preferences remain intact. The lower
Projects list is unchanged. The top-bar Create menu is also temporarily hidden,
with its component and functionality retained. The top-bar notification link
uses an outline bell and retains its unread badge and inbox navigation.
The bell has a rounded border and red unread dot. The top-bar profile trigger
and search controls have 16px of top and bottom padding in the top bar.
In light mode the top bar is white (`#FFFFFF`) with a 1px `#E2E6EF` bottom border.
The profile trigger shows the user's first initial in white on blue instead of their photo; the
stored avatar remains unchanged.
Tools sits directly below My tasks with a four-square grid icon. Clicking it opens a
flyout to its right (Figma design) with **Notepad** (blue tile) and **Whiteboard**
(yellow tile); choosing one opens it and closes the flyout. Tools stays highlighted
while a tool page is open. My tasks is the
display label for Your work, with a bulleted-list icon; its profile route and
functionality are unchanged. The sidebar
Inbox and Drafts entries are temporarily hidden, not removed; their routes,
components, unread badge, and functionality remain available.
Search, Inbox and profile remain available in a top bar
over the main content instead of spanning the sidebar. When the sidebar is
collapsed on desktop, the sidebar remains a 60px icon rail with labeled navigation,
Tools, settings, project icons, help and logout. Hovering or focusing project
icons reveals their names in tooltips. The compact rail displays the
supplied Clevdex symbol at the top; its expand/collapse control stays on the sidebar
edge, without a duplicate icon beside the desktop search box. Expanding
restores its saved full width. Favorites and project management controls remain
in the expanded sidebar. Mobile keeps the existing hide/show overlay behavior,
and the top bar retains an expand-sidebar button rather than the old workspace
dropdown. Workspace switching is temporarily hidden from the profile menu. Notifications show the
normal workspace sidebar alongside the inbox list, with the same collapse and
resize behavior as other workspace pages. Settings and other layouts keep their existing top bar.
The top-bar search opens a search-first dropdown with All, Tasks, Projects,
People, Documents, and Files filters, plus a separate Commands button.
`/api/search/pms/` searches all accessible workspaces: navigation (including
My tasks and settings), project and owned personal tasks, projects, people,
Notepad, Whiteboards, project pages, cycles, modules, views, attachment names,
and task links. Results show their workspace; Show more loads subsequent pages.
Inactive memberships, private content, restricted guest content, and unrelated
documents in invitation-only workspaces are excluded. Document search includes
titles, descriptions, and saved whiteboard scene text; files use metadata, not
binary content or OCR. Recent tasks/projects still use current-workspace visits.
Loading, failed requests, and empty results are explicit; saved searches are
not included. This feature requires deploying both API and web, not the
web-only manual deployment workflow.
The standalone `/create-workspace` page is labeled "Create your account" and
places Go back above its heading, outside the form. Workspace fields and
creation behavior remain unchanged; other creation flows retain their back controls.
Create > Message opens a floating draft with a subject, plain-text body, and
multiple existing workspace recipients (up to 100). Active members and admins
can send; guests can receive messages addressed to them. Drafts are saved
automatically in the same browser, separately for each account and workspace,
and can be minimized, reopened, or discarded. One draft is kept per workspace.
Messages appear in recipients' Inbox with read, archive and snooze controls,
and a full message preview. Email delivery uses the instance SMTP configuration
and links back to the Inbox message. Missing email configuration blocks sending
with an explicit error. Delivery failures are retried by the worker and pending
email deliveries are requeued every five minutes. Repeating a send with the same
draft ID does not duplicate Inbox messages or completed email deliveries.
Only the sender and addressed recipients can open a message while they remain
workspace members. Replies and attachments are not supported.
This feature requires database migration `0130_workspace_messages` and updated
API, worker, beat-worker, and web services.
On narrow viewports the sidebar opens as an overlay. Only its visible normal
or peek content is mounted, so hidden sidebar outside-click handlers cannot
close the visible sidebar. Entering the mobile breakpoint initially collapses it.

In light mode, sidebar links use a `#EAF2FF` background and a 1px `#CBDCF8`
border on hover and when selected. The New work item action uses a neutral
`#0c0a0b0f` background to distinguish it from navigation. Dark mode retains
theme-aware colors. Transparent borders on idle links prevent hover layout shifts.

The sidebar's **Tool > Notepad** entry opens workspace pages; existing page URLs
and content are unchanged. Project sidebars omit **Pages** and label **Cycles**
as **Analytics**; the Analytics entry still opens the existing Cycles screen.
Project **Settings** is a direct sidebar link below **Views**, rather than an
item in the project's three-dot menu. Settings access permissions are unchanged.
The sidebar Community footer is temporarily hidden, not removed; its badge and
upgrade dialog remain intact for future use.

## Projects page

Clicking the sidebar **Projects** header opens `/<workspace>/projects`, a
Figma-style table with **+ Create Project**, a **Search projects** box (name or
identifier), and Name / Collaborators / Last modified columns. Joined projects
show a green **Joined** label and open their **Overview** page; other projects open the
existing join dialog. Click **Last modified** to flip the sort. Once you are on
the Projects page, the header collapses or expands the sidebar list as before. A
**Create a project** link sits under the sidebar list. The previous card grid,
including its header filters, is hidden from the page but still reachable at
`/<workspace>/projects?view=cards`.

The **Create Project** and project-toolbar **Add task** buttons (including List)
use the same blue pill style, medium control height, and horizontal padding as
**Add task** on My Tasks.

The dashed **+** beside a joined project's collaborators opens **Invite
Collaborators**. Type a teammate's name or email: picking a workspace member adds
them to the project straight away (as Editor, or Admin for workspace admins), and an
unknown email gets a workspace invitation and joins the project once accepted. Added
people are ordinary project members, so they also appear in **Settings > Members**,
which still works as before. **People with access** lists the members (the creator as
Owner), the note shows whether only invited teammates or the whole workspace can open
the project, and **Copy project link** copies the project's Overview URL. Only
project admins see the invite box; other members can view the list.

### Create Project form

**Create Project** (on the Projects page, in the sidebar, or via the shortcut)
first asks you to **Choose a Project**:

- **Blank Project** starts with no stages. The project's automatic "Untitled
  section" is removed, so List and Board start empty with **+ Add Stage**.
- **General Template** starts with the stages **To Do**, **In Progress**,
  **Review** and **Done** (project sections). The automatic section is renamed
  to To Do, so new tasks land there by default.

Picking **Blank Project** opens **Create Blank Project** with **Project Name**,
**Description (optional)**, **Collaborators**, **Due date (optional)**, and
**Attach File (optional)**. Only the project name is required; no start date is set.
Picking **General Template** opens **Create General Project** with the same fields
and optional due date, while still creating the default template stages. The project
identifier is generated from the name, with a numeric suffix if that one is
already taken. The attached file (images, PDFs, or Office documents, within the upload
size limit) becomes a key resource on the project Overview. Start and due dates
(`Project.start_date` / `target_date`, migration `0136`) show on the classic
Overview's health card (`?view=classic`), and admins can edit them there. Creating from a template, or with
prefilled data, still uses the original detailed form.

**Collaborators** opens a teammates panel (the field reads "N teammates
selected"):

- **Invite teammates**: type a name or email. Matching workspace members appear
  as suggestions; press Enter or click one to add them. A valid email that
  doesn't belong to a workspace member shows as **Invite `<email>`**.
- **People with access**: you're listed as **Owner**, followed by each teammate
  with an **Editor** / **Viewer** dropdown and a remove button. Workspace admins
  are always project **Admin**, and workspace guests are always **Viewer**,
  because the API won't accept other roles for them.
- **🔒 Only me** is shown while no teammates have been added.

Members are added with the existing bulk project-member API. Emails are sent to
`POST /api/workspaces/<slug>/projects/<project_id>/collaborator-invites/`
(project admins only, up to 20 per request). Existing workspace members are
added right away. Anyone else gets the standard workspace invitation email, and
a pending project invite that adds them to the project with the chosen role as
soon as they join the workspace, whether through the invite link, the
invitations page, or sign-up. Only workspace members and admins can invite new
emails, and an invitee's workspace role is never higher than the inviter's.

## Project overview

Click a project name in the sidebar or project directory to open **Overview**.
It follows the Figma design: a letter tile and the project name, tabs for
**Overview**, **List**, **Board**, **Project Calendar**, **Timeline**, and **Files**,
a gear icon at the right of the tabs that opens project settings, then three cards. The top bar (breadcrumb, layout switcher, filters, Display and
Analytics) is hidden here and still shows on the classic layout (`?view=classic`)
and on Work items. **Project Description** has an **Edit description** link for admins.
**Project Teammates** lists the owner (the project lead, or the creator when no
lead is set) followed by other members, with **+ Add Teammate** linking to member
settings. **Key Resources** shows linked briefs, Notepad pages, whiteboards, and files
attached in the Create Project form; each opens via ↗, and admins can add (**+ Resource**)
or remove them. The **List** and **Board** tabs open the project List and Board pages
(below), and the Project Calendar and Timeline tabs open their own pages. The **Files** tab (`/<workspace>/projects/<id>/files`, API
`GET /api/workspaces/<slug>/projects/<id>/files/`) gathers every attachment and link
on the project's tasks plus files attached to the project. It has All/Images/Documents/Links
filters, a file count and search in the Board-style toolbar, with file cards on the grey
Board lane background and no Work items header bar; restricted guests only see files on
tasks they created.
Health, task progress, start/due dates, and the owner picker are hidden from this
layout but still available at `/<workspace>/projects/<id>/overview?view=classic`.

The classic layout shows the project's description, owner, members, key resource links,
health, and task progress. Project/workspace admins can edit the description,
assign an active project member as owner, set health to **On track**, **At risk**,
or **Off track**, and add/remove resource links. Members and guests have read-only
access; archived projects cannot be edited.

Overview includes the standard project breadcrumb and Work items toolbar.
On desktop, layout and filter icons sit beside the breadcrumb and task count;
Display and Analytics remain on the right. The breadcrumb row omits Add work
item; use the sidebar New work item button or the work-item layout's creation controls.
Selecting a layout opens Work items in that layout; Filters and Display open
Work items to configure that view. Analytics opens directly from Overview and
retains the same project-role permissions as Work items.
On smaller screens, toolbar controls appear in a scrollable row below the header.

Pages and whiteboards attached directly to a project also appear as icon-and-name shortcuts in
that project's breadcrumb/header row, including Overview and Work items.
Task-attached pages and whiteboards are not included. Only resources visible to the
signed-in user are shown; attaching a page does not change its access settings.
Long names are truncated (hover for the full name), and multiple shortcuts can
be scrolled horizontally. Links refresh after Notepad changes or when returning
to the window, with a periodic refresh for changes made by teammates.

For Notepad pages and whiteboards, copy the resource's full URL and use
**Add resource**, select its type, enter a title, and paste the URL. Linking does
not grant access to a private resource or delete it when the link is removed.
Up to 50 resources can be linked per project.

Progress counts active tasks only (excluding archived/deleted tasks, drafts,
and Intake); cancelled tasks are listed separately from completed tasks. Guest
counts follow their task visibility. Data refreshes every 30 seconds. Health is
manually assigned, not inferred from task progress. AI summaries and milestones
are not included. Apply backend migration `0128_project_overview` before running
the updated app.

### PMS Settings

The sidebar **PMS Settings** entry opens
`/<workspace>/pms-settings/account` as a full page inside the normal app shell,
not the profile popup. All six settings tabs have separate URLs
and support direct links and browser history.

The profile menu offers **View Profile**, **Set out of office**, **Add Organization**
and **Manage Account**. An organization uses an existing workspace record, with
its own workspace and projects; creating one opens it. Workspace creation can
still be disabled by the instance administrator. The More menu and workspace
switching are temporarily hidden.
**Set out of office** saves an inclusive date range and optional message to the
user's profile. The profile menu displays the status during that range, using
the user's profile timezone. **Clear dates** removes it. This does not reassign
tasks or send automatic replies. Apply migration `0141_profile_out_of_office`
before deploying this feature.

- Account uses compact Name and Email rows with Cancel/Save actions and a separate
  security section. Email changes use the existing verification flow; the email
  field is read-only. Password changes expand the existing password form.
  Photo, cover, display name and account deactivation remain available through
  **Advanced profile settings**. Preferences, notifications
  and developer settings remain available through the existing profile settings.
- Teammates shows the Figma-style name/email rows with Admin, Editor or Viewer on
  the right. Admins and Editors can use **Invite Teammates** to open a compact
  email, role and project-access popup, matching workspace invitation permissions.
  Existing member management, search and pending invitations remain in
  the expandable **Manage members and pending invitations** section.
  Workspace Admins and Editors can invite a Teammate or Viewer, optionally granting access to
  a project they administer. Existing members are added directly to a selected
  project; new users receive a workspace invitation with project access applied
  after acceptance. Guests cannot view the teammate list.
- Billing (`/<workspace>/pms-settings/billing`) shows the self-hosted Community
  plan in the compact settings layout. **Manage Plan** is temporarily disabled
  and does not open the pricing/upgrade dialog or external subscription links.
  The existing upgrade components remain available for future use. Admins and Editors can
  view the page, matching the original Community action. Payment methods and invoices
  are marked unavailable because this edition does not manage them. Billing email
  displays the contact saved in Company profile.
  The original sidebar Community button remains hidden.
- Company (`/<workspace>/pms-settings/company`) shows the Company profile and
  Regional settings rows. Admins can edit the workspace/company name, website
  (HTTP/HTTPS URL), billing contact email, existing workspace time zone and
  three-letter uppercase currency code; Editors can view them. Optional website,
  email and currency fields can be cleared. Changes use the existing workspace
  update API and are persisted in the database; migration
  `0137_workspace_company_profile` must be applied before using this tab.
  Company name changes also rename the workspace. Billing contact and currency
  are profile metadata, not a payment integration.
- Integrations (`/<workspace>/pms-settings/integrations`) follows the connected-apps
  and files/collaboration layout. Google Calendar, Outlook, Drive and OneDrive
  connections are explicitly unavailable; no simulated connection buttons or OAuth
  features are added. API access links to existing personal API-token management
  (not a Pro-only feature). Admins also have a link to existing workspace integrations.
- PMS Preferences (`/<workspace>/pms-settings/preferences`) reuses personal week-start
  and time-zone APIs, with inline Save/Cancel and explicit save errors. Notification,
  appearance and language actions open existing profile settings. Workspace-wide task
  defaults and automations are not implemented. The existing task calendars/date
  pickers use the week-start preference; custom PMS calendars remain Monday-first.
  Personal time zone remains separate from the Company's workspace time zone.
- The profile popup lists all accessible workspaces, current workspace first,
  followed by alphabetically sorted alternatives. Selecting another workspace
  persists `last_workspace_id` before navigation; failures keep the popup open and
  show an error. **Add account** uses existing workspace creation (and respects
  disabled creation), not multi-user login. Invitations and sign out remain available.
  The original sidebar workspace dropdown remains hidden.
- Two-step verification and login history are marked unavailable
  because they are not supported by the existing account settings.

### Recorder

Tools > Recorder (`/<workspace>/tool/recorder/`) records a browser-selected screen,
window or tab, with optional microphone and browser-supported system audio.
It supports pause/resume, local preview/download, retryable uploads, private saved
playback, explicit teammate sharing/revocation and task links. Linking a task
does **not** grant playback access; share with the relevant teammates separately.
Guests can play recordings shared with them, but cannot create or manage recordings.
Workspace membership and owner/viewer permissions are checked on every playback
request. Ready accessible recordings also appear in global PMS search under Files.

Saved recordings are limited to **500 MiB and 60 minutes**. The capture stops
at the duration limit; recordings that exceed the size limit can be downloaded
locally but cannot be saved. Uploads use authenticated raw **5 MiB** parts
(not multipart forms), preserving the existing attachment/proxy body limit.
Keep an unsaved recording's tab open until saved or downloaded; in-memory drafts
cannot survive closing/reloading the browser. Failed uploads retain the local
blob and support retry without re-sending successful parts.
Webcam compositing, trimming/editing, captions and local-model AI transcripts/
summaries are deferred; there are no third-party AI calls.

Capture and audio mixing adapt Cap's AGPL-3.0-only
[`stream-manager.ts` and `mime-types.ts`](apps/web/components/recorder/cap),
from [CapSoftware/Cap](https://github.com/CapSoftware/Cap) commit
`62d5c76aecdc79cf24c2a11cfc8055125e585efb`. The upstream license is included
in that directory. Changes disable webcam capture for this phase, propagate
requested-device failures rather than silently dropping devices, and support
PMS-owned upload/playback instead of Cap's developer backend. No separate Cap
service, SDK npm package, credit system or public playback link is used.
Keep attribution and make the modified AGPL source available when deploying.

**Deployment requirements:** deploy API and web from the same revision.
Before enabling Recorder, run `python manage.py migrate` and
`python manage.py prepare_recordings` inside the production API container.
Recorder uses a dedicated private bucket: `RECORDINGS_BUCKET_NAME`, defaulting
to `<AWS_S3_BUCKET_NAME>-recordings`, on the existing internal S3/MinIO client.
The preparation command creates/verifies it and rejects Allow bucket policies
or public ACLs; do not expose it anonymously, reuse the public attachment bucket,
or add a proxy route to it. Storage credentials must allow the bucket setup,
multipart and authenticated object operations. Playback streams via PMS APIs,
including byte-range seeking; no storage keys or signed/public object URLs
are returned to the browser.
Schedule `python manage.py cleanup_recordings` **daily** to remove
unfinished metadata and abandoned multipart uploads older than 24 hours.
The TFC server uses the included
[cleanup service](deployments/tfc/tfcpms-recordings-cleanup.service) and
[daily timer](deployments/tfc/tfcpms-recordings-cleanup.timer). Install both under
`/etc/systemd/system`, run `systemctl daemon-reload`, then
`systemctl enable --now tfcpms-recordings-cleanup.timer`. The timer runs at
03:20 UTC and catches up after downtime. Inspect failures with
`journalctl -u tfcpms-recordings-cleanup.service`.
Back up this new bucket alongside the database; monitor disk capacity.

### Notepads

Tools > Notepad (`/<workspace>/tool/pages/`) uses the compact Notepads list:
full-width search, Create Notepad, and Name, Project, Collaborators and Updated
columns. Project links follow accessible attachments; restricted attachments
never expose project names or links. Collaborators displays the owner and accepted
notepad collaborators, not an edit history.
Dates show Today, Yesterday or a short date in the browser's local time zone.
The row menu preserves visibility information, task attachment links and
owner-only deletion with confirmation. Existing page URLs, editor, creation and
permissions are unchanged. Whiteboards use the same compact list layout.
Admins and Editors can choose **Link to task or project** in a notepad's row menu
to open the same attachment popup used inside the editor. Attaching or replacing
a link updates the list and cached detail immediately; Viewers cannot attach.
Notepad detail uses the bordered writing panel, All pages breadcrumb, editable
title and persistent formatting toolbar (text/headings, bold, italic and lists).
**Link Task / Project** opens an anchored **Link Notepad** dropdown with combined
task/project search. Autosave, rich-text
uploads and slash commands remain unchanged. Existing attachment, detach and
owner-only access controls are available under **Attachment and access settings**.
The owner's **Collaborator +** opens email invitations for Editor access to this
notepad only. Recipients sign in or register with the invited email and accept a
recipient-bound, single-use link valid for seven days. No workspace/project
membership is created. Accepted collaborators can edit text and use this notepad's
image assets, but cannot change sharing, delete the notepad, or access linked
projects. Owners can remove individual collaborators or pending invitations.
**Only Me** requires confirmation, makes the notepad private, and revokes all
collaborators and invitations. Email delivery uses the configured instance SMTP
and Celery worker; the UI reports invitations as queued, not delivered.
There are no live collaboration cursors; edits use the existing autosave flow.
Public access still grants existing workspace access, and Viewers cannot edit
unless explicitly invited as notepad collaborators. Save failures show **Not saved**, not
a draft or successful save status; this edition has no separate draft workflow.

### Global Activity URL

The sidebar's **Activity** link opens `/activity/` from every organisation and
project. The old `/<workspace>/all-accounts-activity/` URL redirects to that global
overview; its notifications-feed page is no longer exposed. Notifications remain
available in each organisation's inbox. Loading failures in any organisation show
Retry instead of claiming that there is no activity.

### Project List

The project **List** tab (`/<workspace>/projects/<id>/list`, API
`GET /api/workspaces/<slug>/projects/<id>/task-list/`) follows the Figma list design.
Tasks are grouped by the project's sections in section order, then **No section**
(shown when it has tasks or the project has no sections); click a group header to
collapse it. Columns are Name (with the comment count), Collaborators (assignees),
Priority and Due date (Today in green, overdue in red). The circle completes or reopens
a task using the project's first completed state and its default state. The priority
dropdown uses 14px colored labels with 4px vertical and 11px horizontal padding,
aligned to No Priority, with no full-width hover
fill or extra option-row padding. A tick appears on the right of the selected or
hovered option, outside the color box; hovering does not change the saved priority.
All priority options, including Urgent, remain available. Clicking a name
opens the task's peek view. **+ Add task** creates a task in the project's default
section, and **+ Add task in <section>** creates one in that section. **Filter** has
Completion Status, Assigned To, Priority and Due date categories with right-aligned
checkboxes in a compact **Filter Tasks** popup. Checking a category expands its existing
choices inline; unchecking clears that category's draft selections. **Reset** clears the
draft, and only **Apply** updates the list. The search icon filters by
name. Guests can view but not add or complete tasks, and restricted guests only see tasks
they created. The list shows up to 1,000 tasks; the sidebar **Work items** page is
unchanged and still offers the full list layout. **+ Add Stage** below the list creates a
new project section (the same stages Board shows as columns); a blank project with no sections or tasks shows only this button.
The same priority menu is used in New Task, Edit Task, and the task detail drawer;
form selections are saved only when the form is submitted.

### Project Board

The project **Board** tab (`/<workspace>/projects/<id>/board`) follows the Figma board
design and uses the same task data, Filter and search as List. Each project section is
a stage column (To Do, In Progress, Review, Done and so on) with a task count, then
**No section** when it has tasks. Only top-level tasks appear as cards; subtasks remain
available in their parent task's detail view. Cards show the task name, project and due date (due
today or overdue in orange) and open the task's peek view. Drag a card to another stage
to move it to that section; dropping it on a stage named Done/Complete/Completed also
completes it, and moving a completed task out of one reopens it. **+ Add task** in a
column creates a task in that stage, and **+ Add Stage** to the right of the last column
creates a new project section. Its inline form stays in the same horizontally scrollable row.
Guests can view the board but cannot move cards or add tasks and stages. The Work items
Board layout is unchanged.

### Project Calendar

The **Project Calendar** tab (`/<workspace>/projects/<id>/calendar`) uses the same
header, tabs, **+ Add task**, Filter and search as List and Board, above a Figma-style
calendar that opens on the **Week** view:

- **Week** and **Day** show an hour grid (9 AM to 4 PM) with your time zone in the corner
  and today's column highlighted in blue. Tasks have dates but no times, so they sit in
  the **All day** row.
- **Month** shows a grid with today's date in a blue circle and up to two tasks per day,
  then "+N more".
- Each task shows on every day from its start date to its due date (or just its due
  date). Open tasks are blue ("Project tasks") and completed tasks green with a check
  ("Completed"); clicking one opens its peek view.
- Hover a day and click **+** to add a task due that day in the New Task side form.
  Tasks without dates are counted below the calendar. Guests can view but not add tasks.
- The My Tasks and Work items calendars are unchanged.

### Project Timeline

The **Timeline** tab (`/<workspace>/projects/<id>/timeline`) is a Figma-style Gantt chart.

- The toolbar has **+ Add task**, **< Today >** to scroll the chart, a **Days / Weeks /
  Months** scale (Weeks by default), a sort (stage order, start date, due date or name),
  Filter and search.
- The left **Stage / Task** column groups tasks under their coloured stage names with a
  task count. Month and week headers run across the top, with a blue line for today.
- Tasks with a start and due date are blue bars (green when completed or in the Done
  stage). Tasks with only a due date are diamond milestones with the date beside them;
  tasks without dates are listed with "No dates".
- Editors drag a bar to move it, drag its ends to change the start or due date, or drag a
  milestone to change its due date. Guests get a read-only view.
- Clicking a task name or bar opens the peek view.
- The My Tasks and Work items timelines are unchanged.

### New Task side form

Every **Add task** / **New work item** control opens the same right-side **New Task**
form used on My Tasks, instead of the centered Create work item popup: project List and
Board, the sidebar New work item button and create menu, the command palette, empty
states, and the group **+** buttons in Work items list and board layouts. The form starts
with the current project and the clicked section, state, priority or assignee
preselected; List and Board lock the project. From the sidebar outside a project it can
also save a private personal task. Creating inside a cycle, module or epic, adding a
sub-work item, restoring a draft, editing a work item, and group **+** buttons that
prefill fields the side form lacks (such as labels) still use the full popup, so those
links are kept.

## Teammate invitations

Project Settings uses the PMS-branded sidebar and the main-screen search,
notification and profile header. Workspace switching is temporarily hidden from
the profile menu and top-left workspace dropdown. Settings links, forms,
feature toggles and permissions are unchanged; the shared chrome applies across
project settings, including General, Members, Cycles and Modules.
The Project Settings back button returns to the current project's Overview.
Project settings omit the redundant section-name bar below the search/profile header.

Project Overview **Add Teammate**, Project Settings **Add member**, and the Projects
page collaborator menu use the same popup. Project admins can search workspace
teammates by name or email, or invite a new email as an Editor or Viewer. Workspace
admins remain project admins and workspace viewers cannot receive a higher role.

PMS Settings **Teammates** also supports workspace-only invitations or selecting a
project. A project invitation first joins the workspace, then applies the pending
project membership on acceptance. Emails and the token-verified acceptance page
name the invited projects and workspace; acceptance opens the first invited project.
Workspace-only invitations remain workspace-labelled. Project visibility and
existing workspace/project permissions are unchanged. New project invitations
reuse an existing workspace invitation, sending updated context once per newly
invited project rather than resending duplicate invitations.

## Task likes

Task detail headers (side panel and full page) include a thumbs-up button to like
or unlike a task and show its like count. Likes reuse the existing thumbs-up
reaction, persist across reloads, and stay in sync with task emoji reactions.
Archived tasks show likes read-only. Run the web component and reaction-store
tests with `pnpm --filter web test`.

## TFCPMS live task updates

Task detail pages and previews now subscribe to `/live/task-updates/` using the
signed-in session. Comments (including edits/deletes and reactions), status and
other task properties, descriptions, attachments, links, relations and custom
fields refresh without reloading the page. Project lists/boards/calendar/timeline,
cycles, modules, project views, workspace views and profile task lists refresh
using their existing filters and pagination settings.

The API publishes workspace-scoped invalidations to Redis after database commits.
The activity worker also publishes after its bulk writes, so delayed activity
entries arrive separately from the task change. The live server uses Redis pub/sub
across replicas, verifies workspace membership before connection and delivery,
and never streams task contents or identifiers. Each browser refetches through
the existing permission-checked REST APIs, including restricted guest access.
Events are coalesced for 100ms and refetches are serialized. Reconnect, focus and
returning to a visible tab catch up missed changes; this is not periodic polling.
Network/refetch failures are logged and retried; denied sessions stop reconnecting.

Unsaved title, description, comment-edit and custom-field drafts are retained.
Clean description/comment editors synchronize externally updated content.
Concurrent description editing is still autosave/last-write-wins, not a shared
CRDT editor. This feature requires deploying **API, worker, live and web** together,
with the same Redis service and an allowed frontend origin on the live server.

Targeted checks:

- `pnpm --filter web exec vitest run components/issues/live-task-updates.test.tsx`
- `pnpm --filter live exec vitest run tests/task-updates.controller.test.ts`
- `docker compose -f docker-compose-test.yml run --rm api-tests pytest plane/tests/unit/utils/test_task_events.py`
- Set `TASK_UPDATES_TEST_REDIS_URL` to an isolated Redis URL, then run
  `pnpm --filter live exec vitest run tests/task-events.integration.test.ts`
  to verify delivery across two live replicas. The test uses random channels
  and does not flush Redis or change application data.

## TFCPMS whiteboards

### Whiteboards layout and linking

The Whiteboards list has full-width search, **Create Whiteboard**, and Name,
Project, Collaborators and Updated columns. The row menu retains **Link to task
or project** and confirmed owner-only deletion. Project names and links remain
hidden for restricted attachments. The collaborators column displays the owner
and most recent editor; use **Share** inside a board for its actual access list.

The editor uses an inset, bordered dotted canvas with a floating editable title,
**Link to Task or Project**, owner **Share**, settings, expand and close controls.
The link dropdown searches accessible tasks and projects together and updates the
existing attachment. Linking and title editing remain disabled for Viewers,
disconnected sessions and during presentations. Settings retain detach,
visibility and save status. Existing Excalidraw drawing tools and comments stay
functional in the bottom tool dock; **Board tools** contains live participants,
presentation, document upload and text-link controls. Connection errors and
read-only status remain visible when Board tools is collapsed. Guest sharing,
autosave and existing drawing data are unchanged.
Live scene refreshes synchronize only the shared background and presenter viewport,
not local UI flags, so joining or reconnecting an editable session does not restore
the canvas's earlier read-only state and hide the drawing tools.
The drawing dock uses a rounded white toolbox with a pale-blue border, pastel
blue/purple/gray tool tiles and visible icon labels. Selected tools have a blue
outline; keyboard focus, native shortcuts, extra tools and comment placement are
preserved. The palette adapts to dark mode and tiles wrap on narrow canvases.
These are the existing Excalidraw tools, not new Task, Sticky or Table actions.

### Live sharing and presentation

Open **Tool > Whiteboard** and choose a board. The owner can use **Share** to
assign active workspace members **Viewer** or **Editor**, then copy the board
link. Recipients must sign in or create an account; anonymous access is not supported.
The sharing list hides system/bot accounts; their accounts, memberships and
existing permissions are not deleted or changed.

Owners can set **Share > Guest link access** to **Viewer** or **Editor**. A
signed-in person outside the workspace can open the same board URL and choose
**Join as guest**. Guests can access only that whiteboard, not workspace lists,
projects, tasks, or other boards belonging to the owner; no membership in the
owner's workspace is created. Existing members keep their normal access and sidebar.
After joining, outsiders open the board inside their own workspace's normal
sidebar and top bar. Home, projects, settings, search, inbox, and creation actions
apply to their own workspace, while the shared canvas retains its original
Viewer/Editor permissions. If they do not own an active workspace, one is created
automatically with an admin membership and the usual sample-project seed.
Automatic setup completes account onboarding without changing consent settings.
It is idempotent across repeat visits and tabs and respects the instance's
workspace-creation restriction; setup failures show an explicit retry screen.
The original shared URL remains valid and redirects to the visitor's own
workspace context; no board content is copied.
Guest links are off by default, including on existing boards.
Enabling a guest link also permits guests to join
a private board. Changing the link role applies to all joined guests. Turning
it off removes all guest access; removing one guest ends their current access,
but they can rejoin while the link remains enabled. Disable the link to prevent
rejoining. A removed or disabled guest is denied on subsequent API requests and
live-session refreshes.

- **Private** boards are limited to the owner, explicitly shared members, and
  joined guests when guest link access is enabled.
- **Workspace-visible** boards preserve existing member editing access; an
  explicit Viewer assignment overrides it. Workspace Guest members default to
  Viewer; the owner can explicitly grant Editor to allow canvas, title, document, and comment edits. Removing
  an override restores default workspace access, so make the board Private to
  restrict it to a selected group.
- Online sessions appear above the canvas. Edits are merged on the server and
  shared immediately through the live server; deleting a shape preserves its
  tombstone so an older participant snapshot cannot bring it back.
- The owner can select **Present**. Participants follow the owner's pan/zoom,
  and all canvas/comment editing pauses until **Stop presenting**. Disconnecting
  the presenter ends presentation; an abruptly lost session expires within
  30 seconds.
- Viewers can read the canvas, documents, and comments but cannot change them.
  A lost live connection pauses editing and automatically retries up to five times
  with increasing delays (1, 2, 4, 8, and 16 seconds). Editing resumes only after
  the server confirms the session. A connection that does not initialize within
  20 seconds is retried too. Access and invalid-update failures are not retried
  automatically; after a terminal failure, use **Reconnect** to retry manually.
  Unsaved in-memory changes are retained while the board stays open.

Local development requires the API and the live server (`pnpm --filter live dev`,
port 3100 by default), plus `CORS_ALLOWED_ORIGINS=http://localhost:3000` in
`apps/live/.env`. Apply all pending migrations, including
`0129_whiteboard_guests`, before starting the updated API. Production
updates must include **api, live, and web**, and the live service must allow the
web origin (wired in `deployments/tfc/docker-compose.yml`). Old whole-scene
whiteboard PATCH requests are rejected; canvas clients must use the authenticated
session endpoint. Ordinary Notepad pages are unchanged.

Canvas state (including inline images) is limited to 8 MB and 100 concurrent
sessions per board; PDF/Word/Excel documents remain separate uploaded assets.
The live server broadcasts immediately within an instance and revalidates
sessions against the API every five seconds, including role changes/revocations.
Tests: `pnpm --filter web test` and the API contract suite
`plane/tests/contract/app/test_whiteboard_collaboration_app.py`.

Open **Tool > Whiteboard**, then **Board tools > Attach documents** or drop PDF, Word
(`.docx`) and Excel (`.xlsx`) files onto the canvas. Documents become movable,
resizable previews. Double-click a preview to interact with it, scroll, change
PDF pages or select an Excel sheet. Images still use the existing image tool.
Drop images separately from documents.

- Save legacy `.doc` and `.xls` files as `.docx` and `.xlsx` before uploading.
- The instance's `FILE_SIZE_LIMIT` applies (5 MB by default). Office documents
  are also limited to 25 MB of expanded contents.
- Word previews retain text, tables and images, not exact Word page layout.
  Excel previews show cell text, up to 200 rows and 30 columns per sheet;
  charts and full spreadsheet formatting are not reproduced.
- Use **Download** to obtain the full original file. Previews run locally in
  the browser without sending documents to third-party viewing services.
- Select a single text element and choose **Add / edit text link**. Enter an
  `https://`, `http://` or `mailto:` URL, or leave it blank to remove the link.
- Attachments follow the whiteboard's visibility rules. Viewers can open
  accessible previews; uploading requires owner or Editor access.

### Canvas comments

Choose the **Add comment** speech-bubble icon in the drawing toolbar, then click
a canvas location to start a pinned thread. Click the icon again or press Escape
to cancel placement. When the drawing toolbar is hidden (including read-only
boards), **Comments** remains available for reading existing discussions.
Pins remain anchored while panning and zooming. Open a pin to reply, or use
**Comments** to find threads and optionally show resolved discussions. Any
owner or Editor can comment, resolve and reopen threads while presentation is
stopped; Viewers can only read threads.

Type `@` in the composer and select a workspace member to mention them.
Mentioned users receive an in-app **Inbox > Mentions** notification linking to
the thread, subject to their mention preference and current board access.
Email notifications are not sent for whiteboard comments. Threads refresh every
15 seconds and when the browser regains focus.

Comments support up to 10 downloadable attachments: PDF, Word (`.doc`, `.docx`),
Excel (`.xls`, `.xlsx`), PNG, JPG, TXT, CSV and ZIP. Each file uses the instance's
upload size limit. These are downloaded as originals, not rendered inline.
Comments are stored independently from the drawing so saving a scene cannot
overwrite a discussion.

### Task details

Task previews and full-page details show **Assignees**, **Due date** and
**Dependencies** directly below the title, before the description. Editable titles
show a subtle border on hover and while focused. The summary uses
the existing task fields and permissions; assignee and due-date controls have
moved from the lower Properties section. Dependencies use **Blocked by** for
prerequisites and **Blocking** for tasks waiting on this one. Use the edit icon
to add a dependency and the remove icon on a dependency chip to unlink it.
The existing Relations section remains available for all relation types.
Side-panel, modal, and full-screen previews place the remaining **Properties**
directly below Dependencies, followed by custom fields and Description. Mobile
full-page details use the same order; desktop full-page details retain their
Properties sidebar.

### Project custom fields

Open **Project settings > Work Structure > Custom fields > Add field**.
Project admins and members can create, edit and remove fields for that
project only. Supported types are single-select, multi-select (both with colored
options), text, number and date. Every existing and new project starts with
editable **Stage** and **Status** single-select fields; these do not replace
Plane's built-in State or Priority.

Fields appear below the built-in properties and before Description in task previews and
full-page details, not on board cards or as list columns. Select values save
immediately; text, number and date values use **Save** and **Cancel**. Archived
tasks and projects are read-only, and guests can only read values on tasks they
can access.

Field types cannot change after creation. Renaming or recoloring an option
preserves its saved selections. Clear task values before removing an option in
use. Removing a field hides it and its values throughout the project.

Enable **Notify task collaborators when this field changes** on a field to send
in-app Inbox notifications to the task creator, assignees and subscribers who
are active project/workspace members or admins. The person making the change
is excluded, and property-change notification preferences are respected.
Notifications are off by default; no email is sent.

## ⚙️ Built with

[![React Router](https://img.shields.io/badge/-React%20Router-CA4245?logo=react-router&style=for-the-badge&logoColor=white)](https://reactrouter.com/)
[![Django](https://img.shields.io/badge/Django-092E20?style=for-the-badge&logo=django&logoColor=green)](https://www.djangoproject.com/)
[![Node JS](https://img.shields.io/badge/node.js-339933?style=for-the-badge&logo=Node.js&logoColor=white)](https://nodejs.org/en)

## 📸 Screenshots

  <p>
    <a href="https://plane.so" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-work-items.webp"
        alt="Plane Views"
        width="100%"
      />
    </a>
  </p>
  <p>
    <a href="https://plane.so" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-cycles.webp"
        width="100%"
      />
    </a>
  </p>
  <p>
    <a href="https://plane.so" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-modules.webp"
        alt="Plane Cycles and Modules"
        width="100%"
      />
    </a>
  </p>
  <p>
    <a href="https://plane.so" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-views.webp"
        alt="Plane Analytics"
        width="100%"
      />
    </a>
  </p>
   <p>
    <a href="https://plane.so" target="_blank">
      <img
        src="https://media.docs.plane.so/GitHub-readme/github-analytics.webp"
        alt="Plane Pages"
        width="100%"
      />
    </a>
  </p>
</p>

## 📝 Documentation

Explore Plane's [product documentation](https://docs.plane.so/) and [developer documentation](https://developers.plane.so/) to learn about features, setup, and usage.

## ❤️ Community

Join the Plane community on [GitHub Discussions](https://github.com/orgs/makeplane/discussions) and our [Forum](https://forum.plane.so). We follow a [Code of conduct](https://github.com/makeplane/plane/blob/master/CODE_OF_CONDUCT.md) in all our community channels.

Feel free to ask questions, report bugs, participate in discussions, share ideas, request features, or showcase your projects. We’d love to hear from you!

## 🛡️ Security

If you discover a security vulnerability in Plane, please report it responsibly instead of opening a public issue. We take all legitimate reports seriously and will investigate them promptly. See [Security policy](https://github.com/makeplane/plane/blob/master/SECURITY.md) for more info.

To disclose any security issues, please email us at security@plane.so.

## 🤝 Contributing

There are many ways you can contribute to Plane:

- Report [bugs](https://github.com/makeplane/plane/issues/new?assignees=srinivaspendem%2Cpushya22&labels=%F0%9F%90%9Bbug&projects=&template=--bug-report.yaml&title=%5Bbug%5D%3A+) or submit [feature requests](https://github.com/makeplane/plane/issues/new?assignees=srinivaspendem%2Cpushya22&labels=%E2%9C%A8feature&projects=&template=--feature-request.yaml&title=%5Bfeature%5D%3A+).
- Review the [documentation](https://docs.plane.so/) and submit [pull requests](https://github.com/makeplane/docs) to improve it—whether it's fixing typos or adding new content.
- Talk or write about Plane or any other ecosystem integration and [let us know](https://forum.plane.so)!
- Show your support by upvoting [popular feature requests](https://github.com/makeplane/plane/issues).

Please read [CONTRIBUTING.md](https://github.com/makeplane/plane/blob/master/CONTRIBUTING.md) for details on the process for submitting pull requests to us.

### Repo activity

![Plane Repo Activity](https://repobeats.axiom.co/api/embed/2523c6ed2f77c082b7908c33e2ab208981d76c39.svg "Repobeats analytics image")

### We couldn't have done this without you.

<a href="https://github.com/makeplane/plane/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=makeplane/plane" />
</a>

## Project sections

Project work-item layouts (List, Board, Calendar, Spreadsheet and Timeline) have
an Add section shortcut at the bottom. It is also available in project saved
views, modules and unfinished cycles. Sections are independent project-wide
records, not workflow states: creating, renaming, reordering or deleting one
does not change work-item status or completion. Project admins and members
can create a section with a name only and use Manage sections to rename it,
move it up/down, or delete it after confirmation. Deletion keeps its tasks and
moves them to No section, including archived tasks and drafts.

Add section and Manage sections also offer an optional icon picker and icon
color. Select an icon, choose its color, and save; existing sections can update
their icon/color without renaming them. Reset icon restores the default section
symbol. Icons appear in section group headers and beside the selected section
in task pickers. Existing sections retain their default symbol and color.
This customization requires migration `0132_section_icons`.

Manage sections has one Save button beside Close at the bottom. It saves all
pending name, icon and color edits; unchanged sections are not submitted.
Close discards unsaved edits. Reordering and confirmed deletion still apply
immediately. If saving fails partway through, already-saved changes are kept,
remaining edits stay in the dialog, and Save retries only those remaining edits.

New project List and Board defaults group by Sections and show empty sections.
Existing saved grouping preferences are preserved; use Group by Sections in the
footer to switch an existing view and show empty sections. Creating a section
from List or Board also switches that view to Sections and shows empty groups,
so the new section is visible immediately. Other filters are preserved. Drag work items
between sections or use the Section picker on cards, in the create form,
or in work-item details/preview. Calendar, Spreadsheet and Timeline keep their
usual layouts; their work-item details allow section assignment. Sections
are shared across all project views, modules and cycles, not per-view copies.
Guests can view sections but cannot manage them. Archived projects and
completed cycles do not expose section management in their layout footer.

This feature requires migration `0131_project_sections` and updated API and web
services. Task statuses remain independent of section assignment.
Migration `0133_default_project_sections` creates a real
Untitled section in existing projects and assigns previously unassigned tasks
and drafts to it without changing their statuses. New projects also get this
default section. It can be renamed, reordered, given an icon/color, or deleted
in Manage sections like any other section. New tasks and drafts without a section
use the project's default section while it exists. Explicitly choosing No section,
clearing an existing task's section, or deleting a section keeps tasks unassigned.
Deleting the default does not recreate it; subsequent unassigned tasks remain
under No section.

List and Board quick-add use the selected section's ID (or a null assignment
under No section), including Board subgroups. If task creation fails,
the temporary card is removed instead of leaving a work item with an undefined
identifier.
When grouped by Sections with empty groups enabled, List and Board show the
section layout even before the first task is created. This keeps new sections
and their Add task controls visible in empty projects.

## Your work

The Assigned, Created, and Subscribed tabs on your own Your work page include
an Add work item button beside the layout and display controls. It opens the
personal task dialog with no project required. Use Create in a project instead
to open the standard project task dialog; entered text, priority, and dates
are preserved. The button is available to workspace admins and members,
including members who have not joined any projects. Other users' profiles
and the Summary and Activity tabs are unchanged.

Personal tasks are workspace-scoped and private to their creator, including
against other workspace admins. A separate Personal tasks section above
project tasks on your Assigned and Created tabs supports editing, completion,
reopening, and confirmed deletion. It remains a list in both List and Board
layouts; project filters and display settings apply only to project tasks.
Personal tasks support a name, plain-text description, priority, start date,
and due date. They do not have project-only sections, labels, dependencies,
comments, cycles, or modules until moved into a project.

Move to project requires active member/admin access to an unarchived project
in the same workspace and warns that project members will gain visibility.
The move atomically creates a project work item assigned to you, uses the
project's default section, preserves dates, priority, description, and
completion, and removes the item from the personal list. Completed tasks need
a completed state in the destination; open tasks need an open state. Repeated
move requests cannot create duplicate project tasks. Existing project tasks
and their schema are unchanged; migration 0134 adds the separate personal task table.

## Work item dependencies

The task preview Properties panel hides the built-in State row. This is a
display-only change: stored task states and state controls elsewhere are unchanged.

Blocked by lists tasks this work item depends on; Blocking lists tasks that depend
on this work item. Adding either link automatically shows the reverse relationship
on the other task. Dependency chips display task names, with the work item
identifier available in the tooltip.
The Parent field also displays the parent task's name, with its identifier in
the tooltip; opening or removing the parent link works as before.

The relation picker adds new links only. It excludes the current task and tasks
already linked in either direction. With only two tasks already linked, an empty
picker is expected; it does not mean the existing dependency is missing.
New Task, Edit Task, and the compact task drawer share an **Add dependency** popup:
choose **Blocked by** or **Blocking**, search tasks grouped by project, select a task,
then click **Add dependency**. In the task forms, links remain draft changes until
the form is saved; the task drawer saves each link immediately.
No task list is loaded or shown until a non-empty search is entered; clearing the
search hides the results and clears the pending selection.
The compact drawer places **+ Add dependency** above the waiting summary and linked tasks.

## License

This project is licensed under the [GNU Affero General Public License v3.0](https://github.com/makeplane/plane/blob/master/LICENSE.txt).
