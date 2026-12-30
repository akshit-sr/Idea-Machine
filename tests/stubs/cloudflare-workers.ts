/** Stands in for Cloudflare's own module, which only exists inside Workers. */
export class DurableObject<E = unknown> {
  constructor(
    protected ctx: DurableObjectState,
    protected env: E,
  ) {}
}
