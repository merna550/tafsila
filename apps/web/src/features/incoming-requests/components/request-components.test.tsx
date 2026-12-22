import type { IncomingRequest } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { RequestCard } from "./RequestCard";
import { RequestLinkFooter } from "./RequestLinkFooter";

const NOW = new Date("2026-12-18T12:00:00.000Z");
const REQUEST: IncomingRequest = {
  id: "00000000-0000-4000-8000-0000000000f1",
  name: "Mona Adel",
  phone: "+201001234567",
  piece: "Black abaya",
  note: "Same embroidery",
  neededBy: "2027-01-10",
  measurements: { bust: 900 },
  status: "new",
  createdAt: "2026-12-18T10:00:00.000Z",
  photos: [
    { index: 0, signedUrl: "https://read.test/0" },
    { index: 1, signedUrl: "https://read.test/1" },
  ],
};
const noop = (): void => undefined;

describe("RequestCard", () => {
  it("shows photos as images only, never as links, frames or embedded documents", () => {
    const html = renderWithIntl(
      <RequestCard request={REQUEST} now={NOW} onAccept={noop} onAsk={noop} onDecline={noop} />,
      "en",
    );
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html).toContain('src="https://read.test/0"');
    for (const tag of ["<a ", "<iframe", "<object", "<embed"]) expect(html).not.toContain(tag);
  });

  it("shows the name, piece, note, time, tags and three actions", () => {
    const html = renderWithIntl(
      <RequestCard request={REQUEST} now={NOW} onAccept={noop} onAsk={noop} onDecline={noop} />,
      "en",
    );
    for (const text of [
      "Mona Adel",
      "Black abaya",
      "Same embroidery",
      "2 hours ago",
      "2 photos sent",
      "Measurements sent",
      "Needed by",
      "Accept and price",
      "Ask on WhatsApp",
      "Decline",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("shows no tags and an initial placeholder when nothing came with the request", () => {
    const bare = { ...REQUEST, photos: [], note: null, neededBy: null, measurements: null };
    const html = renderWithIntl(
      <RequestCard request={bare} now={NOW} onAccept={noop} onAsk={noop} onDecline={noop} />,
      "ar",
    );
    expect(html).not.toContain("<img");
    expect(html).not.toContain('<li class="rounded-md bg-surface-hover');
  });

  it("renders text from the public as text, not markup", () => {
    const html = renderWithIntl(
      <RequestCard
        request={{ ...REQUEST, name: "<script>x</script>", note: "<b>hi</b>" }}
        now={NOW}
        onAccept={noop}
        onAsk={noop}
        onDecline={noop}
      />,
      "en",
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("RequestLinkFooter", () => {
  it("shows the link and the copy button", () => {
    const html = renderWithIntl(<RequestLinkFooter link="tafsila.app/w/mona" onCopy={noop} />, "en");
    expect(html).toContain("tafsila.app/w/mona");
    expect(html).toContain("Copy link");
  });
});
