export type ThemeMode = 'dark' | 'light'

export function currentTheme(): ThemeMode {
  return document.documentElement.classList.contains('light-theme') ? 'light' : 'dark'
}

export function toggleTheme(): ThemeMode {
  const nextIsLight = document.documentElement.classList.toggle('light-theme')
  const mode: ThemeMode = nextIsLight ? 'light' : 'dark'
  try {
    localStorage.setItem('theme', mode)
  } catch {
    /* ignore storage errors */
  }
  window.dispatchEvent(new Event('campus-theme'))
  return mode
}

