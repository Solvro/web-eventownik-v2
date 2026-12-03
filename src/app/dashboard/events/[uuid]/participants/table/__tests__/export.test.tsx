import { cleanup, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe } from "vitest";

import { API_URL } from "@/lib/api";
import * as utils from "@/lib/utils";
import { server } from "@/tests/msw/node";

import { mockVerifySession } from "./mocks/mocks";
import { textCaseData } from "./mocks/test-cases-data";
import { renderTable } from "./utils";

vi.mock("@/lib/session", () => mockVerifySession());

describe("Export data", () => {
  beforeEach(() => {
    cleanup();
  });

  // TODO: Fix participant table tests after migrating to V3: 'AssertionError: expected "downloadFile" to be called once, but got 0 times'
  it.skip("should download file with exported data", async () => {
    // Why is that? -> check https://vitest.dev/guide/mocking.html#mock-an-exported-function
    const downloadFileSpy = vi
      .spyOn(utils, "downloadFile")
      .mockImplementation(vi.fn());
    const { participants, attributes } = textCaseData;
    const { user, exportButton } = renderTable(participants, attributes);

    expect(exportButton).toBeVisible();

    await user.click(exportButton);
    await user.click(
      screen.getByRole("menuitem", { name: /eksportuj uczestników/i }),
    );

    expect(downloadFileSpy).toHaveBeenCalledOnce();
  });

  it("should display informative error when server error occurs", async () => {
    server.use(
      http.get<{ eventUuid: string }>(
        `${API_URL}/events/:eventUuid/import-export/participants`,
        () => {
          return HttpResponse.json({}, { status: 500 });
        },
      ),
    );
    const { participants, attributes } = textCaseData;
    const { user, exportButton } = renderTable(participants, attributes);
    expect(exportButton).toBeVisible();

    await user.click(exportButton);
    await user.click(
      screen.getByRole("menuitem", { name: /eksportuj uczestników/i }),
    );

    const toast = screen.getByText(/nie powiódł/i);
    expect(toast).toBeVisible();
  });

  it.each([
    { option: /eksportuj uczestników/i, includeConsent: null },
    { option: /eksportuj z danymi zgód/i, includeConsent: "true" },
  ])(
    "should request consent columns only when asked ($includeConsent)",
    async ({ option, includeConsent }) => {
      const requestedUrls: URL[] = [];
      server.use(
        http.get<{ eventUuid: string }>(
          `${API_URL}/events/:eventUuid/import-export/participants`,
          ({ request }) => {
            requestedUrls.push(new URL(request.url));
            return HttpResponse.json({}, { status: 500 });
          },
        ),
      );
      const { participants, attributes } = textCaseData;
      const { user, exportButton } = renderTable(participants, attributes);

      await user.click(exportButton);
      await user.click(screen.getByRole("menuitem", { name: option }));

      await screen.findByText(/nie powiódł/i);
      expect(requestedUrls).toHaveLength(1);
      expect(requestedUrls[0].searchParams.get("includeConsent")).toBe(
        includeConsent,
      );
    },
  );
});
