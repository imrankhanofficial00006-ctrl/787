// cr: Abdul MD
'use strict'
const nsfw = require('../../lib/nsfw.js')

module.exports = {
  name: 'bjnsfw', command: ['bjnsfw'], category: 'nsfw', emoji: '🔞', plain: true,
  desc: 'Random NSFW Anime Oral Art / GIF', usage: '',
  run: async ({ sock, from, msg, isGroup, isOwner, reply }) => {
    const chk = nsfw.isAllowed(from, isGroup, isOwner)
    if (!chk.ok) return reply(chk.reason)
    const res = await nsfw.fetchMediaUrl([
      () => nsfw.getPurrbot('blowjob', 'gif'),
      () => nsfw.getWaifuPics('blowjob'),
      () => nsfw.getKonachan('rating:explicit oral'),
      () => nsfw.getYandere('rating:explicit oral'),
      () => nsfw.getRedgifs('hentai blowjob', true),
      () => nsfw.getNekosApi()
    ], { preferVideo: true })
    if (!res) return reply('❌ NSFW server abhi busy hai, thori der baad dobara try karein.')
    await nsfw.sendNsfwMedia(sock, from, msg, res, '🔞 *Abdul MD NSFW* — ORAL')
  }
}
