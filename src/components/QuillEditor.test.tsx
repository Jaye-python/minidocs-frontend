import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import QuillEditor from "./QuillEditor";

const INITIAL_HTML = "<h1>Quarterly plan</h1><p>hello <strong>world</strong></p>";

describe("QuillEditor", () => {
  it("initializes Quill with the provided HTML", async () => {
    render(<QuillEditor initialHtml={INITIAL_HTML} />);

    const editor = await waitFor(() => {
      const el = document.querySelector(".ql-editor");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(editor.textContent).toContain("Quarterly plan");
    expect(editor.innerHTML).toContain("<strong>world</strong>");
  });

  it("reports debounced content changes through onChange", async () => {
    const onChange = vi.fn();
    let quill: { insertText: (index: number, text: string) => void } | undefined;

    render(
      <QuillEditor
        initialHtml="<p>start</p>"
        onChange={onChange}
        onReady={(q) => {
          quill = q as unknown as { insertText: (i: number, t: string) => void };
        }}
      />,
    );

    await waitFor(() => expect(quill).toBeDefined());
    quill!.insertText(0, "typed ");
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const calls = onChange.mock.calls as unknown as string[][];
    const html = calls[calls.length - 1]?.[0] ?? "";
    expect(html).toContain("typed ");
    expect(html).toContain("start");
  });

  it("disables editing in read-only mode", async () => {
    render(<QuillEditor initialHtml={INITIAL_HTML} readOnly />);

    const editor = await waitFor(() => {
      const el = document.querySelector(".ql-editor");
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(editor.getAttribute("contenteditable")).toBe("false");
    expect(document.querySelector(".ql-container")?.classList.contains("ql-disabled")).toBe(
      true,
    );
    expect(screen.queryByTestId("quill-wrapper")).toBeInTheDocument();
  });
});
