import { it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Optimizer } from "../src/Optimizer";
it("reviews and undoes a local edit", () => {
  render(<Optimizer />);
  const input = screen.getByPlaceholderText(/Paste/) as HTMLTextAreaElement;
  fireEvent.change(input, {
    target: { value: "Could you please explain closures" },
  });
  fireEvent.click(screen.getByText("Apply suggestion"));
  expect(input.value).toBe("explain closures");
  fireEvent.click(screen.getByText("Undo"));
  expect(input.value).toBe("Could you please explain closures");
});
