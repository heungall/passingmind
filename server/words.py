"""생각 글에서 의미 있는 단어(명사 위주)를 뽑는다."""
from kiwipiepy import Kiwi

# 단어 뽑기 규칙 번호. 앱의 WORDS_VERSION(src/wordFill.ts)과 맞춘다. /health에 보여서 서버가 새 규칙으로 도는지 확인한다.
RULES_VERSION = "3"

# 명사(NNG 일반, NNP 고유)와 외국어(SL)만 쓴다. 것·수·때 같은 의존명사(NNB)는 저절로 빠진다.
KEEP_TAGS = {"NNG", "NNP", "SL"}

# 거의 모든 생각에 나와서 관심사가 되지 못하는 단어.
STOPWORDS = {
    "오늘", "내일", "어제", "지금", "요즘", "하루", "아침", "저녁", "처음", "이번", "다음", "정도",
    "그냥", "정말", "진짜", "계속", "자꾸", "생각", "느낌", "때문", "하나", "사람", "일", "말",
    "잔", "개", "명", "번", "나", "너", "우리", "저", "이", "그", "저것", "이것", "그것",
}

# 가끔 모델이 못 읽는 낱말은 여기 적어 둔다. 예: kiwi.add_user_word("낱말", "NNG")
USER_WORDS: list[str] = []


def load_kiwi() -> Kiwi:
    # 쓰지 않는 사전을 끄면 메모리가 약 540MB에서 294MB로 줄어든다. (무료 서버는 512MB)
    kiwi = Kiwi(num_workers=1, load_multi_dict=False, load_typo_dict=False)
    for word in USER_WORDS:
        kiwi.add_user_word(word, "NNG")
    return kiwi


# 사람을 부르는 말(직함, 관계). 관심사가 아니라 사람이라 뺀다.
TITLES = {
    "팀장", "부장", "과장", "차장", "대리", "사원", "주임", "실장", "본부장", "팀원", "사장", "대표", "이사",
    "상무", "전무", "회장", "원장", "교수", "박사", "선생", "쌤", "선배", "후배", "동료", "상사", "고객",
}

# 한국 사람 성. 성으로 시작하는 세 글자 고유명사는 사람 이름으로 본다.
SURNAMES = set("김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민나진지엄채원천방공현함변염추도소석선설마길연위표명기반왕금옥육인맹모탁국어은편용예경봉사부가복태목형피두감호음빈동온")

# 이런 글자로 끝나는 세 글자 고유명사는 장소로 보고 남긴다. (예: 강남역, 제주도)
PLACE_ENDINGS = set("시도구동역군읍면산강섬리로길교궁원")

# 이름 바로 뒤에 붙어 사람을 가리키는 조사: 야/아(부르는 말), 한테, 에게, 께
PERSON_JOSA = {"야", "아", "한테", "에게", "께"}


def is_hangul(word: str) -> bool:
    return all("가" <= c <= "힣" for c in word)


def is_noun(token) -> bool:
    return token.tag in ("NNG", "NNP")


def person_indexes(tokens: list) -> set[int]:
    """글 속에서 사람을 가리키는 명사 토큰의 번호. Kiwi가 이름을 "윤"+"주"처럼 쪼개도 잡는다."""
    drop: set[int] = set()
    n = len(tokens)

    def run_before(i: int) -> list[int]:
        """i번 토큰 앞에 붙어 있는(띄어쓰기 없는) 명사들. 예: 윤주님 → 윤, 주"""
        run = [i]
        while run[0] > 0 and is_noun(tokens[run[0] - 1]) and tokens[run[0] - 1].end == tokens[run[0]].start:
            run.insert(0, run[0] - 1)
        return run

    for i, t in enumerate(tokens):
        nxt = tokens[i + 1] if i + 1 < n else None
        # 1. 님·씨가 붙은 말은 사람이다: 윤주님, 팀장님, 윤주 씨
        if nxt is not None and ((nxt.tag == "XSN" and nxt.form == "님") or (nxt.tag == "NNB" and nxt.form == "씨")):
            if is_noun(t):
                drop.update(run_before(i))
        # 2. 이름 뒤에 사람 조사가 붙었다: 윤주야, 민수한테
        if t.tag == "NNP" and is_hangul(t.form) and nxt is not None and nxt.form in PERSON_JOSA and nxt.tag.startswith("J"):
            drop.update(run_before(i))
        # 2-2. 이름 뒤에 직함이나 '네'가 붙었다: 윤주 팀장, 윤주네
        if t.tag == "NNP" and is_hangul(t.form) and nxt is not None and (
            (is_noun(nxt) and nxt.form in TITLES) or (nxt.tag == "XSN" and nxt.form == "네")
        ):
            drop.update(run_before(i))
        # 3. 성으로 시작하는 세 글자 고유명사: 김민수
        if t.tag == "NNP" and len(t.form) == 3 and is_hangul(t.form) and t.form[0] in SURNAMES and t.form[-1] not in PLACE_ENDINGS:
            drop.add(i)
        # 4. 한 글자 고유명사는 이름이 쪼개진 조각이다: 윤, 김
        if t.tag == "NNP" and len(t.form) == 1 and is_hangul(t.form):
            drop.update(run_before(i))
        # 5. 한 글자 명사가 띄어쓰기 없이 둘 이상 이어지면 쪼개진 이름이다: 윤+주
        if is_noun(t) and len(t.form) == 1 and is_hangul(t.form) and nxt is not None:
            if is_noun(nxt) and len(nxt.form) == 1 and is_hangul(nxt.form) and t.end == nxt.start:
                drop.update((i, i + 1))
    return drop


def extract_words(kiwi: Kiwi, text: str) -> list[str]:
    """글 하나에서 단어를 뽑는다. 한 글 안에서 여러 번 나와도 한 번만 센다(나온 순서). 사람 이름과 직함은 뺀다."""
    tokens = kiwi.tokenize(text)
    people = person_indexes(tokens)
    seen: dict[str, None] = {}
    for i, token in enumerate(tokens):
        if token.tag not in KEEP_TAGS or i in people:
            continue
        word = token.form.lower() if token.tag == "SL" else token.form
        if word in STOPWORDS or word in TITLES or (token.tag == "SL" and len(word) < 2):
            continue
        seen.setdefault(word, None)
    return list(seen)
