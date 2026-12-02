// cr: Abdul MD
'use strict'
const nsfw = require('../../lib/nsfw.js')

module.exports = {
  name: 'nsfwgif', command: ['nsfwgif', 'gif18'], category: 'nsfw', emoji: '🔞', plain: true,
  desc: '18+ Animated NSFW GIF / Short Video mangwayein', usage: '[tag]',
  run: async ({ sock, from, msg, isGroup, isOwner, text, reply }) => {
    const chk = nsfw.isAllowed(from, isGroup, isOwner)
    if (!chk.ok) return reply(chk.reason)
    const q = (text || 'sexy').trim()
    const res = await nsfw.fetchMediaUrl([
      () => nsfw.getRedgifs(q, true),
      () => nsfw.getPurrbot('fuck', 'gif'),
      () => nsfw.getPurrbot('blowjob', 'gif'),
      () => nsfw.getWaifuPics('blowjob'),
      () => nsfw.getNekobot('pgif'),
      () => nsfw.getKonachan('rating:explicit')
    ], { preferVideo: true })
    if (!res) return reply('❌ NSFW GIF abhi load nahi ho saka, dobara try karein.')
    await nsfw.sendNsfwMedia(sock, from, msg, res, '🔞 *Abdul MD NSFW GIF*')
  }
}
