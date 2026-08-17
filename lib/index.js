/**
 * dsh-pet-calico — node half.
 *
 * Host-side presence plugin only. The browser half (lib/client.js, exported
 * as `./client`) carries the whole pet feature: the floating calico cat, its
 * stats/decay store, interactions, themes and settings row.
 *
 * This module must stay a valid cordis plugin so the loader entry activates
 * (the client-modules node half only scans loader entries that own a live
 * fiber). It intentionally does nothing else.
 */
export default {
  inject: [],
  apply() {},
};
