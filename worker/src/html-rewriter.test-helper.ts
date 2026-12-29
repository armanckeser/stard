import { Window } from "happy-dom";

// The Workers runtime's HTMLRewriter, which Node lacks: the parts share.ts uses, over a parsed page.
// As there, a handler sees only what the page came with, never what another handler put in.

type Rewritten = { remove(): void; setInnerContent(content: string, options?: { html: boolean }): void; append(content: string, options?: { html: boolean }): void };
type Handler = { element(element: Rewritten): void };

export class DomRewriter {
  private readonly handlers: [string, Handler][] = [];

  on(selector: string, handler: Handler): this {
    this.handlers.push([selector, handler]);
    return this;
  }

  transform(response: Response): Response {
    const body = new ReadableStream<Uint8Array>({
      start: async (stream) => {
        stream.enqueue(new TextEncoder().encode(this.rewrite(await response.text())));
        stream.close();
      },
    });
    return new Response(body, { status: response.status, headers: response.headers });
  }

  private rewrite(html: string): string {
    // Parsed apart from the window, so nothing the page links to is loaded.
    const document = new (new Window().DOMParser)().parseFromString(html, "text/html");
    const appended: string[] = [];
    const found = this.handlers.flatMap(([selector, handler]) => [...document.querySelectorAll(selector)].map((element) => ({ element, handler })));
    for (const { element, handler } of found) {
      handler.element({
        remove: () => element.remove(),
        setInnerContent: (content, options) => void (options?.html ? (element.innerHTML = content) : (element.textContent = content)),
        // Put in as text once the page is written out: happy-dom loads a <link rel="preload"> it is handed.
        append: (content, options) => void element.append(document.createComment(`appended ${appended.push(options?.html ? content : content.replace(/</g, "&lt;")) - 1}`)),
      });
    }
    return `<!doctype html>${document.documentElement.outerHTML}`.replace(/<!--appended (\d+)-->/g, (_, i: string) => appended[Number(i)]);
  }
}
