# Approval page

This is an extension for [OpenChamber](https://openchamber.dev). It shows a list of planned items step by step in the chat. The user approves, declines, or changes each item, and the agent gets the answer.

You can open a different session and come back. The page keeps your answers until you send them.

The extension has two parts:

- The component `ApprovalPage` draws the page. Its source is in `src/` and `block/`.
- The skill `approval-page` tells the agent how to write the list and how to use the answer. It is in `skills/approval-page/`.

## Install

You need OpenChamber 2.11.2 or later. The script that changes the effort of the session also needs Node.js and the command `opencode`. The page works without them.

1. Open Settings, and then Extensions.
2. Add the address `https://github.com/mishael-o/approval-page.git`, or a folder with a copy of this repository.
3. Approve the skill.

If you use agents without OpenChamber, copy `skills/approval-page/` to the skills folder of your agent. The agent then writes the list as text. Do not do this on a computer that has the extension, because the skill would exist two times.

## Change the page or the skill

You need Windows, Node.js, PowerShell 7, and Microsoft Edge.

1. Change the files in `src/`, `block/`, or `skills/`. Do not change `block/main.js`, because the build makes this file.
2. If the behavior changes, change `tests/checks.js` too.
3. Run `scripts/Build.ps1`. It builds the page and tests it.
4. Increase `version` in `package.json`, and commit all files, also `block/main.js`. OpenChamber does not build the page during an install.

## License

[MIT](LICENSE). The built page also contains the OpenChamber SDK, which has its own [MIT license](block/LICENSE-openchamber-sdk.txt).
