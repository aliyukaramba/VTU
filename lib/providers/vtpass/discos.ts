// Pure data (no server-only imports) so the electricity page can list companies in the browser.

/**
 * Our disco code -> VTpass serviceID. ikeja, eko, ibadan and kaduna were confirmed against
 * VTpass's published docs; the rest follow VTpass's naming scheme but should be confirmed in
 * the sandbox before launch (GET /api/services?identifier=electricity-bill lists them all).
 */
export const DISCOS: Record<string, { serviceID: string; label: string }> = {
  IKEDC: { serviceID: "ikeja-electric", label: "Ikeja Electric (IKEDC)" },
  EKEDC: { serviceID: "eko-electric", label: "Eko Electric (EKEDC)" },
  AEDC: { serviceID: "abuja-electric", label: "Abuja Electric (AEDC)" },
  IBEDC: { serviceID: "ibadan-electric", label: "Ibadan Electric (IBEDC)" },
  KAEDCO: { serviceID: "kaduna-electric", label: "Kaduna Electric (KAEDCO)" },
  KEDCO: { serviceID: "kano-electric", label: "Kano Electric (KEDCO)" },
  PHED: { serviceID: "portharcourt-electric", label: "Port Harcourt Electric (PHED)" },
  JED: { serviceID: "jos-electric", label: "Jos Electric (JED)" },
  EEDC: { serviceID: "enugu-electric", label: "Enugu Electric (EEDC)" },
  BEDC: { serviceID: "benin-electric", label: "Benin Electric (BEDC)" },
  ABA: { serviceID: "aba-electric", label: "Aba Power (ABA)" },
  YEDC: { serviceID: "yola-electric", label: "Yola Electric (YEDC)" },
};

export function isKnownDisco(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(DISCOS, code);
}
