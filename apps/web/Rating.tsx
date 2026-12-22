import { useState } from 'react'
import { Trophy, ArrowRight } from 'lucide-react'
export function tier(rating: number) {
  return rating < 1100
    ? 'Rookie'
    : rating < 1300
      ? 'Scout'
      : rating < 1500
        ? 'Specialist'
        : rating < 1700
          ? 'Expert'
          : 'Master'
}
export function Rating({
  rating = 1200,
  games = 0,
  verified = false,
}: {
  rating?: number
  games?: number
  verified?: boolean
}) {
  const [rival, change] = useState(rating),
    [wait, seconds] = useState(0)
  const range = Math.min(400, 100 + Math.floor(wait / 10) * 50)
  const expected = 1 / (1 + 10 ** ((rival - rating) / 400))
  return (
    <div className="rating">
      <div className="ratingHero">
        <Trophy />
        <div>
          <small>{verified ? 'YOUR ELO' : 'STARTING ELO'}</small>
          <strong>
            {rating} · {tier(rating)}
          </strong>
        </div>
        <span>{games < 5 ? games + ' / 5 placements' : 'Rated'}</span>
      </div>
      <h2>Try a matchup</h2>
      <p>
        This example shows how an opponent’s rating affects your score. It doesn’t record a game.
      </p>
      <label>
        Opponent · {rival} Elo
        <input
          type="range"
          min={rating - 400}
          max={rating + 400}
          step="25"
          value={rival}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <div className="forecast">
        {['Win', 'Draw', 'Loss'].map((s, i) => {
          const delta = Math.round(24 * (1 - i / 2 - expected))
          return (
            <div key={s}>
              <small>
                {s} {delta > 0 ? '+' : ''}
                {delta}
              </small>
              <strong>{rating + delta}</strong>
            </div>
          )
        })}
      </div>
      <label>
        Both players waiting · {wait}s
        <input
          type="range"
          min="0"
          max="60"
          step="10"
          value={wait}
          onChange={(e) => seconds(+e.target.value)}
        />
      </label>
      <div className="row">
        <b>
          {rating - range}–{rating + range} Elo
        </b>
        <ArrowRight />
        <b>{Math.abs(rival - rating) <= range ? 'In range' : 'Outside range'}</b>
      </div>
      <p>
        Both players must be in range. We check the longest wait first and prefer a new opponent
        with a close rating.
      </p>
      <p>
        Blitz and Rapid start at 1200 Elo each. Beat an equal opponent for +12. Only finished ranked
        Code Duels count. Your first five results are provisional. Friend matches and Daily Bug
        never change Elo. Cancel before the clock starts for no rating change. Once play starts, a
        forfeit or an expired reconnect window counts as a loss if your opponent stays. After one
        minute in the queue you can practise against a bot at your rating without risking Elo.
      </p>
      <details>
        <summary>Rating tiers</summary>
        <p>
          Rookie below 1100 · Scout 1100–1299 · Specialist 1300–1499 · Expert 1500–1699 · Master
          1700+
        </p>
      </details>
    </div>
  )
}
