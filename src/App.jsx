import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const GAME_STATES = {
  IDLE: 'IDLE',
  PHASE_1_MIXER: 'PHASE_1_MIXER',
  PHASE_2_LASER: 'PHASE_2_LASER',
  PHASE_3_SLOT: 'PHASE_3_SLOT',
  WINNER: 'WINNER',
}

const PHASE_SEQUENCE = [
  GAME_STATES.IDLE,
  GAME_STATES.PHASE_1_MIXER,
  GAME_STATES.PHASE_2_LASER,
  GAME_STATES.PHASE_3_SLOT,
  GAME_STATES.WINNER,
]

const BUBBLE_COLORS = [
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
  'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)',
  'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
  'linear-gradient(135deg, #fddb92 0%, #d1fdff 100%)',
  'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
]

const PHASE_DETAILS = {
  [GAME_STATES.IDLE]: {
    label: '待機 · 輸入菜單',
    description: '新增至少兩種食物，準備接受命運的安排。',
  },
  [GAME_STATES.PHASE_1_MIXER]: {
    label: '階段 1 · 霓虹攪拌器',
    description: '所有食物被投入能量攪拌器，順序被瘋狂打亂。',
  },
  [GAME_STATES.PHASE_2_LASER]: {
    label: '階段 2 · 激光裁決',
    description: '高能激光掃描候選者，只留下最閃耀的選項。',
  },
  [GAME_STATES.PHASE_3_SLOT]: {
    label: '階段 3 · 銀河拉霸',
    description: '命運拉霸待命，手動啟動以決定今晚佳餚。',
  },
  [GAME_STATES.WINNER]: {
    label: '勝者 · 今晚就吃它',
    description: '霓虹神諭已定，不能反悔！',
  },
}

const createCandidateObjects = (labels) => {
  const stamp = Date.now()
  return labels.map((label, index) => ({
    id: `candidate-${stamp}-${index}-${Math.random().toString(16).slice(2)}`,
    label,
    isZapping: false,
  }))
}

function App() {
  const [foods, setFoods] = useState(['福客亭', 'A華滷味', '溫州大餛飩', '七樂燒臘','歐趴雞肉','御便當','高麗元','優米自助餐','涼麵','輕時光','小熊廚房','小木屋鬆餅'])
  const [phaseCandidates, setPhaseCandidates] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [gameState, setGameState] = useState(GAME_STATES.IDLE)
  const [displayPick, setDisplayPick] = useState(null)
  const [winner, setWinner] = useState(null)
  const [phaseOneBubbles, setPhaseOneBubbles] = useState([])
  const [slotItems, setSlotItems] = useState([])
  const [isSlotSpinning, setIsSlotSpinning] = useState(false)
  const [phaseOneReady, setPhaseOneReady] = useState(false)
  const [phaseTwoReady, setPhaseTwoReady] = useState(false)
  const [phaseOneSurvivors, setPhaseOneSurvivors] = useState([])
  const slotIntervalRef = useRef(null)
  const phaseOneSourceRef = useRef([])

  const hasEnoughFoods = foods.length >= 2
  const editingLocked = gameState !== GAME_STATES.IDLE
  const currentPhaseIndex = useMemo(
    () => PHASE_SEQUENCE.indexOf(gameState),
    [gameState],
  )

  const activePool = phaseCandidates.length
    ? phaseCandidates.map((item) => item.label)
    : foods

  const randomFood = () => {
    if (!activePool.length) return null
    const randomIndex = Math.floor(Math.random() * activePool.length)
    return activePool[randomIndex]
  }

  const handleAddFood = (event) => {
    event?.preventDefault()
    const trimmed = inputValue.trim()
    if (!trimmed || editingLocked) return
    if (foods.includes(trimmed)) return
    setFoods((prev) => [...prev, trimmed])
    setInputValue('')
  }

  const handleRemoveFood = (targetIndex) => {
    if (editingLocked) return
    setFoods((prev) => prev.filter((_, index) => index !== targetIndex))
  }

  const updatePhaseCandidatesFromLabels = (nextLabels) => {
    setPhaseCandidates((prev) => {
      const prevLabels = prev.map((item) => item.label)
      const sameLength = prevLabels.length === nextLabels.length
      const sameOrder =
        sameLength &&
        prevLabels.every((label, index) => label === nextLabels[index])
      return sameOrder ? prev : createCandidateObjects(nextLabels)
    })
  }

  const handleStart = () => {
    if (!hasEnoughFoods || editingLocked) return
    setWinner(null)
    setDisplayPick(null)
    phaseOneSourceRef.current = [...foods]
    setPhaseCandidates(createCandidateObjects(foods))
    setIsSlotSpinning(false)
    setSlotItems([])
    setPhaseOneSurvivors([])
    setPhaseOneReady(false)
    setPhaseTwoReady(false)
    setGameState(GAME_STATES.PHASE_1_MIXER)
  }

  const handleReset = () => {
    setGameState(GAME_STATES.IDLE)
    setDisplayPick(null)
    setWinner(null)
    setPhaseCandidates([])
    setPhaseOneBubbles([])
    setSlotItems([])
    setIsSlotSpinning(false)
    setPhaseOneSurvivors([])
    setPhaseOneReady(false)
    setPhaseTwoReady(false)
    phaseOneSourceRef.current = []
  }

  const handleSpinSlot = () => {
    if (gameState !== GAME_STATES.PHASE_3_SLOT || isSlotSpinning) return
    setWinner(null)
    setDisplayPick(null)
    setIsSlotSpinning(true)
  }

  useEffect(() => {
    if (gameState !== GAME_STATES.PHASE_1_MIXER) {
      setPhaseOneBubbles([])
      return undefined
    }

    setPhaseOneReady(false)
    const sourceList = phaseOneSourceRef.current.length
      ? phaseOneSourceRef.current
      : foods

    if (sourceList.length === 0) {
      setGameState(GAME_STATES.IDLE)
      return undefined
    }

    const initialBubbles = sourceList.map((food, index) => ({
      id: `${food}-${index}-${Date.now()}-${Math.random()}`,
      label: food,
      color: BUBBLE_COLORS[index % BUBBLE_COLORS.length],
      left: 12 + Math.random() * 70,
      top: 10 + Math.random() * 60,
      delay: Math.random() * 0.8,
    }))
    setPhaseOneBubbles(initialBubbles)

    const eliminationTimer = setTimeout(() => {
      setPhaseOneBubbles((prev) => {
        if (!prev.length) return prev
        const desiredSurvivors = Math.max(
          1,
          Math.ceil(sourceList.length / 2),
        )
        const shuffled = [...prev].sort(() => Math.random() - 0.5)
        const survivors = shuffled.slice(0, desiredSurvivors)
        const survivorIds = new Set(survivors.map((bubble) => bubble.id))
        const survivorsOrdered = prev.filter((bubble) =>
          survivorIds.has(bubble.id),
        )
        const survivorLabels = survivorsOrdered.map((bubble) => bubble.label)
        updatePhaseCandidatesFromLabels(survivorLabels)
        phaseOneSourceRef.current = survivorLabels
        setPhaseOneSurvivors(survivorLabels)
        setPhaseOneReady(true)
        return survivorsOrdered
      })
    }, 3000)

    return () => {
      clearTimeout(eliminationTimer)
    }
  }, [gameState, foods])

  useEffect(() => {
    if (gameState !== GAME_STATES.PHASE_2_LASER) return undefined
    if (phaseTwoReady) return undefined
    if (phaseCandidates.length <= 3) return undefined

    const zapInterval = setInterval(() => {
      setPhaseCandidates((prev) => {
        if (prev.length <= 3) return prev
        const available = prev.filter((item) => !item.isZapping)
        if (!available.length) return prev
        const target =
          available[Math.floor(Math.random() * available.length)]
        return prev.map((item) =>
          item.id === target.id ? { ...item, isZapping: true } : item,
        )
      })
    }, 1000)

    return () => clearInterval(zapInterval)
  }, [gameState, phaseCandidates.length])

  useEffect(() => {
    if (gameState !== GAME_STATES.PHASE_2_LASER) return undefined
    if (!phaseCandidates.some((item) => item.isZapping)) return undefined

    const cleanupTimer = setTimeout(() => {
      setPhaseCandidates((prev) => prev.filter((item) => !item.isZapping))
    }, 480)

    return () => clearTimeout(cleanupTimer)
  }, [gameState, phaseCandidates])

  useEffect(() => {
    if (gameState !== GAME_STATES.PHASE_2_LASER) return undefined

    if (phaseCandidates.length <= 3) {
      const labels = phaseCandidates.map((candidate) => candidate.label)
      setSlotItems(labels)
      setIsSlotSpinning(false)
      setDisplayPick(null)
      if (!phaseTwoReady) {
        setPhaseTwoReady(true)
      }
    } else if (!phaseCandidates.length && !phaseTwoReady) {
      setSlotItems([])
      setPhaseTwoReady(true)
    } else {
      setPhaseTwoReady(false)
    }

    return undefined
  }, [gameState, phaseCandidates, phaseTwoReady])
  const handleAdvanceToLaser = () => {
    if (!phaseOneReady || gameState !== GAME_STATES.PHASE_1_MIXER) return
    setPhaseOneReady(false)
    setPhaseTwoReady(false)
    setGameState(GAME_STATES.PHASE_2_LASER)
  }

  const handleAdvanceToSlot = () => {
    if (!phaseTwoReady || gameState !== GAME_STATES.PHASE_2_LASER) return
    setGameState(GAME_STATES.PHASE_3_SLOT)
  }


  useEffect(() => {
    if (gameState !== GAME_STATES.PHASE_3_SLOT || !isSlotSpinning) {
      if (slotIntervalRef.current) {
        clearInterval(slotIntervalRef.current)
        slotIntervalRef.current = null
      }
      return undefined
    }

    const reelPool =
      slotItems.length > 0
        ? slotItems
        : activePool.length > 0
          ? activePool
          : foods

    if (!reelPool.length) {
      setIsSlotSpinning(false)
      setGameState(GAME_STATES.IDLE)
      return undefined
    }

    setDisplayPick(null)
    let tick = 0
    slotIntervalRef.current = setInterval(() => {
      setDisplayPick(reelPool[tick % reelPool.length])
      tick += 1
    }, 140)

    const finishTimeout = setTimeout(() => {
      if (slotIntervalRef.current) {
        clearInterval(slotIntervalRef.current)
        slotIntervalRef.current = null
      }
      const finalPick =
        reelPool[Math.floor(Math.random() * reelPool.length)]
      setDisplayPick(finalPick)
      setWinner(finalPick)
      setIsSlotSpinning(false)
      setGameState(GAME_STATES.WINNER)
    }, 3200)

    return () => {
      if (slotIntervalRef.current) {
        clearInterval(slotIntervalRef.current)
        slotIntervalRef.current = null
      }
      clearTimeout(finishTimeout)
    }
  }, [gameState, isSlotSpinning, slotItems, activePool.length, foods])

  useEffect(() => {
    if (gameState !== GAME_STATES.WINNER) return
    slotIntervalRef.current = null
  }, [gameState])

  useEffect(() => {
    if (gameState !== GAME_STATES.WINNER || !winner) return undefined
    const duration = 1200
    const end = Date.now() + duration

    const frame = () => {
      confetti({
        particleCount: 28,
        spread: 70,
        origin: { y: 0.6 },
        scalar: 0.9,
        ticks: 120,
      })
      if (Date.now() < end) {
        requestAnimationFrame(frame)
      }
    }
    frame()
    return undefined
  }, [gameState, winner])

  const phaseStatusClass = (phaseIndex) => {
    if (phaseIndex < currentPhaseIndex) return 'done'
    if (phaseIndex === currentPhaseIndex) return 'active'
    return 'upcoming'
  }

  return (
    <div className="app">
      <header>
        <p className="eyebrow">Neon Food Decider</p>
        <h1>今晚吃點酷的</h1>
        <p className="subtitle">
          輸入候選食物，按下開始鍵，跟著霓虹機台完成三階段抽選。
        </p>
      </header>

      <section className="control-panel">
        <form className="input-row" onSubmit={handleAddFood}>
          <input
            type="text"
            placeholder="輸入食物，例如：砂鍋、漢堡..."
            value={inputValue}
            disabled={editingLocked}
            onChange={(event) => setInputValue(event.target.value)}
          />
          <button type="submit" disabled={editingLocked || !inputValue.trim()}>
            新增
        </button>
        </form>
        <p className="helper-text">
          {editingLocked
            ? '抽選進行中，暫時無法編輯列表。'
            : '可自由增刪，至少保留兩個選項。'}
        </p>

        <ul className="food-list">
          {foods.map((food, index) => (
            <li key={`${food}-${index}`} className="food-chip">
              <span>{food}</span>
              <button
                type="button"
                className="remove-btn"
                onClick={() => handleRemoveFood(index)}
                aria-label={`刪除 ${food}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {!foods.length && <p className="empty-state">列表空空的，快新增吧！</p>}
      </section>

      <section className="phase-tracker">
        {PHASE_SEQUENCE.map((phase, index) => (
          <div
            key={phase}
            className={`phase-step ${phaseStatusClass(index)}`}
          >
            <span className="phase-step__label">
              {PHASE_DETAILS[phase].label}
            </span>
      </div>
        ))}
      </section>

      <section className="phase-display">
        <p className="phase-name">{PHASE_DETAILS[gameState].label}</p>
        <p className="phase-description">
          {PHASE_DETAILS[gameState].description}
        </p>

        <div className={`phase-visual phase-${gameState.toLowerCase()}`}>
          {gameState === GAME_STATES.IDLE && (
            <div className="idle-placeholder">
              <span role="img" aria-label="joystick">
                🕹️
              </span>
              <p>等待啟動...</p>
            </div>
          )}

          {gameState === GAME_STATES.PHASE_1_MIXER && (
            <BubbleMixer bubbles={phaseOneBubbles} />
          )}

          {gameState === GAME_STATES.PHASE_2_LASER && (
            <LaserGrid items={phaseCandidates} />
          )}

          {(gameState === GAME_STATES.PHASE_3_SLOT ||
            gameState === GAME_STATES.WINNER) && (
            <SlotMachine
              items={slotItems}
              displayValue={displayPick}
              isSpinning={isSlotSpinning}
              onSpin={handleSpinSlot}
              canSpin={
                gameState === GAME_STATES.PHASE_3_SLOT &&
                !isSlotSpinning &&
                slotItems.length > 0
              }
              phaseActive={gameState === GAME_STATES.PHASE_3_SLOT}
            />
          )}

          {gameState === GAME_STATES.WINNER && winner && (
            <div className="winner-card">
              <p>胜者</p>
              <strong>{winner}</strong>
            </div>
          )}
        </div>

        {gameState === GAME_STATES.PHASE_1_MIXER && (
          <>
            <StageSummary
              title="攪拌器篩選結果"
              description="系統保留 50% 候選，待確認後進入激光裁決。"
              items={phaseOneSurvivors}
              pending={!phaseOneReady}
            />
            <button
              type="button"
              className="phase-advance-btn"
              onClick={handleAdvanceToLaser}
              disabled={!phaseOneReady}
            >
              前往激光裁決
            </button>
          </>
        )}

        {gameState === GAME_STATES.PHASE_2_LASER && (
          <>
            <StageSummary
              title="激光裁決結果"
              description="激光清除候選，僅保留最後三人進入拉霸。"
              items={phaseTwoReady ? slotItems : []}
              pending={!phaseTwoReady}
            />
            <button
              type="button"
              className="phase-advance-btn"
              onClick={handleAdvanceToSlot}
              disabled={!phaseTwoReady}
            >
              進入銀河拉霸
            </button>
          </>
        )}
      </section>

      <section className="actions">
        <button
          type="button"
          onClick={handleStart}
          disabled={!hasEnoughFoods || editingLocked}
          className="primary"
        >
          開始
        </button>
        <button type="button" onClick={handleReset} className="ghost">
          重置
        </button>
      </section>
    </div>
  )
}

export default App

function BubbleMixer({ bubbles }) {
  return (
    <div className="bubble-stage">
      <AnimatePresence>
        {bubbles.map((bubble, index) => (
          <motion.div
            key={bubble.id}
            className="bubble"
            style={{
              background: bubble.color,
              left: `${bubble.left}%`,
              top: `${bubble.top}%`,
            }}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{
              scale: 1,
              opacity: 1,
              y: [0, -18, 8, -12, 0],
            }}
            transition={{
              scale: { duration: 0.6, delay: bubble.delay },
              opacity: { duration: 0.6, delay: bubble.delay },
              y: {
                repeat: Infinity,
                repeatType: 'mirror',
                duration: 3.2 + (index % 3) * 0.5,
                ease: 'easeInOut',
                delay: bubble.delay,
              },
            }}
            exit={{ scale: 0, opacity: 0, transition: { duration: 0.5 } }}
          >
            <span>{bubble.label}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function LaserGrid({ items }) {
  return (
    <div className="laser-stage">
      <div className="laser-line" />
      <div className="laser-grid">
        <AnimatePresence>
          {items.map((item) => (
            <motion.div
              layout
              key={item.id}
              className="laser-item"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{
                scale: item.isZapping ? [1, 1.1, 0.95] : 1,
                opacity: item.isZapping ? [1, 1, 0.4] : 1,
                backgroundColor: item.isZapping
                  ? 'rgba(255, 0, 77, 0.35)'
                  : 'rgba(255, 255, 255, 0.05)',
                borderColor: item.isZapping
                  ? 'rgba(255, 0, 77, 0.8)'
                  : 'rgba(255, 255, 255, 0.15)',
                boxShadow: item.isZapping
                  ? '0 0 25px rgba(255, 0, 77, 0.7)'
                  : '0 6px 14px rgba(0, 0, 0, 0.35)',
              }}
              transition={{ duration: item.isZapping ? 0.45 : 0.3 }}
              exit={{ scale: 0, opacity: 0, transition: { duration: 0.25 } }}
            >
              {item.label}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

function SlotMachine({
  items,
  displayValue,
  isSpinning,
  onSpin,
  canSpin,
  phaseActive,
}) {
  const survivors =
    items.length >= 1 ? items : ['???', '???', '???']

  return (
    <div className="slot-machine">
      <div className="slot-machine__survivors">
        {survivors.map((item, index) => (
          <span key={`${item}-${index}`} className="slot-chip">
            {item}
          </span>
        ))}
      </div>
      <div className="slot-machine__window">
        <motion.div
          key={`${displayValue ?? '???'}-${isSpinning}`}
          className="slot-value"
          animate={{
            y: isSpinning ? [-10, 10, -6, 0] : 0,
            scale: isSpinning ? [1, 1.05, 1] : 1,
          }}
          transition={{
            repeat: isSpinning ? Infinity : 0,
            duration: 0.8,
            ease: 'easeInOut',
          }}
        >
          {displayValue ?? '???'}
        </motion.div>
      </div>
      <p className="slot-machine__hint">
        {phaseActive
          ? isSpinning
            ? '霓虹拉霸加速中...'
            : '準備就緒，按下按鈕！'
          : '命運揭曉！'}
      </p>
      {phaseActive && (
        <button
          type="button"
          className="slot-machine__button"
          onClick={onSpin}
          disabled={!canSpin}
        >
          {isSpinning ? '抽選中...' : '我要拉霸'}
        </button>
      )}
    </div>
  )
}

function StageSummary({ title, description, items, pending }) {
  return (
    <div className="stage-summary">
      <div className="stage-summary__header">
        <p className="stage-summary__title">{title}</p>
        <p className="stage-summary__desc">{description}</p>
      </div>
      {pending ? (
        <p className="stage-summary__pending">篩選進行中，請稍候...</p>
      ) : items.length ? (
        <ul className="stage-summary__list">
          {items.map((item, index) => (
            <li key={`${item}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="stage-summary__pending">目前沒有候選者。</p>
      )}
    </div>
  )
}

