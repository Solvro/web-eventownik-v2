import { cleanup, screen, within } from "@testing-library/react";
import { format } from "date-fns";
import { describe, it } from "vitest";

import { textCaseData } from "./mocks/test-cases-data";
import { renderTable } from "./utils";

const CONSENT_DATE = "2026-11-20T10:15:00.000Z";

function getConsentParticipants() {
  const [withConsent, withoutConsent, ...rest] = textCaseData.participants;
  return [
    { ...withConsent, gdprConsent: true, gdprConsentAt: CONSENT_DATE },
    { ...withoutConsent, gdprConsent: false, gdprConsentAt: null },
    ...rest,
  ];
}

describe("GDPR consent column", () => {
  beforeEach(() => {
    cleanup();
  });

  it("should be hidden by default and listed last in the column settings", async () => {
    const { user } = renderTable(
      getConsentParticipants(),
      textCaseData.attributes,
    );

    expect(
      screen.queryByRole("columnheader", { name: /zgoda rodo/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /kolumny/i }));
    const options = screen.getAllByRole("menuitemcheckbox");
    const consentOption = options.at(-1);

    expect(consentOption).toHaveTextContent(/zgoda rodo/i);
    expect(consentOption).not.toBeChecked();
  });

  it("should show the consent date, or a placeholder when none was recorded", async () => {
    const { user, getDataRows } = renderTable(
      getConsentParticipants(),
      textCaseData.attributes,
    );

    await user.click(screen.getByRole("button", { name: /kolumny/i }));
    await user.click(
      screen.getByRole("menuitemcheckbox", { name: /zgoda rodo/i }),
    );
    await user.keyboard("{Escape}");

    const headers = screen.getAllByRole("columnheader");
    const consentColumnIndex = headers.findIndex((header) =>
      /zgoda rodo/i.test(header.textContent),
    );
    // The edit column stays last
    expect(consentColumnIndex).toBe(headers.length - 2);

    const [consentCell, noConsentCell] = getDataRows().map(
      (row) => within(row).getAllByRole("cell")[consentColumnIndex].textContent,
    );
    expect(consentCell).toBe(
      format(new Date(CONSENT_DATE), "dd.MM.yyyy HH:mm"),
    );
    expect(noConsentCell).toBe("Brak");
  });
});
