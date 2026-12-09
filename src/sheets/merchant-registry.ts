/**
 * The Merchant sheet's class, set when it is registered (crawlspace.ts). Its key in CONFIG.Actor.sheetClasses comes
 * from the class name, which the build minifies, so the actor document and the shop find it here instead.
 */
let merchantSheet: any = null

export const setMerchantSheetClass = (cls: any) => {
  merchantSheet = cls
}
export const merchantSheetClass = () => merchantSheet
