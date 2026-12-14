import { apply as applySessionDelete } from './lib/host-api.js'

export function apply(ctx) {
  return applySessionDelete(ctx)
}
