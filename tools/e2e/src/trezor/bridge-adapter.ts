import { once } from "node:events";
import { createServer, request } from "node:http";

const BRIDGE_PORT = 21325;
const SUITE_PORT = 21328;
const BUTTON_REQUEST = "001a";
const FRAME = "3f2323";

// Trezor Suite talks to a newer Bridge than the one that can be downloaded: another port and the same bytes inside JSON
export async function startBridgeAdapter(onButtonRequest: () => void) {
  const server = createServer(async (incoming, outgoing) => {
    let body = "";
    for await (const chunk of incoming) body += chunk;
    const url = incoming.url ?? "/";
    const carriesMessage = /^\/(call|post|read)\//.test(url);
    const message = carriesMessage ? (JSON.parse(body) as { data?: string; protocol: string }) : undefined;
    if (message) body = (message.data ?? "").replace(FRAME, "");

    const { "transfer-encoding": _, ...headers } = incoming.headers;
    const forwarded = request(
      {
        headers: { ...headers, "content-length": Buffer.byteLength(body) },
        host: "127.0.0.1",
        method: incoming.method,
        path: url,
        port: BRIDGE_PORT,
      },
      async (reply) => {
        let answer = "";
        for await (const chunk of reply) answer += chunk;
        if (message && reply.statusCode === 200) {
          if (answer.startsWith(BUTTON_REQUEST)) onButtonRequest();
          const data = url.startsWith("/post/") ? "" : `${FRAME}${answer.trim()}`;
          answer = JSON.stringify({ data, protocol: message.protocol });
        }
        const { "transfer-encoding": __, ...replyHeaders } = reply.headers;
        outgoing.writeHead(reply.statusCode ?? 502, { ...replyHeaders, "content-length": Buffer.byteLength(answer) });
        outgoing.end(answer);
      },
    );
    forwarded.on("error", () => outgoing.destroy());
    outgoing.on("close", () => forwarded.destroy());
    forwarded.end(body);
  });

  server.listen(SUITE_PORT, "127.0.0.1");
  await once(server, "listening");
  return () => {
    server.closeAllConnections();
    server.close();
  };
}
