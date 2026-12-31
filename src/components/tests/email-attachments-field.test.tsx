import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";

import {
  deleteEmailAttachment,
  uploadEmailAttachment,
} from "@/app/dashboard/events/[uuid]/emails/attachment-actions";
import { useEmailAttachments } from "@/hooks/use-email-attachments";
import { toEmailAttachmentItems } from "@/lib/email-attachments";
import type { FileUploadResult } from "@/lib/file-uploader";
import type { EmailAttachment } from "@/types/emails";

import enMessages from "../../../messages/en.json";
import { EmailAttachmentsField } from "../email-attachments-field";

vi.mock("@/app/dashboard/events/[uuid]/emails/attachment-actions", () => ({
  uploadEmailAttachment: vi.fn(),
  deleteEmailAttachment: vi.fn(),
}));

const uploadMock = vi.mocked(uploadEmailAttachment);
const deleteMock = vi.mocked(deleteEmailAttachment);

const HOUR = 60 * 60 * 1000;
const EVENT_UUID = "event-uuid";
const SAVED: EmailAttachment = {
  id: "saved-id",
  name: "saved.pdf",
  mimeType: "application/pdf",
  size: 2048,
};

function uploaded(fileToken: string, expiresIn = 24 * HOUR): FileUploadResult {
  return { success: true, fileToken, expiresAt: Date.now() + expiresIn };
}

function createFile(name: string, size = 10, type = "application/pdf") {
  return new File([new Uint8Array(size)], name, { type });
}

/** A minimal template form: saves the attachments and shows whether there is something to save */
function TestForm({
  savedAttachments,
  onSave,
}: {
  savedAttachments: EmailAttachment[];
  onSave: (attachmentIds: string[] | undefined) => void;
}) {
  const [items, setItems] = useState(() =>
    toEmailAttachmentItems(savedAttachments),
  );
  const attachments = useEmailAttachments({
    eventUuid: EVENT_UUID,
    items,
    setItems,
    savedAttachments,
  });

  async function save() {
    const result = await attachments.getIdsForSave();
    if (result.success) {
      onSave(result.attachmentIds);
      attachments.markSaved(result.attachmentIds);
    }
  }

  return (
    <>
      <EmailAttachmentsField attachments={attachments} />
      <p>{attachments.isDirty ? "Unsaved" : "Up to date"}</p>
      <button disabled={attachments.isUploading} onClick={save}>
        Save
      </button>
    </>
  );
}

function renderForm(savedAttachments: EmailAttachment[] = []) {
  const onSave = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <TestForm savedAttachments={savedAttachments} onSave={onSave} />
    </NextIntlClientProvider>,
  );
  return {
    // The file dialog filters by type, but the user can turn the filter off
    user: userEvent.setup({ applyAccept: false }),
    input: screen.getByLabelText("Choose attachment files"),
    saveButton: screen.getByRole("button", { name: "Save" }),
    onSave,
  };
}

const findRemoveButton = async (name: string) =>
  screen.findByRole("button", { name: `Remove attachment ${name}` });

describe("EmailAttachmentsField", () => {
  beforeEach(() => {
    uploadMock.mockReset();
    deleteMock.mockReset().mockResolvedValue({ success: true });
    vi.spyOn(console, "error").mockImplementation(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the limits and the attachments saved in the template", () => {
    renderForm([SAVED]);

    expect(
      screen.getByRole("region", { name: "Attachments" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Up to 5 files, 5 MB each and 14 MB in total/),
    ).toBeInTheDocument();
    expect(screen.getByText("saved.pdf")).toBeInTheDocument();
    expect(screen.getByText("2 KB")).toBeInTheDocument();
    expect(screen.getByText("Up to date")).toBeInTheDocument();
  });

  it("uploads a picked file right away and blocks saving until it's done", async () => {
    const upload = Promise.withResolvers<FileUploadResult>();
    uploadMock.mockReturnValue(upload.promise);
    const { user, input, saveButton, onSave } = renderForm();

    await user.upload(input, createFile("map.pdf", 1.5 * 1024 * 1024));

    expect(screen.getByText("Uploading map.pdf")).toBeInTheDocument();
    expect(screen.getByText("Unsaved")).toBeInTheDocument();
    expect(saveButton).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Remove attachment/ }),
    ).not.toBeInTheDocument();

    upload.resolve(uploaded("token"));

    expect(await findRemoveButton("map.pdf")).toBeEnabled();
    expect(screen.getByText("1.5 MB")).toBeInTheDocument();
    expect(saveButton).toBeEnabled();

    await user.click(saveButton);
    expect(onSave).toHaveBeenCalledExactlyOnceWith(["token"]);
    expect(uploadMock).toHaveBeenCalledOnce();
    expect(await screen.findByText("Up to date")).toBeInTheDocument();
  });

  it("uploads the valid files and explains why the others were rejected", async () => {
    uploadMock.mockResolvedValue(uploaded("token"));
    const { user, input } = renderForm([SAVED]);

    await user.upload(input, [
      createFile("notes.txt", 10, "text/plain"),
      createFile("map.pdf"),
      createFile("huge.pdf", 5 * 1024 * 1024 + 1),
    ]);

    await findRemoveButton("map.pdf");
    const errors = within(screen.getByRole("alert")).getAllByRole("listitem");
    expect(errors.map((error) => error.textContent)).toEqual([
      "notes.txt: file type is not allowed or the file is damaged",
      "huge.pdf: file is larger than 5 MB",
    ]);
    expect(uploadMock).toHaveBeenCalledOnce();
    expect(screen.getByText("saved.pdf")).toBeInTheDocument();
  });

  it.each([
    [400, "file type is not allowed or the file is damaged"],
    [413, "file is larger than 5 MB"],
    [500, "upload failed. Try again"],
  ])(
    "drops only the file whose upload failed with %i",
    async (status, message) => {
      uploadMock
        .mockResolvedValueOnce({ success: false, status })
        .mockResolvedValueOnce(uploaded("token"));
      const { user, input, saveButton, onSave } = renderForm([SAVED]);

      await user.upload(input, [createFile("bad.pdf"), createFile("good.pdf")]);

      await findRemoveButton("good.pdf");
      expect(screen.getByRole("alert")).toHaveTextContent(
        `bad.pdf: ${message}`,
      );
      await user.click(saveButton);
      expect(onSave).toHaveBeenCalledExactlyOnceWith(["saved-id", "token"]);
    },
  );

  it("reports a failed upload when the server can't be reached", async () => {
    uploadMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { user, input, saveButton } = renderForm();

    await user.upload(input, createFile("map.pdf"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "map.pdf: upload failed. Try again",
    );
    expect(saveButton).toBeEnabled();
    expect(screen.getByText("Up to date")).toBeInTheDocument();
  });

  it("deletes a file added in this form on the backend at once", async () => {
    uploadMock.mockResolvedValue(uploaded("token"));
    const { user, input } = renderForm();
    await user.upload(input, createFile("map.pdf"));

    await user.click(await findRemoveButton("map.pdf"));

    expect(screen.queryByText("map.pdf")).not.toBeInTheDocument();
    expect(deleteMock).toHaveBeenCalledExactlyOnceWith(EVENT_UUID, "token");
    expect(screen.getByText("Up to date")).toBeInTheDocument();
  });

  it("leaves a saved attachment on the backend until the template is saved", async () => {
    const { user, saveButton, onSave } = renderForm([SAVED]);

    await user.click(await findRemoveButton("saved.pdf"));

    expect(screen.queryByText("saved.pdf")).not.toBeInTheDocument();
    expect(screen.getByText("Unsaved")).toBeInTheDocument();
    await user.click(saveButton);
    expect(onSave).toHaveBeenCalledExactlyOnceWith([]);
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("treats a file as saved once the template was saved with it", async () => {
    uploadMock.mockResolvedValue(uploaded("token"));
    const { user, input, saveButton } = renderForm();
    await user.upload(input, createFile("map.pdf"));
    await findRemoveButton("map.pdf");
    await user.click(saveButton);
    await screen.findByText("Up to date");

    await user.click(await findRemoveButton("map.pdf"));

    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByText("Unsaved")).toBeInTheDocument();
  });

  it("doesn't send the list when it didn't change", async () => {
    const { user, saveButton, onSave } = renderForm([SAVED]);

    await user.click(saveButton);

    expect(onSave.mock.calls).toEqual([[undefined]]);
  });

  it("uploads a file again when its token expired before saving", async () => {
    uploadMock
      .mockResolvedValueOnce(uploaded("expired", -1))
      .mockResolvedValueOnce(uploaded("fresh"));
    const { user, input, saveButton, onSave } = renderForm();
    await user.upload(input, createFile("map.pdf"));
    await findRemoveButton("map.pdf");

    await user.click(saveButton);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledExactlyOnceWith(["fresh"]);
    });
    expect(await screen.findByText("Up to date")).toBeInTheDocument();
  });

  it("doesn't save when an expired file can't be uploaded again", async () => {
    uploadMock
      .mockResolvedValueOnce(uploaded("expired", -1))
      .mockResolvedValueOnce({ success: false, status: 500 });
    const { user, input, saveButton, onSave } = renderForm([SAVED]);
    await user.upload(input, createFile("map.pdf"));
    await findRemoveButton("map.pdf");

    await user.click(saveButton);

    expect(await screen.findByRole("alert")).toHaveTextContent("map.pdf");
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("saved.pdf")).toBeInTheDocument();
  });
});
