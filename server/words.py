"""생각 글에서 의미 있는 단어(명사 위주)를 뽑는다."""
from kiwipiepy import Kiwi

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


def extract_words(kiwi: Kiwi, text: str) -> list[str]:
    """글 하나에서 단어를 뽑는다. 한 글 안에서 여러 번 나와도 한 번만 센다(나온 순서)."""
    seen: dict[str, None] = {}
    for token in kiwi.tokenize(text):
        if token.tag not in KEEP_TAGS:
            continue
        word = token.form.lower() if token.tag == "SL" else token.form
        if word in STOPWORDS or (token.tag == "SL" and len(word) < 2):
            continue
        seen.setdefault(word, None)
    return list(seen)
