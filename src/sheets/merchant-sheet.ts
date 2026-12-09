/**
 * The Merchant sheet: an NPC sheet whose first tab is its shop (apps/shop.ts). Merchant NPCs open on it by default
 * (documents/actor.ts _getSheetClass). Anyone can open it, even with no rights to the merchant: a player who can't
 * observe the NPC sees only the shop, and every trade goes through the GM (socket.ts), so the merchant never needs to
 * be shared. Its stat block, effects and notes sit on the other tabs for those who can see them.
 */
import { NpcSheet } from './actor-sheets'
import { PHYSICAL_TYPES } from '../actors/item-value'
import { buyersFor, configureMerchant, defaultBuyer, editShop, isCarried, negotiate, openShopForPlayers, shopAction, shopContext, stockItem, type ShopTab } from '../apps/shop'

const t = (key: string) => game.i18n.localize(`CRAWLSPACE.Shop.${key}`)

export class MerchantSheet extends NpcSheet {
  static DEFAULT_OPTIONS: any = {
    classes: ['merchant'],
    position: { width: 760, height: 720 },
    /** Players with no rights to the merchant may still open it (they get only the shop). */
    viewPermission: 0,
    actions: {
      shopTab: MerchantSheet.#onShopTab,
      shopBuy: MerchantSheet.#onBuy,
      shopSell: MerchantSheet.#onSell,
      shopService: MerchantSheet.#onService,
      shopNegotiate: MerchantSheet.#onNegotiate,
      shopConfigure: MerchantSheet.#onConfigure,
      shopAnnounce: MerchantSheet.#onAnnounce,
      shopEdit: MerchantSheet.#onEdit,
      shopRemove: MerchantSheet.#onRemove,
      shopCarry: MerchantSheet.#onCarry,
    },
  }

  static PARTS = {
    sidebar: NpcSheet.PARTS.sidebar,
    header: NpcSheet.PARTS.header,
    tabs: NpcSheet.PARTS.tabs,
    shop: { template: 'systems/crawlspace/templates/actor/merchant-shop.hbs', scrollable: ['.crawl-shop-list'] },
    main: NpcSheet.PARTS.main,
    effects: NpcSheet.PARTS.effects,
    notes: NpcSheet.PARTS.notes,
  }

  static TABS = {
    primary: {
      tabs: [{ id: 'shop', icon: 'fa-solid fa-store' }, { id: 'main', label: 'CRAWLSPACE.Tab.stats' }, { id: 'effects' }, { id: 'notes' }],
      initial: 'shop',
      labelPrefix: 'CRAWLSPACE.Tab',
    },
  }

  buyerId = ''
  shopTab: ShopTab = 'buy'

  /** Can this user see the NPC itself (stats, effects, notes), or only its shop? */
  get seesStats() {
    return this.actor.testUserPermission(game.user, 'OBSERVER')
  }

  get buyer() {
    if (!this.buyerId || !buyersFor(game.user).some((actor: any) => actor.id === this.buyerId)) this.buyerId = defaultBuyer(game.user)
    return game.actors.get(this.buyerId) ?? null
  }

  _configureRenderParts(options: any) {
    const parts = super._configureRenderParts(options)
    if (!this.seesStats) for (const part of ['sidebar', 'header', 'tabs', 'main', 'effects', 'notes']) delete parts[part]
    return parts
  }

  async _preparePartContext(partId: string, context: any, options: any) {
    if (partId === 'main') {
      // Its stat block lists what it has on its person (a few carried goods, and anything not for sale), not its stock.
      context = await super._preparePartContext(partId, context, options)
      const onPerson = (item: any) => !!item && item.type !== 'spaceUpgrade' && (!PHYSICAL_TYPES.includes(item.type) || isCarried(item))
      return { ...context, items: (context.items ?? []).filter((row: any) => onPerson(this.actor.items.get(row.id))) }
    }
    if (partId !== 'shop') return super._preparePartContext(partId, context, options)
    context = await super._preparePartContext(partId, context, options)
    // The shop's own keys (its sub-tabs among them) stay in this part's copy, not the context every part shares.
    const tab = { ...(context.tabs?.shop ?? { group: 'primary', id: 'shop' }), ...(this.seesStats ? {} : { cssClass: 'active' }) }
    return { ...context, ...shopContext(this.actor, this.buyer, this.shopTab), tab, shopOnly: !this.seesStats, portrait: this.actor.img, merchantName: this.actor.name }
  }

  async _onRender(context: any, options: any) {
    await super._onRender(context, options)
    const root = this.element as HTMLElement
    root.classList.toggle('merchant-shop-only', !this.seesStats)
    // A sheet the user can't edit disables its form; the shop's own controls stay usable.
    if (!this.isEditable) root.querySelectorAll<HTMLInputElement>('.merchant-shop :is(input, select, button):not([data-off])').forEach((element) => (element.disabled = false))
  }

  async _onFirstRender(context: any, options: any) {
    await super._onFirstRender(context, options)
    // The shop's controls aren't the actor's fields: they act here instead of submitting the sheet.
    ;(this.element as HTMLElement).addEventListener(
      'change',
      (event) => {
        const target = event.target as HTMLInputElement
        if (!target.closest?.('.merchant-shop')) return
        event.stopPropagation()
        if (target.matches('select[data-shop-buyer]')) {
          this.buyerId = target.value
          return void this.render({ parts: ['shop'] } as any)
        }
        const field = target.dataset.shopField
        if (field) void editShop(this.actor, field, Number(target.value), target.closest<HTMLElement>('[data-id]')?.dataset.id ?? '')
      },
      true,
    )
  }

  /** The GM stocks the shop by dropping items on it. */
  async _onDropItem(event: DragEvent, item: any) {
    if (game.user.isGM && item?.parent !== this.actor && (await stockItem(this.actor, item))) return null
    return (super._onDropItem as any)(event, item)
  }

  #row(target: HTMLElement) {
    const row = target.closest<HTMLElement>('[data-id]')
    const input = row?.querySelector<HTMLInputElement>('input[data-shop-qty]')
    return { id: row?.dataset.id ?? '', quantity: Math.max(1, Math.floor(Number(input?.value) || 1)) }
  }

  #trade(op: 'buy' | 'sell' | 'service', target: HTMLElement, extra: Record<string, unknown> = {}) {
    const buyer = this.buyer
    if (!buyer) return ui.notifications.warn(t('NoBuyer'))
    const { id, quantity } = this.#row(target)
    return shopAction({ op, merchantUuid: this.actor.uuid, actorUuid: buyer.uuid, itemId: id, quantity, ...extra })
  }

  static #onShopTab(this: MerchantSheet, _event: Event, target: HTMLElement) {
    this.shopTab = (target.dataset.shopTab as ShopTab) ?? 'buy'
    return this.render({ parts: ['shop'] } as any)
  }

  static #onBuy(this: MerchantSheet, _event: Event, target: HTMLElement) {
    return this.#trade('buy', target)
  }

  static #onSell(this: MerchantSheet, _event: Event, target: HTMLElement) {
    return this.#trade('sell', target)
  }

  static #onService(this: MerchantSheet, _event: Event, target: HTMLElement) {
    return this.#trade('service', target, { service: target.dataset.service })
  }

  static #onNegotiate(this: MerchantSheet) {
    const buyer = this.buyer
    if (!buyer) return ui.notifications.warn(t('NoBuyer'))
    return negotiate(this.actor, buyer)
  }

  static #onConfigure(this: MerchantSheet) {
    return configureMerchant(this.actor)
  }

  static #onAnnounce(this: MerchantSheet) {
    return openShopForPlayers(this.actor)
  }

  static #onEdit(this: MerchantSheet, _event: Event, target: HTMLElement) {
    this.actor.items.get(this.#row(target).id)?.sheet?.render({ force: true })
  }

  static #onCarry(this: MerchantSheet, _event: Event, target: HTMLElement) {
    if (!game.user.isGM) return
    return editShop(this.actor, 'carried', 0, this.#row(target).id)
  }

  static #onRemove(this: MerchantSheet, _event: Event, target: HTMLElement) {
    if (!game.user.isGM) return
    return this.actor.items.get(this.#row(target).id)?.delete()
  }
}
