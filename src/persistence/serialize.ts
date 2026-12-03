// src/persistence/serialize.ts
// Canonical, JSON-safe project-state serialization.
//
// Two properties matter, and the app had neither:
//
// 1. **JSON-safe output.** The serializer used to emit live objects — notably
//    `intakeStatus` (whose `pages` is a real Map) and the `pageIntake` values
//    (whose `slots`/`facts` are Maps). JSON.stringify turns a Map into `{}`,
//    so the checksum was computed over a string that no other writer could
//    reproduce, and the stored record did not round-trip through JSON.
//
// 2. **Tolerant input.** The deserializer assumed the exact shape it wrote:
//    entry arrays for every map. A record written by anything else — a backup
//    restore, a hand-written fixture, another tool — produced `{}` where an
//    array was expected, `.map` was called on an object, and the load failed
//    with an opaque "snapshot is corrupt".
//
// The helpers here rebuild a map from any of the shapes it can arrive in:
// a real Map (structured-cloned by IndexedDB), an array of entries (the
// canonical form), or a plain object (what JSON leaves behind from a Map).

/** Rebuild a map from a Map, an array of entries, or a plain object. */
export function rebuildMap<K extends string, V>(value: unknown): Map<K, V> {
  if (value instanceof Map) {
    return new Map([...value.entries()] as [K, V][])
  }
  if (Array.isArray(value)) {
    const out = new Map<K, V>()
    for (const entry of value) {
      if (Array.isArray(entry) && entry.length >= 2) {
        out.set(String(entry[0]) as K, entry[1] as V)
      }
    }
    return out
  }
  if (value && typeof value === 'object') {
    return new Map(Object.entries(value as Record<string, V>)) as Map<K, V>
  }
  return new Map()
}

/** A map's entries in the canonical JSON-safe form. */
export function mapEntries<T>(map: Map<string, T>): [string, T][] {
  return [...map.entries()]
}
