import { Editor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import type { useTranslations } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import { setupSuggestions } from "@/lib/message-tags/tag-suggestions";

const t = ((key: string) => key) as unknown as ReturnType<
  typeof useTranslations<"MessageTags">
>;

describe("message tags in the email editor", () => {
  let editor: Editor | undefined;

  afterEach(() => {
    editor?.destroy();
  });

  function openEditor(content: string) {
    editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, ...setupSuggestions([], t)],
      content,
    });
    return editor.view.dom.textContent;
  }

  it("shows the stored label", () => {
    expect(
      openEditor(
        '<p><span data-type="mention" data-id="/event_name" data-label="Event">Event</span></p>',
      ),
    ).toContain("Event");
  });

  it("falls back to the tag title when the label is missing", () => {
    expect(
      openEditor(
        '<p><span data-type="mention" data-id="/event_name">Event</span></p>',
      ),
    ).toContain("eventName");
  });

  it("falls back to the tag id when the tag is unknown", () => {
    expect(
      openEditor(
        '<p><span data-type="mention" data-id="/gone">Gone</span></p>',
      ),
    ).toContain("/gone");
  });
});
