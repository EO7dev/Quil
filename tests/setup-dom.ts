// jsdom environment shims.
//
// jsdom does not implement ResizeObserver, which react-resizable-panels
// constructs unconditionally when a Group mounts ("n is not a constructor").
// Real browsers have it; this stub keeps component tests renderable.
// The stub never fires — panels stay at their default sizes under test.

if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub
}

// jsdom has no matchMedia; some libraries probe it for reduced-motion.
if (typeof globalThis.matchMedia === 'undefined') {
  ;(globalThis as unknown as { matchMedia: unknown }).matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}
