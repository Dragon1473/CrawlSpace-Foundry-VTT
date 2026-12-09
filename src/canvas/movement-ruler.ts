/**
 * Step and Move on Foundry's token ruler and drag highlight. In a started combat, each grid space of a planned move
 * is coloured by where it falls in the round's movement pattern (rules/action-economy.ts): yellow for a Step, green
 * for a Move, red for movement the combatant can't afford. The label under each waypoint says how much of the Step
 * and Move it uses. Foundry measures the planned path together with the round's movement history, so a waypoint's
 * measured cost is already the distance moved this round. Movement is never blocked.
 */
import { classify, segmentAt, type Pattern } from '../rules/action-economy'
import { economyOf, economyRulerOn, type Economy } from '../combat/economy'

export const ECONOMY_COLORS = { step: 0xf2c230, move: 0x3dbe5a, over: 0xe0413a } as const

const distanceOf = (waypoint: any) => {
  const measurement = waypoint?.measurement
  if (!measurement) return 0
  return Number.isFinite(measurement.cost) ? measurement.cost : (measurement.distance ?? 0)
}

/** How much of the Step and Move a point uses, for the label: "Step 10/10", "Move 15/20" or "+5 ft over". */
export function rulerText(pattern: Pattern, distance: number) {
  const segment = segmentAt(pattern, distance)
  const t = (key: string, data: Record<string, unknown>) => game.i18n.format(`CRAWLSPACE.ActionEconomy.Ruler.${key}`, data)
  if (!segment) return { kind: 'over', text: t('Over', { over: Math.floor(distance - (pattern.segments.at(-1)?.end ?? 0)) }) }
  const used = Math.floor(Math.max(0, distance - segment.start))
  const total = segment.end - segment.start
  return { kind: segment.kind, text: t(segment.kind === 'step' ? 'Step' : 'Move', { used, total }) }
}

export function createMovementRuler(Base: any) {
  return class CrawlTokenRuler extends Base {
    static WAYPOINT_LABEL_TEMPLATE = 'systems/crawlspace/templates/canvas/waypoint-label.hbs'

    /** This round's economy for the ruler's token, worked out once per refresh. */
    #economy: Economy | null = null

    refresh(state: any) {
      this.#economy = this.#economyNow()
      return super.refresh(state)
    }

    #economyNow(): Economy | null {
      if (!economyRulerOn()) return null
      const token = this.token
      const combat = game.combats?.find((entry: any) => entry.started && entry.combatants.some((combatant: any) => combatant.tokenId === token?.id))
      const combatant = combat?.combatants.find((entry: any) => entry.tokenId === token.id)
      // The planned path's measurement already includes the history: the moved distance isn't needed here.
      return combatant ? economyOf(combat, combatant, 0) : null
    }

    /** Planned movement only: the token's own animation and walked path keep Foundry's look. */
    #colorFor(waypoint: any) {
      if (!this.#economy || waypoint?.stage !== 'planned') return null
      return ECONOMY_COLORS[classify(this.#economy.pattern, distanceOf(waypoint))]
    }

    _getGridHighlightStyle(waypoint: any, offset: any) {
      const style = super._getGridHighlightStyle(waypoint, offset)
      const color = this.#colorFor(waypoint)
      if (color === null || !(style?.alpha > 0)) return style
      return { ...style, color, alpha: 0.45 }
    }

    _getSegmentStyle(waypoint: any) {
      const style = super._getSegmentStyle(waypoint)
      const color = this.#colorFor(waypoint)
      if (color === null || !(style?.width > 0)) return style
      return { ...style, color }
    }

    _getWaypointLabelContext(waypoint: any, state: any) {
      const context = super._getWaypointLabelContext(waypoint, state)
      if (!context || !this.#economy || waypoint?.stage !== 'planned') return context
      const { kind, text } = rulerText(this.#economy.pattern, distanceOf(waypoint))
      context.crawlEconomy = { kind, text }
      return context
    }
  }
}

export function registerMovementRuler() {
  CONFIG.Token.rulerClass = createMovementRuler(CONFIG.Token.rulerClass)
}
