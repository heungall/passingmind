"""Firebase 로그인 토큰(ID token)을 확인한다. 비밀 키는 필요 없고 프로젝트 ID만 있으면 된다."""
import jwt
from jwt import PyJWKClient

JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"

# 구글 공개 키를 받아서 기억해 둔다.
_jwks = PyJWKClient(JWKS_URL, cache_keys=True, lifespan=3600)


def verify_firebase_token(token: str, project_id: str) -> str:
    """토큰이 올바르면 계정 uid를 돌려준다. 아니면 jwt.PyJWTError를 낸다."""
    key = _jwks.get_signing_key_from_jwt(token).key
    claims = jwt.decode(
        token,
        key,
        algorithms=["RS256"],
        audience=project_id,
        issuer=f"https://securetoken.google.com/{project_id}",
    )
    uid = claims.get("sub")
    if not uid:
        raise jwt.InvalidTokenError("sub 없음")
    return uid
