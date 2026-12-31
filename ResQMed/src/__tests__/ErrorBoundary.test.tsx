import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { ErrorBoundary } from "../components/ErrorBoundary";

function Boom(): never {
  throw new Error("Simulated render crash");
}

describe("ErrorBoundary", () => {
  it("renders fallback recovery UI when a child crashes", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    await render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Terjadi gangguan sementara")).toBeTruthy();
    expect(screen.getByText("Muat Ulang Tampilan")).toBeTruthy();

    spy.mockRestore();
    warnSpy.mockRestore();
  });

  it("renders children normally when no error occurs", async () => {
    await render(
      <ErrorBoundary>
        <Text>Aman</Text>
      </ErrorBoundary>,
    );

    expect(screen.getByText("Aman")).toBeTruthy();
  });
});
