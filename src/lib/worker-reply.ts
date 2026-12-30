// What the Worker answers, read the same way everywhere. Cloudflare lets it answer 100,000 requests a day;
// past that, Cloudflare itself replies with a page of its own and a 429, which is no JSON.

const OVER_LIMIT = 429;

/** Stard's requests for the day are used up. They start again at midnight UTC. */
export class OverLimit extends Error {
  readonly title = "Stard is over today's limit";
  readonly back = `Works again at ${new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;

  constructor() {
    super();
    this.message = `${this.title}. ${this.back}.`;
  }
}

export function throwOverLimit(reply: Response): void {
  if (reply.status === OVER_LIMIT) throw new OverLimit();
}

/** The JSON of `reply`. Throws what to tell the visitor: the Worker's own words, or `otherwise`. */
export async function answerOf<T>(reply: Response, otherwise: string): Promise<T> {
  throwOverLimit(reply);
  const body = (await reply.json().catch(() => ({}))) as T & { error?: string };
  if (!reply.ok) throw new Error(body.error ?? otherwise);
  return body;
}
