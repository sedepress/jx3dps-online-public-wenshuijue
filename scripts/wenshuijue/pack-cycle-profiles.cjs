const fs = require('fs'),
  path = require('path')
function pack() {
  const dir = path.resolve(__dirname, '../../src/心法模块/心法/问水诀'),
    file = path.join(dir, 'cycle-profiles.json')
  const raw = JSON.parse(fs.readFileSync(file))
  if (raw.profiles && raw.counts) return
  const bases = require(path.join(dir, 'standard-data.json')).profiles
  const counts = [],
    ids = new Map(),
    profiles = {}
  for (const [key, [duration, list, wind]] of Object.entries(raw)) {
    const parts = key.split('|'),
      index = bases.findIndex((x) => x.name === parts[0] && Number(x.orange) === Number(parts[1]))
    const encoded = JSON.stringify(list)
    if (!ids.has(encoded)) {
      ids.set(encoded, counts.length)
      counts.push(list)
    }
    profiles[[index, ...parts.slice(2)].join('|')] = [duration, ids.get(encoded), wind]
  }
  fs.writeFileSync(file, JSON.stringify({ counts, profiles }))
  console.log(
    'Packed cycle tables:',
    Object.keys(profiles).length,
    'profiles,',
    counts.length,
    'distributions,',
    fs.statSync(file).size,
    'bytes',
  )
}
module.exports = pack
if (require.main === module) pack()
