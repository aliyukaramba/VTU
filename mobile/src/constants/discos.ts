/**
 * Electricity distribution companies. There is no list endpoint, so this mirrors DISCOS in
 * lib/providers/vtpass/discos.ts on the backend. The backend rejects any other code.
 */
export const DISCO_OPTIONS: { value: string; label: string }[] = [
  { value: "IKEDC", label: "Ikeja (IKEDC)" },
  { value: "EKEDC", label: "Eko (EKEDC)" },
  { value: "AEDC", label: "Abuja (AEDC)" },
  { value: "IBEDC", label: "Ibadan (IBEDC)" },
  { value: "KAEDCO", label: "Kaduna (KAEDCO)" },
  { value: "KEDCO", label: "Kano (KEDCO)" },
  { value: "PHED", label: "Port Harcourt (PHED)" },
  { value: "JED", label: "Jos (JED)" },
  { value: "EEDC", label: "Enugu (EEDC)" },
  { value: "BEDC", label: "Benin (BEDC)" },
  { value: "ABA", label: "Aba Power (ABA)" },
  { value: "YEDC", label: "Yola (YEDC)" },
];
