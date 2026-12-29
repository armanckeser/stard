import { PAGE_TEXT } from "../../server/previews";

// The words in the page a visit started on, as the build or the Worker wrote them. Read once, before
// React takes the page over, so they are never sent a second time as data.

export const FIRST_PAGE = import.meta.env.SSR
  ? { address: "", html: "" }
  : { address: window.location.pathname, html: document.querySelector(`[${PAGE_TEXT}]`)?.innerHTML ?? "" };
