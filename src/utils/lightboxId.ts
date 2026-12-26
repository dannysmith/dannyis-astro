const counts = new WeakMap<Request, number>()

/**
 * An id for the next BasicImage's lightbox on this page: `lightbox-1`,
 * `lightbox-2`… Astro has one `Astro.request` per page, so counting against it
 * gives ids that are unique on the page and the same in every build.
 */
export function nextLightboxId(request: Request): string {
  const count = (counts.get(request) ?? 0) + 1
  counts.set(request, count)
  return `lightbox-${count}`
}
