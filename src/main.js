// 글꼴: 로고·버튼은 주아(동글동글), 본문은 고운돋움(부드러움). 앱 안에 넣어서 오프라인에서도 나온다.
import '@fontsource/jua/korean-400.css'
import '@fontsource/gowun-dodum/korean-400.css'
import './style.css'

// ---------- 기분 목록 ----------
const MOODS = [
  { id: 'calm', emo: '💭', label: '그냥', tint: '#ffffff' },
  { id: 'worry', emo: '🤔', label: '고민', tint: '#fff2cc' },
  { id: 'anxious', emo: '😟', label: '불안', tint: '#e8e4ff' },
  { id: 'sad', emo: '😢', label: '우울', tint: '#dde9ff' },
  { id: 'angry', emo: '😤', label: '짜증', tint: '#ffdcc4' }, // 좋음(분홍)과 헷갈리지 않게 주황빛
  { id: 'rage', emo: '😡', label: '분노', tint: '#ff9a8f', ink: '#3d0d0d', sub: '#86302b' }, // 울그락불그락 빨강 — 좋음 분홍보다 확실히 진하고 붉게
  // 좋은 기분(good)은 분홍빛이고, 오래될수록 먹구름 대신 더 분홍빛으로 빛나고 반짝이다가 무지개가 뜬다
  { id: 'excited', emo: '✨', label: '설렘', tint: '#ffd3e8', good: true },
  { id: 'happy', emo: '😊', label: '좋음', tint: '#ffe2ea', good: true },
]
const moodOf = (id) => MOODS.find((m) => m.id === id) || MOODS[0]

// ---------- 저장 (이 폰에만) ----------
// 버린 생각은 내용을 남기지 않고 개수(discarded)만 센다.
// 체험판(작업물 사이트용 빌드)은 실제 앱과 저장 공간을 나눈다
const DEMO = Boolean(import.meta.env.VITE_DEMO)
const KEY = DEMO ? 'thought-cloud-demo' : 'thought-cloud'
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    if (d && Array.isArray(d.thoughts)) return { thoughts: d.thoughts, discarded: d.discarded | 0 }
  } catch {}
  return { thoughts: [], discarded: 0 }
}
const state = load()
// 체험판을 처음 열면 둘러볼 수 있게 예시 구름을 띄워 둔다(먹구름, 비, 반짝이, 무지개까지)
if (DEMO && localStorage.getItem(KEY) === null) {
  const day = 86400000
  const now = Date.now()
  state.thoughts = [
    ['내일 발표 잘할 수 있을까', 'anxious', 0.02],
    ['점심 뭐 먹지', 'calm', 0.1],
    ['이직할까 말까 계속 고민된다', 'worry', 3.5],
    ['그때 그 말은 하지 말걸', 'angry', 8],
    ['작년에 했던 실수가 아직도 생각난다', 'sad', 16],
    ['주말에 바다 보러 가고 싶다', 'excited', 8],
    ['오랜만에 친구랑 실컷 웃었다', 'happy', 16],
  ].map(([text, mood, d], i) => ({ id: 'ex' + i, text, mood, createdAt: now - d * day }))
  state.discarded = 12
  localStorage.setItem(KEY, JSON.stringify(state))
}
const save = () => localStorage.setItem(KEY, JSON.stringify(state))

// ---------- 날짜 ----------
const DAYS = ['일', '월', '화', '수', '목', '금', '토']
function fmtDate(ts) {
  const d = new Date(ts)
  const h = d.getHours()
  const ampm = h < 12 ? '오전' : '오후'
  const h12 = h % 12 || 12
  const mm = String(d.getMinutes()).padStart(2, '0')
  const year = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : ''
  return `${year}${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]}) ${ampm} ${h12}:${mm}`
}
function fmtAge(ts) {
  const min = Math.floor((Date.now() - ts) / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}시간 전`
  const day = Math.floor(hr / 24)
  if (day < 30) return `${day}일 전`
  const mon = Math.floor(day / 30)
  if (mon < 12) return `${mon}달 전`
  return `${Math.floor(day / 365)}년 전`
}

// 묵은 정도(0~1). 띄운 지 며칠 지났는지에 따라 단계로 어두워진다.
// 1일 이상: 살짝 먹구름 / 3일 이상: 조금 더 / 7일 이상: 꽤 먹구름 / 15일 이상: 먹구름(비가 내린다)
const AGE_STEPS = [
  [15, 1],
  [7, 0.7],
  [3, 0.45],
  [1, 0.25],
]
function ageOf(ts) {
  const days = (Date.now() - ts) / 86400000
  for (const [d, age] of AGE_STEPS) if (days >= d) return age
  return 0
}

// 구름이 이만큼 넘게 떠 있으면 "머리가 복잡하신가요?"를 띄운다
const CLUTTER = 8

// ---------- 화면 요소 ----------
const $ = (id) => document.getElementById(id)
const sky = $('sky')
const cloudsEl = $('clouds')
const holeEl = $('hole')
const countNum = $('countNum')

function renderCount(bump) {
  countNum.textContent = state.discarded
  if (bump) {
    countNum.classList.remove('bump')
    void countNum.offsetWidth
    countNum.classList.add('bump')
  }
}
function renderEmpty() {
  $('empty').hidden = state.thoughts.length > 0
}

// 구름이 많을수록 하늘이 조금씩 어두워지고, 8개 이상이면 안내 띠를 띄운다.
// ✕로 닫으면 개수가 8개 아래로 줄어들 때까지 닫힌 채로 둔다(앱을 다시 열어도). 다시 8개가 되면 또 띄운다.
const NUDGE_OFF = KEY + ':nudge-off'
function renderClutter() {
  const n = state.thoughts.length
  $('gloom').style.opacity = String(Math.min(1, Math.max(0, (n - 4) / 10)))
  const nudge = $('nudge')
  if (n < CLUTTER) {
    nudge.hidden = true
    localStorage.removeItem(NUDGE_OFF)
  } else if (localStorage.getItem(NUDGE_OFF)) nudge.hidden = true
  else {
    $('nudgeNum').textContent = n
    if (nudge.hidden) {
      nudge.hidden = false
      nudge.classList.remove('pop')
      void nudge.offsetWidth
      nudge.classList.add('pop')
    }
  }
  renderEmpty()
}

// ---------- 구름 움직임 ----------
// 구름마다 천천히 방향을 바꾸며 떠다니고, 서로 겹치면 살짝 밀어낸다.
const bodies = new Map() // id -> body
const SPEED = 14 // 평소 떠다니는 속도 (px/초)
const EDGE = 0 // 구름 모양은 구름 상자 안에 그려지므로 가장자리 여유는 필요 없다

function bounds() {
  const W = sky.clientWidth
  const H = sky.clientHeight
  const nudge = $('nudge')
  const top = nudge.hidden ? 78 : nudge.offsetTop + nudge.offsetHeight + 10
  return { W, H, top, bottom: H - 104 }
}
function holeCenter() {
  const r = holeEl.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }
}

function makeCloud(t, spawn) {
  const m = moodOf(t.mood)
  const el = document.createElement('div')
  el.className = 'cloud'
  el.style.setProperty('--tint', m.tint)
  if (m.ink) { el.style.setProperty('--ink', m.ink); el.style.setProperty('--sub', m.sub) } // 진한 구름은 글자도 진하게
  el.innerHTML = '<svg class="rainbow" viewBox="0 0 100 52" aria-hidden="true"><path d="M6 52a44 44 0 0 1 88 0" stroke="#ffb3c7"/><path d="M12 52a38 38 0 0 1 76 0" stroke="#ffd9a8"/><path d="M18 52a32 32 0 0 1 64 0" stroke="#fff3b0"/><path d="M24 52a26 26 0 0 1 52 0" stroke="#c8f0c4"/><path d="M30 52a20 20 0 0 1 40 0" stroke="#bfe3ff"/><path d="M36 52a14 14 0 0 1 28 0" stroke="#d9c8ff"/></svg><svg class="shape" aria-hidden="true"></svg><div class="rain"><i></i><i></i><i></i></div><div class="sparkles" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div><div class="txt"></div><div class="meta"><span class="emo"></span><span class="ago"></span></div>'
  el.querySelector('.txt').textContent = t.text
  el.querySelector('.emo').textContent = m.emo
  el.querySelector('.ago').textContent = fmtAge(t.createdAt)
  cloudsEl.appendChild(el)
  drawShape(el, t.id)

  const w = el.offsetWidth
  const h = el.offsetHeight
  const b = bounds()
  const body = {
    id: t.id,
    el,
    w,
    h,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    heading: Math.random() * Math.PI * 2,
    phase: Math.random() * Math.PI * 2,
    createdAt: t.createdAt,
    mood: t.mood,
    age: 0,
    bloom: 0,
    drag: null,
    gone: false,
  }
  applyAge(body)
  if (spawn) {
    // 새 생각: 버튼 자리에서 위로 떠오른다
    body.x = b.W / 2 - w / 2
    body.y = b.bottom - h / 2
    body.vy = -220
    body.vx = (Math.random() - 0.5) * 120
  } else {
    body.x = Math.random() * Math.max(1, b.W - w)
    // 처음 열 때는 묵은 정도에 맞는 높이 근처에서 시작한다
    const range = Math.max(1, b.bottom - b.top - h)
    body.y = b.top + Math.min(1, Math.max(0, restOf(body) + (Math.random() - 0.5) * 0.35)) * range
  }
  bodies.set(t.id, body)
  attachDrag(body)
  return body
}

// ---------- 구름 모양 ----------
// 구름 모양은 하나(1줄 구름 기준 140×84)로 고정하고, 글이 길어지면 같은 비율로 통째로 키운다.
// 글자 크기는 그대로라서, 구름이 커질수록 한 줄에 더 많은 글자가 들어간다.
const CW = 140
const CH = 76
// 글자 상자(틀 기준): 위 22, 좌우 22, 아래 12 → 96×42.
// 이 값은 글자 상자 네 모서리가 구름 가장자리에서 모두 8 이상 떨어지도록 계산해서 정했다(좌우를 뒤집어도 같다).
const PAD = { top: 22, side: 22, bottom: 12 }
const TEXT_H = CH - PAD.top - PAD.bottom
// 구름 테두리를 하나의 path로 만든다(모든 도형을 같은 방향으로 그려서 합집합이 되게 한다).
// 그래야 아래쪽 그림자 그라데이션이 구름 전체에 한 번에 자연스럽게 깔린다.
const CLOUD_PATH = (() => {
  const x0 = 8, x1 = CW - 8, y0 = 14, y1 = CH - 3, rx = 18
  const L = x1 - x0
  const bodyH = y1 - y0
  let d = `M${x0 + rx} ${y0}H${x1 - rx}A${rx} ${rx} 0 0 1 ${x1} ${y0 + rx}V${y1 - rx}A${rx} ${rx} 0 0 1 ${x1 - rx} ${y1}H${x0 + rx}A${rx} ${rx} 0 0 1 ${x0} ${y1 - rx}V${y0 + rx}A${rx} ${rx} 0 0 1 ${x0 + rx} ${y0}Z`
  const circle = (cx, cy, r) => {
    d += `M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(-2 * r).toFixed(1)} 0Z`
  }
  // 봉우리: [가로 위치 비율, 반지름 비율, 꼭대기 y] — 가운데 왼쪽이 가장 크다
  for (const [fx, fr, top] of [[0.42, 0.24, 0], [0.72, 0.18, 5], [0.22, 0.166, 7]]) {
    const r = L * fr
    circle(x0 + L * fx, top + r, r)
  }
  // 아래 양 모서리 몽글
  const rl = bodyH * 0.45
  const rr = bodyH * 0.4
  // 바닥선보다 3 위에서 끝나게 해서 아래로 튀어나오지 않고 옆으로만 부풀게 한다
  circle(x0 + rl * 0.72, y1 - rl - 3, rl)
  circle(x1 - rr * 0.72, y1 - rr - 3, rr)
  return d
})()

// 글이 들어갈 때까지 구름을 같은 비율로 키운다
function fitCloud(el) {
  const maxScale = Math.min(2, (window.innerWidth - 40) / CW)
  const txt = el.querySelector('.txt')
  txt.style.webkitLineClamp = ''
  let k = 1
  for (;;) {
    el.style.width = `${CW * k}px`
    el.style.height = 'auto'
    el.style.padding = `${PAD.top * k}px ${PAD.side * k}px ${PAD.bottom * k}px`
    const content = el.offsetHeight - (PAD.top + PAD.bottom) * k
    if (content <= TEXT_H * k + 1) break
    if (k >= maxScale) {
      // 가장 커져도 넘치면 들어가는 줄 수까지만 보여 준다(전체 글은 눌러서 본다)
      const lineH = parseFloat(getComputedStyle(txt).lineHeight)
      const meta = el.querySelector('.meta').offsetHeight + 3
      txt.style.webkitLineClamp = String(Math.max(1, Math.floor((TEXT_H * k - meta) / lineH)))
      break
    }
    k = Math.min(maxScale, k + 0.04)
  }
  el.style.height = `${CH * k}px`
  return k
}

function drawShape(el, id) {
  const k = fitCloud(el)
  const svg = el.querySelector('.shape')
  svg.setAttribute('viewBox', `0 0 ${CW} ${CH}`)
  svg.setAttribute('width', CW * k)
  svg.setAttribute('height', CH * k)
  // 구름마다 좌우를 뒤집어 모양에 변화를 준다(글자는 그대로)
  const flip = id.charCodeAt(id.length - 1) % 2 === 0
  svg.style.transform = flip ? 'scaleX(-1)' : ''
  if (!svg.firstChild) {
    // 아래로 갈수록 살짝 보랏빛 그늘이 지는 그라데이션 (구름마다 id가 달라야 한다)
    const gid = `cg-${id}`
    svg.innerHTML = `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${CH}"><stop offset="0" style="stop-color: var(--body)" /><stop offset="0.5" style="stop-color: var(--body)" /><stop offset="1" style="stop-color: var(--shade)" /></linearGradient></defs><path d="${CLOUD_PATH}" fill="url(#${gid})" />`
  }
}

// 묵은 정도를 구름 색(CSS --age)과 무게에 반영한다
function applyAge(o) {
  const stage = ageOf(o.createdAt)
  const good = moodOf(o.mood).good
  // 좋은 기분: 어두워지지도 가라앉지도 않고(age 0), 대신 bloom이 커진다
  o.age = good ? 0 : stage
  o.bloom = good ? stage : 0
  o.el.style.setProperty('--age', o.age.toFixed(3))
  o.el.style.setProperty('--gray', o.age > 0 ? '0.85' : '0') // 하루만 지나도 기분 색을 거의 빼고 회색으로
  o.el.style.setProperty('--bloom', o.bloom.toFixed(3))
  o.el.classList.toggle('stale', o.age >= 0.7) // 7일 이상: 어두워져서 글자를 밝게
  o.el.classList.toggle('storm', o.age >= 1) // 15일 이상: 빗방울
  o.el.classList.toggle('glow', o.bloom >= 0.45) // 좋은 기분 3일 이상: 은은하게 빛남
  o.el.classList.toggle('sparkly', o.bloom >= 0.7) // 7일 이상: 반짝이
  o.el.classList.toggle('rainbow-on', o.bloom >= 1) // 15일 이상: 무지개
}
// 머무르고 싶은 높이(0 = 위, 1 = 아래). 새 생각은 위쪽, 묵은 생각은 아래로 가라앉는다.
// 좋은 기분은 오래될수록 오히려 위로 둥실 떠오른다.
const restOf = (o) => (o.bloom > 0 ? 0.15 * (1 - o.bloom) : 0.15 + o.age * 0.85)

// ---------- 소용돌이 ----------
// 블랙홀 둘레에 안쪽으로 말려 들어가는 나선 팔을 그려 두고, 구름이 다가오거나 버려질 때 돌린다.
;(function buildVortex() {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '-100 -100 200 200')
  const ARMS = 6
  const colors = ['#ffd2b0', '#cdb8ff', '#ffb3cf']
  for (let i = 0; i < ARMS; i++) {
    const base = (i / ARMS) * Math.PI * 2
    // 바깥(r=98)에서 안쪽(r=16)으로 갈수록 각도가 커지는 나선. 마디마다 굵기를 줄인다.
    let prev = null
    for (let r = 98; r >= 16; r -= 6) {
      const a = base + 2.1 * Math.log(98 / r)
      const pt = [Math.cos(a) * r, Math.sin(a) * r]
      if (prev) {
        const line = document.createElementNS(NS, 'line')
        line.setAttribute('x1', prev[0].toFixed(1))
        line.setAttribute('y1', prev[1].toFixed(1))
        line.setAttribute('x2', pt[0].toFixed(1))
        line.setAttribute('y2', pt[1].toFixed(1))
        line.setAttribute('stroke', colors[i % colors.length])
        line.setAttribute('stroke-width', (0.6 + (r / 98) * 2.6).toFixed(2))
        line.setAttribute('stroke-linecap', 'round')
        svg.appendChild(line)
      }
      prev = pt
    }
  }
  document.getElementById('vortex').appendChild(svg)
})()

// 구름 조각(반짝이)이 소용돌이를 따라 블랙홀로 빨려 들어간다
function spawnMotes(cx, cy, tint, count = 16) {
  const h = holeCenter()
  for (let i = 0; i < count; i++) {
    const m = document.createElement('div')
    m.className = 'mote'
    m.style.background = i % 3 === 0 ? '#fff' : tint
    const size = 3 + Math.random() * 5
    m.style.width = m.style.height = `${size}px`
    sky.appendChild(m)
    const sx = cx + (Math.random() - 0.5) * 120
    const sy = cy + (Math.random() - 0.5) * 70
    const r0 = Math.hypot(sx - h.x, sy - h.y)
    const a0 = Math.atan2(sy - h.y, sx - h.x)
    const frames = []
    for (let j = 0; j <= 10; j++) {
      const k = j / 10
      const r = r0 * Math.pow(1 - k, 1.4)
      const a = a0 + k * Math.PI * 2.5
      frames.push({
        transform: `translate(${h.x + Math.cos(a) * r}px, ${h.y + Math.sin(a) * r}px) scale(${1 - k * 0.8})`,
        opacity: k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.7) / 0.3,
      })
    }
    m.animate(frames, { duration: 700 + Math.random() * 400, delay: Math.random() * 250, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'both' })
      .finished.then(() => m.remove())
  }
}

let last = performance.now()
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const b = bounds()
  const hole = holeCenter()
  const list = [...bodies.values()].filter((o) => !o.gone)

  for (const o of list) {
    if (o.drag) continue
    // 방향을 조금씩 바꾼다
    o.heading += (Math.random() - 0.5) * 1.2 * dt
    const speed = SPEED * (1 - 0.55 * o.age) // 묵은 구름은 무거워서 느리다
    const tx = Math.cos(o.heading) * speed
    const ty = Math.sin(o.heading) * speed * 0.6
    // 던진 속도는 천천히 평소 속도로 돌아온다
    const k = Math.min(1, 0.9 * dt)
    o.vx += (tx - o.vx) * k
    o.vy += (ty - o.vy) * k
    // 제 높이 쪽으로 천천히 끌린다
    const restY = b.top + restOf(o) * Math.max(1, b.bottom - b.top - o.h)
    o.vy += (restY - o.y) * 0.12 * dt
  }

  // 겹친 구름 밀어내기
  for (let i = 0; i < list.length; i++) {
    const a = list[i]
    for (let j = i + 1; j < list.length; j++) {
      const c = list[j]
      const dx = c.x + c.w / 2 - (a.x + a.w / 2)
      const dy = c.y + c.h / 2 - (a.y + a.h / 2)
      const minX = (a.w + c.w) / 2 - 10
      const minY = (a.h + c.h) / 2 - 6
      const ox = minX - Math.abs(dx)
      const oy = minY - Math.abs(dy)
      if (ox > 0 && oy > 0) {
        // 덜 겹친 방향으로만 밀어서, 옆으로 또는 위아래로 비켜선다
        const sx = dx === 0 ? Math.random() - 0.5 : Math.sign(dx)
        const sy = dy === 0 ? Math.random() - 0.5 : Math.sign(dy)
        const f = 260 * dt
        let px = 0, py = 0
        if (ox / minX < oy / minY) px = sx * f * Math.min(1, ox / 40)
        else py = sy * f * Math.min(1, oy / 30)
        if (!a.drag) { a.vx -= px; a.vy -= py }
        if (!c.drag) { c.vx += px; c.vy += py }
      }
    }
  }

  for (const o of list) {
    if (o.drag) continue
    // 블랙홀 근처에는 실수로 빨려 들어가지 않게 살짝 피한다
    const cx = o.x + o.w / 2
    const cy = o.y + o.h / 2
    const hx = cx - hole.x
    const hy = cy - hole.y
    const hd = Math.hypot(hx, hy)
    const keep = hole.r + Math.max(o.w, o.h) / 2 + 10
    if (hd < keep && hd > 0) {
      o.vx += (hx / hd) * 60 * dt
      o.vy += (hy / hd) * 60 * dt
    }

    o.x += o.vx * dt
    o.y += o.vy * dt

    // 화면 가장자리에서 튕긴다
    if (o.x < EDGE) { o.x = EDGE; o.vx = Math.abs(o.vx); o.heading = Math.PI - o.heading }
    if (o.x > b.W - o.w - EDGE) { o.x = Math.max(EDGE, b.W - o.w - EDGE); o.vx = -Math.abs(o.vx); o.heading = Math.PI - o.heading }
    if (o.y < b.top) { o.y = b.top; o.vy = Math.abs(o.vy); o.heading = -o.heading }
    if (o.y > b.bottom - o.h) { o.y = Math.max(b.top, b.bottom - o.h); o.vy = -Math.abs(o.vy); o.heading = -o.heading }
  }

  for (const o of list) {
    const bob = o.drag ? 0 : Math.sin(now / 1400 + o.phase) * 4 * (1 - 0.6 * o.age)
    const d = o.drag
    const pull = d?.pull || 0
    const scale = d ? 1.06 - 0.7 * pull : 1
    o.el.style.transform = `translate3d(${o.x + (d?.px || 0)}px, ${o.y + bob + (d?.py || 0)}px, 0) rotate(${pull * 40}deg) scale(${scale})`
  }
  requestAnimationFrame(tick)
}

// ---------- 끌기 / 누르기 ----------
function attachDrag(o) {
  const el = o.el
  el.addEventListener('pointerdown', (e) => {
    if (o.gone) return
    el.setPointerCapture(e.pointerId)
    o.drag = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      offX: e.clientX - o.x,
      offY: e.clientY - o.y,
      moved: false,
      near: false,
      pull: 0,
      px: 0,
      py: 0,
      hist: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    }
  })
  el.addEventListener('pointermove', (e) => {
    const d = o.drag
    if (!d || d.id !== e.pointerId) return
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return
    if (!d.moved) { d.moved = true; el.classList.add('dragging') }
    o.x = e.clientX - d.offX
    o.y = e.clientY - d.offY
    d.hist.push({ x: e.clientX, y: e.clientY, t: performance.now() })
    if (d.hist.length > 5) d.hist.shift()
    // 블랙홀에 가까울수록(pull 0→1) 구름이 손가락보다 블랙홀 쪽으로 끌려가고, 작아지고, 돌아간다
    const h = holeCenter()
    const dist = Math.hypot(e.clientX - h.x, e.clientY - h.y)
    const zone = h.r + 120
    d.pull = dist < zone ? 1 - dist / zone : 0
    const cx = o.x + o.w / 2
    const cy = o.y + o.h / 2
    const k = d.pull * 0.75
    d.px = (h.x - cx) * k
    d.py = (h.y - cy) * k
    d.near = dist < h.r + 40
    el.classList.toggle('near', d.near)
    holeEl.classList.toggle('hungry', d.pull > 0)
    holeEl.style.setProperty('--pull', d.pull.toFixed(3))
  })
  const end = (e) => {
    const d = o.drag
    if (!d || d.id !== e.pointerId) return
    o.drag = null
    el.classList.remove('dragging', 'near')
    holeEl.classList.remove('hungry')
    holeEl.style.setProperty('--pull', '0')
    if (!d.moved) {
      if (e.type === 'pointerup') openView(o.id)
      return
    }
    if (d.near) {
      discard(o.id, d)
      return
    }
    // 던진 속도를 이어받는다
    const a = d.hist[0]
    const z = d.hist[d.hist.length - 1]
    const dt = Math.max(16, z.t - a.t) / 1000
    const cap = 700
    o.vx = Math.max(-cap, Math.min(cap, (z.x - a.x) / dt))
    o.vy = Math.max(-cap, Math.min(cap, (z.y - a.y) / dt))
    o.heading = Math.atan2(o.vy, o.vx)
  }
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
}

// ---------- 블랙홀로 보내기 ----------
let swallowing = 0 // 지금 빨려 들어가는 중인 구름 수
function discard(id, drag, motes = 16) {
  const o = bodies.get(id)
  if (!o || o.gone) return
  o.gone = true
  const h = holeCenter()
  const pull = drag?.pull || 0
  const startX = o.x + (drag?.px || 0) + o.w / 2
  const startY = o.y + (drag?.py || 0) + o.h / 2
  const r0 = Math.hypot(startX - h.x, startY - h.y)
  const a0 = Math.atan2(startY - h.y, startX - h.x)
  const s0 = drag ? 1.06 - 0.7 * pull : 1
  const rot0 = pull * 40
  // 멀리 있으면 먼저 블랙홀 가까이(반지름 rs) 날아온 다음, 1바퀴 반 돌면서 반지름과 크기가 줄어든다.
  // (큰 반지름으로 돌면 오른쪽 아래 구석이라 화면 밖으로 나가 버린다)
  const rs = Math.min(r0, 70)
  const fly = r0 > rs + 20 ? 0.35 : 0 // 날아오는 데 쓰는 시간 비율
  const frames = []
  const N = 20
  for (let i = 0; i <= N; i++) {
    const k = i / N
    let r, a
    if (k < fly) {
      const e = k / fly
      const ee = e * e * (3 - 2 * e)
      r = r0 + (rs - r0) * ee
      a = a0 + ee * 0.5
    } else {
      const q = fly ? (k - fly) / (1 - fly) : k
      r = rs * Math.pow(1 - q, 1.5)
      a = a0 + (fly ? 0.5 : 0) + q * Math.PI * 3
    }
    const x = h.x + Math.cos(a) * r - o.w / 2
    const y = h.y + Math.sin(a) * r - o.h / 2
    const s = Math.max(0.02, s0 * Math.pow(1 - k, 1.3))
    frames.push({
      transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot0 + k * 720}deg) scale(${s})`,
      opacity: k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3,
    })
  }
  holeEl.classList.add('hungry', 'swirl')
  holeEl.style.setProperty('--pull', '1')
  o.el.classList.add('sucked')
  swallowing++
  spawnMotes(startX, startY, getComputedStyle(o.el).getPropertyValue('--tint') || '#fff', motes)
  o.el.animate(frames, { duration: r0 > 110 ? 1200 : 900, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }).finished.then(() => {
    o.el.remove()
    bodies.delete(id)
    if (--swallowing === 0) {
      holeEl.style.setProperty('--pull', '0')
      holeEl.classList.remove('swirl', 'hungry')
    }
    holeEl.classList.remove('gulp')
    void holeEl.offsetWidth
    holeEl.classList.add('gulp')
    if (navigator.vibrate) navigator.vibrate(30)
  })
  // 내용은 완전히 지우고 개수만 남긴다
  state.thoughts = state.thoughts.filter((t) => t.id !== id)
  state.discarded += 1
  save()
  renderCount(true)
  renderClutter()
}

// ---------- 모두 버리기: 블랙홀을 꾹 누르면 ----------
const allSheet = $('allSheet')
const tossLabel = document.querySelector('.toss span')
let pressTimer = 0
let tipTimer = 0
holeEl.addEventListener('contextmenu', (e) => e.preventDefault())
// 꾹 누르기: 0.65초 넘게 누르면 '준비됨'(진동, 블랙홀이 커진 채 유지).
// 확인 창은 손을 뗄 때 연다. 누르고 있는 동안 창을 열면, 손을 떼는 순간의 터치가 창 안 버튼(정리됐어)에 닿을 수 있다.
let charged = false
holeEl.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  charged = false
  holeEl.classList.add('charging')
  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => {
    pressTimer = 0
    charged = true
    if (navigator.vibrate) navigator.vibrate(20)
  }, 650)
})
function resetPress() {
  clearTimeout(pressTimer)
  pressTimer = 0
  charged = false
  holeEl.classList.remove('charging')
}
holeEl.addEventListener('pointerup', () => {
  const wasCharged = charged
  const wasPressing = Boolean(pressTimer)
  resetPress()
  if (wasCharged) {
    if (state.thoughts.length === 0) return showTip('떠 있는 생각이 없어요')
    $('allNum').textContent = state.thoughts.length
    openSheet(allSheet)
  } else if (wasPressing) {
    showTip('꾹 누르면 모두 버리기') // 짧게 눌렀을 때는 사용법을 알려 준다
  }
})
holeEl.addEventListener('pointercancel', resetPress)
holeEl.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') resetPress() // 터치는 손을 뗄 때도 leave가 오므로 마우스일 때만
})
function showTip(text) {
  clearTimeout(tipTimer)
  tossLabel.textContent = text
  tossLabel.parentElement.classList.add('tip')
  tipTimer = setTimeout(() => {
    tossLabel.textContent = '생각 버리기'
    tossLabel.parentElement.classList.remove('tip')
  }, 2000)
}
$('allGo').addEventListener('click', () => {
  closeSheet(allSheet)
  // 블랙홀에 가까운 구름부터 차례로 빨려 들어간다
  const h = holeCenter()
  const list = [...bodies.values()]
    .filter((o) => !o.gone)
    .sort((a, b) => Math.hypot(a.x + a.w / 2 - h.x, a.y + a.h / 2 - h.y) - Math.hypot(b.x + b.w / 2 - h.x, b.y + b.h / 2 - h.y))
  const gap = Math.max(70, Math.min(160, 1400 / list.length))
  list.forEach((o, i) => setTimeout(() => discard(o.id, null, 8), 200 + i * gap))
})

// ---------- 시트 ----------
// 폰에서는 손을 뗀 뒤 약 0.3초 늦게 click이 한 번 더 온다. 손을 떼는 순간 창을 열면 그 click이
// 방금 열린 창의 배경(닫기)이나 버튼에 떨어지므로, 창을 연 직후 잠깐은 click을 무시한다.
let ignoreClicksUntil = 0
document.addEventListener(
  'click',
  (e) => {
    if (performance.now() < ignoreClicksUntil) {
      e.stopPropagation()
      e.preventDefault()
    }
  },
  true,
)
function openSheet(el) {
  el.hidden = false
  ignoreClicksUntil = performance.now() + 450
}
function closeSheet(el) {
  el.hidden = true
}
for (const wrap of document.querySelectorAll('.sheet-wrap')) {
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeSheet(wrap)
  })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelectorAll('.sheet-wrap').forEach(closeSheet)
})

// 쓰기
const writeSheet = $('writeSheet')
const writeText = $('writeText')
const writeSubmit = $('writeSubmit')
const moodsEl = $('moods')
let pickedMood = 'calm'
let whenTimer = 0

for (const m of MOODS) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'mood'
  btn.dataset.id = m.id
  btn.style.setProperty('--tint', m.tint === '#ffffff' ? '#f4f2fa' : m.tint)
  btn.innerHTML = `<span>${m.emo}</span><span>${m.label}</span>`
  btn.addEventListener('click', () => pickMood(m.id))
  moodsEl.appendChild(btn)
}
function pickMood(id) {
  pickedMood = id
  for (const b of moodsEl.children) b.setAttribute('aria-pressed', String(b.dataset.id === id))
}
function updateWriteState() {
  $('writeLen').textContent = [...writeText.value].length
  writeSubmit.disabled = writeText.value.trim() === ''
}

$('addBtn').addEventListener('click', () => {
  writeText.value = ''
  pickMood('calm')
  updateWriteState()
  const showWhen = () => ($('writeWhen').textContent = fmtDate(Date.now()))
  showWhen()
  clearInterval(whenTimer)
  whenTimer = setInterval(showWhen, 10_000)
  openSheet(writeSheet)
  setTimeout(() => writeText.focus(), 50)
})
writeText.addEventListener('input', updateWriteState)
$('writeForm').addEventListener('submit', (e) => {
  e.preventDefault()
  const text = writeText.value.trim()
  if (!text) return
  const t = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text,
    mood: pickedMood,
    createdAt: Date.now(),
  }
  state.thoughts.push(t)
  save()
  clearInterval(whenTimer)
  closeSheet(writeSheet)
  writeText.blur()
  makeCloud(t, true)
  renderClutter()
})

// 자세히 보기
const viewSheet = $('viewSheet')
let viewing = null
function openView(id) {
  const t = state.thoughts.find((x) => x.id === id)
  if (!t) return
  viewing = id
  const m = moodOf(t.mood)
  const badge = $('viewMood')
  badge.textContent = `${m.emo} ${m.label}`
  badge.style.setProperty('--tint', m.tint === '#ffffff' ? '#f4f2fa' : m.tint)
  $('viewWhen').textContent = fmtDate(t.createdAt)
  $('viewText').textContent = t.text
  const stage = ageOf(t.createdAt)
  $('viewAge').textContent = m.good
    ? stage >= 1
      ? `${fmtAge(t.createdAt)}부터 간직한 좋은 생각이에요. 무지개가 떴어요 🌈`
      : `${fmtAge(t.createdAt)} 띄운 좋은 생각`
    : stage >= 1
      ? `${fmtAge(t.createdAt)} 띄운, 오래 묵은 생각이에요. 이제 보내 줘도 괜찮을까요?`
      : `${fmtAge(t.createdAt)} 띄운 생각`
  openSheet(viewSheet)
}
$('viewDiscard').addEventListener('click', () => {
  closeSheet(viewSheet)
  if (viewing) setTimeout(() => discard(viewing), 150)
})

// ---------- 테스트용 예시 (개발 서버 전용) ----------
// 주소 끝에 ?demo 를 붙여 열면 단계별 먹구름 예시를 한 번 넣는다. 블랙홀로 보내면 지워진다.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
  const day = 86400000
  const samples = [
    ['demo-1', '1일 된 생각 (살짝 먹구름)', 'worry', 1.2],
    ['demo-3', '3일 된 생각 (조금 더 먹구름)', 'anxious', 3.5],
    ['demo-7', '7일 된 생각 (꽤 먹구름)', 'sad', 8],
    ['demo-15', '15일 된 생각 (먹구름, 비가 내려요)', 'angry', 16],
    ['demo-g1', '1일 된 좋은 생각 (조금 더 분홍)', 'happy', 1.2],
    ['demo-g3', '3일 된 설렘 (빛나요)', 'excited', 3.5],
    ['demo-g7', '7일 된 좋은 생각 (반짝반짝)', 'happy', 8],
    ['demo-g15', '15일 된 설렘 (무지개!)', 'excited', 16],
  ]
  for (const [id, text, mood, d] of samples) {
    if (!state.thoughts.some((t) => t.id === id)) state.thoughts.push({ id, text, mood, createdAt: Date.now() - d * day })
  }
  save()
  history.replaceState(null, '', location.pathname) // 새로고침해도 다시 넣지 않게 주소에서 ?demo를 뺀다
}

// ---------- 별똥별 ----------
// 가끔(10~25초마다) 하늘 위쪽을 가로질러 별똥별이 떨어진다. 움직임 줄이기 설정이면 띄우지 않는다.
const meteorsEl = $('meteors')
function shootStar() {
  if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const W = sky.clientWidth
    const H = sky.clientHeight
    const m = document.createElement('div')
    m.className = 'meteor'
    meteorsEl.appendChild(m)
    const x = W * (0.35 + Math.random() * 0.6)
    const y = H * (0.04 + Math.random() * 0.25)
    const dist = 220 + Math.random() * 180
    const ang = (150 + Math.random() * 20) * (Math.PI / 180) // 왼쪽 아래로
    const dx = Math.cos(ang) * dist
    const dy = Math.sin(ang) * dist
    // 꼬리는 진행 방향 반대쪽으로 뻗는다(머리가 막대의 시작점)
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 180
    m.animate(
      [
        { transform: `translate(${x}px, ${y}px) rotate(${deg}deg) scaleX(0.2)`, opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${deg}deg) scaleX(1)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.3,0,.7,1)' },
    ).finished.then(() => m.remove())
  }
  setTimeout(shootStar, 10000 + Math.random() * 15000)
}
setTimeout(shootStar, 3000 + Math.random() * 4000)

// ---------- 오프라인 (배포판에서만) ----------
// 서비스 워커를 등록해 인터넷이 없어도 열리게 한다. 새 버전이 배포되면 다시 열 때 자동으로 바뀐다.
if (import.meta.env.PROD && !DEMO && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null)
    if (!reg) return
    const hadController = Boolean(navigator.serviceWorker.controller)
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return
      reloading = true
      location.reload()
    })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {})
    })
  })
}

// ---------- 시작 ----------
for (const t of state.thoughts) makeCloud(t, false)

// 글꼴이 늦게 내려오거나 바뀌면 구름 크기를 다시 잰다
function remeasure() {
  for (const o of bodies.values()) {
    if (o.gone) continue
    drawShape(o.el, o.id)
    o.w = o.el.offsetWidth
    o.h = o.el.offsetHeight
  }
}
document.fonts?.addEventListener?.('loadingdone', remeasure)
document.fonts?.ready.then(remeasure)
renderCount(false)
renderClutter()
$('nudgeClose').addEventListener('click', () => {
  $('nudge').hidden = true
  localStorage.setItem(NUDGE_OFF, '1')
  renderEmpty()
})
requestAnimationFrame(tick)

// "3분 전" 같은 표시를 1분마다 새로 고친다
setInterval(() => {
  for (const t of state.thoughts) {
    const o = bodies.get(t.id)
    if (!o || o.gone) continue
    o.el.querySelector('.ago').textContent = fmtAge(t.createdAt)
    applyAge(o)
  }
}, 60_000)

// 화면 크기가 바뀌면 구름을 화면 안으로 다시 넣는다
window.addEventListener('resize', () => {
  const b = bounds()
  for (const o of bodies.values()) {
    o.x = Math.min(Math.max(0, o.x), Math.max(0, b.W - o.w))
    o.y = Math.min(Math.max(b.top, o.y), Math.max(b.top, b.bottom - o.h))
  }
})
