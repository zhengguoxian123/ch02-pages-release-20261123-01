// @ts-nocheck
import './avoid-game.css'
import { createGameSound } from './game-sound'

const RUN_SECONDS = 60
const STARTING_LIVES = 3
const POINTS_PER_PICKUP = 10
const PICKUP_LIFETIME = 9
const TWO_PI = Math.PI * 2
const GAME_FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const MOVEMENT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
])

let canvas
let context
let elements
let sound
let motionPreference
let prefersReducedMotion = false
let hitAnimationTimer = 0
let state
let lastTimestamp = 0
let animationFrame = 0
let focusFrame = 0
let mounted = false
let activeCleanup = null
let resizeObserver = null
let unlockCleanup = () => {}
let motionChangeHandler = null

function createInitialState() {
  return {
    phase: 'ready',
    width: 0,
    height: 0,
    dpr: 1,
    visualTime: 0,
    elapsed: 0,
    timeLeft: RUN_SECONDS,
    score: 0,
    lives: STARTING_LIVES,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    },
    keys: new Set(),
    pointer: {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      dx: 0,
      dy: 0,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    messages: [],
    stars: [],
    nextObstacle: 0.72,
    nextPickup: 1.1,
    trailClock: 0,
    invincible: 0,
    shake: 0,
    flash: 0,
    hurtPulse: 0,
    hurtX: 0,
    hurtY: 0,
  }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const randomBetween = (min, max) => min + Math.random() * (max - min)
const lerp = (from, to, amount) => from + (to - from) * amount
const distanceSquared = (ax, ay, bx, by) => {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy
}

function getUnit() {
  return clamp(Math.min(state.width, state.height) * 0.032, 10, 19)
}

function getPlayerSpeed() {
  return clamp(Math.min(state.width, state.height) * 0.94, 285, 560)
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect()
  if (rect.width < 2 || rect.height < 2) {
    return
  }

  const nextWidth = rect.width
  const nextHeight = rect.height
  const nextDpr = Math.min(window.devicePixelRatio || 1, 2)

  if (
    Math.abs(nextWidth - state.width) < 0.5 &&
    Math.abs(nextHeight - state.height) < 0.5 &&
    nextDpr === state.dpr
  ) {
    return
  }

  const previousWidth = state.width
  const previousHeight = state.height

  state.width = nextWidth
  state.height = nextHeight
  state.dpr = nextDpr
  canvas.width = Math.round(nextWidth * nextDpr)
  canvas.height = Math.round(nextHeight * nextDpr)

  if (previousWidth > 0 && previousHeight > 0) {
    const scaleX = nextWidth / previousWidth
    const scaleY = nextHeight / previousHeight

    state.player.x *= scaleX
    state.player.y *= scaleY
    state.player.vx *= scaleX
    state.player.vy *= scaleY

    for (const obstacle of state.obstacles) {
      obstacle.x *= scaleX
      obstacle.y *= scaleY
      obstacle.vx *= scaleX
      obstacle.vy *= scaleY
    }

    for (const pickup of state.pickups) {
      pickup.x *= scaleX
      pickup.y *= scaleY
      pickup.vy *= scaleY
      pickup.drift *= scaleX
    }

    for (const particle of state.particles) {
      particle.x *= scaleX
      particle.y *= scaleY
      particle.vx *= scaleX
      particle.vy *= scaleY
    }

    for (const star of state.stars) {
      star.x *= scaleX
      star.y *= scaleY
    }
  } else {
    state.player.x = state.width * 0.5
    state.player.y = state.height * 0.76
  }

  if (state.stars.length === 0) {
    seedStars()
  }
}

function seedStars() {
  const starCount = Math.round(clamp((state.width * state.height) / 12000, 28, 72))
  state.stars = Array.from({ length: starCount }, () => ({
    x: randomBetween(0, state.width),
    y: randomBetween(0, state.height),
    radius: randomBetween(0.35, 1.25),
    alpha: randomBetween(0.18, 0.68),
    phase: randomBetween(0, TWO_PI),
    twinkle: randomBetween(0.7, 2.1),
    speed: randomBetween(1.5, 7.5),
  }))
}

function updateHud(force = false) {
  const timeText = String(Math.ceil(Math.max(0, state.timeLeft))).padStart(2, '0')
  const scoreText = String(state.score).padStart(3, '0')
  const livesText = String(Math.max(0, state.lives)).padStart(2, '0')

  if (force || elements.timeValue.textContent !== timeText) {
    elements.timeValue.textContent = timeText
  }
  if (force || elements.scoreValue.textContent !== scoreText) {
    elements.scoreValue.textContent = scoreText
  }
  if (force || elements.livesValue.textContent !== livesText) {
    elements.livesValue.textContent = livesText
  }

  elements.arena.classList.toggle(
    'is-urgent',
    state.phase === 'running' && state.timeLeft <= 10 && state.timeLeft > 0,
  )
}

function bumpHud(card) {
  if (!card) {
    return
  }
  card.classList.remove('is-bump')
  void card.offsetWidth
  card.classList.add('is-bump')
}

function announce(message) {
  if (!mounted || !elements) {
    return
  }

  elements.liveStatus.textContent = ''
  window.requestAnimationFrame(() => {
    if (mounted && elements) {
      elements.liveStatus.textContent = message
    }
  })
}

function syncSoundToggle() {
  const supported = sound.supported
  const enabled = supported && sound.enabled

  elements.soundToggle.setAttribute('aria-pressed', String(enabled))
  elements.soundToggle.disabled = !supported
  elements.soundToggle.title = supported
    ? enabled
      ? '关闭声音反馈'
      : '开启声音反馈'
    : '当前浏览器不支持 Web Audio 声音反馈'
  elements.soundToggleLabel.textContent = supported
    ? enabled
      ? '声音：开'
      : '声音：关'
    : '声音：不可用'
}

function resetRun() {
  state.elapsed = 0
  state.timeLeft = RUN_SECONDS
  state.score = 0
  state.lives = STARTING_LIVES
  state.obstacles.length = 0
  state.pickups.length = 0
  state.particles.length = 0
  state.messages.length = 0
  state.keys.clear()
  state.pointer.active = false
  state.pointer.dx = 0
  state.pointer.dy = 0
  state.nextObstacle = 0.72
  state.nextPickup = 1.1
  state.trailClock = 0
  state.invincible = 0
  state.shake = 0
  state.flash = 0
  state.hurtPulse = 0
  state.player.x = state.width * 0.5
  state.player.y = state.height * 0.76
  state.player.vx = 0
  state.player.vy = 0
  elements.arena.classList.remove('is-hit')
  updateHud(true)
}

function showBriefing(shouldAnnounce = true, shouldFocus = true) {
  state.phase = 'ready'
  resetRun()
  canvas.tabIndex = -1
  elements.resultOverlay.hidden = true
  elements.startOverlay.hidden = false

  if (shouldFocus) {
    window.cancelAnimationFrame(focusFrame)
    focusFrame = window.requestAnimationFrame(() => {
      if (mounted && elements?.startButton.isConnected) {
        elements.startButton.focus({ preventScroll: true })
      }
    })
  }

  if (shouldAnnounce) {
    announce('新一轮准备。请确认规则后开始计时。')
  }
}

function startRun() {
  if (state.phase !== 'ready') {
    return
  }

  void sound.play('start', { volume: 0.82, force: true })
  resizeCanvas()
  resetRun()
  state.phase = 'running'
  canvas.tabIndex = 0
  elements.startOverlay.hidden = true
  elements.resultOverlay.hidden = true
  canvas.focus({ preventScroll: true })
  announce('游戏开始。时间 60 秒，生命 3。收集光核，躲避锋刃。光核会在 9 秒后消失。')
}

function finishRun(reason) {
  if (state.phase !== 'running') {
    return
  }

  state.phase = 'over'
  canvas.tabIndex = -1
  state.keys.clear()
  state.pointer.active = false
  state.pointer.dx = 0
  state.pointer.dy = 0
  elements.arena.classList.remove('is-urgent')
  updateHud(true)
  void sound.play(reason === 'time' ? 'complete' : 'death', {
    volume: reason === 'time' ? 0.82 : 0.52,
    force: true,
  })

  if (reason === 'time') {
    elements.resultKicker.textContent = 'Survival Complete'
    elements.resultTitle.textContent = '时间归零'
    elements.resultCopy.textContent = '你穿过了一整段暮光，带着收集到的光核抵达终点。'
  } else {
    elements.resultKicker.textContent = 'Core Signal Lost'
    elements.resultTitle.textContent = '生命耗尽'
    elements.resultCopy.textContent = '锋刃穿透了你的轨迹。记住光核的位置，再试一次。'
  }

  elements.finalScore.textContent = String(state.score).padStart(3, '0')
  elements.resultOverlay.hidden = false
  window.cancelAnimationFrame(focusFrame)
  focusFrame = window.requestAnimationFrame(() => {
    if (mounted && elements?.restartButton.isConnected) {
      elements.restartButton.focus({ preventScroll: true })
    }
  })
  announce(
    `本轮结束。${elements.resultTitle.textContent}。最终得分 ${state.score}。可选择再试一次。`,
  )
}

function updatePlayer(dt) {
  let directionX = 0
  let directionY = 0

  if (state.keys.has('ArrowLeft') || state.keys.has('KeyA')) {
    directionX -= 1
  }
  if (state.keys.has('ArrowRight') || state.keys.has('KeyD')) {
    directionX += 1
  }
  if (state.keys.has('ArrowUp') || state.keys.has('KeyW')) {
    directionY -= 1
  }
  if (state.keys.has('ArrowDown') || state.keys.has('KeyS')) {
    directionY += 1
  }

  if (state.pointer.active && directionX === 0 && directionY === 0) {
    directionX = state.pointer.dx
    directionY = state.pointer.dy
  }

  const directionLength = Math.hypot(directionX, directionY)
  if (directionLength > 1) {
    directionX /= directionLength
    directionY /= directionLength
  }

  const speed = getPlayerSpeed()
  const desiredVelocityX = directionX * speed
  const desiredVelocityY = directionY * speed
  const response = 1 - Math.exp(-14 * dt)

  state.player.vx += (desiredVelocityX - state.player.vx) * response
  state.player.vy += (desiredVelocityY - state.player.vy) * response
  state.player.x += state.player.vx * dt
  state.player.y += state.player.vy * dt

  const unit = getUnit()
  const marginX = unit * 1.55
  const marginY = unit * 1.8
  const clampedX = clamp(state.player.x, marginX, state.width - marginX)
  const clampedY = clamp(state.player.y, marginY, state.height - marginY)

  if (clampedX !== state.player.x) {
    state.player.vx = 0
  }
  if (clampedY !== state.player.y) {
    state.player.vy = 0
  }

  state.player.x = clampedX
  state.player.y = clampedY

  const movementSpeed = Math.hypot(state.player.vx, state.player.vy)
  state.trailClock -= dt
  if (movementSpeed > 70 && state.trailClock <= 0) {
    state.trailClock = 0.045
    const trailUnit = unit * randomBetween(0.12, 0.22)
    state.particles.push({
      x: state.player.x - state.player.vx * 0.035 + randomBetween(-unit * 0.18, unit * 0.18),
      y: state.player.y - state.player.vy * 0.035 + randomBetween(-unit * 0.18, unit * 0.18),
      vx: -state.player.vx * 0.08 + randomBetween(-8, 8),
      vy: -state.player.vy * 0.08 + randomBetween(-8, 8),
      life: randomBetween(0.28, 0.48),
      maxLife: 0.48,
      size: trailUnit,
      color: 'rgba(240, 163, 205, 0.9)',
      drag: 2.2,
    })
  }
}

function spawnObstacle(progress) {
  const unit = getUnit()
  const scale = randomBetween(0.74, 1.12)
  const laneCount = state.width < 520 ? 5 : 7
  const sidePadding = unit * 2.2
  const laneWidth = (state.width - sidePadding * 2) / laneCount
  const lane = Math.floor(Math.random() * laneCount)

  state.obstacles.push({
    x:
      sidePadding +
      laneWidth * (lane + 0.5) +
      randomBetween(-laneWidth * 0.2, laneWidth * 0.2),
    y: -unit * randomBetween(2.4, 4),
    vx: state.height * randomBetween(-0.034, 0.034),
    vy: state.height * lerp(0.24, 0.48, progress) * randomBetween(0.86, 1.16),
    scale,
    rotation: randomBetween(0, TWO_PI),
    spin: randomBetween(-2.4, 2.4),
    phase: randomBetween(0, TWO_PI),
    sway: unit * randomBetween(0.4, 1.1),
    variant: Math.floor(Math.random() * 3),
  })

  state.nextObstacle = randomBetween(0.58, 0.9) * lerp(1, 0.68, progress)
}

function spawnPickup() {
  const unit = getUnit()
  const laneCount = state.width < 520 ? 5 : 7
  const sidePadding = unit * 2.4
  const laneWidth = (state.width - sidePadding * 2) / laneCount
  const lane = Math.floor(Math.random() * laneCount)

  state.pickups.push({
    x:
      sidePadding +
      laneWidth * (lane + 0.5) +
      randomBetween(-laneWidth * 0.25, laneWidth * 0.25),
    y: randomBetween(unit * 2.8, state.height * 0.28),
    vy: state.height * randomBetween(0.024, 0.045),
    drift: unit * randomBetween(0.28, 0.68),
    scale: randomBetween(0.76, 0.98),
    phase: randomBetween(0, TWO_PI),
    rotation: randomBetween(0, TWO_PI),
    remaining: PICKUP_LIFETIME,
    lifetime: PICKUP_LIFETIME,
    age: 0,
  })

  state.nextPickup = randomBetween(1.3, 1.95)
}

function updateObstacles(dt) {
  const unit = getUnit()

  for (let index = state.obstacles.length - 1; index >= 0; index -= 1) {
    const obstacle = state.obstacles[index]
    obstacle.phase += dt
    obstacle.y += obstacle.vy * dt
    obstacle.x += (obstacle.vx + Math.sin(obstacle.phase * 1.7) * obstacle.sway) * dt
    obstacle.rotation += obstacle.spin * dt

    if (
      obstacle.y > state.height + unit * 5 ||
      obstacle.x < -unit * 5 ||
      obstacle.x > state.width + unit * 5
    ) {
      state.obstacles.splice(index, 1)
    }
  }
}

function updatePickups(dt) {
  const unit = getUnit()

  for (let index = state.pickups.length - 1; index >= 0; index -= 1) {
    const pickup = state.pickups[index]
    pickup.remaining -= dt
    pickup.age += dt
    pickup.y += pickup.vy * dt
    pickup.x += Math.sin(state.visualTime * 1.55 + pickup.phase) * pickup.drift * dt
    pickup.rotation += dt * 1.15

    if (pickup.remaining <= 0 || pickup.y > state.height + unit * 4) {
      if (pickup.remaining <= 0) {
        spawnBurst(pickup.x, pickup.y, 'expire')
        void sound.play('expire', { volume: 0.24 })
      }
      state.pickups.splice(index, 1)
    }
  }
}

function spawnBurst(x, y, kind) {
  const unit = getUnit()
  const isHit = kind === 'hit'
  const isExpire = kind === 'expire'
  const count = prefersReducedMotion ? 5 : isHit ? 24 : isExpire ? 8 : 15
  const palette = isHit
    ? [
        'rgba(240, 163, 205, 0.95)',
        'rgba(214, 78, 159, 0.92)',
        'rgba(255, 255, 255, 0.96)',
      ]
    : isExpire
      ? [
          'rgba(240, 163, 205, 0.42)',
          'rgba(199, 160, 255, 0.3)',
          'rgba(255, 255, 255, 0.34)',
        ]
      : [
          'rgba(255, 255, 255, 0.98)',
          'rgba(240, 163, 205, 0.94)',
          'rgba(199, 160, 255, 0.92)',
        ]

  for (let index = 0; index < count; index += 1) {
    const angle = randomBetween(0, TWO_PI)
    const force = randomBetween(isHit ? 55 : isExpire ? 16 : 38, isHit ? 195 : isExpire ? 58 : 145)
    const life = randomBetween(0.25, isHit ? 0.9 : isExpire ? 0.42 : 0.7)

    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * force,
      vy: Math.sin(angle) * force,
      life,
      maxLife: life,
      size:
        unit *
        randomBetween(
          isHit ? 0.13 : isExpire ? 0.06 : 0.1,
          isHit ? 0.3 : isExpire ? 0.14 : 0.22,
        ),
      color: palette[Math.floor(Math.random() * palette.length)],
      drag: randomBetween(2.2, 4.2),
    })
  }
}

function addMessage(x, y, text, kind) {
  const duration = kind === 'hit' ? 1.05 : 0.82
  state.messages.push({
    x,
    y,
    text,
    kind,
    life: duration,
    maxLife: duration,
  })
}

function hitPlayer() {
  if (state.phase !== 'running') {
    return
  }

  state.lives -= 1
  state.invincible = 1.3
  state.shake = prefersReducedMotion ? 0 : 9
  state.flash = prefersReducedMotion ? 0.15 : 0.62
  state.hurtPulse = 1
  state.hurtX = state.player.x
  state.hurtY = state.player.y
  spawnBurst(state.player.x, state.player.y, 'hit')
  addMessage(state.player.x, state.player.y - getUnit() * 1.6, '-1 生命', 'hit')
  void sound.play('error', { volume: 0.72 })
  updateHud()
  bumpHud(elements.livesCard)
  elements.arena.classList.remove('is-hit')
  window.clearTimeout(hitAnimationTimer)
  void elements.arena.offsetWidth
  elements.arena.classList.add('is-hit')
  hitAnimationTimer = window.setTimeout(() => {
    elements.arena.classList.remove('is-hit')
  }, 290)

  if (state.lives <= 0) {
    finishRun('lives')
  } else {
    announce(`受到撞击，还剩 ${state.lives} 点生命。`)
  }
}

function collectPickup(pickup, index) {
  state.score += POINTS_PER_PICKUP
  state.pickups.splice(index, 1)
  spawnBurst(pickup.x, pickup.y, 'collect')
  addMessage(pickup.x, pickup.y - getUnit() * 1.15, `+${POINTS_PER_PICKUP}`, 'collect')
  void sound.play('success', { volume: 0.6 })
  updateHud()
  bumpHud(elements.scoreCard)
  announce(`收集光核，得分 ${state.score}。`)
}

function updateCollisions() {
  const unit = getUnit()
  const playerRadius = unit * 0.62

  if (state.invincible <= 0) {
    for (let index = state.obstacles.length - 1; index >= 0; index -= 1) {
      const obstacle = state.obstacles[index]
      const obstacleRadius = unit * obstacle.scale * 0.58
      const collisionDistance = playerRadius + obstacleRadius

      if (
        distanceSquared(
          state.player.x,
          state.player.y,
          obstacle.x,
          obstacle.y,
        ) <
        collisionDistance * collisionDistance
      ) {
        state.obstacles.splice(index, 1)
        hitPlayer()
        if (state.phase !== 'running') {
          return
        }
        break
      }
    }
  }

  for (let index = state.pickups.length - 1; index >= 0; index -= 1) {
    const pickup = state.pickups[index]
    const pickupRadius = unit * pickup.scale * 1.3
    const collisionDistance = playerRadius + pickupRadius

    if (
      distanceSquared(
        state.player.x,
        state.player.y,
        pickup.x,
        pickup.y,
      ) <
      collisionDistance * collisionDistance
    ) {
      collectPickup(pickup, index)
    }
  }
}

function updateParticles(dt) {
  for (let index = state.particles.length - 1; index >= 0; index -= 1) {
    const particle = state.particles[index]
    particle.life -= dt

    if (particle.life <= 0) {
      state.particles.splice(index, 1)
      continue
    }

    particle.x += particle.vx * dt
    particle.y += particle.vy * dt
    const damping = Math.exp(-particle.drag * dt)
    particle.vx *= damping
    particle.vy *= damping
  }
}

function updateMessages(dt) {
  for (let index = state.messages.length - 1; index >= 0; index -= 1) {
    const message = state.messages[index]
    message.life -= dt
    message.y -= dt * (message.kind === 'hit' ? 20 : 30)

    if (message.life <= 0) {
      state.messages.splice(index, 1)
    }
  }
}

function updateStars(dt) {
  for (const star of state.stars) {
    if (!prefersReducedMotion) {
      star.y += star.speed * dt
    }
    if (star.y > state.height + 3) {
      star.y = -3
      star.x = randomBetween(0, state.width)
    }
  }
}

function updateGameplay(dt) {
  state.elapsed += dt
  state.timeLeft = Math.max(0, state.timeLeft - dt)
  state.invincible = Math.max(0, state.invincible - dt)

  const progress = clamp(state.elapsed / RUN_SECONDS, 0, 1)

  state.nextObstacle -= dt
  if (state.nextObstacle <= 0) {
    spawnObstacle(progress)
  }

  state.nextPickup -= dt
  if (state.nextPickup <= 0) {
    spawnPickup()
  }

  updatePlayer(dt)
  updateObstacles(dt)
  updatePickups(dt)
  updateCollisions()
  updateHud()

  if (state.timeLeft <= 0) {
    finishRun('time')
  }
}

function updateScene(dt) {
  state.visualTime += dt
  updateStars(dt)

  if (state.phase === 'running') {
    updateGameplay(dt)
  }

  updateParticles(dt)
  updateMessages(dt)

  state.shake = Math.max(0, state.shake - dt * 34)
  state.flash *= Math.exp(-9 * dt)
  state.hurtPulse = Math.max(0, state.hurtPulse - dt * 2.4)
}

function drawBackdrop() {
  const width = state.width
  const height = state.height
  const background = context.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, '#271844')
  background.addColorStop(0.52, '#190f2f')
  background.addColorStop(1, '#100a20')
  context.fillStyle = background
  context.fillRect(0, 0, width, height)

  const topGlow = context.createRadialGradient(
    width * 0.72,
    height * 0.08,
    0,
    width * 0.72,
    height * 0.08,
    Math.max(width, height) * 0.72,
  )
  topGlow.addColorStop(0, 'rgba(183, 78, 145, 0.22)')
  topGlow.addColorStop(0.42, 'rgba(116, 68, 171, 0.08)')
  topGlow.addColorStop(1, 'rgba(116, 68, 171, 0)')
  context.fillStyle = topGlow
  context.fillRect(0, 0, width, height)

  const lowerGlow = context.createRadialGradient(
    width * 0.2,
    height * 0.9,
    0,
    width * 0.2,
    height * 0.9,
    Math.max(width, height) * 0.55,
  )
  lowerGlow.addColorStop(0, 'rgba(97, 70, 166, 0.16)')
  lowerGlow.addColorStop(1, 'rgba(97, 70, 166, 0)')
  context.fillStyle = lowerGlow
  context.fillRect(0, 0, width, height)

  const spacing = Math.max(42, Math.min(width, height) / 9)
  context.save()
  context.strokeStyle = 'rgba(255, 255, 255, 0.032)'
  context.lineWidth = 1
  context.beginPath()
  for (let x = spacing; x < width; x += spacing) {
    context.moveTo(x, 0)
    context.lineTo(x, height)
  }
  for (let y = spacing; y < height; y += spacing) {
    context.moveTo(0, y)
    context.lineTo(width, y)
  }
  context.stroke()
  context.restore()

  context.save()
  context.strokeStyle = 'rgba(240, 163, 205, 0.085)'
  context.lineWidth = 1
  context.beginPath()
  context.ellipse(
    width * 0.18,
    height * 0.84,
    width * 0.26,
    height * 0.19,
    -0.14,
    0,
    TWO_PI,
  )
  context.stroke()
  context.strokeStyle = 'rgba(199, 160, 255, 0.06)'
  context.beginPath()
  context.ellipse(
    width * 0.84,
    height * 0.22,
    width * 0.21,
    height * 0.29,
    0.35,
    0,
    TWO_PI,
  )
  context.stroke()
  context.restore()

  for (const star of state.stars) {
    const twinkle =
      star.alpha * (0.58 + 0.42 * Math.sin(state.visualTime * star.twinkle + star.phase))
    context.fillStyle = `rgba(243, 225, 255, ${Math.max(0.08, twinkle)})`
    context.beginPath()
    context.arc(star.x, star.y, star.radius, 0, TWO_PI)
    context.fill()
  }

  const horizonY = height * 0.46
  const horizon = context.createLinearGradient(0, horizonY, width, horizonY)
  horizon.addColorStop(0, 'rgba(240, 163, 205, 0)')
  horizon.addColorStop(0.5, 'rgba(240, 163, 205, 0.08)')
  horizon.addColorStop(1, 'rgba(240, 163, 205, 0)')
  context.strokeStyle = horizon
  context.beginPath()
  context.moveTo(0, horizonY)
  context.lineTo(width, horizonY)
  context.stroke()
}

function drawPickups() {
  const unit = getUnit()

  for (const pickup of state.pickups) {
    const radius = unit * pickup.scale
    const pulse = 1 + Math.sin(state.visualTime * 3.4 + pickup.phase) * 0.08
    const appear = clamp(pickup.age / 0.28, 0, 1)
    const appearEase = 1 - Math.pow(1 - appear, 3)
    const lifeRatio = clamp(pickup.remaining / pickup.lifetime, 0, 1)
    const ringRadius = radius * 1.78
    const ringWidth = Math.max(1.4, radius * 0.14)

    context.save()
    context.translate(pickup.x, pickup.y)
    context.scale(appearEase, appearEase)

    const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius * 3.1 * pulse)
    glow.addColorStop(0, 'rgba(255, 248, 255, 0.62)')
    glow.addColorStop(0.28, 'rgba(240, 163, 205, 0.3)')
    glow.addColorStop(1, 'rgba(183, 78, 145, 0)')
    context.fillStyle = glow
    context.beginPath()
    context.arc(0, 0, radius * 3.1 * pulse, 0, TWO_PI)
    context.fill()

    context.strokeStyle = 'rgba(255, 255, 255, 0.15)'
    context.lineWidth = ringWidth
    context.beginPath()
    context.arc(0, 0, ringRadius, 0, TWO_PI)
    context.stroke()

    context.strokeStyle =
      lifeRatio < 0.28 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(240, 163, 205, 0.9)'
    context.shadowColor =
      lifeRatio < 0.28 ? 'rgba(255, 255, 255, 0.68)' : 'rgba(240, 163, 205, 0.58)'
    context.shadowBlur = radius * 0.48
    context.lineCap = 'round'
    context.beginPath()
    context.arc(0, 0, ringRadius, -Math.PI / 2, -Math.PI / 2 + TWO_PI * lifeRatio)
    context.stroke()
    context.shadowBlur = 0

    context.rotate(pickup.rotation)
    context.strokeStyle = 'rgba(255, 230, 247, 0.46)'
    context.lineWidth = 1
    context.beginPath()
    context.arc(0, 0, radius * 1.62, 0, TWO_PI)
    context.stroke()

    context.fillStyle = '#ffffff'
    context.shadowColor = 'rgba(240, 163, 205, 0.9)'
    context.shadowBlur = radius * 1.15
    context.beginPath()
    for (let point = 0; point < 8; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI) / 4
      const pointRadius = point % 2 === 0 ? radius * 1.24 : radius * 0.36
      const x = Math.cos(angle) * pointRadius
      const y = Math.sin(angle) * pointRadius
      if (point === 0) {
        context.moveTo(x, y)
      } else {
        context.lineTo(x, y)
      }
    }
    context.closePath()
    context.fill()

    context.shadowBlur = 0
    context.fillStyle = 'rgba(255, 255, 255, 0.9)'
    context.beginPath()
    context.arc(0, 0, radius * 0.27, 0, TWO_PI)
    context.fill()
    context.restore()
  }
}

function drawObstacles() {
  const unit = getUnit()

  for (const obstacle of state.obstacles) {
    const radius = unit * obstacle.scale
    const length = radius * 1.66

    context.save()
    context.translate(obstacle.x, obstacle.y)

    const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius * 2.7)
    glow.addColorStop(0, 'rgba(240, 91, 177, 0.24)')
    glow.addColorStop(0.52, 'rgba(183, 78, 145, 0.1)')
    glow.addColorStop(1, 'rgba(183, 78, 145, 0)')
    context.fillStyle = glow
    context.beginPath()
    context.arc(0, 0, radius * 2.7, 0, TWO_PI)
    context.fill()

    context.rotate(obstacle.rotation)
    const shard = context.createLinearGradient(-radius, -length, radius, length)
    shard.addColorStop(0, '#fff0f9')
    shard.addColorStop(0.32, '#ea78bc')
    shard.addColorStop(0.74, '#a84597')
    shard.addColorStop(1, '#59317d')
    context.fillStyle = shard
    context.strokeStyle = 'rgba(255, 236, 248, 0.62)'
    context.lineWidth = 1
    context.beginPath()

    if (obstacle.variant === 0) {
      context.moveTo(0, length)
      context.lineTo(-radius * 0.72, radius * 0.08)
      context.lineTo(-radius * 0.32, -length * 0.82)
      context.lineTo(radius * 0.44, -length * 0.38)
      context.lineTo(radius * 0.66, radius * 0.28)
    } else if (obstacle.variant === 1) {
      context.moveTo(0, length)
      context.lineTo(-radius * 0.42, length * 0.18)
      context.lineTo(-radius * 0.92, -radius * 0.24)
      context.lineTo(-radius * 0.22, -length * 0.68)
      context.lineTo(radius * 0.34, -length * 0.3)
      context.lineTo(radius * 0.88, radius * 0.2)
      context.lineTo(radius * 0.28, radius * 0.45)
    } else {
      context.moveTo(0, length)
      context.lineTo(-radius * 0.58, length * 0.22)
      context.lineTo(-radius * 0.46, -length * 0.44)
      context.lineTo(0, -length * 0.88)
      context.lineTo(radius * 0.66, -length * 0.18)
      context.lineTo(radius * 0.5, length * 0.3)
    }

    context.closePath()
    context.fill()
    context.stroke()

    context.strokeStyle = 'rgba(255, 255, 255, 0.64)'
    context.beginPath()
    context.moveTo(-radius * 0.08, length * 0.54)
    context.lineTo(radius * 0.06, -length * 0.48)
    context.stroke()
    context.restore()
  }
}

function drawPlayer() {
  const unit = getUnit()
  const radius = unit * 0.74
  const x = state.player.x
  const y = state.player.y
  const speed = Math.hypot(state.player.vx, state.player.vy)
  const isFlashing =
    state.invincible > 0 && Math.floor(state.visualTime * 14) % 2 === 0

  if (speed > 35) {
    context.save()
    context.strokeStyle = 'rgba(240, 163, 205, 0.24)'
    context.lineWidth = radius * 0.9
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(x - state.player.vx * 0.13, y - state.player.vy * 0.13)
    context.lineTo(x, y)
    context.stroke()
    context.restore()
  }

  context.save()
  context.globalAlpha = isFlashing ? 0.44 : 1
  context.translate(x, y)

  const halo = context.createRadialGradient(0, 0, 0, 0, 0, radius * 3.4)
  halo.addColorStop(0, 'rgba(255, 245, 252, 0.52)')
  halo.addColorStop(0.28, 'rgba(240, 163, 205, 0.25)')
  halo.addColorStop(1, 'rgba(183, 78, 145, 0)')
  context.fillStyle = halo
  context.beginPath()
  context.arc(0, 0, radius * 3.4, 0, TWO_PI)
  context.fill()

  context.strokeStyle = 'rgba(255, 230, 247, 0.74)'
  context.lineWidth = 1.3
  context.beginPath()
  context.arc(0, 0, radius * 1.72, state.visualTime * 2.2, state.visualTime * 2.2 + 1.7)
  context.stroke()
  context.strokeStyle = 'rgba(199, 160, 255, 0.54)'
  context.beginPath()
  context.arc(
    0,
    0,
    radius * 2.08,
    -state.visualTime * 1.7,
    -state.visualTime * 1.7 + 1.25,
  )
  context.stroke()

  if (state.invincible > 0) {
    context.strokeStyle = 'rgba(255, 255, 255, 0.58)'
    context.setLineDash([radius * 0.45, radius * 0.42])
    context.beginPath()
    context.arc(0, 0, radius * 2.5, state.visualTime * 3, state.visualTime * 3 + TWO_PI)
    context.stroke()
    context.setLineDash([])
  }

  const body = context.createLinearGradient(0, -radius, radius, radius)
  body.addColorStop(0, '#ffffff')
  body.addColorStop(0.52, '#f6c6e1')
  body.addColorStop(1, '#b74e91')
  context.fillStyle = body
  context.shadowColor = 'rgba(240, 163, 205, 0.72)'
  context.shadowBlur = radius * 1.25
  context.beginPath()
  context.moveTo(0, -radius * 1.18)
  context.lineTo(radius * 0.72, 0)
  context.lineTo(0, radius * 1.18)
  context.lineTo(-radius * 0.72, 0)
  context.closePath()
  context.fill()
  context.shadowBlur = 0

  context.fillStyle = '#3b1d52'
  context.beginPath()
  context.moveTo(0, -radius * 0.5)
  context.lineTo(radius * 0.28, 0)
  context.lineTo(0, radius * 0.5)
  context.lineTo(-radius * 0.28, 0)
  context.closePath()
  context.fill()

  context.fillStyle = '#ffffff'
  context.beginPath()
  context.arc(0, -radius * 0.06, radius * 0.15, 0, TWO_PI)
  context.fill()
  context.restore()
}

function drawParticles() {
  for (const particle of state.particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1)
    context.globalAlpha = alpha
    context.fillStyle = particle.color
    context.beginPath()
    context.arc(particle.x, particle.y, particle.size * (0.45 + alpha * 0.55), 0, TWO_PI)
    context.fill()
  }
  context.globalAlpha = 1
}

function drawHurtPulse() {
  if (state.hurtPulse <= 0) {
    return
  }

  const unit = getUnit()
  const progress = 1 - state.hurtPulse
  const radius = unit * (1.4 + progress * 3.2)

  context.save()
  context.globalAlpha = state.hurtPulse * 0.7
  context.strokeStyle = 'rgba(255, 224, 245, 0.92)'
  context.lineWidth = Math.max(1.2, unit * 0.14 * state.hurtPulse)
  context.beginPath()
  context.arc(state.hurtX, state.hurtY, radius, 0, TWO_PI)
  context.stroke()
  context.strokeStyle = 'rgba(183, 78, 145, 0.62)'
  context.beginPath()
  context.arc(state.hurtX, state.hurtY, radius * 0.82, 0, TWO_PI)
  context.stroke()
  context.restore()
}

function drawMessages() {
  if (state.messages.length === 0) {
    return
  }

  const unit = getUnit()
  context.save()
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `700 ${Math.round(unit * 0.94)}px ${GAME_FONT}`

  for (const message of state.messages) {
    const alpha = clamp(message.life / message.maxLife, 0, 1)
    context.globalAlpha = Math.min(1, alpha * 1.35)
    context.fillStyle = message.kind === 'hit' ? '#ffffff' : '#f7c9e4'
    context.shadowColor =
      message.kind === 'hit' ? 'rgba(240, 80, 165, 0.95)' : 'rgba(240, 163, 205, 0.92)'
    context.shadowBlur = unit * 0.85
    context.fillText(message.text, message.x, message.y)
  }

  context.restore()
}

function drawVignette() {
  const width = state.width
  const height = state.height
  const vignette = context.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.24,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  )
  vignette.addColorStop(0, 'rgba(10, 5, 20, 0)')
  vignette.addColorStop(0.65, 'rgba(10, 5, 20, 0.08)')
  vignette.addColorStop(1, 'rgba(8, 4, 17, 0.58)')
  context.fillStyle = vignette
  context.fillRect(0, 0, width, height)

  if (state.flash > 0.01) {
    context.fillStyle = `rgba(216, 80, 164, ${state.flash * 0.2})`
    context.fillRect(0, 0, width, height)
  }
}

function drawScene() {
  if (state.width <= 0 || state.height <= 0) {
    return
  }

  context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0)
  context.clearRect(0, 0, state.width, state.height)
  drawBackdrop()

  const shakeX = state.shake > 0 ? randomBetween(-state.shake, state.shake) : 0
  const shakeY = state.shake > 0 ? randomBetween(-state.shake, state.shake) : 0

  context.save()
  context.translate(shakeX, shakeY)
  drawPickups()
  drawObstacles()
  drawPlayer()
  drawHurtPulse()
  drawParticles()
  drawMessages()
  context.restore()

  drawVignette()
}

function handleKeyDown(event) {
  if (!MOVEMENT_CODES.has(event.code)) {
    return
  }

  if (state.phase !== 'running') {
    return
  }

  event.preventDefault()
  state.pointer.active = false
  state.pointer.dx = 0
  state.pointer.dy = 0
  state.keys.add(event.code)
}

function handleKeyUp(event) {
  state.keys.delete(event.code)
}

function updatePointerVector(event) {
  const rect = canvas.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * state.width
  const y = ((event.clientY - rect.top) / rect.height) * state.height
  const maxTravel = clamp(Math.min(state.width, state.height) * 0.13, 34, 72)
  let dx = (x - state.pointer.startX) / maxTravel
  let dy = (y - state.pointer.startY) / maxTravel
  const length = Math.hypot(dx, dy)

  if (length < 0.14) {
    dx = 0
    dy = 0
  } else if (length > 1) {
    dx /= length
    dy /= length
  }

  state.pointer.dx = dx
  state.pointer.dy = dy
}

function handlePointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return
  }

  if (state.phase !== 'running') {
    return
  }

  event.preventDefault()
  const rect = canvas.getBoundingClientRect()
  state.keys.clear()
  state.pointer.active = true
  state.pointer.pointerId = event.pointerId
  state.pointer.startX = ((event.clientX - rect.left) / rect.width) * state.width
  state.pointer.startY = ((event.clientY - rect.top) / rect.height) * state.height
  state.pointer.dx = 0
  state.pointer.dy = 0
  canvas.focus({ preventScroll: true })

  try {
    canvas.setPointerCapture(event.pointerId)
  } catch {
    // Pointer capture is an enhancement; movement still works without it.
  }
}

function handlePointerMove(event) {
  if (!state.pointer.active || event.pointerId !== state.pointer.pointerId) {
    return
  }
  event.preventDefault()
  updatePointerVector(event)
}

function clearPointer(event) {
  if (event.pointerId !== state.pointer.pointerId) {
    return
  }
  state.pointer.active = false
  state.pointer.pointerId = null
  state.pointer.dx = 0
  state.pointer.dy = 0
}

function gameLoop(timestamp) {
  if (!mounted) {
    return
  }

  animationFrame = window.requestAnimationFrame(gameLoop)
  const delta = clamp((timestamp - lastTimestamp) / 1000, 0, 0.05)
  lastTimestamp = timestamp

  if (document.hidden) {
    return
  }

  updateScene(delta)
  drawScene()
}

function clearInputState() {
  if (!state) {
    return
  }

  state.keys.clear()
  state.pointer.active = false
  state.pointer.dx = 0
  state.pointer.dy = 0
}

function handleWindowBlur() {
  clearInputState()
}

function handleVisibilityChange() {
  if (!mounted) {
    return
  }

  lastTimestamp = performance.now()
  if (document.hidden) {
    clearInputState()
  }
}

function handleRestartClick() {
  void sound.play('select', { volume: 0.55, force: true })
  showBriefing(true, true)
}

function handleSoundToggleClick() {
  sound.toggle()
  syncSoundToggle()
}

function handleMotionPreferenceChange(event) {
  prefersReducedMotion = event.matches
}

export function mountAvoidGame(root) {
  if (!(root instanceof HTMLElement)) {
    throw new Error('The avoidance game root could not be initialized.')
  }

  activeCleanup?.()

  const nextCanvas = root.querySelector('#gameCanvas')
  const nextContext = nextCanvas?.getContext('2d')
  const nextElements = {
    arena: root.querySelector('#arenaShell'),
    timeValue: root.querySelector('#timeValue'),
    scoreValue: root.querySelector('#scoreValue'),
    livesValue: root.querySelector('#livesValue'),
    timeCard: root.querySelector('.hud-card--time'),
    scoreCard: root.querySelector('.hud-card--score'),
    livesCard: root.querySelector('.hud-card--lives'),
    startOverlay: root.querySelector('#startOverlay'),
    resultOverlay: root.querySelector('#resultOverlay'),
    resultKicker: root.querySelector('#resultKicker'),
    resultTitle: root.querySelector('#resultTitle'),
    resultCopy: root.querySelector('#resultCopy'),
    finalScore: root.querySelector('#finalScore'),
    soundToggle: root.querySelector('#soundToggle'),
    soundToggleLabel: root.querySelector('#soundToggleLabel'),
    startButton: root.querySelector('#startButton'),
    restartButton: root.querySelector('#restartButton'),
    liveStatus: root.querySelector('#liveStatus'),
  }

  if (!nextCanvas || !nextContext || Object.values(nextElements).some((element) => !element)) {
    throw new Error('The avoidance game markup is incomplete.')
  }

  canvas = nextCanvas
  context = nextContext
  elements = nextElements
  state = createInitialState()
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  prefersReducedMotion = motionPreference.matches
  hitAnimationTimer = 0
  mounted = true

  sound = createGameSound({
    baseUrl: new URL('assets/sounds/', document.baseURI),
    volume: 0.62,
    storageKey: 'temporal-arcade-sound-enabled',
    sounds: {
      expire: 'ui-select.wav',
      death: 'complete.wav',
    },
    throttleMs: {
      select: 80,
      expire: 120,
      success: 100,
      error: 180,
      start: 400,
      complete: 700,
      death: 700,
    },
  })

  unlockCleanup = sound.bindUnlock()
  void sound.preload()

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  window.addEventListener('blur', handleWindowBlur)
  window.addEventListener('resize', resizeCanvas, { passive: true })

  canvas.addEventListener('pointerdown', handlePointerDown)
  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerup', clearPointer)
  canvas.addEventListener('pointercancel', clearPointer)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  elements.startButton.addEventListener('click', startRun)
  elements.restartButton.addEventListener('click', handleRestartClick)
  elements.soundToggle.addEventListener('click', handleSoundToggleClick)

  motionChangeHandler = handleMotionPreferenceChange
  if (typeof motionPreference.addEventListener === 'function') {
    motionPreference.addEventListener('change', motionChangeHandler)
  } else {
    motionPreference.addListener(motionChangeHandler)
  }

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resizeCanvas)
    resizeObserver.observe(elements.arena)
  }

  resizeCanvas()
  syncSoundToggle()
  showBriefing(false, false)
  lastTimestamp = performance.now()
  animationFrame = window.requestAnimationFrame(gameLoop)

  const cleanup = () => {
    if (!mounted) {
      return
    }

    mounted = false
    window.cancelAnimationFrame(animationFrame)
    window.cancelAnimationFrame(focusFrame)
    window.clearTimeout(hitAnimationTimer)
    window.removeEventListener('keydown', handleKeyDown)
    window.removeEventListener('keyup', handleKeyUp)
    window.removeEventListener('blur', handleWindowBlur)
    window.removeEventListener('resize', resizeCanvas)

    canvas?.removeEventListener('pointerdown', handlePointerDown)
    canvas?.removeEventListener('pointermove', handlePointerMove)
    canvas?.removeEventListener('pointerup', clearPointer)
    canvas?.removeEventListener('pointercancel', clearPointer)
    document.removeEventListener('visibilitychange', handleVisibilityChange)

    elements?.startButton.removeEventListener('click', startRun)
    elements?.restartButton.removeEventListener('click', handleRestartClick)
    elements?.soundToggle.removeEventListener('click', handleSoundToggleClick)

    if (motionPreference && motionChangeHandler) {
      if (typeof motionPreference.removeEventListener === 'function') {
        motionPreference.removeEventListener('change', motionChangeHandler)
      } else {
        motionPreference.removeListener(motionChangeHandler)
      }
    }

    resizeObserver?.disconnect()
    resizeObserver = null
    unlockCleanup()
    unlockCleanup = () => {}
    sound?.destroy()

    if (activeCleanup === cleanup) {
      activeCleanup = null
    }

    state = undefined
    elements = undefined
    canvas = undefined
    context = undefined
    sound = undefined
    motionPreference = undefined
    motionChangeHandler = null
  }

  activeCleanup = cleanup
  return cleanup
}
