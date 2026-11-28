// Every sentence the user reads is fixed and written by a person. Nothing here is generated.
import type { ReasonId, UiLevel } from './types.ts';

export const REASON_COPY: Record<ReasonId, Record<UiLevel, string>> = {
  R1: { simple: 'Es la primera vez que le mandas plata a esta persona.', compact: 'Primer pago a esta llave' },
  R2: { simple: 'Es casi todo lo que tienes.', compact: '≥80% del saldo' },
  // Also true for someone with little history, where there is no usual amount yet.
  R3: { simple: 'No sueles mandar un monto así.', compact: 'Monto inusual o poco historial' },
  R4: { simple: 'Es tarde en la noche.', compact: 'Hora inusual (22:00–06:00)' },
  R5: { simple: 'Hiciste varios pagos seguidos.', compact: '3 o más pagos en 10 min' },
  R6: { simple: 'Ya hay reportes contra esta cuenta.', compact: 'Llave reportada' },
  R7: { simple: 'Esta cuenta es muy nueva.', compact: 'Llave de menos de 7 días' },
  T1: { simple: 'Estás usando un celular nuevo.', compact: 'Dispositivo nuevo (menos de 24 h)' },
  T2: { simple: 'Cambiaste tu clave hace muy poco.', compact: 'Clave cambiada hace menos de 1 h' },
};

export const JEV_LABEL =
  'Respuesta simulada de Jev (ilustrativa). En producción: una llamada a la API de System One.';
