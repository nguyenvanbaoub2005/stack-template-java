import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AutoGrowTextarea } from "./ui";

function Sample() {
  const [value, setValue] = useState("");
  return (
    <AutoGrowTextarea aria-label="記録" value={value} onChange={(e) => setValue(e.target.value)} />
  );
}

const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight");

afterEach(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, "scrollHeight", original);
});

describe("AutoGrowTextarea", () => {
  it("文字が増えると、中身の高さに合わせて高さを変える", () => {
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        return (this as HTMLTextAreaElement).value.split("\n").length * 30;
      },
    });
    render(<Sample />);
    const box = screen.getByLabelText("記録") as HTMLTextAreaElement;
    expect(box).toHaveClass("textarea-auto");

    fireEvent.change(box, { target: { value: "1行目\n2行目\n3行目\n4行目" } });
    expect(box.style.height).toBe("120px");

    fireEvent.change(box, { target: { value: "1行目" } });
    expect(box.style.height).toBe("30px");
  });
});
