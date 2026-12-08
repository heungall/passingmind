# 배포 안내

웹앱은 **Vercel**, 단어 뽑기 서버는 **Render**, 로그인과 생각 저장은 **Firebase**에서 돌아간다.

## 1. 단어 뽑기 서버 (Render) — 올려 둠

- 주소: https://passingmind.onrender.com (`/health`로 확인)
- 설정은 [server/render.yaml](server/render.yaml). 무료 서버는 15분 동안 요청이 없으면 잠들고, 깨는 데 30초~1분 걸린다.

## 2. 웹앱 (Vercel)

1. https://vercel.com 에 GitHub 계정으로 가입한다.
2. **Add New → Project**에서 `heungall/passingmind` 저장소를 고른다.
3. Framework Preset이 **Vite**로 잡히는지 확인한다. 나머지(Build `npm run build`, Output `dist`)는 기본값 그대로 둔다. 루트 폴더는 저장소 맨 위(`./`)다.
4. **Environment Variables**에 아래 5개를 넣는다. (값은 `.env.local`에 있는 것과 같다)

   | 이름 | 값 |
   |---|---|
   | `VITE_FIREBASE_API_KEY` | `.env.local` 참고 |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `passingmind-62c5f.firebaseapp.com` |
   | `VITE_FIREBASE_PROJECT_ID` | `passingmind-62c5f` |
   | `VITE_FIREBASE_APP_ID` | `.env.local` 참고 |
   | `VITE_WORDS_API_URL` | `https://passingmind.onrender.com` |

5. **Deploy**를 누른다. 끝나면 `https://xxxx.vercel.app` 주소가 나온다.

## 3. 배포한 뒤 꼭 할 일 (안 하면 그 주소에서 로그인·단어 뽑기가 안 된다)

1. **Firebase 승인된 도메인:** Firebase 콘솔 → Authentication → 설정 → 승인된 도메인 → **도메인 추가**에 Vercel 주소(`xxxx.vercel.app`, https:// 없이)를 넣는다.
2. **Render 허용 주소:** Render 대시보드 → passingmind 서비스 → Environment → `ALLOWED_ORIGINS` 값 끝에 쉼표로 Vercel 주소(`https://xxxx.vercel.app`)를 이어 붙이고 저장한다. 예: `http://localhost:5173,https://xxxx.vercel.app` (서버가 다시 시작된다)

3. **Firestore 보안 규칙:** 단어 빼기를 쓰려면 Firebase 콘솔 → Firestore Database → 규칙에 [firestore.rules](firestore.rules) 내용을 붙여 넣고 **게시**한다. (`users/{uid}/settings/hiddenWords` 문서를 본인만 읽고 쓰게 하는 규칙이 더해졌다. 게시하지 않으면 뺀 단어는 이 기기에만 저장되고 계정에는 올라가지 않는다.)

## 알아 둘 점

- Vercel은 푸시할 때마다 **미리보기 주소**(`passingmind-git-xxx.vercel.app`)도 만든다. 이 주소들은 위 1, 2번에 넣지 않았으므로 로그인과 단어 뽑기가 안 된다. 실제로 쓰는 건 대표 주소(Production)로 한다.
- 팝업이 막히는 브라우저에서는 페이지를 옮겨서 로그인하는 방식으로 넘어가는데, 앱 주소와 Firebase 로그인 주소가 달라서 일부 브라우저(특히 아이폰 사파리)에서 실패할 수 있다. 막히면 팝업을 허용해서 쓰거나 알려 주면 고친다.
- `.env.local`은 git에 올라가지 않는다. 값을 바꾸면 Vercel 환경변수도 같이 바꾸고 다시 배포해야 한다.
