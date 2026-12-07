/**
 * Generates the illustrated sample trek artwork in public/seed-photos/.
 * These lightweight SVG scenes are used by `python -m scripts.seed` so a fresh
 * install has images everywhere instead of blank cards.
 *
 * Replace them with your own TravelBuddy photographs from Admin -> Photos.
 *
 *   node scripts/make-seed-photos.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/seed-photos')
const W = 1200
const H = 800

const rnd = (seed) => {
  let s = seed * 9301 + 49297
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const ridge = (y, amp, steps, next) => {
  let d = `M0 ${y}`
  const step = W / steps
  for (let i = 1; i <= steps; i++) {
    const peak = y - amp * (0.45 + next() * 0.55)
    d += ` Q${(i - 0.5) * step} ${peak} ${i * step} ${y - amp * next() * 0.3}`
  }
  return `${d} L${W} ${H} L0 ${H} Z`
}

const trees = (baseY, count, color, scale, next) => {
  let out = ''
  for (let i = 0; i < count; i++) {
    const x = next() * W
    const h = (40 + next() * 55) * scale
    const w = h * 0.42
    out += `<path d="M${x} ${baseY} l${-w} 0 l${w * 0.62} ${-h * 0.45} l${-w * 0.42} 0 l${w * 0.82} ${-h * 0.55} l${w * 0.82} ${h * 0.55} l${-w * 0.42} 0 l${w * 0.62} ${h * 0.45} Z" fill="${color}" opacity="0.92"/>`
  }
  return out
}

const birds = (next, color = '#ffffff') => {
  let out = ''
  for (let i = 0; i < 7; i++) {
    const x = 120 + next() * (W - 240)
    const y = 90 + next() * 180
    const s = 7 + next() * 7
    out += `<path d="M${x} ${y} q${s} ${-s * 0.75} ${s * 2} 0 M${x + s * 2} ${y} q${s} ${-s * 0.75} ${s * 2} 0" stroke="${color}" stroke-opacity="0.55" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
  }
  return out
}

const mist = (y, color) =>
  `<ellipse cx="${W * 0.3}" cy="${y}" rx="${W * 0.45}" ry="46" fill="${color}" opacity="0.3"/>
   <ellipse cx="${W * 0.72}" cy="${y + 42}" rx="${W * 0.4}" ry="38" fill="${color}" opacity="0.24"/>`

const frame = (id, sky, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Illustrated Sahyadri scene">
  <defs>
    <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1">${sky.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</linearGradient>
    <linearGradient id="haze-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.32"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky-${id})"/>
  ${body}
  <rect width="${W}" height="${H}" fill="url(#haze-${id})" opacity="0.5"/>
</svg>`

const scenes = {
  'jungle-trail': (n) =>
    frame('jt', [['0', '#CFE8C8'], ['0.55', '#9FD0A4'], ['1', '#5FA372']],
      `<circle cx="${W * 0.72}" cy="150" r="78" fill="#FFF6C9" opacity="0.75"/>
       ${mist(300, '#EAF7E6')}
       <path d="${ridge(470, 180, 4, n)}" fill="#4F8A5E"/>
       <path d="${ridge(560, 140, 5, n)}" fill="#3A6B49"/>
       <path d="${ridge(650, 90, 6, n)}" fill="#2B5238"/>
       ${trees(660, 26, '#1F4030', 1, n)}
       ${trees(730, 20, '#16301F', 1.35, n)}
       <path d="M0 735 Q${W * 0.3} 700 ${W * 0.55} 745 T${W} 720 L${W} ${H} L0 ${H} Z" fill="#9FD6E8" opacity="0.85"/>
       <path d="M0 760 Q${W * 0.35} 735 ${W * 0.6} 772 T${W} 752 L${W} ${H} L0 ${H} Z" fill="#6FB9D4" opacity="0.75"/>
       ${birds(n, '#2B5238')}`),

  waterfall: (n) =>
    frame('wf', [['0', '#D8EEF5'], ['0.5', '#A8D5D8'], ['1', '#6FAE94']],
      `${mist(250, '#FFFFFF')}
       <path d="${ridge(520, 210, 3, n)}" fill="#3F7A66"/>
       <path d="M${W * 0.38} 180 L${W * 0.62} 180 L${W * 0.58} 620 L${W * 0.42} 620 Z" fill="#2C5F50" opacity="0.5"/>
       <path d="M${W * 0.455} 170 Q${W * 0.47} 420 ${W * 0.44} 630 L${W * 0.56} 630 Q${W * 0.535} 420 ${W * 0.545} 170 Z" fill="#F4FBFF" opacity="0.95"/>
       <path d="M${W * 0.48} 180 Q${W * 0.5} 420 ${W * 0.487} 625 L${W * 0.515} 625 Q${W * 0.5} 420 ${W * 0.52} 180 Z" fill="#FFFFFF"/>
       <ellipse cx="${W * 0.5}" cy="645" rx="150" ry="34" fill="#FFFFFF" opacity="0.65"/>
       <path d="${ridge(690, 70, 6, n)}" fill="#24493B"/>
       ${trees(700, 22, '#18352B', 1.1, n)}
       <path d="M0 700 Q${W * 0.3} 672 ${W * 0.55} 712 T${W} 690 L${W} ${H} L0 ${H} Z" fill="#8FD2DF" opacity="0.9"/>`),

  'fort-sunrise': (n) =>
    frame('ft', [['0', '#FFD79A'], ['0.45', '#F6A96B'], ['1', '#8E6E7A']],
      `<circle cx="${W * 0.28}" cy="230" r="92" fill="#FFF0B8" opacity="0.9"/>
       ${mist(330, '#FFE9C9')}
       <path d="${ridge(520, 170, 4, n)}" fill="#7B5F74"/>
       <path d="${ridge(610, 130, 5, n)}" fill="#4F3F58"/>
       <g fill="#2E2538">
         <path d="M${W * 0.56} 470 h300 v170 h-300 Z"/>
         <path d="M${W * 0.56} 470 h26 v-26 h26 v26 h26 v-26 h26 v26 h26 v-26 h26 v26 h26 v-26 h26 v26 h26 v-26 h26 v26 h26 v-26 h26 v26"/>
         <path d="M${W * 0.52} 560 h58 v110 h-58 Z"/>
         <path d="M${W * 0.9} 520 h52 v150 h-52 Z"/>
       </g>
       <path d="${ridge(690, 80, 6, n)}" fill="#201A28"/>
       ${trees(720, 18, '#15111C', 1.1, n)}
       ${birds(n, '#2E2538')}`),

  'summit-clouds': (n) =>
    frame('sc', [['0', '#FFE8A8'], ['0.4', '#F9B27C'], ['1', '#7D8FB8']],
      `<circle cx="${W * 0.74}" cy="200" r="70" fill="#FFF7D4"/>
       <path d="${ridge(470, 200, 3, n)}" fill="#6C7FA8" opacity="0.75"/>
       <path d="${ridge(540, 170, 4, n)}" fill="#4F6186" opacity="0.85"/>
       ${mist(560, '#FFFFFF')}
       <path d="${ridge(640, 190, 3, n)}" fill="#33415F"/>
       ${mist(660, '#FFFFFF')}
       <path d="${ridge(740, 120, 4, n)}" fill="#1E2740"/>
       <path d="M${W * 0.46} 742 l16 -58 l16 58 Z" fill="#F5B700"/>
       ${birds(n, '#33415F')}`),

  'forest-stream': (n) =>
    frame('fs', [['0', '#D4EFD0'], ['0.5', '#8FC79B'], ['1', '#4C8A64']],
      `${mist(240, '#F1FAEE')}
       <path d="${ridge(440, 150, 4, n)}" fill="#46805B"/>
       <path d="${ridge(540, 120, 5, n)}" fill="#33624A"/>
       ${trees(580, 30, '#24483A', 1, n)}
       ${trees(660, 24, '#1A362B', 1.4, n)}
       <path d="M${W * 0.42} ${H} Q${W * 0.5} 640 ${W * 0.46} 540 L${W * 0.6} 540 Q${W * 0.58} 660 ${W * 0.72} ${H} Z" fill="#A9DDE8" opacity="0.9"/>
       <path d="M${W * 0.46} ${H} Q${W * 0.52} 660 ${W * 0.49} 560 L${W * 0.55} 560 Q${W * 0.55} 670 ${W * 0.64} ${H} Z" fill="#DFF4F8" opacity="0.8"/>`),

  'camp-night': (n) =>
    frame('cn', [['0', '#16233F'], ['0.5', '#27405E'], ['1', '#3C5E63']],
      `${Array.from({ length: 70 }, () => `<circle cx="${n() * W}" cy="${n() * 420}" r="${0.8 + n() * 1.8}" fill="#FFFFFF" opacity="${0.35 + n() * 0.6}"/>`).join('')}
       <circle cx="${W * 0.78}" cy="150" r="54" fill="#FFF4D0" opacity="0.92"/>
       <circle cx="${W * 0.755}" cy="138" r="54" fill="#27405E" opacity="0.65"/>
       <path d="${ridge(520, 190, 4, n)}" fill="#1B2F45"/>
       <path d="${ridge(620, 130, 5, n)}" fill="#122232"/>
       ${trees(660, 22, '#0C1824', 1.15, n)}
       <path d="M${W * 0.3} 720 l92 -150 l92 150 Z" fill="#F5B700" opacity="0.92"/>
       <path d="M${W * 0.3} 720 l92 -150 l28 150 Z" fill="#FFD36B" opacity="0.9"/>
       <ellipse cx="${W * 0.62}" cy="726" rx="56" ry="20" fill="#E4572E" opacity="0.5"/>
       <path d="M${W * 0.62} 700 q-20 24 0 36 q20 -12 0 -36 Z" fill="#FFB347"/>
       <path d="M0 740 Q${W * 0.4} 715 ${W} 748 L${W} ${H} L0 ${H} Z" fill="#0A1420"/>`),

  'coast-beach': (n) =>
    frame('cb', [['0', '#FFE7B3'], ['0.45', '#FFC28A'], ['1', '#6FB7C9']],
      `<circle cx="${W * 0.5}" cy="330" r="76" fill="#FFF3C4"/>
       <path d="${ridge(420, 110, 4, n)}" fill="#C88C6E" opacity="0.6"/>
       <path d="M0 430 L${W} 430 L${W} 640 L0 640 Z" fill="#4FA3BE"/>
       <path d="M0 470 Q${W * 0.25} 452 ${W * 0.5} 472 T${W} 462 L${W} 640 L0 640 Z" fill="#3E8FAC"/>
       ${Array.from({ length: 6 }, (_, i) => `<path d="M${n() * W * 0.8} ${500 + i * 24} q40 -10 80 0 q40 10 80 0" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('')}
       <path d="M0 620 Q${W * 0.35} 600 ${W * 0.7} 628 T${W} 618 L${W} ${H} L0 ${H} Z" fill="#F2DCA8"/>
       <path d="M0 668 Q${W * 0.4} 648 ${W} 672 L${W} ${H} L0 ${H} Z" fill="#E6CC92"/>
       <path d="M150 700 q-12 -80 6 -130" stroke="#2F5D4A" stroke-width="9" fill="none" stroke-linecap="round"/>
       <g fill="#3B7A5C">
         <path d="M156 570 q-62 -14 -84 20 q52 -4 84 6 Z"/><path d="M156 570 q62 -14 84 20 q-52 -4 -84 6 Z"/>
         <path d="M156 570 q-18 -62 16 -88 q10 48 -2 90 Z"/><path d="M156 570 q30 -56 72 -56 q-34 32 -66 62 Z"/>
       </g>
       ${birds(n, '#FFFFFF')}`),

  'monsoon-valley': (n) =>
    frame('mv', [['0', '#C9DCE8'], ['0.5', '#9BBFC4'], ['1', '#5E8F79']],
      `${mist(210, '#FFFFFF')}
       <path d="${ridge(430, 200, 3, n)}" fill="#60897E" opacity="0.8"/>
       ${mist(420, '#EFF6F5')}
       <path d="${ridge(560, 160, 4, n)}" fill="#3E6A5C"/>
       ${mist(580, '#E6F1EE')}
       <path d="${ridge(690, 110, 5, n)}" fill="#27493F"/>
       ${trees(710, 24, '#1A332C', 1.1, n)}
       ${Array.from({ length: 5 }, (_, i) => `<path d="M${W * (0.18 + i * 0.17)} 470 q6 70 -4 140" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="${4 + n() * 4}" fill="none" stroke-linecap="round"/>`).join('')}
       <path d="M0 760 Q${W * 0.3} 735 ${W * 0.6} 772 T${W} 752 L${W} ${H} L0 ${H} Z" fill="#8FC3D6" opacity="0.8"/>`),

  'group-ridge': (n) =>
    frame('gr', [['0', '#FFDFA0'], ['0.45', '#F3A579'], ['1', '#6B6E96']],
      `<circle cx="${W * 0.66}" cy="250" r="84" fill="#FFF2C0" opacity="0.92"/>
       <path d="${ridge(500, 180, 4, n)}" fill="#6A6C92" opacity="0.8"/>
       <path d="${ridge(600, 150, 5, n)}" fill="#464A6E"/>
       <path d="M0 690 Q${W * 0.4} 650 ${W} 700 L${W} ${H} L0 ${H} Z" fill="#2B2E48"/>
       ${Array.from({ length: 7 }, (_, i) => {
         const x = 250 + i * 110
         const y = 690 - i * 3
         return `<g fill="#15172A"><circle cx="${x}" cy="${y - 74}" r="15"/><path d="M${x - 17} ${y - 56} h34 l8 56 h-50 Z"/><path d="M${x - 17} ${y - 50} l-26 ${i % 2 ? -40 : 34}" stroke="#15172A" stroke-width="9" stroke-linecap="round"/><path d="M${x + 17} ${y - 50} l26 ${i % 2 ? 34 : -40}" stroke="#15172A" stroke-width="9" stroke-linecap="round"/></g>`
       }).join('')}
       ${birds(n, '#2B2E48')}`),

  'trail-steps': (n) =>
    frame('ts', [['0', '#E3F0D8'], ['0.5', '#A7CE9B'], ['1', '#5B8E63']],
      `${mist(260, '#F4FAEE')}
       <path d="${ridge(460, 160, 4, n)}" fill="#4E8158"/>
       <path d="${ridge(570, 120, 5, n)}" fill="#3A6344"/>
       ${trees(610, 26, '#28462F', 1, n)}
       <path d="M${W * 0.3} ${H} L${W * 0.46} 560 L${W * 0.56} 560 L${W * 0.62} ${H} Z" fill="#C9B48A"/>
       ${Array.from({ length: 9 }, (_, i) => `<path d="M${W * (0.32 + i * 0.016)} ${H - 24 - i * 26} L${W * (0.6 - i * 0.0155)} ${H - 24 - i * 26}" stroke="#A8906A" stroke-width="7" stroke-linecap="round"/>`).join('')}
       ${trees(740, 16, '#1D3524', 1.5, n)}`),

  'ghat-road': (n) =>
    frame('gh', [['0', '#FFE3B0'], ['0.5', '#E9A988'], ['1', '#7E8CA6']],
      `<circle cx="${W * 0.22}" cy="210" r="66" fill="#FFF4CE"/>
       <path d="${ridge(470, 180, 4, n)}" fill="#76819E" opacity="0.8"/>
       <path d="${ridge(580, 140, 5, n)}" fill="#4E5A78"/>
       <path d="M0 690 Q${W * 0.26} 600 ${W * 0.52} 672 T${W} 628 L${W} ${H} L0 ${H} Z" fill="#333D56"/>
       <path d="M0 724 Q${W * 0.26} 636 ${W * 0.52} 708 T${W} 664" stroke="#FFE9B5" stroke-width="5" stroke-dasharray="26 22" fill="none" opacity="0.8"/>
       ${trees(760, 14, '#1E2538', 1.5, n)}
       ${mist(520, '#FFFFFF')}`),

  'flower-plateau': (n) =>
    frame('fp', [['0', '#DCE9F7'], ['0.5', '#B6CBE0'], ['1', '#7FA87E']],
      `<circle cx="${W * 0.8}" cy="170" r="62" fill="#FFF8DC" opacity="0.85"/>
       <path d="${ridge(450, 150, 4, n)}" fill="#6C9A82" opacity="0.85"/>
       <path d="${ridge(560, 110, 5, n)}" fill="#4E7C63"/>
       <path d="M0 600 Q${W * 0.4} 566 ${W} 606 L${W} ${H} L0 ${H} Z" fill="#84A86F"/>
       ${Array.from({ length: 160 }, () => {
         const c = ['#C77DBB', '#E8A0D4', '#F3C1E6', '#FFFFFF'][Math.floor(n() * 4)]
         return `<circle cx="${n() * W}" cy="${610 + n() * 190}" r="${2.5 + n() * 4}" fill="${c}" opacity="0.9"/>`
       }).join('')}
       ${birds(n, '#4E7C63')}`),
}

mkdirSync(OUT, { recursive: true })
let i = 1
for (const [name, build] of Object.entries(scenes)) {
  writeFileSync(`${OUT}/${name}.svg`, build(rnd(i++)))
}
console.log(`Wrote ${Object.keys(scenes).length} sample images to public/seed-photos/`)
