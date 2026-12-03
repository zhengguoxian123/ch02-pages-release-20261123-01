import { useEffect, useState } from 'react'

type CardSymbol = {
  name: string
  glyph: string
  tone: number
}

type MemoryCard = CardSymbol & {
  id: string
  pairId: string
}

const cardSymbols: CardSymbol[] = [
  { name: '星芒', glyph: '✦', tone: 0 },
  { name: '月牙', glyph: '☾', tone: 1 },
  { name: '菱形', glyph: '◈', tone: 2 },
  { name: '光环', glyph: '◎', tone: 3 },
  { name: '花朵', glyph: '✿', tone: 4 },
  { name: '方块', glyph: '◆', tone: 5 },
  { name: '闪电', glyph: '↯', tone: 6 },
  { name: '波浪', glyph: '≋', tone: 7 },
]

function createDeck(): MemoryCard[] {
  const deck = cardSymbols.flatMap((symbol, pairIndex) => [
    {
      ...symbol,
      id: `${pairIndex}-a`,
      pairId: `pair-${pairIndex}`,
    },
    {
      ...symbol,
      id: `${pairIndex}-b`,
      pairId: `pair-${pairIndex}`,
    },
  ])

  for (let index = deck.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    const currentCard = deck[index]
    deck[index] = deck[randomIndex]
    deck[randomIndex] = currentCard
  }

  return deck
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function MemoryGame() {
  const [cards, setCards] = useState<MemoryCard[]>(createDeck)
  const [flippedCards, setFlippedCards] = useState<number[]>([])
  const [matchedPairs, setMatchedPairs] = useState<Set<string>>(() => new Set())
  const [moves, setMoves] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)

  const isWon = matchedPairs.size === cardSymbols.length

  useEffect(() => {
    if (!isRunning || isWon) {
      return
    }

    const timer = window.setInterval(() => {
      setElapsedSeconds((currentSeconds) => currentSeconds + 1)
    }, 1000)

    return () => window.clearInterval(timer)
  }, [isRunning, isWon])

  useEffect(() => {
    if (flippedCards.length !== 2) {
      return
    }

    const [firstIndex, secondIndex] = flippedCards
    const firstCard = cards[firstIndex]
    const secondCard = cards[secondIndex]

    if (!firstCard || !secondCard) {
      setFlippedCards([])
      return
    }

    if (firstCard.pairId === secondCard.pairId) {
      const timer = window.setTimeout(() => {
        setMatchedPairs((currentPairs) => {
          const nextPairs = new Set(currentPairs)
          nextPairs.add(firstCard.pairId)
          return nextPairs
        })
        setFlippedCards([])
      }, 420)

      return () => window.clearTimeout(timer)
    }

    const timer = window.setTimeout(() => {
      setFlippedCards([])
    }, 900)

    return () => window.clearTimeout(timer)
  }, [cards, flippedCards])

  useEffect(() => {
    if (isWon) {
      setIsRunning(false)
    }
  }, [isWon])

  const resetGame = () => {
    setCards(createDeck())
    setFlippedCards([])
    setMatchedPairs(new Set())
    setMoves(0)
    setElapsedSeconds(0)
    setIsRunning(false)
    setHasStarted(false)
  }

  const handleCardClick = (index: number) => {
    const card = cards[index]

    if (
      !card ||
      matchedPairs.has(card.pairId) ||
      flippedCards.includes(index) ||
      flippedCards.length >= 2
    ) {
      return
    }

    if (!hasStarted) {
      setHasStarted(true)
    }

    if (!isRunning) {
      setIsRunning(true)
    }

    if (flippedCards.length === 1) {
      setMoves((currentMoves) => currentMoves + 1)
    }

    setFlippedCards((currentCards) => [...currentCards, index])
  }

  const statusText = isWon
    ? `全部配对完成！共 ${moves} 步，用时 ${formatTime(elapsedSeconds)}。`
    : flippedCards.length === 2
      ? '正在核对这两张卡片…'
      : flippedCards.length === 1
        ? '已翻开一张，再选择一张卡片。'
        : hasStarted
          ? '继续寻找相同图案。'
          : '点击任意卡片开始计时。'

  return (
    <section
      className="content-section memory-section reveal-section"
      id="memory"
      aria-labelledby="memory-title"
    >
      <div className="section-heading">
        <p className="section-kicker">Playground</p>
        <h2 id="memory-title">记忆翻牌</h2>
      </div>

      <div className={`memory-game${isWon ? ' is-won' : ''}`}>
        <div className="memory-panel">
          <p className="memory-copy">
            每次翻开两张卡片，找出八对相同图案。第一次翻牌时开始计时。
          </p>

          <dl className="memory-stats" aria-label="游戏数据">
            <div>
              <dt>步数</dt>
              <dd>{moves}</dd>
            </div>
            <div>
              <dt>用时</dt>
              <dd>{formatTime(elapsedSeconds)}</dd>
            </div>
            <div>
              <dt>配对</dt>
              <dd>
                {matchedPairs.size}/{cardSymbols.length}
              </dd>
            </div>
          </dl>

          <div className="memory-status">
            <span className="memory-status-dot" aria-hidden="true" />
            <p aria-live="polite">{statusText}</p>
          </div>

          <button className="button memory-reset" type="button" onClick={resetGame}>
            {isWon ? '再玩一次' : '重新开始'}
          </button>
        </div>

        <div className="memory-board" role="group" aria-label="记忆翻牌卡片">
          {cards.map((card, index) => {
            const isMatched = matchedPairs.has(card.pairId)
            const isFaceUp = isMatched || flippedCards.includes(index)

            return (
              <button
                className={`memory-card${isFaceUp ? ' is-flipped' : ''}${isMatched ? ' is-matched' : ''}`}
                key={card.id}
                type="button"
                data-tone={card.tone}
                aria-label={
                  isMatched
                    ? `${card.name}，已配对`
                    : isFaceUp
                      ? `${card.name}，已翻开`
                      : `第 ${index + 1} 张卡片，未翻开`
                }
                aria-disabled={isMatched}
                onClick={() => handleCardClick(index)}
              >
                <span className="memory-card-inner" aria-hidden="true">
                  <span className="memory-card-face memory-card-back">
                    <span className="memory-card-mark">?</span>
                  </span>
                  <span className="memory-card-face memory-card-front">
                    <span className="memory-card-glyph">{card.glyph}</span>
                    <span className="memory-card-name">{card.name}</span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default MemoryGame
