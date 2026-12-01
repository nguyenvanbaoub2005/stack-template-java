import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDelete from "./ConfirmDelete";

describe("ConfirmDelete", () => {
  it("「削除する」で確認が出て、「はい」で消す", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<ConfirmDelete message="削除します。よろしいですか。" onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    expect(screen.getByText("削除します。よろしいですか。")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "はい" }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
  });

  it("消せなかったら、エラーを出す", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error("500"));
    render(<ConfirmDelete message="削除しますか" onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));

    expect(
      await screen.findByText("削除できませんでした。もう一度お試しください。"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "はい" })).toBeInTheDocument();
  });

  it("「いいえ」なら消さずに、確認を閉じる", () => {
    const onConfirm = vi.fn();
    render(<ConfirmDelete message="削除しますか" onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByText("削除しますか")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "削除する" })).toBeInTheDocument();
  });
});
