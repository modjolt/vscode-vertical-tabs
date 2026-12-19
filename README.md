# VS Code, with vertical tabs

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Microsoft or the VS Code project.

![VS Code with workbench.editor.verticalTabs on, two editor groups side by side, each with a column of tabs on its left: file icons, the active tab marked, and a dot on the unsaved one](images/vertical-tabs.png)

Vertical tabs in [VS Code](https://github.com/microsoft/vscode) **1.151.0**, with one setting: `workbench.editor.verticalTabs`. Each editor group gets a column of tabs on its left, one row per file, so a long list of open files stays readable without scrolling sideways.

[664 people asked for this](https://github.com/microsoft/vscode/issues/108264), and the request has been open since October 2020 (counted on 2026-12-19).

**Get it.** Code - OSS 1.151.0 with this mod, next to your VS Code (your settings and extensions are not touched). On Linux x64:

```bash
curl -fsSL https://github.com/modjolt/vscode-vertical-tabs/releases/download/v1/code-oss-vertical-tabs-linux-x64.tar.gz | tar xz && ./VSCode-linux-x64/code-oss
```

Then set `"workbench.editor.verticalTabs": true` in your settings. [All downloads](https://github.com/modjolt/vscode-vertical-tabs/releases/latest): Linux x64, macOS (Intel; on Apple silicon it runs through Rosetta 2) and Windows x64. It is Code - OSS, not Microsoft's build: no Microsoft branding, telemetry or extension marketplace.

**Asked for in** [vscode #108264](https://github.com/microsoft/vscode/issues/108264).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me microsoft/vscode with this exact mod: https://github.com/modjolt/vscode-vertical-tabs/tree/ae1efb08f9c89d895eb73218ceb94ccad4aa8801/vertical-tabs and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the VS Code version the mod names. VS Code needs Node.js 24.22.3 and pnpm (corepack enable) on PATH before the install. After the install and before the import, run pnpm run build-fast once in that copy: it builds plain VS Code with VS Code's own command, outside ModJolt's isolation, and without it the import fails, because a first build writes files the isolation refuses. Then set the build command with modjolt config build 'mkdir -p .build/bin && corepack enable --install-directory .build/bin pnpm && PATH="$PWD/.build/bin:$PATH" node build/next/build-fast.ts'. Ask me to approve in a terminal where node -v prints v24.22.3. If the approval says the build folder could not be brought up to date, run pnpm run build-fast once more, with that Node.js, before the import. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `ae1efb08f9c89d895eb73218ceb94ccad4aa8801`.

## What it does and does not do

One setting in your settings:

```json
"workbench.editor.verticalTabs": true
```

**A column per group.** Every editor group, including split ones, gets its own column of tabs on its left, in the order of its tabs. The tab bar above the editor then shows the active file only, with its breadcrumbs and actions.

**Like tabs.** File icons from your icon theme, the active tab marked, preview tabs in italics, a dot on unsaved files. A click opens a file, a double click keeps a preview open, the close button or a middle click closes it. The arrow keys move between rows. Colours come from your theme's tab colours.

**Width.** `workbench.editor.verticalTabsWidth`, 120 to 600 px, 200 by default. In a narrow group the column gives way so the editor keeps its minimum width.

**Live.** Turn it on or off, or change the width, and the window changes at once, no reload.

**Limits.** You cannot drag rows to reorder them or move them to another group, and a right click does not open the tab menu: use the tab bar's `...` menu or the commands for that. Pinned tabs show in the column but are not kept at the top. It is a change to the source, so it works in a VS Code you build yourself (Code - OSS), not in the one downloaded from Microsoft. Code - OSS does not come set up for Microsoft's extension marketplace.

**Without ModJolt.** It is an ordinary patch. With Node.js 24.22.3 and pnpm:

```bash
git clone --depth 1 -b 1.151.0 https://github.com/microsoft/vscode.git vscode-vertical-tabs-app
cd vscode-vertical-tabs-app
curl -fsSL https://raw.githubusercontent.com/modjolt/vscode-vertical-tabs/main/vertical-tabs/patch.diff | git apply
pnpm install --frozen-lockfile
pnpm run build-fast
./scripts/code.sh
```

**Until now** there were extensions that list open files in the side bar (and Open Editors), which shares the side bar with the Explorer, Search and the rest. None put the tabs beside the editor.

**Tests.** The checks open VS Code's own server in Chrome on a folder with four files and use real mouse and keyboard input. With the setting on: a 200 px column runs down the left of the group with the four files in tab order, the active one marked and the preview in italics, and the tab bar shows only the active file; a click opens a file, typing marks it unsaved, the close button and a middle click close files, a width of 280 applies live, and turning it off brings the tabs back to the tab bar. After a split, each group has its own column with its own files. A guard checks that without the setting the tabs stay in one row in the tab bar. VS Code's type check and its linter (oxlint) pass.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-19, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-19. Code: VS Code 1.151.0, mod tree `ae1efb08f9c89d895eb73218ceb94ccad4aa8801`. Evidence: `vertical-tabs/images/vertical-tabs.png` in that tree. Checks: `vertical`, `groups` and `stock-unchanged`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24.22.3 and pnpm. VS Code is large: about 5 GB on disk, and about 5 minutes to install and build on the Mac it was tested on. The download at the top needs neither Node.js nor ModJolt.

## Licence

Independent mod, not endorsed by Microsoft or the VS Code project; the code change follows VS Code's MIT licence ([UPSTREAM-LICENSE](vertical-tabs/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
