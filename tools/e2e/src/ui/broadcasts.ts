import type { BrowserContext } from "@playwright/test";
import { isBroadcast } from "../chains/zcash";

// Everything the widget tries to send to the network. With `refuse` it never leaves the browser
export async function watchBroadcasts(context: BrowserContext, { refuse }: { refuse: boolean }) {
  const sent: string[] = [];
  await context.route(
    () => true,
    (route, request) => {
      if (!isBroadcast({ body: request.postData(), url: request.url() })) return route.fallback();
      sent.push(request.postData() ?? request.url());
      return refuse ? route.abort() : route.fallback();
    },
  );
  return sent;
}
