const KEY = 'pageColor'

export const rememberedPageColor = () => localStorage.getItem(KEY)

export function applyPageColor(color) {
  document.documentElement.style.backgroundColor = color ?? ''
}

export function rememberPageColor(color) {
  if (color) localStorage.setItem(KEY, color)
  else localStorage.removeItem(KEY)
  applyPageColor(color)
}
