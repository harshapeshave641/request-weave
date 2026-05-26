export interface WeaverRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

export type WeaverPlugin = (request: WeaverRequest) => WeaverRequest | Promise<WeaverRequest>;

export interface WeaverInstance {
  /** Register a global plugin — runs on every request */
  use(fn: WeaverPlugin): this;

  /** Register a per-route plugin — runs only when URL contains route */
  use(route: string, fn: WeaverPlugin): this;

  /** Activate interceptors — called automatically on import */
  activate(): void;
}

declare const weaver: WeaverInstance;
export default weaver;
export = weaver;
