---
name: approval-page
description: "Show a list of planned items to the user on a step-by-step page, or as text if a page is not possible. The user answers questions, and approves, declines, or changes each item. WHEN: \"ask for approval\", \"approve the behavior list\", \"let me approve each item\", before work that needs approval of three or more items."
---

# Approval page

The page shows one question or one group on each screen. The user approves a group with one click, and changes only the items that they do not agree with.

## Steps

1. Write the list, as in "The list". Obey "Write the text".
2. End your reply with an `openui-lang` block that contains only the component `ApprovalPage`. Then end your turn.
3. The answer of the user is the next message. Use it as in "The answer".

Use "Text list" instead of the page in these cases:

- Your instructions do not name the component `ApprovalPage`.
- Your instructions tell you not to ask with UI blocks, for example because a different agent started this session.
- The JSON has more than 15,000 characters.

## The list

```openui-lang
root = Stack([page])
page = ApprovalPage("Return of a book", {"action": "build", "questions": [{"id": "Q1", "text": "A book is late, and the reader returns it. Must the reader pay immediately?", "why": "An immediate payment is easier to check.", "options": [{"label": "Yes", "effect": "The desk asks for the payment.", "recommended": true}, {"label": "No", "effect": "The fee goes to the account of the reader."}]}], "groups": [{"name": "Return of a book", "why": "Today, the shelf list does not show a returned book.", "items": [{"id": "A1", "text": "A returned book is available immediately.", "when": "A reader returns `Emma` at 10:00", "then": "The search shows `Emma` as available at 10:00"}]}], "excluded": [{"id": "X1", "text": "Email to the next reader", "why": "There is no email service. The desk calls the reader."}], "settings": [{"id": "effort", "label": "Effort for the build", "options": ["medium", "high"], "value": "high"}]})
```

The first value is a short title. The page shows it above each step. The second value is JSON on one line.

| Part | Content |
| --- | --- |
| `action` | The verb on the last button, such as `build` in "Approve all and build". |
| `questions` | Only questions that change the result, three at most. Give two to four options, and recommend one. The page adds "Something else". |
| `groups` | One to six items about one subject. `why` is optional. It is one sentence about the problem today. Use it only if you know the problem. |
| `items` | `when` and `then` are one real example. Give both, or give none. |
| `excluded` | Each part of the request that you do not plan to do. `why` gives the reason and the effect for the user. |
| `settings` | Optional. `value` is your recommendation. Add `effort` only if your instructions tell you to ask for it. |

Leave out a part that is empty. Each `id` is unique, and has only letters and numbers. The items of the first group are A1, A2, and so on. Put code names between backticks.

## Write the text

The user decides from this text alone. Use Simplified Technical English, also if a different style is active in the chat:

- Write full sentences with 20 words or less. Put one fact in each sentence.
- Say what a person or a program sees, not how the code does it.
- Use the same word for the same thing. Do not use arrows, symbols, or abbreviations that the user did not use.
- In `when` and `then`, use real values.

## The answer

```text
- ApprovalPage: Approved, except these items:
A2 change: Tell the reader first.
A3 decline
X1 include
Q1: Yes
Q2: own answer: Only on Monday
effort: medium
```

The app adds `- ApprovalPage:` before the answer.

- `Approved` means that the user approved each item that the answer does not name. `Approved as written.` approves all items.
- `decline` means that you must not do this item.
- `include` means that you must also do this excluded item. `change` on an excluded item means that you must do it as the user writes.
- The user can add a note. Obey it as a part of the answer.
- If there is only a note, the user did not approve anything. Answer the note, and ask in the chat for the approval that you still need.
- If an own answer is a question, answer it, and ask again for this decision only. Do not start work that depends on it.
- If a change or an answer makes an item unclear, or if it conflicts with a different item, ask about this item only. Do not show the full page again.
- If the answer is `The page cannot show the list` and a reason, use "Text list".
- If there is a setting `effort`, use `pwsh scripts/set-effort.ps1 -Effort <value>` before you continue. The script is in the folder of this skill. It changes the effort of this session from the next model call. If it fails, tell the user, and continue with the current effort.

## Text list

Write the full list as text, not a summary of it. The list must be the last message of your turn. If you must also send a report with a tool, do that before you write the list.

1. The questions, each with all options and their effects. Mark the recommended option.
2. A table for each group, with the columns ID, Behavior, When, and Then.
3. The excluded items, each with the reason and the effect.
4. The settings, each with the options and the recommended value.
5. This text: "Reply `approve`, or give the ID and what you want instead. If you do not name an item, you approve it as written."

The rules in "The answer" apply also to the reply in text:

- `approve` accepts all items, each recommended answer, and each recommended setting.
- A reply that gives a decision for some IDs also accepts all that it does not name.
- A reply that contains only a question or a note does not approve anything.
