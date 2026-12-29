// @vitest-environment node
import 'fake-indexeddb/auto'
import { Server, ServerCredentials, status, type ServerDuplexStream } from '@grpc/grpc-js'
import { deleteApp, initializeApp, onLog } from 'firebase/app'
import { connectFirestoreEmulator, doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchQuota } from './connection.ts'

/** The real Firestore library against a server that refuses everything: it guards what the app reads from its log. */
const closing: (() => unknown)[] = []
afterEach(async () => {
  onLog(null)
  for (const close of closing.splice(0)) await close()
  vi.restoreAllMocks()
})

async function refusing(code: status) {
  const server = new Server()
  const raw = { requestStream: true, responseStream: true, requestSerialize: (b: Buffer) => b, requestDeserialize: (b: Buffer) => b, responseSerialize: (b: Buffer) => b, responseDeserialize: (b: Buffer) => b }
  const refuse = (call: ServerDuplexStream<Buffer, Buffer>) => call.emit('error', { code, details: 'Refused.' })
  let asked = 0
  const handler = (call: ServerDuplexStream<Buffer, Buffer>) => {
    asked++
    refuse(call)
  }
  server.addService({ Write: { path: '/google.firestore.v1.Firestore/Write', ...raw }, Listen: { path: '/google.firestore.v1.Firestore/Listen', ...raw } }, { Write: handler, Listen: handler })
  const port = await new Promise<number>((resolve, reject) => server.bindAsync('127.0.0.1:0', ServerCredentials.createInsecure(), (e, p) => (e ? reject(e) : resolve(p))))
  const app = initializeApp({ projectId: 'demo-quota' }, `quota-${port}`)
  const fs = getFirestore(app)
  connectFirestoreEmulator(fs, '127.0.0.1', port)
  closing.push(() => deleteApp(app), () => server.forceShutdown())
  for (const level of ['error', 'warn'] as const) vi.spyOn(console, level).mockImplementation(() => undefined)
  return { fs, asked: () => asked }
}

describe('the end of the daily quota', () => {
  it('is noticed when writing, though the write itself says nothing', async () => {
    const { fs } = await refusing(status.RESOURCE_EXHAUSTED)
    const seen = vi.fn()
    const answer = vi.fn()
    watchQuota(seen)
    setDoc(doc(fs, 'a/b'), { x: 1 }).then(answer, answer)
    await vi.waitFor(() => expect(seen).toHaveBeenCalled(), 5000)
    expect(answer).not.toHaveBeenCalled()
  })

  it('is noticed when reading', async () => {
    const { fs } = await refusing(status.RESOURCE_EXHAUSTED)
    const seen = vi.fn()
    watchQuota(seen)
    closing.unshift(onSnapshot(doc(fs, 'a/b'), () => undefined, () => undefined))
    await vi.waitFor(() => expect(seen).toHaveBeenCalled(), 5000)
  })

  it('is not confused with a server out of reach', async () => {
    const { fs, asked } = await refusing(status.UNAVAILABLE)
    const seen = vi.fn()
    watchQuota(seen)
    setDoc(doc(fs, 'a/b'), { x: 1 }).catch(() => undefined)
    await vi.waitFor(() => expect(asked()).toBeGreaterThan(1), 8000)
    expect(seen).not.toHaveBeenCalled()
  }, 10_000)
})
