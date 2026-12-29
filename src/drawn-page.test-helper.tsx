import { createMemoryHistory } from "@tanstack/react-router";
import { RouterServer, createRequestHandler, renderRouterToString } from "@tanstack/react-router/ssr/server";
import { getRouter } from "./router";

/** The HTML of the app's page at `address`, drawn with its real routes and layout, as the build draws it. */
export async function drawnPage(address: string): Promise<string> {
  const handler = createRequestHandler({
    request: new Request(`http://localhost${address}`),
    createRouter: () => {
      const router = getRouter();
      router.update({ history: createMemoryHistory({ initialEntries: [address] }) });
      // What src/start.ts tells the build: only a route that asks for it is drawn ahead of time.
      Object.assign(router.options, { defaultSsr: false });
      return router;
    },
  });
  const reply = await handler(({ router, responseHeaders }) => renderRouterToString({ router, responseHeaders, children: <RouterServer router={router} /> }));
  return reply.text();
}
