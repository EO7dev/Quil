import { indexedDB as fakeIndexedDB, IDBDatabase, IDBObjectStore, IDBIndex, IDBKeyRange, IDBCursor, IDBTransaction } from 'fake-indexeddb'

// jsdom has no IndexedDB; install the fake implementation globally BEFORE any
// test module imports Dexie (which checks for indexedDB at import time).
;(globalThis as unknown as { indexedDB: unknown }).indexedDB = fakeIndexedDB
;(globalThis as unknown as { IDBDatabase: unknown }).IDBDatabase = IDBDatabase
;(globalThis as unknown as { IDBObjectStore: unknown }).IDBObjectStore = IDBObjectStore
;(globalThis as unknown as { IDBIndex: unknown }).IDBIndex = IDBIndex
;(globalThis as unknown as { IDBKeyRange: unknown }).IDBKeyRange = IDBKeyRange
;(globalThis as unknown as { IDBCursor: unknown }).IDBCursor = IDBCursor
;(globalThis as unknown as { IDBTransaction: unknown }).IDBTransaction = IDBTransaction

// Authentication is mandatory (no guest workspace). Every test runs against
// the deterministic, explicitly-labelled fake gateway and is signed in by
// default — the same configuration local development gets from
// VITE_TEST_FAKE_AUTH=true. Tests that exercise unauthenticated behaviour
// install their own gateway (see tests/engine/session.test.ts).
// NOTE: dynamic import on purpose — static imports hoist above the fake
// IndexedDB installation and Dexie would see a missing API at import time.
const { FakeAuthGateway } = await import('../src/persistence/auth-gateway')
const { installAuthGateway, signIn } = await import('../src/engine/session')

installAuthGateway(new FakeAuthGateway())
await signIn('test@quil.dev', 'hunter22')
