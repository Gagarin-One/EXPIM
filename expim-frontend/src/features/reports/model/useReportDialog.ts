import { useRef, useState } from "react";
export function useReportDialog(skus: string[]) {
  const [version, reopen] = useState(0);
  const [draft, edit] = useState(skus);
  const dialog = useRef<HTMLDialogElement>(null);
  function openFilters() {
    reopen((v) => v + 1);
    edit(skus);
    dialog.current?.showModal();
  }
  return { version, draft, edit, dialog, openFilters };
}
