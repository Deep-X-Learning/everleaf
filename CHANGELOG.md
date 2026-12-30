# Changelog

## Unreleased

- Cancel obsolete PDF downloads and retry interrupted transfers once, showing progress while the first preview loads.
- Keep the previous PDF and SyncTeX map together if a clean build produces incomplete output or fails to publish it.
- Match PDF ligatures and composed accents while keeping highlights aligned with the original text.
- Use consistent main document detection in the editor, viewer and scheduled backups. Reject backup snapshots that could mistake a temporary hard link for a deletion.
- Restore the original source if a review suggestion cannot be saved. Keep failed uploads out of the file tree and tolerate files disappearing during a refresh.
- Finish Claude Code and Codex turns when the stream sends a complete terminal event, even if the connection stays open.

## 0.2.0

This release improves LaTeX editing, PDF navigation and collaboration on self-hosted Everleaf instances.

### Highlights

- **Editor** — Find and replace within a selection, search across project files and get LaTeX suggestions based on the packages and commands in the project.
- **PDF preview** — Show the current page sooner and preserve the last successful PDF and its SyncTeX mapping if the next compile fails.
- **Files** — Upload on selection, drop or paste. Retry unfinished files without resending confirmed uploads. Import local BibTeX exports from ReadCube, Zotero and Mendeley.
- **Collaboration and AI** — Keep drafts across interrupted sends, prevent duplicate comments on retry and recover conflicting AI conversations as separate chats.
- **GitHub backups** — Start the first backup immediately and skip unchanged project snapshots on later checks.

### Before upgrading

Existing projects without an explicit compile preference default to manual compilation. Importing LaTeX source still triggers a one-time build.

The installer creates a new instance. Back up the entire existing instance before changing it. GitHub project backups omit accounts, conversations and permissions. Review [backup and recovery](docs/operations.md#backup-and-recovery) and the [security guide](SECURITY.md) before deploying.

For a new Linux host, follow the [installation guide](docs/install.md) or the [deployment skill](skills/everleaf-deploy/SKILL.md). Use the `v0.2.0` tag instead of `main` for a reproducible deployment.

<details>
<summary>Detailed changes since 0.1.1</summary>

- Align the New folder and Add files dialogs and support local BibTeX exports from ReadCube, Zotero and Mendeley.
- Start file uploads on selection, drop or paste. Show transfer progress and close the dialog once all files are confirmed. Keep failed files available for retry.
- Keep the previous PDF and its SyncTeX mapping together after a failed or cancelled compile, while showing the new error log.
- Load the PDF alongside compile reports and paint the current page before replacing the previous preview.
- Use Overleaf’s public command tables and common snippet scores. Adapt suggestions to the active document and remember recent built-in command choices per account in the current browser.
- Expand LaTeX autocomplete with fuzzy command matching, paired environments, tab stops, package suggestions and project-defined commands.
- Add a source search bar with selection-scoped replacements, match navigation and project search. Show only find controls in read-only editors and continue viewer searches past unavailable files.
- Allow a new confirmation immediately after dismissing the previous one while still blocking concurrent dialogs.
- Compile nested main documents from their folder when latexmk is unavailable and drain long UTF-8 compiler diagnostics without interrupting the build.
- Keep ModelScope text drafts separate by project in the current tab.
- Keep session counts current after remote logout and normalize comment paths on file moves and deletions.
- Keep PDF search highlights aligned after Unicode case changes and map ligatures and combining marks back to source positions.
- Ignore late responses from superseded AI session switches, account preferences and profile updates.
- Localize email errors and keep affiliation edits consistent when switching addresses.
- Move posted comments with renamed files and folders. Keep deleted-file comments in the discussion without attaching them to a new file that reuses the path.
- Report AI chat version conflicts before storage limits and reject invalid numeric values in saved chat metadata.
- Preserve the latest GitHub backup status when changing a schedule while an unchanged backup completes.
- Do not report an old, untouched PDF as output from a failed compilation.
- Record the selected column for new comments so a repeated phrase on the same line opens at the right occurrence. Existing comments still use the recorded line.
- Allow explicit re-selection of a renamed or replaced AI attachment without keeping the stale copy.
- Bind dashboard PDF downloads to the active workspace and reject partial downloads.
- Let guest viewers retry a failed source read and show an empty preview when a project lacks a main document or the PDF cannot load.
- Bind file tree downloads to the active workspace and reject partial responses for downloads, project copies and figure previews.
- In Codex and Claude Code, retain the draft when a file in the mention menu is renamed or deleted before selection.
- Prefer the saved line when a review comment quotes text that appears multiple times.
- Refresh empty Viewer log filters when compilation ends, including after a failed build.
- Keep text typed at the exact position of a suggested deletion when rejecting that suggestion. Restoring the deleted text directly still cancels it.
- Honor the latest editor jump when a previous link is slow to load. Copy links to the active image or PDF instead of the project home.
- Ask before discarding a ModelScope conversation, draft or attachment and ignore prompt suggestions during a request.
- Cancel queued automatic Viewer builds when auto compile is switched off during initial loading. Explicit rebuilds still run.
- Keep direct edits next to suggested deletions intact when a reviewer rejects the deletions.
- Restore the active image or PDF after refresh and retain the saved tab list if a file temporarily fails to load.
- Keep follow-up prompts and attachments when a new AI chat finishes retrying its first save after the panel closes.
- Apply Viewer draft settings changed during compilation and queue build requests made while the initial preview loads.
- Preserve adjacent suggestions, authors and UTF-16 ranges when rejecting only part of a review.
- Serialize file moves, deletions and project settings with document sync. Replace the settings file atomically so readers never see a partial update.
- Combine adjacent tracked edits before computing suggestion ranges so reviewers can save and reject them reliably.
- Save edits made while compiler preferences are pending before starting a build. Ignore pending file jumps when the last tab closes.
- Verify lost AI chat deletion receipts against the current project's session list without repeating the deletion.
- Locate source lines in the PDF using SyncTeX text runs and ignore inverse lookups superseded by tab switches.
- Reuse the full PDF when a manual project has no cached draft. Preserve the one-time build on import.
- Keep fixed-length AI history in whole turns and preserve the conclusion of oversized answers.
- Follow SyncTeX text runs across wrapped paragraphs and columns, and ignore stale PDF jumps while source files load.
- Load review overviews through a text document while previewing figures, reconcile stale suggestion lists, and cancel pending comment and suggestion jumps when Review closes.
- Reject partial file imports, enforce the copy size limit while streaming, and prevent late reads from switching tabs after the add-files dialog closes.
- Verify lost compiler setting receipts, wait for pending preferences before compiling, and reset Docker overrides when switching projects.
- Default to manual compilation for projects without an explicit preference. Source imports still trigger a one-time build.
- Preserve the pending build across partial source upload retries and file tree refresh failures. Discard truncated ModelScope proofreading results before caching.
- Compile imported ZIP projects on first open and rebuild once after uploading LaTeX sources into an existing project.
- Return to the originating tab when closing a newly restored file, if that tab is still open.
- Retry interrupted bibliography saves without duplicate entries, verify lost import receipts, and resolve reference locations against the current document. Ignore commented BibTeX records and prevent citing keys renamed in open buffers.
- Show distant matches on long source lines, select complete matches even when previews are clipped, and ignore canceled search jumps.
- Verify interrupted history restores before retrying, keep errors in the history panel, and refresh restored documents independently of file tree failures.
- Use create-only uploads for inserted figures and the classic file picker. Skip automatic LaTeX insertion if the document or selection changes during upload.
- Recover interrupted batch uploads by verifying unconfirmed files byte for byte before continuing, without overwriting existing project files.
- Prevent duplicate collaborator messages and review comments when retrying after a lost response. Independent sends with identical text remain separate.
- Recover conflicting AI conversations as separate chats, preserve draft attachments and file selections, and keep session controls responsive during model discovery.
- Preserve history previews during polling, display Git file boundaries and literal diff content, and protect editor state when switching branches or worktrees.
- Keep excluded filenames out of runtime metadata, reject stale or mixed-version AI attachments and retain comment drafts if a file moves while saving.
- Create examples with their template in one import. Retry opening created projects without repeating uploads, and allow retrying failed tag saves.
- Preserve invitation drafts during permission changes, serialize sharing updates and ignore outdated project links during navigation.
- Let users reopen a newly created project copy after a failed link lookup without repeating the import.
- Honor stops during compile startup, keep browser PDF previews tied to the loaded document and ignore stale viewer auto-compile polls.
- Detect conflicting version labels, request fresh file contents on reload, and clear collaborator cursors when switching to asset tabs.
- Limit Git commits to selected paths even when other files were staged earlier. Handle literal filenames, Unicode and both sides of renames.
- Record only confirmed AI rewinds. Stop interrupted batch saves, preserve Git file exclusions and keep the next commit message during a slow commit.
- Keep bibliography drafts during slow loads, check for new duplicate keys before appending, and reject incomplete records on import.
- Keep unsaved AI replies and file selections in the current tab across sidebar switches when the server revision is unchanged. Retry saving without rerunning the model.
- Verify lost AI save acknowledgements against the authorized project, chat, revision and transcript.
- Allow composing the next collaborator message during delivery. Preserve both drafts on an interrupted send and prompt users to check delivery before resending.
- Select the matched text when opening a search result in the editor or guest viewer, including matches deep in long lines.
- Clear stale history previews and restore controls when switching filters. Retry failed version lists and file previews without leaving history.
- Show an empty initial revision without requesting a nonexistent file.
- Include unsaved editor text when downloading a modified source from the file tree.
- Move unsent review drafts with renamed files and folders. Keep the draft available to copy after deletion.
- Require reattaching sources after a local rename or deletion so a replacement file cannot be sent by mistake.
- Serialize main document, compiler and auto-compile settings and restore the last saved choice on failure.
- Keep unsent comment excerpts aligned with edits inside a selection and highlight indented lines correctly.
- Close collaboration and AI panels before leaving the project. Keep automatic proofreading scoped to the project that enabled it.
- Retain ModelScope drafts and attachments on truncated replies and avoid duplicate history when retrying a failed batch.
- Download the PDF already loaded in the editor and keep every file in a viewer ZIP tied to the selected compilation.
- Ignore stale output menus after recompilation or cache clearing and read new build reports before the file tree refreshes.
- Preserve special characters and nested output folders when locating generated files.
- Include open editor buffers and show matches deep in long lines in project search. Cancel pending searches when the query changes.
- Show each matching line in guest search and wait for source loading before enabling file actions.
- Ignore stale Git history and diff responses, and refresh the currently selected commit.
- Keep file restrictions and context settings with unsent AI drafts when reopening the sidebar.
- Track unsent comment locations through editor changes and process review actions in order.
- Store open tabs and expanded folders per workspace and project. Older unscoped layout preferences are ignored.
- Retry failed collaborative PDF downloads with backoff and skip duplicate loads while a preview is in progress.
- Wait for AI conversation deletion before reopening history, retain drafts on failure and clear sent attachments before history saves.
- Cancel pending PDF searches on close, restore matches after refresh and release replaced PDF workers.
- Keep viewer navigation tied to the displayed PDF when a newer compilation fails or an old mapping expires.
- Wait for pending chat messages and review comments when reopening the sidebar to avoid resubmitting sent drafts.
- Wait for AI conversation saves before reloading history and preserve drafts in existing chats when starting a new one.
- Create new bibliography files exclusively so concurrent imports cannot overwrite another collaborator's file.
- Save pending edits before renaming or deleting files and prevent duplicate file operations on slow connections.
- Check folder conflicts before uploading a batch and report when a successful write needs a file list refresh.
- Serialize local saves per editor and reuse pending writes when closing a tab.
- Keep newer collaboration roles when sync responses arrive out of order and interrupt saves if the editor was replaced.
- Snapshot queued AI conversations and retry failed saves before applying proposed changes.
- Preserve the open editor if a reload fails or a newer edit arrives.
- Keep version history responsive on slow connections and report incomplete refreshes after restoring a file.
- Ignore outdated file lists when switching import sources.
- Flush pending edits before ZIP downloads and bind source downloads to the active workspace.
- Keep AI attachments stable while sending and wait for pending file reads.
- Prevent slow review polls from hiding comments and late replies from clearing newer drafts.
- Reconcile lost GitHub branch update responses without duplicating commits or overwriting unrelated changes.
- Validate incomplete AI tool calls consistently across JSON and streaming replies.
- Bind collaboration dialogs to the project that opened them and serialize slow chat refreshes.
- Keep signup codes valid through service restarts until their existing expiry.
- Reject stale viewer links after directory replacement and report conflicting comment actions.
- Pause background polling for clean documents and refresh access on return.
- Keep deleted conversations separate from the latest AI chat across tabs.
- Reject snapshots changed during backup, validate time zones and confirm repository changes before scheduling uploads.
- Queue the first GitHub backup immediately and skip unchanged snapshots on later checks.
- Validate the administrator email before preparing the host or creating a site.
- Read AI conversations and their versions together to prevent stale tabs from overwriting newer messages.
- Abort scheduled GitHub snapshots when a directory cannot be read. Defer invalid schedules so other projects can sync.
- Test private chat isolation, revoked access and project restoration with separate accounts.

</details>

## 0.1.1

- Default to English and retain the language switch on authentication pages.
- Document public Cloudflare Tunnel and Caddy deployments alongside private access.
- Use port `18473` for new installations. Existing instances keep their configured ports. Keep reverse proxy and tunnel settings consistent with the actual instance.
- Add a locked build for chat dependencies, regression tests for AI and PDF navigation, and a temporary Linux installation test covering browser sign-in, compilation and collaboration.

The installer creates a new instance. Back up an existing site before changing it. See [operations](docs/operations.md).

## 0.1.0

- Initial public source distribution, deployment scripts and self-hosting guides.
