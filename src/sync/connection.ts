/** Opens Firebase once, with an anonymous login kept on this device. */
import { initializeApp, onLog } from 'firebase/app'
import { connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, signInAnonymously } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { FIREBASE_CONFIG } from '../config/firebase.ts'
import { db } from '../db/database.ts'
import type { Connection } from './remote.ts'

/**
 * The day's free quota is over. Firestore does not hand this to the app: it only logs it, and goes on trying at
 * longer intervals.
 */
export function watchQuota(onExhausted: () => void): void {
  onLog(({ message }) => {
    if (/resource-exhausted/i.test(message)) onExhausted()
  }, { level: 'error' })
}

let opened: Promise<Connection> | undefined

async function open(): Promise<Connection> {
  // `vite --mode emulator`: everything stays on this computer (firebase.json).
  const local = import.meta.env.MODE === 'emulator'
  const app = initializeApp(local ? { ...FIREBASE_CONFIG, projectId: 'demo-candlehaven' } : FIREBASE_CONFIG)
  const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence })
  const fs = getFirestore(app)
  if (local) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(fs, '127.0.0.1', 8080)
  }
  await auth.authStateReady()
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user
  return { fs, uid: user.uid, db }
}

export function connect(): Promise<Connection> {
  opened ??= open().catch((error: unknown) => {
    // No internet on the first login: the next try starts over.
    opened = undefined
    throw error
  })
  return opened
}
