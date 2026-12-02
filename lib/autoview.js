// cr: Abdul MD
// lib/autoview.js — Auto-Reveal incoming View-Once directly into Owner's Personal Chat (powered by lib/viewonce.js)
'use strict'

const baileys = require('@whiskeysockets/baileys')
const st = require('./jstore.js').open('autoview', { enabled: false })
const vo = require('./viewonce.js')

function isEnabled() { return !!st.data.enabled }
function setEnabled(v) { st.data.enabled = !!v; st.save(); return st.data.enabled }

function getOwnerJid(sock) {
  const num = String(global.ownernumber || '').replace(/\D/g, '')
  if (num) return `${num}@s.whatsapp.net`
  const me = String(sock?.user?.id || '').split(':')[0].split('@')[0]
  return me ? `${me}@s.whatsapp.net` : null
}

function installAutoView(sock) {
  if (!sock || sock.__abdulAutoView) return
  sock.__abdulAutoView = true

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify' || !isEnabled()) return
      const ownerJid = getOwnerJid(sock)
      if (!ownerJid) return
      const rawSend = sock.__rawSend || sock.sendMessage.bind(sock)

      for (const msg of messages) {
        const chat = msg.key?.remoteJid
        if (!chat || !msg.key?.id || chat === 'status@broadcast' || chat.endsWith('@newsletter')) continue
        if (msg.key.fromMe && chat === ownerJid) continue

        const unwrapped = vo.unwrapVO(msg.message)
        if (!unwrapped || !unwrapped.flagged) continue

        // Ensure viewonce.js captures it first, then read from its cache or download via Baileys
        try { await vo.capture(sock, msg) } catch {}
        let cached = vo.find(msg.key.id)
        let buf = cached?.buf || null
        let kind = (cached?.kind || unwrapped.kind || '').replace('Message', '')
        let mime = cached?.mime || unwrapped.node?.mimetype || ''
        let captionText = cached?.caption || unwrapped.node?.caption || ''
        let ptt = !!(cached?.ptt ?? unwrapped.node?.ptt)

        if (!buf || !buf.length) {
          try {
            const innerMsg = { [unwrapped.kind]: unwrapped.node }
            buf = await baileys.downloadMediaMessage(
              { key: msg.key, message: innerMsg },
              'buffer',
              {},
              { reuploadRequest: (m) => sock.updateMediaMessage(m) }
            )
          } catch {}
        }
        if (!buf || !buf.length) continue

        const senderNum = (msg.key.participant || chat).split('@')[0].split(':')[0]
        const fromLabel = chat.endsWith('@g.us') ? `Group (${chat.split('@')[0]})` : 'Personal Chat'
        const cap = [
          '👁️ *AutoView — View-Once Captured!*',
          `▸ *From:* +${senderNum} (${msg.pushName || 'User'})`,
          `▸ *Chat:* ${fromLabel}`,
          captionText ? `▸ *Caption:* ${captionText}` : ''
        ].filter(Boolean).join('\n')

        if (kind === 'image') await rawSend(ownerJid, { image: buf, mimetype: mime || 'image/jpeg', caption: cap })
        else if (kind === 'video') await rawSend(ownerJid, { video: buf, mimetype: mime || 'video/mp4', caption: cap })
        else if (kind === 'audio') {
          await rawSend(ownerJid, { audio: buf, mimetype: mime || 'audio/ogg; codecs=opus', ptt })
          await rawSend(ownerJid, { text: cap })
        }
      }
    } catch (e) {
      console.log('[AUTOVIEW] error:', e?.message || e)
    }
  })
}

module.exports = { isEnabled, setEnabled, installAutoView }
