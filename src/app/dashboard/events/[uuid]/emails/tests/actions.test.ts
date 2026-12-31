import { HttpResponse, http } from "msw";

import { API_URL } from "@/lib/api";
import type { UpdateEventEmailPayload } from "@/types/emails";

import { server } from "../../../../../../../tests/msw/node";
import { createEventEmail, updateEventEmail } from "../actions";
import {
  deleteEmailAttachment,
  uploadEmailAttachment,
} from "../attachment-actions";

vi.mock("@/lib/session", () => ({
  verifySession: vi.fn().mockResolvedValue({ bearerToken: "bearer-token" }),
}));

const EVENT_UUID = "event-uuid";
const EMAIL_UUID = "email-uuid";
const EMAILS_URL = `${API_URL}/events/${EVENT_UUID}/emails`;

function createTemplate(
  overrides: Partial<UpdateEventEmailPayload> = {},
): UpdateEventEmailPayload {
  return {
    name: "Welcome",
    content: "<p>Hi</p>",
    schema: null,
    trigger: "MANUAL",
    triggerValue: null,
    ...overrides,
  };
}

describe("email template actions", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(vi.fn());
  });

  it.each([
    ["omits an unchanged list", undefined, {}],
    ["sends an empty list", [], { attachmentIds: [] }],
    ["sends the full list", ["a", "b"], { attachmentIds: ["a", "b"] }],
  ])("%s of attachments", async (_name, attachmentIds, expected) => {
    const bodies: unknown[] = [];
    server.use(
      http.post(EMAILS_URL, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({}, { status: 201 });
      }),
      http.patch(`${EMAILS_URL}/${EMAIL_UUID}`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({});
      }),
    );
    const emailTemplate = createTemplate({ attachmentIds });

    await createEventEmail({ eventUuid: EVENT_UUID, emailTemplate });
    await updateEventEmail({
      eventUuid: EVENT_UUID,
      mailUuid: EMAIL_UUID,
      emailTemplate,
    });

    const body = {
      name: "Welcome",
      content: "<p>Hi</p>",
      trigger: "MANUAL",
      ...expected,
    };
    expect(bodies).toEqual([body, body]);
  });

  it("tells rejected attachments from other validation errors", async () => {
    let message = "Total size of attachments exceeds maximum of 1 bytes";
    server.use(
      http.post(EMAILS_URL, () =>
        HttpResponse.json({ message, statusCode: 400 }, { status: 400 }),
      ),
    );
    const data = {
      eventUuid: EVENT_UUID,
      emailTemplate: createTemplate({ attachmentIds: ["a"] }),
    };

    await expect(createEventEmail(data)).resolves.toEqual({
      success: false,
      error: { key: "attachmentsRejected" },
    });

    message = "Form not found";
    await expect(createEventEmail(data)).resolves.toMatchObject({
      success: false,
      error: { key: "httpError", values: { status: 400 } },
    });
  });
});

describe("attachment actions", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(vi.fn());
  });

  it("uploads one file and returns its token", async () => {
    // Node's fetch can't send the FormData of jsdom, so the request is checked before it's sent
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json(
          { attachmentToken: "token", expiresAt: 123 },
          { status: 201 },
        ),
      );
    const file = new File(["content"], "map.pdf", { type: "application/pdf" });

    const result = await uploadEmailAttachment(EVENT_UUID, file);

    expect(result).toEqual({
      success: true,
      fileToken: "token",
      expiresAt: 123,
    });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(`${EMAILS_URL}/attachments`);
    expect((init?.body as FormData).getAll("file")).toEqual([file]);
    fetchSpy.mockRestore();
  });

  it("returns the status of a rejected upload", async () => {
    server.use(
      http.post(`${EMAILS_URL}/attachments`, () =>
        HttpResponse.json({ message: "File too large" }, { status: 413 }),
      ),
    );

    await expect(
      uploadEmailAttachment(EVENT_UUID, new File(["content"], "map.pdf")),
    ).resolves.toEqual({ success: false, status: 413 });
  });

  it("deletes an unused attachment", async () => {
    server.use(
      http.delete(
        `${EMAILS_URL}/attachments/token`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    await expect(deleteEmailAttachment(EVENT_UUID, "token")).resolves.toEqual({
      success: true,
    });
  });
});
