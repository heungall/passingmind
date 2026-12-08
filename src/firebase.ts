import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

const configured = Object.values(config).every((v) => typeof v === 'string' && v !== '')
const app = configured ? initializeApp(config) : null

/** .env.local에 Firebase 설정이 없으면 null. 그때는 화면에 설정 안내를 보여준다. */
export const auth = app ? getAuth(app) : null
export const db = app ? getFirestore(app) : null
