// Rayan's Private Nyaa.si Extension for Shiru
// No tracking, no analytics - just search and return results

self.addEventListener('message', async (event) => {
  try {
    const { type } = event.data

    if (type === 'search' || type === 'batch' || type === 'single') {
      const results = await searchNyaa(event.data)
      self.postMessage({ type, results })
    }
  } catch (error) {
    self.postMessage({ type: 'error', error: error.message })
  }
})

async function searchNyaa (data) {
  const query = data.query || ''
  const titles = data.titles || {}

  let searchTerm = query
  if (!searchTerm && titles) {
    searchTerm = titles.english || titles.romaji || titles.native || ''
  }

  if (!searchTerm) return []

  searchTerm = searchTerm
    .replace(/[^\w\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const url = `https://nyaa.si/?page=rss&q=${encodeURIComponent(searchTerm)}&c=1_0&f=0`

  const response = await fetch(url)
  if (!response.ok) throw new Error(`Nyaa returned ${response.status}`)

  const xml = await response.text()
  return parseRSS(xml)
}

function parseRSS (xml) {
  const results = []
  const items = xml.split('<item>').slice(1)

  for (const item of items) {
    try {
      const title = extractTag(item, 'title')
      const seeders = parseInt(extractTag(item, 'nyaa:seeders') || '0')
      const leechers = parseInt(extractTag(item, 'nyaa:leechers') || '0')
      const downloads = parseInt(extractTag(item, 'nyaa:downloads') || '0')
      const size = extractTag(item, 'nyaa:size') || '0'
      const infoHash = extractTag(item, 'nyaa:infoHash') || ''

      const link = infoHash
        ? `magnet:?xt=urn:btih:${infoHash}&dn=${encodeURIComponent(title)}&tr=http%3A%2F%2Fnyaa.tracker.wf%3A7777%2Fannounce&tr=udp%3A%2F%2Fopen.stealth.si%3A80%2Fannounce&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337%2Fannounce&tr=udp%3A%2F%2Fexodus.desync.com%3A6969%2Fannounce&tr=udp%3A%2F%2Ftracker.torrent.eu.org%3A451%2Fannounce`
        : ''

      if (title && link) {
        results.push({ title, link, seeders, leechers, downloads, size, hash: infoHash })
      }
    } catch (e) {
      continue
    }
  }

  results.sort((a, b) => b.seeders - a.seeders)
  return results
}

function extractTag (xml, tagName) {
  const regex = new RegExp(`<${tagName}><!\\[CDATA\\[(.+?)\\]\\]></${tagName}>|<${tagName}>(.+?)</${tagName}>`, 's')
  const match = xml.match(regex)
  return match ? (match[1] || match[2] || '').trim() : ''
}
