import { describe, expect, it } from "vitest"
import { positionnerPopup } from "./VisiteGuidee"

const ECRAN = { largeur: 1366, hauteur: 768 }
const POPUP = { largeur: 520, hauteur: 400 }

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
}

describe("Visite guidée — placement du pop-up", () => {
  it("se place à droite d'une rubrique du menu latéral", () => {
    const position = positionnerPopup(
      rect(14, 390, 260, 66),
      POPUP.largeur,
      POPUP.hauteur,
      ECRAN.largeur,
      ECRAN.hauteur
    )

    expect(position.placement).toBe("right")
    expect(position.left).toBe(288)
    expect(position.top).toBe(223)
  })

  it("se place sous un bouton de l'en-tête à droite", () => {
    const position = positionnerPopup(
      rect(1210, 20, 50, 50),
      POPUP.largeur,
      POPUP.hauteur,
      ECRAN.largeur,
      ECRAN.hauteur
    )

    expect(position.placement).toBe("bottom")
    expect(position.top).toBe(84)
    expect(position.left).toBe(832)
  })

  it("passe au-dessus quand le dessous manque de place", () => {
    const position = positionnerPopup(
      rect(600, 600, 120, 40),
      POPUP.largeur,
      POPUP.hauteur,
      ECRAN.largeur,
      ECRAN.hauteur
    )

    expect(position.placement).toBe("top")
    expect(position.top).toBe(186)
  })

  it("ne déborde jamais de l'écran sur un petit viewport", () => {
    const largeurMobile = 375 - 28
    const position = positionnerPopup(
      rect(10, 10, 30, 30),
      largeurMobile,
      POPUP.hauteur,
      375,
      667
    )

    expect(position.left).toBeGreaterThanOrEqual(14)
    expect(position.left + largeurMobile).toBeLessThanOrEqual(375 - 14)
    expect(position.top).toBeGreaterThanOrEqual(14)
  })
})
