export function createDesktopBehavior({ app, store, windows, createTray }) {
  const startupAvailable = windows && app.isPackaged
  const key = 'runInBackground'
  let quitting = false
  let tray
  app.on('before-quit', () => { quitting = true })

  function open(win) {
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
    tray?.destroy()
    tray = null
  }

  return {
    open,
    status() {
      return {
        startupAvailable,
        startup: startupAvailable && app.getLoginItemSettings().openAtLogin,
        background: windows && store.get(key, false) === true,
        backgroundAvailable: windows,
      }
    },
    set(setting, enabled) {
      if (typeof enabled !== 'boolean') throw new Error('Expected a boolean')
      if (setting === 'startup' && startupAvailable) {
        app.setLoginItemSettings({ openAtLogin: enabled })
        if (app.getLoginItemSettings().openAtLogin !== enabled) throw new Error('Startup setting was not applied')
      } else if (setting === 'background' && windows) {
        store.set(key, enabled)
      } else {
        throw new Error('Setting unavailable')
      }
    },
    hideOnClose(id, win, event) {
      if (!windows || quitting || id !== 'main') return false
      try {
        if (store.get(key, false) !== true) return false
        // Never hide the only window without a working way back in.
        tray ??= createTray(() => open(win), () => app.quit())
      } catch (error) {
        console.error(error)
        return false
      }
      event.preventDefault()
      win.hide()
      return true
    },
  }
}
