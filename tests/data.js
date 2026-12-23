{
  action: "build",
  questions: [
    { id: "Q1", text: "A book is late, and the reader returns it. Must the reader pay immediately?", why: "An immediate payment is easier to check.",
      options: [{ label: "Yes", effect: "The desk asks for the payment.", recommended: true }, { label: "No", effect: "The fee goes to the account of the reader." }] },
    { id: "Q2", text: "When must the search show a returned book?", why: "The shelf list changes at the same time.",
      options: [{ label: "Immediately", recommended: true }, { label: "After a check" }, { label: "The next day" }] }],
  groups: [
    { name: "Return of a book", why: "Today, the shelf list does not show a returned book.", items: [
      { id: "A1", text: "A returned book is available immediately.", when: "A reader returns `Emma` at 10:00", then: "The search shows `Emma` as available at 10:00" },
      { id: "A2", text: "The desk can return a book for a different reader.", when: "Reader 7 brings the book of reader 9", then: "The account of reader 9 has no open book" },
      { id: "A3", text: "A code such as `List<Book>` & \"quotes\" shows as text, not as HTML: <img src=x onerror=errors.push(1)>." }] },
    { name: "Damaged book", items: [{ id: "B1", text: "A damaged book is not available until the desk checks it." }] }],
  excluded: [{ id: "X1", text: "Email to the next reader", why: "There is no email service. The desk calls the reader." }],
  settings: [{ id: "effort", label: "Effort for the build", options: ["medium", "high"], value: "high" }]
}
