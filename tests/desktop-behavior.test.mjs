import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createDesktopBehavior } from '../resources/desktop/desktopBehavior.js'

function fixture(packaged = true, store = new Map()) {
  const app = new EventEmitter()
  app.isPackaged = packaged
  app.quit = () => app.emit('before-quit')
  let login = { openAtLogin: false }
  app.getLoginItemSettings = () => login
  app.setLoginItemSettings = value => { login = value }
  const tray = {}
  const behavior = createDesktopBehavior({
    app, store, windows: true,
    createTray(open, quit) {
      return Object.assign(tray, { open, quit, destroy: () => { tray.destroyed = true } })
    },
  })
  const win = { hide() { this.hidden = true }, show() { this.hidden = false }, focus() { this.focused = true },
    isDestroyed: () => false, isMinimized: () => false }
  const close = (id = 'main') => behavior.hideOnClose(id, win, { preventDefault() {} })
  return { behavior, tray, win, close }
}

test('startup is opt-in, independent, and unavailable in development', () => {
  const { behavior, close } = fixture()
  assert.equal(behavior.status().startup, false)
  assert.equal(behavior.status().background, false)
  behavior.set('startup', true)
  assert.equal(behavior.status().startup, true)
  assert.equal(close(), false)
  behavior.set('startup', false)
  assert.equal(behavior.status().startup, false)
  assert.throws(() => fixture(false).behavior.set('startup', true))
})

test('only the main window hides, tray restores it, and Quit bypasses hiding', () => {
  const store = new Map()
  fixture(true, store).behavior.set('background', true)
  const { behavior, close, win, tray } = fixture(true, store)
  assert.equal(close('print'), false)
  assert.equal(close(), true)
  assert.equal(win.hidden, true)
  tray.open()
  assert.equal(win.hidden, false)
  assert.equal(win.focused, true)
  assert.equal(tray.destroyed, true)
  behavior.set('background', false)
  assert.equal(close(), false)
  behavior.set('background', true)
  assert.equal(close(), true)
  tray.quit()
  assert.equal(close(), false)
})
