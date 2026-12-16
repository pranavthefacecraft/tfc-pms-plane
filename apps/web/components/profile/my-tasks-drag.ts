export type TDropEdge = "before" | "after";

export function dropEdge(element: Element, clientY: number): TDropEdge {
  const bounds = element.getBoundingClientRect();
  return clientY <= bounds.top + bounds.height / 2 ? "before" : "after";
}

export function setTaskDragPreview(dataTransfer: DataTransfer, handle: HTMLElement, name: string) {
  const preview = document.createElement("div");
  preview.setAttribute("aria-hidden", "true");
  preview.className =
    "pointer-events-none fixed top-0 left-0 z-[9999] flex max-w-[300px] min-w-[200px] items-center gap-2 rounded-md border border-[#135DDD] bg-surface-1 px-3 py-2 text-13 font-medium text-primary shadow-lg";
  const icon = handle.querySelector("svg");
  if (icon) preview.appendChild(icon.cloneNode(true));
  const label = document.createElement("span");
  label.className = "truncate";
  label.textContent = name;
  preview.appendChild(label);
  document.body.appendChild(preview);
  try {
    dataTransfer.setDragImage(preview, 16, 16);
  } finally {
    requestAnimationFrame(() => preview.remove());
  }
}
