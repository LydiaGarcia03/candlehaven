/**
 * The Firebase project of the shared campaigns. Not a secret: it only says where the project is, and firestore.rules
 * decide who reads and writes. A service account key, on the other hand, never goes in the repository.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCeY-FkcG-n46B0v_d2j53yCut8Ti8Qx-4',
  authDomain: 'candlehaven-2d426.firebaseapp.com',
  projectId: 'candlehaven-2d426',
  appId: '1:913486643535:web:1324a4f8fbc8b8e126053a',
}

/** Version of the shared records. Raise it when an older app could no longer read or write them safely. */
export const SHARE_SCHEMA = 1
