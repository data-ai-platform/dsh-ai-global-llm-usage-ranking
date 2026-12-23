import { createServer, type Server } from "node:http";
import { createDomeryOAuth } from "./oauth.ts";
import { settings } from "./config.ts";

// A short-lived loopback listener keeps the registered callback path while avoiding
// clashes with other Domery plugins on the main DSH web server.
export function account(config = settings) {
  let listener: Server | undefined, timer: NodeJS.Timeout | undefined;
  let opening: Promise<void> | undefined;
  const origin = () => {
    const address = listener?.address();
    if (address && typeof address !== "string")
      return "http://127.0.0.1:" + address.port;
  };
  const auth = createDomeryOAuth(config, { getOrigin: origin });
  function close() {
    clearTimeout(timer);
    listener?.close();
    listener = undefined;
  }
  async function ensure() {
    if (opening) return opening;
    if (listener?.listening) return;
    opening = new Promise<void>((resolve, reject) => {
      const server = createServer(async (req, res) => {
        if (
          req.headers.host !== origin()?.slice(7) ||
          req.url?.split("?")[0] !== auth.callbackPath
        ) {
          res.writeHead(404);
          res.end();
          return;
        }
        try {
          await auth.handleCallback(req, res);
          if ((await auth.status()).status === "signed_in") close();
        } catch {
          res.end();
        }
      });
      listener = server;
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    try {
      await opening;
    } finally {
      opening = undefined;
    }
  }
  return {
    async login(locale: string) {
      await ensure();
      clearTimeout(timer);
      timer = setTimeout(close, 610000);
      timer.unref();
      return { authorizeUrl: auth.startLogin(locale).authorizeUrl };
    },
    async status() {
      const s = await auth.status();
      return { signedIn: s.signedIn, status: s.status };
    },
    dispose() {
      close();
      auth.dispose();
    },
  };
}
