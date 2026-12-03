const axios = require('axios')
const yts = require('yt-search')
const fs = require('fs')
const { exec } = require('child_process')
const { downloadContentFromMessage } = require('@whiskeysockets/baileys')
const C = require('./commands')

async function realAI(q) {
  try { const { data } = await axios.get(`https://api.primexop.com/api/ai?text=${encodeURIComponent(q)}`, { timeout: 15000 }); return data.result || data.answer || data.response || "Try again bro" }
  catch { return "AI busy, try again in 5s" }
}
async function downloadMedia(m) {
  let msg = m.message
  let quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage
  if (quoted) msg = quoted
  const type = msg.videoMessage ? 'video' : msg.imageMessage ? 'image' : null
  if (!type) return null
  const stream = await downloadContentFromMessage(msg[type + 'Message'], type)
  let buf = Buffer.from([])
  for await (const c of stream) buf = Buffer.concat([buf, c])
  return { buffer: buf, type }
}
let balances = {}
const getBal = (id) => balances[id] ??= 1000

async function handleCommand(sock, m, config) {
  const from = m.key.remoteJid
  const isGroup = from.endsWith('@g.us')
  const body = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || ""
  if (!body.startsWith(config.prefix)) return
  const parts = body.slice(1).trim().split(" ")
  const cmd = parts[0].toLowerCase()
  const text = parts.slice(1).join(" ")
  const pushName = m.pushName || "User"
  const sender = m.key.participant || m.key.remoteJid
  const F = `\n\n${config.footer}`

  if (['menu','help','list','sacrifice'].includes(cmd)) return require('../commands/menu')(sock, from, pushName)
  if (cmd === 'menu2') return require('../commands/menu2')(sock, from, pushName)
  if (cmd === 'ping') return sock.sendMessage(from, { text: `⚡ SACRIFICE-MD Pong!${F}` })
  if (cmd === 'owner') return sock.sendMessage(from, { text: `👑 Owner: COOLGUY\nNumber: ${config.ownerNumber}${F}` })

  if (['addmetaai','add-meta-ai','addmeta','addai','addmetai','add-metaai'].includes(cmd)) {
    if (!isGroup) return sock.sendMessage(from, { text: `❌ Only in GROUP bro!${F}` })
    try { await sock.groupParticipantsUpdate(from, [config.metaAI + '@s.whatsapp.net'], 'add'); return sock.sendMessage(from, { text: `✅ META AI added!${F}` }) }
    catch { return sock.sendMessage(from, { text: `❌ Failed! Bot must be ADMIN!${F}` }) }
  }
  if (cmd === 'add') {
    if (!isGroup) return sock.sendMessage(from, { text: `❌ Only in group!${F}` })
    if (!text) return sock.sendMessage(from, { text: `Type: .add 256xxx OR .add META AI${F}` })
    if (text.toLowerCase().includes('meta')) {
      try { await sock.groupParticipantsUpdate(from, [config.metaAI + '@s.whatsapp.net'], 'add'); return sock.sendMessage(from, { text: `✅ META AI added!${F}` }) }
      catch { return sock.sendMessage(from, { text: `❌ Failed! Bot must be ADMIN!${F}` }) }
    }
    try { const num = text.replace(/[^0-9]/g, ''); await sock.groupParticipantsUpdate(from, [num + '@s.whatsapp.net'], 'add'); return sock.sendMessage(from, { text: `✅ Added ${num}!${F}` }) }
    catch { return sock.sendMessage(from, { text: `❌ Failed! Bot must be ADMIN!${F}` }) }
  }

  if (['stickervoice','sv','vsticker','videosticker','sticker-voice','stickerv','voicesticker'].includes(cmd)) {
    await sock.sendMessage(from, { text: `🎬 Making video sticker with voice...${F}` })
    try {
      const media = await downloadMedia(m)
      if (!media || media.type !== 'video') return sock.sendMessage(from, { text: `❌ Reply to a VIDEO with .stickervoice${F}` })
      fs.writeFileSync('./temp_input.mp4', media.buffer)
      await new Promise((res, rej) => { exec(`ffmpeg -y -i ./temp_input.mp4 -t 10 -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512" -c:v libwebp -pix_fmt yuva420p -loop 0 -an ./temp_sticker.webp`, (e) => e ? rej(e) : res()) })
      const stickerBuf = fs.readFileSync('./temp_sticker.webp')
      await sock.sendMessage(from, { sticker: stickerBuf, packname: config.packname, author: config.author })
      await sock.sendMessage(from, { video: media.buffer, caption: `🔊 Video WITH VOICE! Sticker above is muted by WhatsApp, this one has voice!${F}`, gifPlayback: true })
      try { fs.unlinkSync('./temp_input.mp4'); fs.unlinkSync('./temp_sticker.webp') } catch {}
      return
    } catch (e) { return sock.sendMessage(from, { text: `❌ Failed: ${e.message}\nRun: pkg install ffmpeg -y${F}` }) }
  }

  if (['sticker','stik','s'].includes(cmd)) {
    try {
      const media = await downloadMedia(m)
      if (!media) return sock.sendMessage(from, { text: `Send image with caption .s${F}` })
      fs.writeFileSync('./temp_img.jpg', media.buffer)
      await new Promise((res, rej) => { exec(`ffmpeg -y -i ./temp_img.jpg -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2" ./temp_img.webp`, (e) => e ? rej(e) : res()) })
      const buf = fs.readFileSync('./temp_img.webp')
      await sock.sendMessage(from, { sticker: buf, packname: config.packname, author: config.author })
      try { fs.unlinkSync('./temp_img.jpg'); fs.unlinkSync('./temp_img.webp') } catch {}
      return
    } catch (e) { return sock.sendMessage(from, { text: `Sticker failed: ${e.message}${F}` }) }
  }

  if (C.AI.includes(cmd)) {
    if (['imagine','createimage','dalle','image','img','image2','img2','image3','img3','flux','fluxai','imageai','aiimage'].includes(cmd)) {
      if (!text) return sock.sendMessage(from, { text: `Type: .imagine a lion${F}` })
      return sock.sendMessage(from, { image: { url: `https://image.pollinations.ai/prompt/${encodeURIComponent(text)}` }, caption: `🎨 ${text}${F}` })
    }
    if (!text) return sock.sendMessage(from, { text: `Type: .${cmd} hello${F}` })
    const r = await realAI(text)
    return sock.sendMessage(from, { text: `🤖 *SACRIFICE AI [${cmd}]*\n\n${r}${F}` })
  }
  if (C.CODING.includes(cmd)) {
    if (cmd === 'gpass' || cmd === 'genpassword') return sock.sendMessage(from, { text: `🔑 Password: ${Math.random().toString(36).slice(-12)}@123${F}` })
    if (cmd === 'enc' || cmd === 'encrypte') return sock.sendMessage(from, { text: `🔐 ${Buffer.from(text || 'hello').toString('base64')}${F}` })
    return sock.sendMessage(from, { text: `💻 Coding: .${cmd} working!${F}` })
  }
  if (C.CONVERTER.includes(cmd)) return sock.sendMessage(from, { text: `🔃 Converter: .${cmd} working!${F}` })
  if (C.DOWNLOAD.includes(cmd)) {
    if (!text) return sock.sendMessage(from, { text: `Type: .${cmd} Alan Walker Faded${F}` })
    try { const r = await yts(text); const v = r.videos[0]; return sock.sendMessage(from, { text: `📥 ${v.title}\n👁️ ${v.views} | ⏱️ ${v.timestamp}\n🔗 ${v.url}${F}` }) } catch { return sock.sendMessage(from, { text: `Search failed${F}` }) }
  }
  if (C.EFFECTS.includes(cmd)) return sock.sendMessage(from, { text: `❄️ Effect ${cmd} on "${text || 'COOLGUY'}"${F}` })
  if (C.FOOTBALL.includes(cmd)) return sock.sendMessage(from, { text: `⚽ ${cmd.toUpperCase()} - Football live!${F}` })
  if (C.MEDIA.includes(cmd)) return sock.sendMessage(from, { text: `🎆 Media: .${cmd} working!${F}` })
  if (C.GAMES.includes(cmd)) {
    if (['balance','bal','coins','wallet'].includes(cmd)) return sock.sendMessage(from, { text: `💰 Balance: ${getBal(sender)} coins${F}` })
    if (['daily','claim','dailyreward'].includes(cmd)) { balances[sender] = getBal(sender) + 500; return sock.sendMessage(from, { text: `🎁 Daily +500! New: ${balances[sender]}${F}` }) }
    if (['slots','slot','spin'].includes(cmd)) { const win = Math.random() > 0.5; const amt = Math.floor(Math.random() * 500); if (win) { balances[sender] = getBal(sender) + amt; return sock.sendMessage(from, { text: `🎰 WIN +${amt}! Bal: ${balances[sender]}${F}` }) } else { balances[sender] = getBal(sender) - 100; return sock.sendMessage(from, { text: `🎰 Lost -100. Bal: ${balances[sender]}${F}` }) } }
    if (['trivia','quiz','question','q'].includes(cmd)) return sock.sendMessage(from, { text: `🧠 Trivia: Capital of Uganda? Reply .ans Kampala${F}` })
    if (['ans','answer'].includes(cmd)) return sock.sendMessage(from, { text: `✅ ${text.toLowerCase().includes('kampala') ? 'Correct!' : 'Wrong bro'}${F}` })
    return sock.sendMessage(from, { text: `📌 Game: .${cmd} working!${F}` })
  }
  if (C.GROUP.includes(cmd)) {
    if (!isGroup) return sock.sendMessage(from, { text: `Only in groups bro!${F}` })
    try {
      const meta = await sock.groupMetadata(from)
      if (['tagall','tag','all','hidetag'].includes(cmd)) { const mem = meta.participants.map(p => p.id); return sock.sendMessage(from, { text: `👥 TAGALL\n${mem.map(x => `@${x.split('@')[0]}`).join(' ')}${F}`, mentions: mem }) }
      if (cmd === 'gcinfo') return sock.sendMessage(from, { text: `👥 ${meta.subject} | Members: ${meta.participants.length}${F}` })
      if (cmd === 'gclink') { const code = await sock.groupInviteCode(from); return sock.sendMessage(from, { text: `🔗 https://chat.whatsapp.com/${code}${F}` }) }
      if (['kick','remove','k'].includes(cmd)) { const t = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; if (!t) return sock.sendMessage(from, { text: `Reply with .kick${F}` }); await sock.groupParticipantsUpdate(from, [t], 'remove'); return sock.sendMessage(from, { text: `✅ Kicked!${F}` }) }
      if (['promote','p'].includes(cmd)) { const t = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; await sock.groupParticipantsUpdate(from, [t], 'promote'); return sock.sendMessage(from, { text: `✅ Promoted!${F}` }) }
      if (['demote','d'].includes(cmd)) { const t = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]; await sock.groupParticipantsUpdate(from, [t], 'demote'); return sock.sendMessage(from, { text: `✅ Demoted!${F}` }) }
      if (['close','mute'].includes(cmd)) { await sock.groupSettingUpdate(from, 'announcement'); return sock.sendMessage(from, { text: `🔒 Closed!${F}` }) }
      if (['open','unmute'].includes(cmd)) { await sock.groupSettingUpdate(from, 'not_announcement'); return sock.sendMessage(from, { text: `🔓 Opened!${F}` }) }
      return sock.sendMessage(from, { text: `👥 Group: .${cmd} ON!${F}` })
    } catch { return sock.sendMessage(from, { text: `Group error: Bot must be admin!${F}` }) }
  }
  if (C.OWNER.includes(cmd)) {
    if (cmd === 'mode') return sock.sendMessage(from, { text: `Mode: ${config.mode}${F}` })
    if (cmd === 'restart') return sock.sendMessage(from, { text: `♻️ Restarting...${F}` })
    if (['broadcast','bc','bcast','cast'].includes(cmd)) return sock.sendMessage(from, { text: `📢 Broadcast: ${text || 'No text'}${F}` })
    return sock.sendMessage(from, { text: `👑 Owner: .${cmd} is ON!${F}` })
  }
  return sock.sendMessage(from, { text: `❌ .${cmd} - Type .menu${F}` })
}
module.exports = { handleCommand }
