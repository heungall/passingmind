/** 뺀 단어 목록. 누르면 다시 보여요. 뺀 단어가 없으면 아무것도 그리지 않는다. */
export default function HiddenList({ words, onShow }: { words: string[]; onShow: (word: string) => void }) {
  if (words.length === 0) return null
  return (
    <section className="hidden-words" aria-label="뺀 단어">
      <p className="summary">뺀 단어예요. 누르면 다시 보여요.</p>
      <div className="chips">
        {words.map((word) => (
          <button key={word} type="button" className="chip" title={`${word} 다시 보기`} onClick={() => onShow(word)}>
            {word}
          </button>
        ))}
      </div>
    </section>
  )
}
