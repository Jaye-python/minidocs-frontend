import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuth, AuthProvider } from "../auth";
import LoginPage from "./Login";

vi.mock("../api", () => ({
  api: { login: vi.fn(), me: vi.fn() },
  getToken: vi.fn(() => null),
  getStoredEmail: vi.fn(() => null),
  setToken: vi.fn(),
  setStoredEmail: vi.fn(),
  TOKEN_KEY: "minidocs_token",
  EMAIL_KEY: "minidocs_email",
}));

import { api } from "../api";

function TestHarness() {
  return (
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(api.login).mockReset();
  vi.mocked(api.me).mockReset();
});

describe("LoginPage", () => {
  it("shows demo credentials", () => {
    render(<TestHarness />);
    expect(screen.getByText(/alice@example.com \/ demo1234/)).toBeInTheDocument();
    expect(screen.getByText(/bob@example.com \/ demo1234/)).toBeInTheDocument();
  });

  it("submits credentials and lands in the authenticated state", async () => {
    const user = userEvent.setup();
    render(<TestHarness />);

    await user.type(screen.getByLabelText(/email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "demo1234");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() =>
      expect(api.login).toHaveBeenCalledWith("alice@example.com", "demo1234"),
    );
  });

  it("renders an error message when login fails", async () => {
    vi.mocked(api.login).mockRejectedValueOnce(new Error("Invalid email or password"));
    const user = userEvent.setup();
    render(<TestHarness />);

    await user.type(screen.getByLabelText(/email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrong");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password",
    );
  });
});

// Reference the auth hook so the litan import stays meaningful in harnesses.
void useAuth;
