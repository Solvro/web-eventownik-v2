import { HttpResponse, http } from "msw";

import { saveEvent } from "@/app/dashboard/(create-event)/actions";
import { getSingleEventEmail } from "@/app/dashboard/events/[uuid]/emails/data-access";
import { API_URL } from "@/lib/api";
import type { EmailAttachment, SingleEventEmail } from "@/types/emails";

import { server } from "../../../../../tests/msw/node";
import { duplicateEvent } from "../actions";

vi.mock("@/lib/session", () => ({
  verifySession: vi.fn().mockResolvedValue({ bearerToken: "bearer-token" }),
}));
vi.mock("@/lib/dal", () => ({ getUser: vi.fn().mockResolvedValue(null) }));
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("en"),
}));
vi.mock("@/app/dashboard/(create-event)/actions", () => ({
  saveEvent: vi.fn(),
}));
vi.mock("@/app/dashboard/events/[uuid]/emails/data-access", () => ({
  getSingleEventEmail: vi.fn(),
}));
vi.mock("@/app/dashboard/events/[uuid]/forms/data-access", () => ({
  getSingleEventForm: vi.fn(),
}));

const ATTACHMENT: EmailAttachment = {
  id: "attachment",
  name: "map.pdf",
  mimeType: "application/pdf",
  size: 10,
};

function createEmail(
  id: string,
  attachments: EmailAttachment[],
): SingleEventEmail {
  return {
    id,
    eventId: "old",
    name: `Template ${id}`,
    trigger: "MANUAL",
    triggerConfig: null,
    order: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    content: "<p>Hi</p>",
    schema: null,
    attachments,
  };
}

function paginated(data: unknown[]) {
  return HttpResponse.json({ data, meta: { hasNextPage: false } });
}

describe("duplicateEvent", () => {
  it("warns about each copied template that lost its attachments", async () => {
    const emails = [
      createEmail("with-files", [ATTACHMENT]),
      createEmail("without-files", []),
      createEmail("not-copied", [ATTACHMENT]),
    ];
    vi.mocked(saveEvent).mockResolvedValue({ uuid: "new" });
    for (const email of emails) {
      vi.mocked(getSingleEventEmail).mockResolvedValueOnce(email);
    }
    vi.spyOn(console, "warn").mockImplementation(vi.fn());
    server.use(
      http.get(`${API_URL}/events/old`, () =>
        HttpResponse.json({
          uuid: "old",
          name: "Camp",
          slug: "camp",
          startDate: "2027-01-01T10:00:00.000Z",
          endDate: "2027-01-02T10:00:00.000Z",
          links: [],
        }),
      ),
      http.get(`${API_URL}/events`, () => paginated([])),
      http.get(`${API_URL}/events/old/emails`, () => paginated(emails)),
      http.get(`${API_URL}/events/old/:resource`, () => paginated([])),
      http.post(`${API_URL}/events/new/emails`, async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        return name === "Template not-copied"
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({}, { status: 201 });
      }),
    );

    await expect(duplicateEvent("old")).resolves.toEqual({
      success: true,
      warnings: [
        {
          key: "emailAttachmentsCopyWarning",
          values: { name: "Template with-files" },
        },
        {
          key: "emailCopyWarning",
          values: { name: "Template not-copied" },
        },
      ],
    });
  });
});
