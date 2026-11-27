export function setWorkLink(anchor, work) {
  anchor.href = work.url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.setAttribute("aria-label", `View site — ${work.title} (opens in a new tab)`);
}
