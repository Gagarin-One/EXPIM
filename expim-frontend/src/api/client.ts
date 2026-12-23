import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const api = createClient<paths>({
  credentials: "same-origin",
  cache: "no-store",
});
let csrf = "";
export function setCsrf(value: string) {
  csrf = value;
}
api.use({
  onResponse({ response, request }) {
    if (
      response.status === 403 &&
      !new URL(request.url).pathname.startsWith("/api/v1/auth/")
    ) {
      window.dispatchEvent(new Event("expim:forbidden"));
    }
  },
  onRequest({ request }) {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && csrf) {
      request.headers.set("X-CSRFToken", csrf);
    }
    return request;
  },
});
