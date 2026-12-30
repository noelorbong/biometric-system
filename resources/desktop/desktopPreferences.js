import express from 'express'
import { app, Menu, MenuItem, Tray, nativeImage } from 'electron'
import state from '../state'
import { createDesktopBehavior } from './desktopBehavior'

const windows = process.platform === 'win32'
const behavior = createDesktopBehavior({
  app, store: state.store, windows,
  createTray(open, quit) {
    const icon = nativeImage.createFromPath(state.icon)
    if (icon.isEmpty()) throw new Error('Tray icon unavailable')
    const tray = new Tray(icon.resize({ width: 16, height: 16 }))
    tray.setToolTip('Biometric System')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Biometric System', click: open },
      { type: 'separator' },
      { label: 'Quit', click: quit },
    ]))
    tray.on('click', open)
    return tray
  },
})

if (windows) {
  app.once('browser-window-created', () => {
    const menu = Menu.getApplicationMenu() ?? Menu.buildFromTemplate([
      { role: 'fileMenu' }, { role: 'editMenu' }, { role: 'viewMenu' },
      { role: 'windowMenu' }, { role: 'help' },
    ])
    const windowIndex = menu.items.findIndex(item => item.role === 'windowmenu' || item.label.replace('&', '') === 'Window')
    menu.insert(windowIndex < 0 ? menu.items.length : windowIndex + 1, new MenuItem({
      label: 'Settings',
      submenu: [{
        label: 'Desktop settings...',
        click() {
          const main = state.windows.main
          if (!main || main.isDestroyed()) return
          behavior.open(main)
          main.webContents.send('native-event', { event: 'OpenDesktopSettings', payload: {} })
        },
      }],
    }))
    Menu.setApplicationMenu(menu)
  })
}

if (windows && app.isPackaged) {
  if (!app.requestSingleInstanceLock()) app.exit(0)
  else app.on('second-instance', () => behavior.open(state.windows.main))
}

export const hideOnClose = behavior.hideOnClose
const router = express.Router()
router.route('/').get(read).post((req, res) => {
  const { setting, enabled } = req.body
  try {
    behavior.set(setting, enabled)
    read(req, res)
  } catch {
    res.status(409).json({ message: 'Unable to change this desktop setting.' })
  }
})
function read(req, res) {
  res.json(behavior.status())
}
export default router
