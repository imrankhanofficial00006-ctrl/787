// cr: Abdul MD
// lib/nsfw.js — Bulletproof 7-Source NSFW Engine (Magic-Byte Verified + Sharp JPEG + FFmpeg GIF->MP4)
'use strict'

const axios = require('axios')
const st = require('./jstore.js').open('nsfw_cfg', { globalEnabled: true, groups: {} })

let sharp = null
try { sharp = require('sharp') } catch {}
let ffm = null
try { ffm = require('./ffm.js') } catch {}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'

function isAllowed(from, isGroup, isOwner) {
  if (isOwner) return { ok: true }
  if (!st.data.globalEnabled) return { ok: false, reason: '🔞 NSFW category abhi Owner ki taraf se band hai.' }
  if (isGroup && !st.data.groups[from]) return { ok: false, reason: '🔞 Is group mein NSFW band hai.\nAdmin ya Owner *.nsfw on* bhej kar ON kar sakte hain.' }
  return { ok: true }
}
function setGroup(jid, val) { st.data.groups[jid] = !!val; st.save(); return st.data.groups[jid] }
function setGlobal(val) { st.data.globalEnabled = !!val; st.save(); return st.data.globalEnabled }
function status(from, isGroup) { return { global: !!st.data.globalEnabled, group: isGroup ? !!st.data.groups[from] : true } }

// Strict magic-byte check: NEVER accept HTML/Cloudflare/JSON error pages!
function sniffMedia(buf) {
  if (!buf || buf.length < 16) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png'
  const h4 = buf.slice(0, 4).toString('ascii')
  if (h4 === 'GIF8') return 'gif'
  if (h4 === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp'
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') return 'mp4'
  return null
}

// Convert GIF buffer -> WhatsApp-compatible H.264 MP4
async function gifToMp4(gifBuf) {
  if (!ffm || typeof ffm.run !== 'function') return null
  try {
    const out = await ffm.run(
      gifBuf,
      'mp4',
      (i, o) => [
        '-f', 'gif', '-i', i,
        '-movflags', '+faststart',
        '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28',
        '-an', o
      ],
      45000
    )
    if (out && out.length > 5000 && sniffMedia(out) === 'mp4') return out
  } catch (e) {
    console.log('[NSFW] gifToMp4 fallback:', e.message)
  }
  return null
}

// Normalize any valid image buffer into a clean WhatsApp baseline JPEG via sharp
async function toCleanJpeg(buf) {
  if (sharp) {
    try {
      const out = await sharp(buf, { animated: false })
        .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer()
      if (out && out.length > 1000) return out
    } catch {}
  }
  return buf
}

// --- 7 Independent Keyless Cloud-Friendly NSFW Providers ---
let redgifsToken = { token: '', exp: 0 }
async function getRedgifsToken() {
  if (redgifsToken.token && Date.now() < redgifsToken.exp) return redgifsToken.token
  const r = await axios.get('https://api.redgifs.com/v2/auth/temporary', {
    headers: { 'User-Agent': UA },
    timeout: 10000
  })
  const tok = r.data?.token
  if (tok) {
    redgifsToken = { token: tok, exp: Date.now() + 20 * 60 * 1000 }
    return tok
  }
  return ''
}

async function getRedgifs(query, wantVideo = false) {
  const tok = await getRedgifsToken()
  if (!tok) return null
  const r = await axios.get(
    `https://api.redgifs.com/v2/gifs/search?search_text=${encodeURIComponent(query)}&order=trending&count=20`,
    { headers: { Authorization: `Bearer ${tok}`, 'User-Agent': UA }, timeout: 12000 }
  )
  const gifs = (r.data?.gifs || []).filter((g) => g && g.urls)
  if (!gifs.length) return null
  const pick = gifs[Math.floor(Math.random() * gifs.length)]
  if (wantVideo) return pick.urls.sd || pick.urls.hd || pick.urls.poster || null
  return pick.urls.poster || pick.urls.thumbnail || pick.urls.sd || null
}

async function getKonachan(tags = 'rating:explicit') {
  const page = Math.floor(Math.random() * 8) + 1
  const r = await axios.get(
    `https://konachan.com/post.json?limit=25&page=${page}&tags=${encodeURIComponent(tags)}`,
    { headers: { 'User-Agent': UA }, timeout: 12000 }
  )
  const list = (Array.isArray(r.data) ? r.data : []).filter((x) => x.sample_url || x.file_url)
  if (!list.length) return null
  const pick = list[Math.floor(Math.random() * list.length)]
  return pick.sample_url || pick.file_url
}

async function getYandere(tags = 'rating:explicit') {
  const page = Math.floor(Math.random() * 8) + 1
  const r = await axios.get(
    `https://yande.re/post.json?limit=25&page=${page}&tags=${encodeURIComponent(tags)}`,
    { headers: { 'User-Agent': UA }, timeout: 12000 }
  )
  const list = (Array.isArray(r.data) ? r.data : []).filter((x) => x.sample_url || x.file_url)
  if (!list.length) return null
  const pick = list[Math.floor(Math.random() * list.length)]
  return pick.sample_url || pick.file_url
}

async function getPurrbot(cat, format = 'gif') {
  const r = await axios.get(`https://purrbot.site/api/img/nsfw/${encodeURIComponent(cat)}/${format}`, {
    headers: { 'User-Agent': UA }, timeout: 10000
  })
  return r.data?.link || null
}

async function getNekosApi() {
  const r = await axios.get('https://api.nekosapi.com/v4/images/random?rating=explicit&limit=5', {
    headers: { 'User-Agent': UA }, timeout: 12000
  })
  const arr = Array.isArray(r.data) ? r.data : (r.data?.items || [])
  const pick = arr[Math.floor(Math.random() * arr.length)]
  return pick?.url || pick?.image_url || null
}

async function getWaifuPics(type) {
  const r = await axios.get(`https://api.waifu.pics/nsfw/${encodeURIComponent(type)}`, {
    headers: { 'User-Agent': UA }, timeout: 10000
  })
  return r.data?.url || null
}

async function getWaifuIm(tag) {
  const r = await axios.get(`https://api.waifu.im/search?is_nsfw=true&included_tags=${encodeURIComponent(tag)}`, {
    headers: { 'User-Agent': UA, 'Accept-Version': 'v6' }, timeout: 10000
  })
  return r.data?.images?.[0]?.url || null
}

async function getNekobot(type) {
  const r = await axios.get(`https://nekobot.xyz/api/image?type=${encodeURIComponent(type)}`, {
    headers: { 'User-Agent': UA }, timeout: 10000
  })
  return r.data?.message || null
}

// Download + strict magic-byte verify from an ordered list of provider functions
async function fetchMediaUrl(providers, opts = {}) {
  const preferVideo = !!opts.preferVideo
  const maxBytes = 15 * 1024 * 1024 // 15MB cap
  for (const fn of providers) {
    try {
      const mediaUrl = await fn()
      if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) continue
      const r = await axios.get(mediaUrl, {
        responseType: 'arraybuffer',
        headers: { 'User-Agent': UA, Referer: new URL(mediaUrl).origin + '/' },
        timeout: 22000,
        maxContentLength: maxBytes
      })
      const buf = Buffer.from(r.data)
      if (buf.length < 1500) continue
      const kind = sniffMedia(buf)
      if (!kind) {
        console.log('[NSFW] Rejected non-media response from:', mediaUrl.slice(0, 60))
        continue
      }
      if (!preferVideo && kind === 'mp4') continue
      return { buf, kind, url: mediaUrl, contentType: String(r.headers['content-type'] || '') }
    } catch {}
  }
  return null
}

// Guaranteed WhatsApp-compatible sender (converts GIF->MP4 or normalizes PNG/WEBP->JPEG!)
async function sendNsfwMedia(sock, from, msg, res, caption) {
  const rawSend = sock.__rawSend || sock.sendMessage.bind(sock)
  if (res.kind === 'mp4') {
    await rawSend(from, { video: res.buf, gifPlayback: true, mimetype: 'video/mp4', caption }, { quoted: msg })
    return true
  }
  if (res.kind === 'gif') {
    const mp4 = await gifToMp4(res.buf)
    if (mp4) {
      await rawSend(from, { video: mp4, gifPlayback: true, mimetype: 'video/mp4', caption }, { quoted: msg })
      return true
    }
    // Fallback if ffmpeg not installed: extract clean static JPEG frame via sharp so WhatsApp ALWAYS renders it
    const jpg = await toCleanJpeg(res.buf)
    await rawSend(from, { image: jpg, mimetype: 'image/jpeg', caption }, { quoted: msg })
    return true
  }
  // jpg / png / webp -> normalize to clean JPEG via sharp so WhatsApp NEVER silently drops it
  const cleanJpg = await toCleanJpeg(res.buf)
  await rawSend(from, { image: cleanJpg, mimetype: 'image/jpeg', caption }, { quoted: msg })
  return true
}

module.exports = {
  isAllowed, setGroup, setGlobal, status, st,
  sniffMedia, fetchMediaUrl, sendNsfwMedia,
  getRedgifs, getKonachan, getYandere, getPurrbot, getNekosApi,
  getWaifuPics, getWaifuIm, getNekobot
}
