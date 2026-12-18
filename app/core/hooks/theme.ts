import { getCurrentScope, onScopeDispose } from 'vue'
import { useSettingStore } from '../stores/setting.ts'

type Theme = 'light' | 'dark'

const DARK_QUERY = '(prefers-color-scheme: dark)'

// 获取系统主题
export function getSystemTheme(): Theme {
  if (import.meta.server || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

// 交换主题名称
export function swapTheme(theme: Theme): Theme {
  return theme === 'light' ? 'dark' : 'light'
}

// 监听系统主题变化，返回取消监听函数
export function listenToSystemThemeChange(call: (theme: Theme) => void): () => void {
  if (import.meta.server || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const mediaQuery = window.matchMedia(DARK_QUERY)
  const handler = (e: MediaQueryListEvent) => call(e.matches ? 'dark' : 'light')
  mediaQuery.addEventListener('change', handler)
  return () => mediaQuery.removeEventListener('change', handler)
}

export function setTheme(val: string) {
  if (!import.meta.client || typeof document === 'undefined') return
  const resolved = val === 'auto' ? getSystemTheme() : val === 'dark' ? 'dark' : 'light'
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.classList.toggle('light', resolved === 'light')
  root.dataset.theme = resolved
}

export default function useTheme() {
  const settingStore = useSettingStore()

  const stopListening = listenToSystemThemeChange(() => {
    if (settingStore.theme !== 'auto') return
    setTheme('auto')
  })
  if (getCurrentScope()) {
    onScopeDispose(stopListening)
  }

  function toggleTheme() {
    // auto模式下，默认是使用系统主题，切换时应该使用当前系统主题为基础进行切换
    settingStore.theme = swapTheme(settingStore.theme === 'auto' ? getSystemTheme() : (settingStore.theme as Theme))
    setTheme(settingStore.theme)
  }

  // 获取当前具体的主题名称
  function getTheme(): Theme {
    if (import.meta.client && typeof window !== 'undefined') {
      return settingStore.theme === 'auto' ? getSystemTheme() : (settingStore.theme === 'dark' ? 'dark' : 'light')
    }
    return 'light'
  }

  return {
    toggleTheme,
    setTheme,
    getTheme,
  }
}
