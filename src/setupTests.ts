import { vi, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});

// jsdom cannot navigate; replace location so auth redirects are observable.
Object.defineProperty(window, "location", {
  value: {
    assign: vi.fn(),
    replace: vi.fn(),
    href: "http://localhost/",
    pathname: "/",
    origin: "http://localhost",
  },
  writable: true,
});
