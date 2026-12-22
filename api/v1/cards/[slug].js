import { lookup } from "../../../lib/feed.js";
export function GET(request) {
  return lookup(request, null, "item");
}
