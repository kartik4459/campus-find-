export function currentTheme() {
  return document.documentElement.classList.contains('light-theme') ? 'light' : 'dark'
}

export function toggleTheme() {
  const nextIsLight = document.documentElement.classList.toggle('light-theme')
  const mode = nextIsLight ? 'light' : 'dark'
  try {
    localStorage.setItem('theme', mode)
  } catch {
    /* ignore storage errors */
  }
  window.dispatchEvent(new Event('campus-theme'))
  return mode
}

