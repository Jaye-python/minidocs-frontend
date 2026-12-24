import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth";
import DocumentsPage from "./Documents";

vi.mock("../api", () => ({
  api: {
    listDocuments: vi.fn(),
    createDocument: vi.fn(),
    deleteDocument: vi.fn(),
    updateDocument: vi.fn(),
    importFile: vi.fn(),
  },
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, detail: string) {
      super(detail);
      this.status = status;
    }
  },
  getToken: vi.fn(() => null),
  getStoredEmail: vi.fn(() => null),
  setToken: vi.fn(),
  setStoredEmail: vi.fn(),
  TOKEN_KEY: "minidocs_token",
  EMAIL_KEY: "minidocs_email",
}));

import { api } from "../api";

const OWNED = [
  {
    id: 1,
    title: "Alice spec",
    role: "owner" as const,
    owner_email: "alice@example.com",
    updated_at: "2026-12-24T10:00:00Z",
  },
];
const SHARED = [
  {
    id: 2,
    title: "Bob notes",
    role: "viewer" as const,
    owner_email: "bob@example.com",
    updated_at: "2026-12-24T11:00:00Z",
  },
  {
    id: 3,
    title: "Editable plan",
    role: "editor" as const,
    owner_email: "bob@example.com",
    updated_at: "2026-12-24T12:00:00Z",
  },
];

function Harness() {
  return (
    <MemoryRouter>
      <AuthProvider>
        <DocumentsPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(api.listDocuments).mockReset();
  vi.mocked(api.importFile).mockReset();
});

describe("DocumentsPage", () => {
  it("splits owned and shared documents with role badges", async () => {
    vi.mocked(api.listDocuments).mockResolvedValue([...OWNED, ...SHARED]);
    render(<Harness />);

    const owned = await screen.findByTestId("owned-list");
    expect(owned).toHaveTextContent("Alice spec");

    const shared = await screen.findByTestId("shared-list");
    expect(shared).toHaveTextContent("Bob notes");
    expect(shared).toHaveTextContent("Editable plan");
    expect(shared).toHaveTextContent("shared by bob@example.com");

    expect(screen.getAllByText("can view").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("can edit").length).toBeGreaterThanOrEqual(1);
    expect(owned).not.toHaveTextContent("Bob notes");
    expect(shared).not.toHaveTextContent("Alice spec");
  });

  it("shows an explicit empty state when nothing is shared", async () => {
    vi.mocked(api.listDocuments).mockResolvedValue([...OWNED]);
    render(<Harness />);

    expect(await screen.findByTestId("shared-empty")).toHaveTextContent(
      "Nothing has been shared with you yet.",
    );
  });

  it("states the upload limitation and rejects unsupported file types locally", async () => {
    vi.mocked(api.listDocuments).mockResolvedValue([...OWNED]);
    render(<Harness />);

    expect(
      await screen.findByText(/Only \.txt and \.md files can be imported\./),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/import file/i) as HTMLInputElement;
    const file = new File(["nope"], "report.docx", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByTestId("upload-error")).toHaveTextContent(
      "report.docx",
    );
    expect(await screen.findByTestId("upload-error")).toHaveTextContent(
      "Only .txt and .md files",
    );
    expect(api.importFile).not.toHaveBeenCalled();
  });

  it("surfaces the backend rejection message when the server declines an import", async () => {
    vi.mocked(api.listDocuments).mockResolvedValue([...OWNED]);
    const backendDetail = "Unsupported file type. Only .txt and .md files can be imported.";
    vi.mocked(api.importFile).mockRejectedValueOnce(
      new (class extends Error {
        status = 422;
      })(backendDetail) as never,
    );
    render(<Harness />);

    const input = screen.getByLabelText(/import file/i) as HTMLInputElement;
    const file = new File(["# hello"], "looks-fine.md", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(api.importFile).toHaveBeenCalledWith(file));
    expect(await screen.findByTestId("upload-error")).toHaveTextContent(backendDetail);
  });
});
