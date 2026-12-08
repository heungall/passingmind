import { useEffect, useState } from 'react'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, type User } from 'firebase/auth'
import App from './App'
import { auth } from './firebase'

/** 로그인했는지에 따라 로그인 화면이나 앱을 보여준다. 로그인은 이 브라우저에 계속 유지된다. */
export default function Root() {
  // undefined: 아직 확인 중, null: 로그인 안 함
  const [user, setUser] = useState<User | null | undefined>(undefined)

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, setUser)
  }, [])

  if (!auth) {
    return (
      <main className="app">
        <p className="empty">
          아직 Firebase 설정이 없어요. .env.example을 .env.local로 복사하고 값을 채운 뒤 개발 서버를 다시 켜 주세요.
        </p>
      </main>
    )
  }
  if (user === undefined) return null
  if (user === null) return <LoginScreen />

  const name = user.displayName?.trim() || user.email?.split('@')[0] || '친구'
  return <App key={user.uid} userId={user.uid} userName={name} onSignOut={() => auth!.signOut()} />
}

function LoginScreen() {
  const [notice, setNotice] = useState('')

  async function signIn() {
    setNotice('')
    const provider = new GoogleAuthProvider()
    try {
      await signInWithPopup(auth!, provider)
    } catch (e) {
      const code = (e as { code?: string }).code
      // 팝업이 막히는 브라우저에서는 페이지를 옮겨서 로그인한다.
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth!, provider)
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setNotice('로그인하지 못했어요. 잠시 뒤에 다시 해 주세요.')
      }
    }
  }

  return (
    <main className="app login">
      <header className="app-header">
        <h1>Passing mind</h1>
      </header>
      <p className="login-lead">스쳐 가는 생각을 남겨 두는 곳이에요. 폰과 컴퓨터에서 같은 생각을 볼 수 있어요.</p>
      <button type="button" className="submit" onClick={signIn}>
        구글로 로그인할래요
      </button>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </main>
  )
}
