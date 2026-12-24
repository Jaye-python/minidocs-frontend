import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SharePanel from "./SharePanel";

vi.mock("../api", () => ({
  api: {
    listShares: vi.fn(),
    grantShare: vi.fn(),
    updateShare: vi.fn(),
    revokeShare: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { api } from "../api";

const EXISTING = [
  { id: 7, user_email: "bob@example.com", permission: "view" as const },
];

beforeEach(() => {
  vi.mocked(api.listShares).mockReset();
  vi.mocked(api.grantShare).mockReset();
  vi.mocked(api.updateShare).mockReset();
  vi.mocked(api.revokeShare).mockReset();
});

describe("SharePanel", () => {
  it("lists current grants with permission badges", async () => {
    vi.mocked(api.listShares).mockResolvedValue(EXISTING);
    render(<SharePanel documentId={1} />);

    expect(await screen.findByText("bob@example.com")).toBeInTheDocument();
    expect(screen.getByText("viewer")).toBeInTheDocument();
    expect(api.listShares).toHaveBeenCalledWith(1);
  });

  it("grants access with the chosen permission", async () => {
    vi.mocked(api.listShares).mockResolvedValue([]);
    vi.mocked(api.grantShare).mockResolvedValue(EXISTING);
    const user = userEvent.setup();
    render(<SharePanel documentId={1} />);

    await user.type(screen.getByLabelText(/share with email/i), "bob@example.com");
    await user.selectOptions(screen.getByLabelText(/share permission/i), "edit");
    await user.click(screen.getByRole("button", { name: /share/i }));

    await waitFor(() =>
      expect(api.grantShare).toHaveBeenCalledWith(1, "bob@example.com", "edit"),
    );
  });

  it("changes an existing grant's permission", async () => {
    vi.mocked(api.listShares).mockResolvedValue(EXISTING);
    vi.mocked(api.updateShare).mockResolvedValue([
      { id: 7, user_email: "bob@example.com", permission: "edit" as const },
    ]);
    const user = userEvent.setup();
    render(<SharePanel documentId={1} />);

    const permissionSelect = await screen.findByLabelText(
      /permission for bob@example.com/i,
    );
    await user.selectOptions(permissionSelect, "edit");

    await waitFor(() => expect(api.updateShare).toHaveBeenCalledWith(1, 7, "edit"));
  });

  it("revokes a grant after confirmation", async () => {
    vi.mocked(api.listShares).mockResolvedValue(EXISTING);
    vi.mocked(api.revokeShare).mockResolvedValue([]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<SharePanel documentId={1} />);

    await user.click(await screen.findByRole("button", { name: /revoke/i }));

    await waitFor(() => expect(api.revokeShare).toHaveBeenCalledWith(1, 7));
  });
});
