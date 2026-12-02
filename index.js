const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const config = require('./config')
const { handleCommand } = require('./lib/handler')

async function start() {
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
        console.log(`\n\n🔥 SACRIFICE-MD PAIRING CODE: ${code} 🔥\nWhatsApp > Linked Devices > Link with phone number\nPowered by COOLGUY TECH ⚡\n`)
      } catch (e) { console.log("Pairing failed... retrying"); setTimeout(start, 5000) }
    }, 2000)
  }

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    try { await handleCommand(sock, m, config) } catch (e) { console.log("ERR:", e.message) }
  })

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') console.log("✅ SACRIFICE-MD ONLINE! Powered by COOLGUY TECH ⚡")
    if (connection === 'close' && lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) start()
  })
}
start()
