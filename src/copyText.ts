/**
 * 글을 클립보드에 복사한다. 복사했으면 true.
 * navigator.clipboard는 https나 localhost에서만 있어서, 폰에서 http로 열 때는 예전 방식으로 복사한다.
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      // 창에 초점이 없을 때 등 답이 오지 않는 경우가 있어서, 1.5초가 지나면 예전 방식으로 넘어간다.
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500))
      await Promise.race([navigator.clipboard.writeText(text), timeout])
      return true
    } catch {
      // 권한이 막혔거나 답이 없으면 아래 예전 방식으로 한 번 더 해 본다.
    }
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}
