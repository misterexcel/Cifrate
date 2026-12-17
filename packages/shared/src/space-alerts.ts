import type {
  AlertAudience,
  AlertChannel,
  AlertSeverity,
  SpaceType
} from "./types.js";

export interface SpaceAlertPreset {
  key: string;
  titleEs: string;
  titleEn: string;
  descriptionEs: string;
  descriptionEn: string;
  severity: AlertSeverity;
  channel: AlertChannel;
  audience: AlertAudience;
  requiresHold: boolean;
  recommended: boolean;
}

export const SPACE_ALERT_PRESETS: Record<SpaceType, SpaceAlertPreset[]> = {
  PROTECTION: [
    {
      key: "sos_silent",
      titleEs: "SOS Silencioso a Guardianas",
      titleEn: "Silent SOS to Guardians",
      descriptionEs:
        "Activa alerta urgente en TEE y notifica por WhatsApp y Push a tu círculo verificado.",
      descriptionEn:
        "Triggers an urgent TEE alert and notifies your verified circle via WhatsApp & Push.",
      severity: "CRITICAL",
      channel: "WHATSAPP_AND_PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: true,
      recommended: true
    },
    {
      key: "need_call",
      titleEs: "Llámame con una excusa",
      titleEn: "Call me with an excuse",
      descriptionEs:
        "Aviso discreto para que una guardiana te llame de inmediato sin escalar a pánico total.",
      descriptionEn:
        "Discreet ping asking a guardian to call you immediately without full panic escalation.",
      severity: "URGENT",
      channel: "WHATSAPP_AND_PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: false,
      recommended: true
    }
  ],
  FAMILY: [
    {
      key: "arrived_safe",
      titleEs: "Llegué bien",
      titleEn: "Arrived safely",
      descriptionEs:
        "Confirmación rápida en 1 toque para avisar a tu familia que estás a salvo.",
      descriptionEn:
        "One-tap check-in to let your family know you arrived safely.",
      severity: "INFO",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: false,
      recommended: true
    },
    {
      key: "need_pickup",
      titleEs: "Necesito ayuda / Recógeme",
      titleEn: "Need help / Pick me up",
      descriptionEs:
        "Alerta prioritaria para pedir apoyo o traslado a los miembros de tu familia.",
      descriptionEn:
        "Priority alert asking family members for immediate assistance or pickup.",
      severity: "URGENT",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: true,
      recommended: true
    }
  ],
  NEIGHBORS: [
    {
      key: "neighborhood_security",
      titleEs: "Alerta de Seguridad Barrial",
      titleEn: "Neighborhood Security Alert",
      descriptionEs:
        "Aviso inmediato por robo, intrusión o riesgo en la cuadra sellado en TEE.",
      descriptionEn:
        "Immediate TEE-sealed alert for theft, intrusion, or nearby safety risk.",
      severity: "CRITICAL",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: true,
      recommended: true
    },
    {
      key: "neighborhood_medical",
      titleEs: "Emergencia Médica / Incendio",
      titleEn: "Medical / Fire Emergency",
      descriptionEs:
        "Solicita apoyo rápido a vecinos verificados ante una emergencia en el sector.",
      descriptionEn:
        "Requests rapid neighborhood assistance for a medical or fire emergency.",
      severity: "URGENT",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: true,
      recommended: true
    },
    {
      key: "neighborhood_utility",
      titleEs: "Corte de Luz / Agua / Tránsito",
      titleEn: "Power / Water / Road Disruption",
      descriptionEs:
        "Aviso informativo para coordinar servicios básicos o cortes en el barrio.",
      descriptionEn:
        "Informational notice to coordinate utility outages or road issues.",
      severity: "INFO",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: false,
      recommended: false
    }
  ],
  CLUB_DAO: [
    {
      key: "event_incident",
      titleEs: "Incidente en Evento / Sede",
      titleEn: "Event / Venue Incident",
      descriptionEs:
        "Notifica a la directiva y socios ante un problema operativo o de seguridad en terreno.",
      descriptionEn:
        "Notifies leadership and members about an operational or safety issue at a venue.",
      severity: "URGENT",
      channel: "PUSH",
      audience: "ADMINS_ONLY",
      requiresHold: true,
      recommended: true
    },
    {
      key: "quorum_call",
      titleEs: "Convocatoria Urgente / Quórum",
      titleEn: "Urgent Call / Quorum Needed",
      descriptionEs:
        "Aviso prioritario para reunir quórum o comunicar cambios de última hora.",
      descriptionEn:
        "Priority broadcast to gather quorum or announce last-minute changes.",
      severity: "INFO",
      channel: "PUSH",
      audience: "ALL_MEMBERS",
      requiresHold: false,
      recommended: true
    }
  ],
  ENTERPRISE: [
    {
      key: "field_safety_sos",
      titleEs: "Alerta de Seguridad en Terreno",
      titleEn: "Field Safety SOS",
      descriptionEs:
        "Botón de respaldo para trabajadores en terreno o visitas solitarias; notifica a supervisores.",
      descriptionEn:
        "Backup alert for lone or field workers; notifies admins and supervisors immediately.",
      severity: "CRITICAL",
      channel: "PUSH",
      audience: "ADMINS_ONLY",
      requiresHold: true,
      recommended: true
    },
    {
      key: "compliance_urgent",
      titleEs: "Aviso Confidencial a Cumplimiento",
      titleEn: "Confidential Compliance Notice",
      descriptionEs:
        "Notificación urgente y reservada solo para administradores / canal Ley Karin.",
      descriptionEn:
        "Urgent confidential alert visible only to compliance admins.",
      severity: "URGENT",
      channel: "PUSH",
      audience: "ADMINS_ONLY",
      requiresHold: false,
      recommended: true
    }
  ]
};
