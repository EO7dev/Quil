# QUIL_UI_PROPS

> Generated from code. Do not hand-edit: change the code or the annotation, then `npm run contract:generate`. `contractVersion` 1.0.0 · `sourceCommit` 88402c14e0c606f6547d607ed03e8e37aa687c0e · `engineApiHash` e85a8c740370…

## If you are the logic engineer, start here

This is what every UI surface takes in, emits, and demands from the logic.

- `needs[]` with `satisfiedBy: null` are unmet demands — they are also listed in [QUIL_UNRESOLVED](./QUIL_UNRESOLVED.md).
- `dispatches[].staticCheck` tells you whether the payload was statically verified against the zod schema.
- Found a gap? Add it to `annotations/reconciliation.json` (see [README](./README.md)).

## Open GAP-LOGIC issues (0)

_None._

## Surfaces and components

| ID | File | Symbol | Kind | Dispatches | Needs | Purpose | Evidence |
|---|---|---|---|---|---|---|---|
| UI-intake-flow-IntakeFlow | src/app/intake-flow/IntakeFlow.tsx | IntakeFlow | surface | 1 (0 flagged) | UI-intake-flow-IntakeFlow.N1, UI-intake-flow-IntakeFlow.N2, UI-intake-flow-IntakeFlow.N3, UI-intake-flow-IntakeFlow.N4, UI-intake-flow-IntakeFlow.N5, UI-intake-flow-IntakeFlow.N6, UI-intake-flow-IntakeFlow.N7, UI-intake-flow-IntakeFlow.N8, UI-intake-flow-IntakeFlow.N9, UI-intake-flow-IntakeFlow.N10 | Runs the guided intake conversation: questions, answers, dynamic facts and confirmation, then hands off to project creation. | src/app/intake-flow/IntakeFlow.tsx:32-35 |
| UI-intake-flow-SpecFlow | src/app/intake-flow/SpecFlow.tsx | SpecFlow | surface | 2 (0 flagged) | UI-intake-flow-SpecFlow.N1, UI-intake-flow-SpecFlow.N2, UI-intake-flow-SpecFlow.N3, UI-intake-flow-SpecFlow.N4, UI-intake-flow-SpecFlow.N5, UI-intake-flow-SpecFlow.N6, UI-intake-flow-SpecFlow.N7, UI-intake-flow-SpecFlow.N8, UI-intake-flow-SpecFlow.N9, UI-intake-flow-SpecFlow.N10, UI-intake-flow-SpecFlow.N11, UI-intake-flow-SpecFlow.N12, UI-intake-flow-SpecFlow.N13, UI-intake-flow-SpecFlow.N14 | Blueprint flow for page specs: provider suggestion, bounded spec edits, orphan confirmation, approval and skeleton instantiation. | src/app/intake-flow/SpecFlow.tsx:55-560 |
| UI-intake-flow-SpecPanel | src/app/intake-flow/SpecPanel.tsx | SpecPanel | surface | 4 (0 flagged) | UI-intake-flow-SpecPanel.N1, UI-intake-flow-SpecPanel.N2, UI-intake-flow-SpecPanel.N3, UI-intake-flow-SpecPanel.N4, UI-intake-flow-SpecPanel.N5, UI-intake-flow-SpecPanel.N6, UI-intake-flow-SpecPanel.N7, UI-intake-flow-SpecPanel.N8, UI-intake-flow-SpecPanel.N9, UI-intake-flow-SpecPanel.N10 | Panel for editing one page-spec section inline (role, content, order) during the blueprint flow. | src/app/intake-flow/SpecPanel.tsx:112-511 |
| UI-pages-Auth | src/pages/Auth.tsx | Auth | surface | 0 (0 flagged) | UI-pages-Auth.N1, UI-pages-Auth.N2, UI-pages-Auth.N3, UI-pages-Auth.N4, UI-pages-Auth.N5, UI-pages-Auth.N6, UI-pages-Auth.N7 | Public sign-in and sign-up; the only non-marketing surface reachable without a session. | src/pages/Auth.tsx:78-86 |
| UI-pages-Landing | src/pages/Landing.tsx | Landing | presentational | 0 (0 flagged) | — | Marketing landing page (no engine interaction). | src/pages/Landing.tsx:32-272 |
| UI-pages-Projects | src/pages/Projects.tsx | Projects | surface | 0 (0 flagged) | UI-pages-Projects.N1, UI-pages-Projects.N2, UI-pages-Projects.N3 | Lists persisted projects; open, create and delete. | src/pages/Projects.tsx:31-380 |
| UI-pages-RequireAuth | src/pages/RequireAuth.tsx | RequireAuth | surface | 0 (0 flagged) | UI-pages-RequireAuth.N1, UI-pages-RequireAuth.N2, UI-pages-RequireAuth.N3, UI-pages-RequireAuth.N4 | Route guard: authentication is mandatory before workspace surfaces; unauthenticated users are redirected to /auth. | src/pages/RequireAuth.tsx:14-54 |
| UI-pages-Settings | src/pages/Settings.tsx | Settings | surface | 0 (0 flagged) | UI-pages-Settings.N1, UI-pages-Settings.N2, UI-pages-Settings.N3, UI-pages-Settings.N4, UI-pages-Settings.N5, UI-pages-Settings.N6, UI-pages-Settings.N7, UI-pages-Settings.N8, UI-pages-Settings.N9, UI-pages-Settings.N10 | Provider/model/BYOK settings; validates and stores the provider configuration (key never persisted). | src/pages/Settings.tsx:78-414 |
| UI-pages-Workspace | src/pages/Workspace.tsx | Workspace | surface | 0 (0 flagged) | UI-pages-Workspace.N1 | Route wrapper that creates the workspace store for the :projectId route and mounts the workspace Shell. | src/pages/Workspace.tsx:19-96 |
| UI-root-ClerkSessionBridge | src/app/ClerkSessionBridge.tsx | ClerkSessionBridge | surface | 0 (0 flagged) | UI-root-ClerkSessionBridge.N1 | Mirrors Clerk's loaded user and token callbacks into the engine session boundary; never renders or persists tokens. | src/app/ClerkSessionBridge.tsx:6-22 |
| UI-settings-ModelCombobox | src/app/settings/ModelCombobox.tsx | ModelCombobox | surface | 0 (0 flagged) | UI-settings-ModelCombobox.N1, UI-settings-ModelCombobox.N2 | Model picker for the settings screen, fed by the verified per-provider model lists. | src/app/settings/ModelCombobox.tsx:26-134 |
| UI-workspace-ActivityStrip | src/app/workspace/ActivityStrip.tsx | ActivityStrip | surface | 0 (0 flagged) | UI-workspace-ActivityStrip.N1, UI-workspace-ActivityStrip.N2, UI-workspace-ActivityStrip.N3 | Global 48px feedback strip; renders dismissible command-error rows driven by controller.commandError. | src/app/workspace/ActivityStrip.tsx:19-125 |
| UI-workspace-BlueprintEditor | src/app/workspace/BlueprintEditor.tsx | BlueprintEditor | presentational | 0 (0 flagged) | — | Page-spec blueprint editing surface (presentational composition; the logic lives in SpecFlow). | src/app/workspace/BlueprintEditor.tsx:41-91 |
| UI-workspace-CanvasCard | src/app/workspace/CanvasCard.tsx | CanvasCard | surface | 1 (0 flagged) | UI-workspace-CanvasCard.N1 | One element card on the canvas: renders committed element state; gesture previews render on the overlay, never through React state. | src/app/workspace/CanvasCard.tsx:56-549 |
| UI-workspace-CanvasCol | src/app/workspace/CanvasCol.tsx | CanvasCol | surface | 1 (0 flagged) | UI-workspace-CanvasCol.N1, UI-workspace-CanvasCol.N2, UI-workspace-CanvasCol.N3 | Canvas column hosting element cards and the drag/resize overlay layer. | src/app/workspace/CanvasCol.tsx:35-151 |
| UI-workspace-CanvasImage | src/app/workspace/ImageTools.tsx | CanvasImage | surface | 0 (0 flagged) | UI-workspace-CanvasImage.N1, UI-workspace-CanvasImage.N2 | Show a verified project image or explain why the preview is unavailable. | src/app/workspace/ImageTools.tsx:27-67 |
| UI-workspace-CanvasText | src/app/workspace/CanvasText.tsx | CanvasText | surface | 0 (0 flagged) | UI-workspace-CanvasText.N1, UI-workspace-CanvasText.N2, UI-workspace-CanvasText.N3 | Render the project font and per-range typography while preserving preview text. | src/app/workspace/CanvasText.tsx:7-78 |
| UI-workspace-CloudStatus | src/app/workspace/CloudStatus.tsx | CloudStatus | surface | 0 (0 flagged) | UI-workspace-CloudStatus.N1, UI-workspace-CloudStatus.N2, UI-workspace-CloudStatus.N3, UI-workspace-CloudStatus.N4, UI-workspace-CloudStatus.N5 | Show remote acknowledgement separately from local save and offer retry or recovery. | src/app/workspace/CloudStatus.tsx:11-14 |
| UI-workspace-CollectionEditor | src/app/workspace/ReuseTools.tsx | CollectionEditor | surface | 0 (0 flagged) | UI-workspace-CollectionEditor.N1, UI-workspace-CollectionEditor.N2, UI-workspace-CollectionEditor.N3, UI-workspace-CollectionEditor.N4 | Edit form fields and navigation destinations using validated properties. | src/app/workspace/ReuseTools.tsx:165-243 |
| UI-workspace-CommandPalette | src/app/workspace/CommandPalette.tsx | CommandPalette | surface | 0 (0 flagged) | UI-workspace-CommandPalette.N1, UI-workspace-CommandPalette.N2 | Keyboard command palette dispatching commands by name. | src/app/workspace/CommandPalette.tsx:87-180 |
| UI-workspace-CopyTools | src/app/workspace/ReuseTools.tsx | CopyTools | surface | 3 (0 flagged) | UI-workspace-CopyTools.N1, UI-workspace-CopyTools.N2, UI-workspace-CopyTools.N3, UI-workspace-CopyTools.N4, UI-workspace-CopyTools.N5 | Copy a subtree or reuse a section on another page with conflict confirmation. | src/app/workspace/ReuseTools.tsx:90-163 |
| UI-workspace-DecisionDock | src/app/workspace/DecisionDock.tsx | DecisionDock | presentational | 0 (0 flagged) | — | Decision/rule dock shell (presentational; content comes from ReviewBoard / RulesSurface). | src/app/workspace/DecisionDock.tsx:27-62 |
| UI-workspace-DecisionList | src/app/workspace/DecisionList.tsx | DecisionList | surface | 3 (0 flagged) | UI-workspace-DecisionList.N1, UI-workspace-DecisionList.N2, UI-workspace-DecisionList.N3, UI-workspace-DecisionList.N4 | Lists decisions with evidence; supersede/adopt actions dispatch on the constraint registry. | src/app/workspace/DecisionList.tsx:22-220 |
| UI-workspace-EMPTY_PREVIEW | src/app/workspace/controller.tsx | EMPTY_PREVIEW | surface | 0 (0 flagged) | UI-workspace-EMPTY_PREVIEW.N1, UI-workspace-EMPTY_PREVIEW.N2, UI-workspace-EMPTY_PREVIEW.N3 | Controller placeholder: empty preview state rendered by the workspace controller. | src/app/workspace/controller.tsx:43-43 |
| UI-workspace-GeneratePanel | src/app/workspace/GeneratePanel.tsx | GeneratePanel | surface | 1 (0 flagged) | UI-workspace-GeneratePanel.N1, UI-workspace-GeneratePanel.N2, UI-workspace-GeneratePanel.N3, UI-workspace-GeneratePanel.N4, UI-workspace-GeneratePanel.N5, UI-workspace-GeneratePanel.N6, UI-workspace-GeneratePanel.N7 | Build tab: propose AI variants, preview on the overlay, approve at a chosen scope or reject with reason. | src/app/workspace/GeneratePanel.tsx:56-438 |
| UI-workspace-IDLE_REQUEST | src/app/workspace/controller.tsx | IDLE_REQUEST | surface | 0 (0 flagged) | UI-workspace-IDLE_REQUEST.N1, UI-workspace-IDLE_REQUEST.N2, UI-workspace-IDLE_REQUEST.N3 | Controller placeholder: idle request state rendered by the workspace controller. | src/app/workspace/controller.tsx:52-52 |
| UI-workspace-ImagePicker | src/app/workspace/ImageTools.tsx | ImagePicker | surface | 0 (0 flagged) | UI-workspace-ImagePicker.N1, UI-workspace-ImagePicker.N2 | Choose an existing asset or verify and attach a new PNG. | src/app/workspace/ImageTools.tsx:69-153 |
| UI-workspace-InlineEdit | src/app/workspace/CanvasText.tsx | InlineEdit | surface | 1 (0 flagged) | UI-workspace-InlineEdit.N1, UI-workspace-InlineEdit.N2, UI-workspace-InlineEdit.N3, UI-workspace-InlineEdit.N4 | Edit a heading, body or button with Enter to commit and Escape to cancel. | src/app/workspace/CanvasText.tsx:80-149 |
| UI-workspace-Inspector | src/app/workspace/Inspector.tsx | Inspector | surface | 2 (0 flagged) | UI-workspace-Inspector.N1, UI-workspace-Inspector.N2, UI-workspace-Inspector.N3, UI-workspace-Inspector.N4, UI-workspace-Inspector.N5 | Inspect tab: edit the selected element’s properties (typed fields, duplicate, delete guard). | src/app/workspace/Inspector.tsx:136-624 |
| UI-workspace-LayersPanel | src/app/workspace/LayersPanel.tsx | LayersPanel | surface | 1 (0 flagged) | UI-workspace-LayersPanel.N1, UI-workspace-LayersPanel.N2, UI-workspace-LayersPanel.N3 | Layers tree with reorder/move and the delete confirmation guard. | src/app/workspace/LayersPanel.tsx:35-172 |
| UI-workspace-LeftNav | src/app/workspace/LeftNav.tsx | LeftNav | surface | 4 (0 flagged) | UI-workspace-LeftNav.N1, UI-workspace-LeftNav.N2, UI-workspace-LeftNav.N3, UI-workspace-LeftNav.N4, UI-workspace-LeftNav.N5, UI-workspace-LeftNav.N6, UI-workspace-LeftNav.N7 | Project navigation strip: pages, blueprint, sitemap, review and settings entries. | src/app/workspace/LeftNav.tsx:74-448 |
| UI-workspace-Lock | src/app/workspace/Lock.tsx | Lock | presentational | 0 (0 flagged) | — | Multi-tab lock indicator (presentational). | src/app/workspace/Lock.tsx:14-26 |
| UI-workspace-ModeSwitch | src/app/workspace/TopBar.tsx | ModeSwitch | surface | 0 (0 flagged) | UI-workspace-ModeSwitch.N1, UI-workspace-ModeSwitch.N2, UI-workspace-ModeSwitch.N3 | Mode switch control in the top bar (design/blueprint/review). | src/app/workspace/TopBar.tsx:181-234 |
| UI-workspace-PackageExport | src/app/workspace/PackageExport.tsx | PackageExport | surface | 0 (0 flagged) | UI-workspace-PackageExport.N1, UI-workspace-PackageExport.N2 | Check approved pages, report blockers and download React source with verified assets. | src/app/workspace/PackageExport.tsx:36-103 |
| UI-workspace-PageCopy | src/app/workspace/ReuseTools.tsx | PageCopy | surface | 1 (1 flagged) | UI-workspace-PageCopy.N1, UI-workspace-PageCopy.N2, UI-workspace-PageCopy.N3, UI-workspace-PageCopy.N4, UI-workspace-PageCopy.N5 | Create a draft from a page or an eligible approved template. | src/app/workspace/ReuseTools.tsx:14-89 |
| UI-workspace-ProjectMenu | src/app/workspace/TopBar.tsx | ProjectMenu | surface | 0 (0 flagged) | UI-workspace-ProjectMenu.N1, UI-workspace-ProjectMenu.N2, UI-workspace-ProjectMenu.N3 | Project menu in the top bar (open, save state, close). | src/app/workspace/TopBar.tsx:64-178 |
| UI-workspace-QuestionCard | src/app/workspace/QuestionCard.tsx | QuestionCard | presentational | 0 (0 flagged) | — | One intake question card (presentational). | src/app/workspace/QuestionCard.tsx:16-71 |
| UI-workspace-RecoveryScreen | src/app/workspace/RecoveryScreen.tsx | RecoveryScreen | presentational | 0 (0 flagged) | — | Full-screen recovery for persistence failure (banner-surface error rendering). | src/app/workspace/RecoveryScreen.tsx:13-89 |
| UI-workspace-ReviewBoard | src/app/workspace/ReviewBoard.tsx | ReviewBoard | surface | 2 (0 flagged) | UI-workspace-ReviewBoard.N1, UI-workspace-ReviewBoard.N2, UI-workspace-ReviewBoard.N3, UI-workspace-ReviewBoard.N4 | Review mode: candidate trail, decision list, contradiction fixes (dispatches supersede/set_property fixes). | src/app/workspace/ReviewBoard.tsx:45-326 |
| UI-workspace-RightDock | src/app/workspace/RightDock.tsx | RightDock | surface | 0 (0 flagged) | UI-workspace-RightDock.N1 | Right dock hosting the Build/Inspect/Rules tabs. | src/app/workspace/RightDock.tsx:25-109 |
| UI-workspace-RulesSurface | src/app/workspace/RulesSurface.tsx | RulesSurface | surface | 4 (3 flagged) | UI-workspace-RulesSurface.N1, UI-workspace-RulesSurface.N2, UI-workspace-RulesSurface.N3, UI-workspace-RulesSurface.N4, UI-workspace-RulesSurface.N5 | Rules surface: decision evidence, contradictions and their fixes; renders controller.commandError inline. | src/app/workspace/RulesSurface.tsx:48-329 |
| UI-workspace-SaveStateChip | src/app/workspace/TopBar.tsx | SaveStateChip | surface | 0 (0 flagged) | UI-workspace-SaveStateChip.N1, UI-workspace-SaveStateChip.N2, UI-workspace-SaveStateChip.N3 | Save status chip (dirty/saving/saved) driven by store save status. | src/app/workspace/TopBar.tsx:244-289 |
| UI-workspace-ScopePicker | src/app/workspace/ScopePicker.tsx | ScopePicker | surface | 0 (0 flagged) | UI-workspace-ScopePicker.N1 | Scope choice control for candidate apply (presentational). | src/app/workspace/ScopePicker.tsx:10-29 |
| UI-workspace-ScopeSheet | src/app/workspace/ScopeSheet.tsx | ScopeSheet | surface | 0 (0 flagged) | UI-workspace-ScopeSheet.N1, UI-workspace-ScopeSheet.N2, UI-workspace-ScopeSheet.N3 | Scope sheet for applying a candidate at instance/page/global with confirmation. | src/app/workspace/ScopeSheet.tsx:47-203 |
| UI-workspace-ScreenTabs | src/app/workspace/ScreenTabs.tsx | ScreenTabs | presentational | 0 (0 flagged) | — | Page tabs across the top of the canvas (presentational). | src/app/workspace/ScreenTabs.tsx:29-54 |
| UI-workspace-Shell | src/app/workspace/Shell.tsx | Shell | surface | 5 (2 flagged) | UI-workspace-Shell.N1, UI-workspace-Shell.N2, UI-workspace-Shell.N3, UI-workspace-Shell.N4 | Workspace shell composing nav strip, top bar, canvas and docks; installs keyboard shortcuts. | src/app/workspace/Shell.tsx:546-644 |
| UI-workspace-SitemapBoard | src/app/workspace/SitemapBoard.tsx | SitemapBoard | presentational | 0 (0 flagged) | — | Sitemap overview board across pages (presentational). | src/app/workspace/SitemapBoard.tsx:32-63 |
| UI-workspace-StaleBanner | src/app/workspace/StaleBanner.tsx | StaleBanner | presentational | 0 (0 flagged) | — | Read-only / stale banner (presentational). | src/app/workspace/StaleBanner.tsx:12-37 |
| UI-workspace-ToolStrip | src/app/workspace/ToolStrip.tsx | ToolStrip | surface | 1 (0 flagged) | UI-workspace-ToolStrip.N1, UI-workspace-ToolStrip.N2, UI-workspace-ToolStrip.N3, UI-workspace-ToolStrip.N4, UI-workspace-ToolStrip.N5, UI-workspace-ToolStrip.N6 | Insert toolbar for element kinds (enablement from insertableKinds, defaults from defaultPropsFor). | src/app/workspace/ToolStrip.tsx:36-226 |
| UI-workspace-TopBar | src/app/workspace/TopBar.tsx | TopBar | surface | 0 (0 flagged) | UI-workspace-TopBar.N1, UI-workspace-TopBar.N2, UI-workspace-TopBar.N3 | Top bar composing project menu, mode switch, save chip, undo/redo and zoom. | src/app/workspace/TopBar.tsx:341-409 |
| UI-workspace-TypeTools | src/app/workspace/TypeTools.tsx | TypeTools | surface | 2 (0 flagged) | UI-workspace-TypeTools.N1, UI-workspace-TypeTools.N2, UI-workspace-TypeTools.N3, UI-workspace-TypeTools.N4, UI-workspace-TypeTools.N5, UI-workspace-TypeTools.N6 | Apply typography to selected words, one element, a page or the project and confirm conflicts. | src/app/workspace/TypeTools.tsx:15-227 |
| UI-workspace-UndoRedoControls | src/app/workspace/TopBar.tsx | UndoRedoControls | surface | 3 (0 flagged) | UI-workspace-UndoRedoControls.N1, UI-workspace-UndoRedoControls.N2, UI-workspace-UndoRedoControls.N3 | Undo/redo buttons mirroring the keyboard-shortcut semantics. | src/app/workspace/TopBar.tsx:293-338 |
| UI-workspace-WorkspaceControllerProvider | src/app/workspace/controller.tsx | WorkspaceControllerProvider | surface | 0 (0 flagged) | UI-workspace-WorkspaceControllerProvider.N1, UI-workspace-WorkspaceControllerProvider.N2, UI-workspace-WorkspaceControllerProvider.N3 | Creates and provides the workspace controller (ephemeral interaction state, selection, dock tabs, commandError). | src/app/workspace/controller.tsx:222-305 |
| UI-workspace-ZoomRow | src/app/workspace/ZoomRow.tsx | ZoomRow | presentational | 0 (0 flagged) | — | Zoom controls (presentational). | src/app/workspace/ZoomRow.tsx:8-28 |

## PLANNED — specified but not built (never treat as existing)

_None._

## Appendix: src/ui primitives

| Symbol | File | Exports |
|---|---|---|
| APPROVED_ICON_NAMES | src/ui/Icon.tsx | 2 |
| Button | src/ui/primitives/Button.tsx | 1 |
| Card | src/ui/primitives/Card.tsx | 1 |
| Chip | src/ui/primitives/Chip.tsx | 1 |
| Collapsible | src/ui/primitives/Collapsible.tsx | 1 |
| Command | src/ui/primitives/Command.tsx | 1 |
| Dialog | src/ui/primitives/Dialog.tsx | 1 |
| FeatherPen | src/ui/primitives/FeatherPen.tsx | 1 |
| Icon | src/ui/Icon.tsx | 2 |
| Input | src/ui/primitives/Input.tsx | 1 |
| Popover | src/ui/primitives/Popover.tsx | 1 |
| ScrollArea | src/ui/primitives/ScrollArea.tsx | 1 |
| Select | src/ui/primitives/Select.tsx | 1 |
| Separator | src/ui/primitives/Separator.tsx | 1 |
| Switch | src/ui/primitives/Switch.tsx | 1 |
| Tabs | src/ui/primitives/Tabs.tsx | 4 |
| TabsContent | src/ui/primitives/Tabs.tsx | 4 |
| TabsList | src/ui/primitives/Tabs.tsx | 4 |
| TabsTrigger | src/ui/primitives/Tabs.tsx | 4 |
| Textarea | src/ui/primitives/Textarea.tsx | 1 |
| Toast | src/ui/primitives/Toast.tsx | 1 |
| ToggleGroup | src/ui/primitives/ToggleGroup.tsx | 1 |
| Tooltip | src/ui/primitives/Tooltip.tsx | 1 |


