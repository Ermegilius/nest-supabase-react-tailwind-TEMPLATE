import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ErrorBoundary } from "./ErrorBoundary";

function Boom({ explode }: { explode: boolean }) {
  if (explode) throw new Error("kaboom");
  return <p>page content</p>;
}

describe("ErrorBoundary", () => {
  beforeEach(() => {
    // React logs every error it hands to a boundary, and the boundary logs it again. Both
    // are correct in production and both are noise here — silence them so a real failure
    // is the only thing in the output.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <Boom explode={false} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("catches a render error and shows the fallback instead of a blank page", () => {
    render(
      <ErrorBoundary>
        <Boom explode={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("prefers a custom fallback when one is given", () => {
    render(
      <ErrorBoundary fallback={<p>custom fallback</p>}>
        <Boom explode={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("custom fallback")).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
  });

  it("resets when resetKey changes, so a crashed route recovers on navigation", () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/crashing">
        <Boom explode={true} />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="/next-page">
        <Boom explode={false} />
      </ErrorBoundary>,
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("stays in the error state when it re-renders without a resetKey change", () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/crashing">
        <Boom explode={true} />
      </ErrorBoundary>,
    );

    rerender(
      <ErrorBoundary resetKey="/crashing">
        <Boom explode={false} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("clears the error when the user presses Try again", () => {
    // The flag is flipped by the test rather than by the component: React re-renders a
    // throwing subtree a second time, synchronously, before it hands the error to the
    // boundary. A "throw on first render only" component therefore recovers on that internal
    // retry and never reaches the fallback at all.
    let shouldThrow = true;
    const Flaky = () => {
      if (shouldThrow) throw new Error("kaboom");
      return <p>page content</p>;
    };

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();

    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("page content")).toBeInTheDocument();
  });
});
