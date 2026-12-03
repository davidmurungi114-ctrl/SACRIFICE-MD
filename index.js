const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const config = require('./config')
const { handleCommand } = require('./lib/handler')

let restarting = false

async function start() {
  if (restarting) return
  const { state, saveCreds } = await useMultiFileAuthState('./session')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: false,
    browser: ["SACRIFICE-MD", "Chrome", "1.0"],
    syncFullHistory: false,
    markOnlineOnConnect: true,
    generateHighQualityLinkPreview: true,
    getMessage: async () => undefined
  })
  sock.ev.on('creds.update', saveCreds)

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(config.ownerNumber)
        console.log(`\n\n🔥 SACRIFICE-MD PAIRING CODE: ${code} 🔥\nWhatsApp > Linked Devices > Link with phone number\nNumber: ${config.ownerNumber}\nPowered by COOLGUY TECH ⚡\n`)
      } catch (e) {
        console.log("Pairing failed... retrying in 5s")
        setTimeout(() => { restarting = false; start() }, 5000)
      }
    }, 2000)
  }

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue
      try { await handleCommand(sock, m, config) } catch (e) { console.log("ERR:", e.message) }
    }
  })

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      restarting = false
      console.log("✅ SACRIFICE-MD ONLINE! Powered by COOLGUY TECH ⚡")
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      if (code !== DisconnectReason.loggedOut) {
        console.log("Reconnecting...")
        restarting = false
        setTimeout(start, 3000)
      } else {
        console.log("Logged out! Delete ./session and restart")
      }
    }
  })
}
start()
