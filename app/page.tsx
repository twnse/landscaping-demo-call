"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
  type RemoteParticipant,
  type RemoteTrackPublication,
} from "livekit-client";

/**
 * MONTE ALEGRE LANDSCAPING AND HARDSCAPING — demo call page.
 *
 * Rosa (video, left) + the job board (right): the address, the live
 * satellite measurement, the square footage and the demo price appear on
 * the board as the call runs (snapshots on topic
 * "landscaping-demo.call-state.v1"). YES/NO are click-only; free text goes
 * through the same chat channel. Calls are PAUSED until Naydu opens them:
 * the token route fails closed and this page shows its Coming Soon state.
 *
 * Landing design (Dec 27 rebuild): a real-business page — flat warm
 * cream, a photo hero with Garden Rosa (her kept art, as-is), the
 * final Monte Alegre logo on its cream plaque inside the call card
 * directly above the Start button. No gradients, no glass —
 * printed-brochure confidence. Type echoes her logo: Playfair
 * Display serif headlines, Manrope for the rest.
 *
 * Purpose (Naydu, Dec 27): this page does NOT sell landscaping
 * services. It is a working DEMO of the platform — Live Video Sales
 * Host — with Monte Alegre as the example business. The sections
 * below the hero sell the CALL: what the host does on it, how it
 * works, and that it works anywhere in the world. There is no
 * service area; the platform is worldwide.
 */

type Lang = "en" | "es";

type BoardState = {
  stage?: string;
  address?: string;
  measuring?: boolean;
  measurement?: {
    status?: string;
    sqft?: number | null;
    verify_on_site?: boolean;
    note?: string;
    /* Fields the worker's snapshot actually carries (camelCase):
       turf sizes in both units, the market, and — for the no-parcel
       international path — the satellite frame the caller confirms. */
    turfSqft?: number | null;
    turfSqm?: number | null;
    areaUnit?: string;
    market?: string;
    frame?: {
      imagery_url?: string;
      bbox?: number[];
      center_lon?: number;
      center_lat?: number;
      width_px?: number;
      height_px?: number;
    } | null;
  } | null;
  /* The service Rosa is presenting right now (worker snapshot field,
     emitted by her show_service tool): its photo goes big on the board
     while she talks about it. */
  showcase?: {
    service?: string | null;
    nameEn?: string;
    nameEs?: string;
    photo?: string;
  } | null;
  /* The persistent services grid (worker snapshot fields): every
     service Monte Alegre offers, with its offer text, published for
     the whole presentation; active_service is the card Rosa is
     naming right now — it lights up. */
  services?: Array<{
    service?: string;
    nameEn?: string;
    nameEs?: string;
    photo?: string;
    offerEn?: string;
    offerEs?: string;
  }> | null;
  active_service?: string | null;
  /* The materials/result focus block (worker snapshot field, when
     present): while it is up, it takes the board and the services
     grid yields to it, same as the frame confirmation. */
  result?: {
    service?: string | null;
    photo?: string;
  } | null;
  quote?: {
    service_label?: string;
    plan_label?: string;
    sqft?: number;
    area_charge?: string;
    minimum?: string;
    total?: string;
    minimum_applied?: boolean;
  } | null;
  recap?: string[];
  booked?: boolean;
};

const COPY = {
  en: {
    tagline: "Lawn care, measured live from satellite — priced on the call.",
    demo: "DEMO",
    comingSoon: "Coming Soon — demo calls open soon.",
    start: "Start the demo call",
    priceLine: "Demo test call: $5.99 — 15 minutes with Rosa.",
    payStart: "Pay $5.99 — start the demo call",
    openingCheckout: "Opening secure checkout…",
    verifying: "Confirming your payment…",
    paymentFailed:
      "We could not confirm a completed payment. If you already paid, Stripe returns you here automatically after checkout — or tap the button to try again.",
    connecting: "Connecting…",
    end: "End call",
    cameraNote:
      "Please keep your camera ON for the whole call — Rosa measures and books face to face.",
    you: "You",
    sofia: "Rosa",
    sofiaVoice: "Rosa is live by voice",
    board: "Your job board",
    waiting: "Your address, lawn size and price will appear here as we go.",
    address: "ADDRESS",
    measuring: "MEASURING YOUR LAWN…",
    frameTitle: "YOUR PROPERTY, FROM SATELLITE",
    framePrompt:
      "Is this your lot? Tap YES and Rosa measures it — or NO, and she will arrange an on-site estimate instead.",
    lawnSize: "LAWN SIZE",
    sqft: "sq ft",
    verify: "Partly hidden by trees — verified on site",
    price: "DEMO PRICE",
    total: "TOTAL",
    minimum: "minimum visit price applied",
    booked: "BOOKED — Monte Alegre will confirm your day.",
    yes: "YES",
    no: "NO",
    typePlaceholder: "Type your answer…",
    send: "Send",
    pausedMsg: "Demo calls are paused right now.",
    failedMsg: "The call could not be started. Please try again.",
    servicesEyebrow: "WHAT THE CALL DOES",
    servicesTitle: "What Rosa Does on This Call",
    capGreets: "Greets them face to face",
    capGreetsText:
      "Your customer lands on a page like this one and meets Rosa on live video — a real conversation, not a form to fill in.",
    capAsks: "Asks the right questions",
    capAsksText:
      "Rosa asks what the job needs, and the customer shows her the property on their own camera.",
    capMeasures: "Measures live from satellite",
    capMeasuresText:
      "She pulls up the satellite view and measures the lawn while the customer watches — no site visit needed for the number.",
    capPrices: "Prices it on the call",
    capPricesText:
      "The price comes from the business's own price list, given on the spot — never a “we'll get back to you.”",
    capBooks: "Books the job",
    capBooksText:
      "If the customer says yes, the job is booked before they hang up, with the day and time confirmed.",
    capLead: "Sends the lead instantly",
    capLeadText:
      "The moment the call ends, the business has the customer's name, number and job details — WhatsApp-ready.",
    howTitle: "How the Call Works",
    step1Title: "Meet Rosa on video",
    step1Text:
      "Tap the button above and talk face to face. Tell Rosa what the yard needs and show her on camera.",
    step2Title: "She measures from satellite",
    step2Text:
      "Rosa pulls up the satellite view of your home and measures the lawn live, while you watch.",
    step3Title: "Priced on the call",
    step3Text:
      "You hear the price on the spot and book the work — no waiting days for a callback or a quote in the mail.",
    howNote:
      "Most calls take about fifteen minutes. Keep your camera on so Rosa can see the yard with you.",
    worldEyebrow: "NO SERVICE AREA",
    worldTitle: "Anywhere in the World",
    worldText:
      "This call does not stop at a city line. It runs in English and Spanish today, and it works for customers in any country — each business gets its own host, its own language, its own prices and its own currency. If your customers have a phone, they can be on this call.",
    world1Title: "English & Spanish",
    world1Text: "Live today, in both languages — the customer picks.",
    world2Title: "Any country",
    world2Text:
      "No service area, no borders. A phone and a signal are all it takes.",
    world3Title: "Your prices, your currency",
    world3Text:
      "Every business sets its own prices, and the host quotes in that business's currency.",
    footerName: "MONTE ALEGRE LANDSCAPING AND HARDSCAPING",
    footerLine: "A live demo of Live Video Sales Host.",
    footerPlace: "Video sales calls for businesses, worldwide.",
    qrCaption: "Scan to take this page to your phone",
  },
  es: {
    tagline: "Cuidado del césped, medido en vivo por satélite — con precio en la llamada.",
    demo: "DEMOSTRACIÓN",
    comingSoon: "Muy pronto — las llamadas de demostración abren pronto.",
    start: "Iniciar la llamada de demostración",
    priceLine: "Llamada de prueba demo: $5.99 — 15 minutos con Rosa.",
    payStart: "Pagar $5.99 — iniciar la llamada de demostración",
    openingCheckout: "Abriendo el pago seguro…",
    verifying: "Confirmando su pago…",
    paymentFailed:
      "No pudimos confirmar un pago completado. Si ya pagó, Stripe lo regresa aquí automáticamente después del pago — o toque el botón para intentarlo de nuevo.",
    connecting: "Conectando…",
    end: "End call",
    cameraNote:
      "Mantenga su cámara ENCENDIDA durante toda la llamada — Rosa mide y agenda cara a cara.",
    you: "Usted",
    sofia: "Rosa",
    sofiaVoice: "Rosa está en vivo por voz",
    board: "Su pizarra del servicio",
    waiting: "Su dirección, el tamaño del césped y el precio aparecerán aquí.",
    address: "DIRECCIÓN",
    measuring: "MIDIENDO SU CÉSPED…",
    frameTitle: "SU PROPIEDAD, DESDE EL SATÉLITE",
    framePrompt:
      "¿Es este su lote? Toque SÍ y Rosa lo mide — o NO, y ella coordinará una estimación en el sitio.",
    lawnSize: "TAMAÑO DEL CÉSPED",
    sqft: "pies cuadrados",
    verify: "Parcialmente oculto por árboles — se verifica en el sitio",
    price: "PRECIO DE DEMOSTRACIÓN",
    total: "TOTAL",
    minimum: "se aplicó el precio mínimo de visita",
    booked: "AGENDADO — Monte Alegre confirmará su día.",
    yes: "SÍ",
    no: "NO",
    typePlaceholder: "Escriba su respuesta…",
    send: "Enviar",
    pausedMsg: "Las llamadas de demostración están en pausa ahora.",
    failedMsg: "La llamada no pudo iniciar. Inténtelo de nuevo.",
    servicesEyebrow: "LO QUE HACE LA LLAMADA",
    servicesTitle: "Lo Que Hace Rosa en Esta Llamada",
    capGreets: "Saluda cara a cara",
    capGreetsText:
      "Su cliente llega a una página como esta y conoce a Rosa por video en vivo — una conversación real, no un formulario.",
    capAsks: "Hace las preguntas correctas",
    capAsksText:
      "Rosa pregunta qué necesita el trabajo, y el cliente le muestra la propiedad con su propia cámara.",
    capMeasures: "Mide en vivo por satélite",
    capMeasuresText:
      "Ella abre la vista satelital y mide el césped mientras el cliente mira — sin visita previa para dar el número.",
    capPrices: "Da el precio en la llamada",
    capPricesText:
      "El precio sale de la lista de precios del propio negocio, dado al momento — nunca un “le avisamos después.”",
    capBooks: "Agenda el trabajo",
    capBooksText:
      "Si el cliente dice que sí, el trabajo queda agendado antes de colgar, con el día y la hora confirmados.",
    capLead: "Envía el contacto al instante",
    capLeadText:
      "Al terminar la llamada, el negocio ya tiene el nombre, el número y los detalles del trabajo del cliente — listo para WhatsApp.",
    howTitle: "Cómo Funciona la Llamada",
    step1Title: "Conozca a Rosa por video",
    step1Text:
      "Toque el botón de arriba y hable cara a cara. Cuéntele a Rosa lo que necesita el jardín y muéstreselo por cámara.",
    step2Title: "Ella mide por satélite",
    step2Text:
      "Rosa abre la vista satelital de su casa y mide el césped en vivo, mientras usted mira.",
    step3Title: "Precio en la llamada",
    step3Text:
      "Usted escucha el precio al momento y agenda el trabajo — sin esperar días una devolución de llamada ni una cotización por correo.",
    howNote:
      "La mayoría de las llamadas duran unos quince minutos. Mantenga su cámara encendida para que Rosa pueda ver el jardín con usted.",
    worldEyebrow: "SIN ÁREA DE SERVICIO",
    worldTitle: "En Cualquier Parte del Mundo",
    worldText:
      "Esta llamada no se detiene en el límite de una ciudad. Funciona en inglés y español hoy, y sirve para clientes en cualquier país — cada negocio tiene su propia anfitriona, su propio idioma, sus propios precios y su propia moneda. Si sus clientes tienen un teléfono, pueden estar en esta llamada.",
    world1Title: "Inglés y español",
    world1Text: "En vivo hoy, en ambos idiomas — el cliente elige.",
    world2Title: "Cualquier país",
    world2Text:
      "Sin área de servicio, sin fronteras. Un teléfono y señal es todo lo que se necesita.",
    world3Title: "Sus precios, su moneda",
    world3Text:
      "Cada negocio pone sus propios precios, y la anfitriona cotiza en la moneda de ese negocio.",
    footerName: "MONTE ALEGRE LANDSCAPING AND HARDSCAPING",
    footerLine: "Una demostración en vivo de Live Video Sales Host.",
    footerPlace: "Llamadas de ventas por video para negocios, en todo el mundo.",
    qrCaption: "Escanee para llevar esta página a su teléfono",
  },
} as const;

const BOARD_TOPIC = "landscaping-demo.call-state.v1";

const GOLD = "#d4a017";
const GOLD_LIGHT = "#f5c542";
const CREAM = "#fdf9ef";

const goldText = {
  background: `linear-gradient(92deg, ${GOLD_LIGHT} 10%, ${GOLD} 55%, #ffe9a8 90%)`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
} as const;

const glassPanel = {
  background:
    "linear-gradient(150deg, rgba(13,36,21,0.88) 0%, rgba(7,20,11,0.82) 100%)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  border: "1px solid rgba(212,160,23,0.45)",
  borderRadius: 22,
  boxShadow:
    "0 24px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)",
} as const;

/* Landing hero only (Naydu, Dec 27: not green-on-green — the warm colors
   come from her logo: cream, gold sun, warm stone, a whisper of the rose.
   Green survives as an accent: the deep monte green of her wordmark and
   the Start button). */
const INK_GREEN = "#0c4a2a"; // monte green, from her logo's wordmark
const INK_BODY = "#41493c"; // warm stone-charcoal for copy on cream
const BRONZE = "#96700f"; // deepened gold, readable for small text on cream

const GOLD_DEEP = "#b8860b"; // flat gold for the CALL wordmark on cream

/* Flat printed-card look for the hero call card — solid paper white,
   one hairline border, one small shadow. No glass, no gradient. */
const flatCard = {
  background: "#fffdf6",
  border: "1px solid #ddd2b4",
  borderRadius: 14,
  boxShadow: "0 3px 14px rgba(80,64,20,0.14)",
} as const;

const DISPLAY_FONT =
  "var(--font-display), 'Playfair Display', Georgia, 'Times New Roman', serif";

export default function LandscapingDemoCallPage() {
  // Default to the visitor's browser language (Spanish browsers land
  // on the Spanish page — the demo is offered internationally); the
  // EN/ES toggle still overrides at any time.
  const [lang, setLang] = useState<Lang>(() =>
    typeof navigator !== "undefined" &&
    (navigator.language || "").toLowerCase().startsWith("es")
      ? "es"
      : "en"
  );
  const [paused, setPaused] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<"idle" | "connecting" | "live" | "ended">(
    "idle"
  );
  const [message, setMessage] = useState("");
  const [paidSessionId, setPaidSessionId] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState<"checkout" | "verify" | null>(null);
  const paidSessionIdRef = useRef<string | null>(null);
  const autoStartedRef = useRef(false);
  const [board, setBoard] = useState<BoardState | null>(null);
  const [hostVideo, setHostVideo] = useState(false);
  const [text, setText] = useState("");
  const roomRef = useRef<Room | null>(null);
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfVideoRef = useRef<HTMLVideoElement | null>(null);
  const t = COPY[lang];

  useEffect(() => {
    fetch("/api/get-express-token", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setPaused(Boolean(j?.paused)))
      .catch(() => setPaused(true));
  }, []);

  const endCall = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      try {
        await room.disconnect();
      } catch {
        /* already gone */
      }
    }
    setPhase("ended");
    setHostVideo(false);
  }, []);

  const startCall = useCallback(async () => {
    setMessage("");
    setBoard(null);
    setPhase("connecting");
    try {
      const attemptId = crypto.randomUUID();
      const res = await fetch("/api/get-express-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-landscaping-demo-attempt-id": attemptId,
        },
        body: JSON.stringify({
          language: lang,
          sessionId: paidSessionIdRef.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.participantToken || !data?.serverUrl) {
        setPhase("idle");
        if (
          typeof data?.errorCode === "string" &&
          data.errorCode.startsWith("payment")
        ) {
          // The paid session did not verify — back to the pay button.
          paidSessionIdRef.current = null;
          setPaidSessionId(null);
          autoStartedRef.current = false;
          setMessage(t.paymentFailed);
        } else {
          setMessage(
            data?.errorCode === "landscaping_demo_paused"
              ? t.pausedMsg
              : t.failedMsg
          );
        }
        return;
      }
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room.on(
        RoomEvent.DataReceived,
        (payload: Uint8Array, _p, _k, topic?: string) => {
          if (topic !== BOARD_TOPIC) return;
          try {
            const parsed = JSON.parse(new TextDecoder().decode(payload));
            if (parsed && typeof parsed === "object") setBoard(parsed);
          } catch {
            /* ignore malformed snapshots */
          }
        }
      );
      room.on(
        RoomEvent.TrackSubscribed,
        (
          track: RemoteTrack,
          _pub: RemoteTrackPublication,
          participant: RemoteParticipant
        ) => {
          if (
            track.kind === Track.Kind.Video &&
            participant.identity.startsWith("lemonslice-") &&
            hostVideoRef.current
          ) {
            track.attach(hostVideoRef.current);
            setHostVideo(true);
          }
          if (track.kind === Track.Kind.Audio) {
            // Rosa's voice: an audio track plays NOTHING until it is
            // attached to an element — this was missing, so she was
            // visible but mute on the visitor's side.
            const el = track.attach();
            el.style.display = "none";
            document.body.appendChild(el);
          }
        }
      );
      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) {
          track.detach().forEach((el) => el.remove());
        }
      });
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current === room) {
          roomRef.current = null;
          setPhase("ended");
        }
      });
      await room.connect(data.serverUrl, data.participantToken);
      await room.startAudio().catch(() => {});
      await room.localParticipant.setCameraEnabled(true);
      await room.localParticipant.setMicrophoneEnabled(true);
      const camPub = room.localParticipant.getTrackPublication(
        Track.Source.Camera
      );
      if (camPub?.track && selfVideoRef.current) {
        camPub.track.attach(selfVideoRef.current);
      }
      setPhase("live");
    } catch {
      setPhase("idle");
      setMessage(t.failedMsg);
    }
  }, [lang, t]);

  // $5.99 at the door (Dec 27, 2026 — the Boley pattern): the Start
  // button first opens Stripe Checkout; only a session Stripe verifies
  // as paid can mint a call token.
  const startCheckout = useCallback(async () => {
    setMessage("");
    setPayBusy("checkout");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: lang }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.url !== "string") {
        throw new Error("checkout");
      }
      window.location.assign(result.url);
    } catch {
      setPayBusy(null);
      setMessage(t.paymentFailed);
    }
  }, [lang, t]);

  // Stripe return: ?payment=success&session_id=… is never trusted on
  // its own — the session is verified with Stripe server-side, the
  // stored language is restored, and the call starts. A cancelled or
  // unverifiable return lands back on the card with a plain message.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    if (!payment) return;
    window.history.replaceState({}, "", window.location.pathname);
    if (payment !== "success") {
      setMessage(t.paymentFailed);
      return;
    }
    const sessionId = params.get("session_id");
    if (!sessionId) {
      setMessage(t.paymentFailed);
      return;
    }
    setPayBusy("verify");
    fetch(`/api/verify-payment?session_id=${encodeURIComponent(sessionId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => {
        setPayBusy(null);
        if (j?.paid && j.claimState !== "used") {
          if (j.language === "es" || j.language === "en") setLang(j.language);
          paidSessionIdRef.current = sessionId;
          setPaidSessionId(sessionId);
        } else {
          setMessage(t.paymentFailed);
        }
      })
      .catch(() => {
        setPayBusy(null);
        setMessage(t.paymentFailed);
      });
    // Runs once on the Stripe return; t is read for the failure copy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A verified payment starts the call it paid for.
  useEffect(() => {
    if (paidSessionId && phase === "idle" && !autoStartedRef.current) {
      autoStartedRef.current = true;
      void startCall();
    }
  }, [paidSessionId, phase, startCall]);

  const sendText = useCallback(async (value: string) => {
    const room = roomRef.current;
    const trimmed = value.trim();
    if (!room || !trimmed) return;
    try {
      await room.localParticipant.sendText(trimmed, { topic: "lk.chat" });
    } catch {
      /* the host may have ended the call */
    }
  }, []);

  const inCall = phase === "live" || phase === "connecting";

  const langToggle = (
    <div role="group" aria-label="Language" style={{ display: "flex", gap: 8 }}>
      {(["en", "es"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          disabled={inCall}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            border:
              lang === l
                ? "1px solid #0c4525"
                : "1px solid rgba(146,118,54,0.55)",
            background: lang === l ? "#0c4525" : "#fffdf6",
            color: lang === l ? "#fdf6df" : "#57431c",
            cursor: inCall ? "default" : "pointer",
            fontWeight: 800,
            fontSize: 14,
            letterSpacing: 0.6,
            boxShadow: "0 1px 4px rgba(60,48,14,0.2)",
          }}
        >
          {l === "en" ? "EN" : "ES"}
        </button>
      ))}
    </div>
  );

  const demoPill = (
    <span
      style={{
        background: GOLD,
        color: "#1a1405",
        borderRadius: 999,
        padding: "5px 14px",
        fontSize: 13,
        fontWeight: 900,
        letterSpacing: 1.6,
        boxShadow: "0 1px 4px rgba(60,48,14,0.25)",
        whiteSpace: "nowrap",
      }}
    >
      {t.demo}
    </span>
  );

  return (
    <main>
      <style>{`
        .ma-hero {
          position: relative;
          display: flex;
          height: 100vh;
          height: 100svh;
          background: #faf5e9;
          overflow: hidden;
        }
        .ma-hero-art {
          position: relative;
          flex: 1 1 44%;
        }
        .ma-hero-art img.ma-scene {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 50% 18%;
          display: block;
        }
        .ma-hero-art .ma-art-shade {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg, #faf5e9 0%, rgba(250,245,233,0) 12%);
        }
        .ma-hero-content {
          flex: 1 1 56%;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 92px clamp(22px, 4.5vw, 64px) 36px clamp(22px, 5vw, 72px);
          box-sizing: border-box;
          min-width: 0;
        }
        .ma-topbar {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          z-index: 5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
          padding: 20px clamp(20px, 4.5vw, 60px);
        }
        /* ---- Below-the-hero sections: plain real-business blocks ---- */
        .ma-section {
          padding: 68px clamp(20px, 5vw, 64px);
          color: #2c332a;
        }
        .ma-services { background: #ffffff; }
        .ma-how { background: #faf5e9; border-top: 1px solid #e7ddc4; }
        .ma-world { background: #ffffff; }
        .ma-wrap { max-width: 1180px; margin: 0 auto; }
        .ma-eyebrow {
          color: #96700f;
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 3px;
          text-transform: uppercase;
          margin-bottom: 10px;
        }
        .ma-h2 {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: clamp(30px, 3.6vw, 42px);
          line-height: 1.12;
          color: #0c4a2a;
          margin: 0 0 30px;
          font-weight: 700;
        }
        .ma-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 22px;
        }
        .ma-card {
          background: #ffffff;
          border: 1px solid #e2dac6;
          border-radius: 10px;
          overflow: hidden;
        }
        .ma-card img {
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
          display: block;
        }
        .ma-card-body { padding: 16px 18px 19px; }
        .ma-card h3 {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: 20px;
          color: #0c4a2a;
          margin: 0 0 6px;
          font-weight: 700;
        }
        .ma-card p {
          margin: 0;
          color: #41493c;
          font-size: 15px;
          line-height: 1.55;
        }
        /* The sixth capability card is a solid monte-green block —
           the lead landing in the business's hands. */
        .ma-card-solid {
          background: #0c4a2a;
          border-color: #0c4a2a;
          display: flex;
        }
        .ma-card-solid .ma-card-body {
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .ma-card-solid h3 { color: #f5c542; }
        .ma-card-solid p { color: #eef3e4; }
        .ma-steps {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 30px;
        }
        .ma-step {
          border-top: 3px solid #b8860b;
          padding-top: 16px;
        }
        .ma-step-num {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: 40px;
          color: #b8860b;
          font-weight: 700;
          line-height: 1;
          margin-bottom: 10px;
        }
        .ma-step h3 {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: 21px;
          color: #0c4a2a;
          margin: 0 0 7px;
          font-weight: 700;
        }
        .ma-step p {
          margin: 0;
          color: #41493c;
          font-size: 15.5px;
          line-height: 1.6;
        }
        .ma-note {
          margin: 28px 0 0;
          color: #6b6350;
          font-size: 15px;
        }
        .ma-world .ma-lede {
          font-size: 18px;
          line-height: 1.7;
          color: #41493c;
          max-width: 820px;
          margin: 0;
        }
        .ma-world-points {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 30px;
          margin-top: 36px;
        }
        .ma-world-point {
          border-top: 3px solid #b8860b;
          padding-top: 14px;
        }
        .ma-world-point h3 {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: 20px;
          color: #0c4a2a;
          margin: 0 0 6px;
          font-weight: 700;
        }
        .ma-world-point p {
          margin: 0;
          color: #41493c;
          font-size: 15.5px;
          line-height: 1.6;
        }
        .ma-footer {
          background: #0b3d24;
          color: #f3ecd9;
          padding: 36px clamp(20px, 5vw, 64px);
        }
        .ma-footer .ma-wrap {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 18px 28px;
          flex-wrap: wrap;
        }
        .ma-foot-main {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .ma-qr {
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .ma-qr-box {
          background: #ffffff;
          border-radius: 10px;
          padding: 8px;
          line-height: 0;
          flex: 0 0 auto;
        }
        .ma-qr-box img {
          width: 116px;
          height: 116px;
          display: block;
        }
        .ma-qr-caption {
          font-size: 14px;
          font-weight: 700;
          color: #f3ecd9;
          max-width: 150px;
          line-height: 1.45;
        }
        .ma-footer .ma-foot-name {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: 1.2px;
        }
        .ma-footer .ma-foot-line { font-size: 14.5px; color: #d9e4d2; }
        .ma-footer .ma-foot-place {
          font-size: 14.5px;
          font-weight: 700;
          color: #e9bc45;
          letter-spacing: 0.6px;
        }
        @media (max-width: 1000px) {
          .ma-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 880px) {
          .ma-hero { flex-direction: column; height: auto; overflow: visible; }
          .ma-hero-art { order: -1; flex: none; width: 100%; height: 56vh; min-height: 340px; }
          .ma-hero-art img.ma-scene { object-position: 50% 25%; }
          .ma-hero-art .ma-art-shade {
            background:
              linear-gradient(0deg, #faf5e9 0%, rgba(250,245,233,0) 16%);
          }
          .ma-hero-content { padding: 28px 22px 44px; }
          .ma-steps { grid-template-columns: 1fr; }
          .ma-world-points { grid-template-columns: 1fr; }
          .ma-section { padding: 52px 22px; }
        }
        @media (max-width: 560px) {
          .ma-grid { grid-template-columns: 1fr; }
        }
      `}</style>
      {!inCall && phase !== "ended" && (
        <>
        <section className="ma-hero">
          <div className="ma-topbar">
            {demoPill}
            {langToggle}
          </div>

          <div className="ma-hero-content">
            <div style={{ maxWidth: 640 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 36,
                    height: 2,
                    background: "#c1920f",
                    borderRadius: 2,
                    flex: "0 0 auto",
                  }}
                />
                <span
                  style={{
                    color: BRONZE,
                    fontWeight: 800,
                    fontSize: "clamp(11.5px, 1.4vw, 14.5px)",
                    letterSpacing: 3.4,
                    textTransform: "uppercase",
                  }}
                >
                  MONTE ALEGRE LANDSCAPING AND HARDSCAPING
                </span>
              </div>
              <h1
                style={{
                  margin: 0,
                  fontFamily: DISPLAY_FONT,
                  fontSize: "clamp(42px, 5vw, 68px)",
                  fontWeight: 700,
                  lineHeight: 1.03,
                  letterSpacing: "0.01em",
                  color: INK_GREEN,
                }}
              >
                MONTE ALEGRE
                <br />
                <span style={{ color: GOLD_DEEP, letterSpacing: "0.08em" }}>
                  CALL
                </span>
              </h1>
              {/* Divider borrowed from her logo: gold hairlines, red rose */}
              <div
                aria-hidden
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginTop: 18,
                  maxWidth: 280,
                }}
              >
                <span
                  style={{
                    flex: "1 1 auto",
                    height: 1,
                    background: "#c9a86a",
                  }}
                />
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: "#b3273a",
                    flex: "0 0 auto",
                  }}
                />
                <span
                  style={{
                    flex: "1 1 auto",
                    height: 1,
                    background: "#c9a86a",
                  }}
                />
              </div>
              <p
                style={{
                  margin: "16px 0 0",
                  fontSize: "clamp(17px, 1.8vw, 20px)",
                  fontWeight: 600,
                  lineHeight: 1.45,
                  color: INK_BODY,
                  maxWidth: 520,
                }}
              >
                {t.tagline}
              </p>

              <div
                style={{
                  ...flatCard,
                  marginTop: 24,
                  padding: "20px 22px",
                  maxWidth: 560,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: 16.5,
                    lineHeight: 1.5,
                    fontWeight: 600,
                    color: "#2f3d2b",
                    display: "flex",
                    gap: 10,
                    alignItems: "flex-start",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      flex: "0 0 auto",
                      marginTop: 3,
                      width: 18,
                      height: 18,
                      borderRadius: "50%",
                      background: "#c92a2a",
                      boxShadow: "0 0 0 3px rgba(201,42,42,0.18)",
                    }}
                  />
                  {t.cameraNote}
                </p>
                {/* Final logo — flowers + red rose — on its cream plaque,
                    right above the Start button, where Naydu pointed */}
                <div
                  style={{
                    textAlign: "center",
                    marginTop: 16,
                  }}
                >
                  <div
                    style={{
                      display: "inline-block",
                      background: CREAM,
                      borderRadius: 14,
                      padding: "8px 16px 4px",
                      boxShadow: "0 0 0 1px rgba(178,141,52,0.55)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/monte-alegre-logo.png"
                      alt="Monte Alegre Landscaping and Hardscaping"
                      style={{ height: 88, width: "auto", display: "block" }}
                    />
                  </div>
                </div>
                {paused === null ? (
                  <p
                    style={{
                      marginBottom: 0,
                      color: "#7a6a4d",
                      fontWeight: 700,
                    }}
                  >
                    …
                  </p>
                ) : paused ? (
                  <p
                    style={{
                      margin: "18px 0 0",
                      fontWeight: 900,
                      fontSize: 22,
                      letterSpacing: 0.3,
                      color: BRONZE,
                    }}
                  >
                    {t.comingSoon}
                  </p>
                ) : (
                  <>
                    <p
                      style={{
                        margin: "18px 0 0",
                        fontSize: 16.5,
                        fontWeight: 700,
                        color: "#2f3d2b",
                        textAlign: "center",
                      }}
                    >
                      {t.priceLine}
                    </p>
                    <button
                      onClick={paidSessionId ? startCall : startCheckout}
                      disabled={payBusy !== null}
                      style={{
                        marginTop: 12,
                        width: "100%",
                        background: "#1e7a3c",
                        color: "#ffffff",
                        border: "1px solid #146032",
                        borderRadius: 12,
                        padding: "14px 24px",
                        fontSize: 19,
                        fontWeight: 900,
                        letterSpacing: 0.4,
                        cursor: payBusy !== null ? "default" : "pointer",
                        boxShadow: "0 2px 6px rgba(12,60,30,0.28)",
                      }}
                    >
                      {payBusy === "checkout"
                        ? t.openingCheckout
                        : payBusy === "verify"
                          ? t.verifying
                          : paidSessionId
                            ? t.start
                            : t.payStart}
                    </button>
                  </>
                )}
                {message && (
                  <p
                    style={{ color: "#b3261e", fontWeight: 700, marginBottom: 0 }}
                  >
                    {message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* The scene: Garden Rosa, full height (her kept image, as-is) */}
          <div className="ma-hero-art" aria-hidden={false}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="ma-scene"
              src="/rosa-garden.png"
              alt="Rosa in the garden"
            />
            <div className="ma-art-shade" />
          </div>
        </section>

        {/* What the call does — this page sells the platform (Live Video
            Sales Host), not landscaping. Monte Alegre is the example
            business; these are the host's capabilities on the call. */}
        <section className="ma-section ma-services">
          <div className="ma-wrap">
            <div className="ma-eyebrow">{t.servicesEyebrow}</div>
            <h2 className="ma-h2">{t.servicesTitle}</h2>
            <div className="ma-grid">
              {[
                {
                  img: "/photo-lawn.jpg",
                  alt: "A freshly mowed, striped lawn in front of a suburban home",
                  title: t.capGreets,
                  text: t.capGreetsText,
                },
                {
                  img: "/photo-beds.jpg",
                  alt: "Garden beds with shrubs and flowers around a green lawn",
                  title: t.capAsks,
                  text: t.capAsksText,
                },
                {
                  img: "/photo-patio.jpg",
                  alt: "A flagstone garden patio with stone benches and planting",
                  title: t.capMeasures,
                  text: t.capMeasuresText,
                },
                {
                  img: "/photo-hardscape.jpg",
                  alt: "A paver patio with a stone-edged water feature in a backyard",
                  title: t.capPrices,
                  text: t.capPricesText,
                },
                {
                  img: "/photo-path.jpg",
                  alt: "A stone walkway with a river-rock border along a fence",
                  title: t.capBooks,
                  text: t.capBooksText,
                },
                {
                  img: "",
                  alt: "",
                  title: t.capLead,
                  text: t.capLeadText,
                },
              ].map((s) => (
                <article
                  className={s.img ? "ma-card" : "ma-card ma-card-solid"}
                  key={s.title}
                >
                  {s.img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.img} alt={s.alt} />
                  )}
                  <div className="ma-card-body">
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works — three plain steps */}
        <section className="ma-section ma-how">
          <div className="ma-wrap">
            <h2 className="ma-h2">{t.howTitle}</h2>
            <div className="ma-steps">
              {[
                { n: "1", title: t.step1Title, text: t.step1Text },
                { n: "2", title: t.step2Title, text: t.step2Text },
                { n: "3", title: t.step3Title, text: t.step3Text },
              ].map((s) => (
                <div className="ma-step" key={s.n}>
                  <div className="ma-step-num">{s.n}</div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
            <p className="ma-note">{t.howNote}</p>
          </div>
        </section>

        {/* Worldwide — the platform has no service area */}
        <section className="ma-section ma-world">
          <div className="ma-wrap">
            <div className="ma-eyebrow">{t.worldEyebrow}</div>
            <h2 className="ma-h2">{t.worldTitle}</h2>
            <p className="ma-lede">{t.worldText}</p>
            <div className="ma-world-points">
              {[
                { title: t.world1Title, text: t.world1Text },
                { title: t.world2Title, text: t.world2Text },
                { title: t.world3Title, text: t.world3Text },
              ].map((w) => (
                <div className="ma-world-point" key={w.title}>
                  <h3>{w.title}</h3>
                  <p>{w.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <footer className="ma-footer">
          <div className="ma-wrap">
            <div className="ma-foot-main">
              <span className="ma-foot-name">{t.footerName}</span>
              <span className="ma-foot-line">{t.footerLine}</span>
              <span className="ma-foot-place">{t.footerPlace}</span>
            </div>
            <div className="ma-qr">
              <div className="ma-qr-box">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/monte-alegre-call-qr.png"
                  alt="QR code — Monte Alegre Call page"
                />
              </div>
              <span className="ma-qr-caption">{t.qrCaption}</span>
            </div>
          </div>
        </footer>
        </>
      )}

      {inCall && (
        <div
          style={{
            maxWidth: 1280,
            margin: "0 auto",
            padding: "22px clamp(16px, 3.5vw, 44px) 48px",
            boxSizing: "border-box",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: CREAM,
                borderRadius: 12,
                padding: "5px 12px 2px",
                boxShadow: "0 8px 22px rgba(0,0,0,0.45)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/monte-alegre-logo.png"
                alt="Monte Alegre Landscaping and Hardscaping"
                style={{ height: 46, width: "auto", display: "block" }}
              />
            </div>
            <div style={{ flex: "1 1 auto" }}>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: 900,
                  letterSpacing: 0.4,
                  color: "#ffffff",
                }}
              >
                MONTE ALEGRE <span style={goldText}>CALL</span>
              </div>
              <div
                style={{
                  color: GOLD_LIGHT,
                  fontSize: 11.5,
                  fontWeight: 800,
                  letterSpacing: 2.2,
                }}
              >
                MONTE ALEGRE LANDSCAPING AND HARDSCAPING
              </div>
            </div>
            {demoPill}
            {langToggle}
          </header>

          <section
            style={{
              display: "flex",
              gap: 18,
              flexWrap: "wrap",
              alignItems: "flex-start",
            }}
          >
            <div style={{ flex: "3 1 420px", minWidth: 300 }}>
              <div
                style={{
                  position: "relative",
                  background: "#000",
                  borderRadius: 20,
                  overflow: "hidden",
                  aspectRatio: "16 / 10",
                  border: "1px solid rgba(212,160,23,0.5)",
                  boxShadow: "0 26px 60px rgba(0,0,0,0.6)",
                }}
              >
                <video
                  ref={hostVideoRef}
                  autoPlay
                  playsInline
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: hostVideo ? "block" : "none",
                  }}
                />
                {!hostVideo && (
                  <div
                    style={{
                      position: "relative",
                      height: "100%",
                      background:
                        "radial-gradient(120% 90% at 50% 0%, #1d4229 0%, #0a1f12 70%)",
                    }}
                  >
                    {/* Poster = Garden Rosa WITH the shirt logo, shown whole
                        (contain) so her face and the logo on her chest are
                        both always in frame — never cropped out. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/rosa-garden.png"
                      alt="Rosa — Monte Alegre host"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        opacity: 1,
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        left: 12,
                        bottom: 12,
                        background: "rgba(0,0,0,0.68)",
                        padding: "5px 12px",
                        borderRadius: 8,
                        fontWeight: 700,
                      }}
                    >
                      {t.sofiaVoice}
                    </div>
                  </div>
                )}
                <video
                  ref={selfVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    position: "absolute",
                    right: 12,
                    bottom: 12,
                    width: 132,
                    borderRadius: 12,
                    border: "2px solid rgba(245,197,66,0.85)",
                    background: "#111",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: 12,
                    top: 12,
                    background: "rgba(0,0,0,0.68)",
                    padding: "5px 12px",
                    borderRadius: 8,
                    fontWeight: 800,
                    letterSpacing: 0.4,
                  }}
                >
                  {t.sofia}
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 14,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <button
                  onClick={() => void sendText("YES")}
                  disabled={phase !== "live"}
                  style={{
                    background:
                      "linear-gradient(180deg, #3cb54f, #1f7a33)",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.22)",
                    borderRadius: 12,
                    padding: "13px 28px",
                    fontSize: 18,
                    fontWeight: 900,
                    cursor: "pointer",
                    boxShadow: "0 10px 24px rgba(24,110,44,0.45)",
                  }}
                >
                  {t.yes}
                </button>
                <button
                  onClick={() => void sendText("NO")}
                  disabled={phase !== "live"}
                  style={{
                    background: "linear-gradient(180deg, #e05252, #b02525)",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.22)",
                    borderRadius: 12,
                    padding: "13px 28px",
                    fontSize: 18,
                    fontWeight: 900,
                    cursor: "pointer",
                    boxShadow: "0 10px 24px rgba(160,30,30,0.4)",
                  }}
                >
                  {t.no}
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void sendText(text);
                      setText("");
                    }
                  }}
                  placeholder={t.typePlaceholder}
                  style={{
                    flex: "1 1 180px",
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(212,160,23,0.4)",
                    background: "rgba(6,18,10,0.75)",
                    color: "#f2f7f2",
                    fontSize: 15,
                  }}
                />
                <button
                  onClick={() => {
                    void sendText(text);
                    setText("");
                  }}
                  disabled={phase !== "live"}
                  style={{
                    background: "linear-gradient(180deg, #2b83c6, #1663a6)",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.22)",
                    borderRadius: 12,
                    padding: "12px 20px",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {t.send}
                </button>
                <button
                  onClick={() => void endCall()}
                  style={{
                    background: "rgba(6,18,10,0.55)",
                    color: "#ffa8a8",
                    border: "1px solid #c92a2a",
                    borderRadius: 12,
                    padding: "12px 20px",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {phase === "connecting" ? t.connecting : t.end}
                </button>
              </div>
            </div>

            <aside
              style={{
                ...glassPanel,
                flex: "2 1 300px",
                minWidth: 280,
                padding: 20,
              }}
            >
              <div
                style={{ fontWeight: 900, fontSize: 18, color: "#ffffff" }}
              >
                {t.board}
              </div>
              {!board && <p style={{ color: "#cfe3d2" }}>{t.waiting}</p>}
              {board?.address && (
                <div style={{ marginTop: 12 }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: GOLD_LIGHT,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                    }}
                  >
                    {t.address}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700 }}>
                    {board.address}
                  </div>
                </div>
              )}
              {/* Services grid: ALL of Monte Alegre's services stay on
                  the board at the same time during the presentation —
                  photo, name, and the offer written under the picture.
                  The service Rosa is naming right now (show_service)
                  lights up with the gold border. Rendering only. The
                  satellite-frame confirmation and the result block
                  take the board when they are up, so the grid yields
                  to them and returns after. */}
              {(() => {
                const frameUp = Boolean(
                  (board?.measurement?.status ===
                    "awaiting_frame_confirmation" ||
                    board?.stage === "confirming_frame") &&
                    board?.measurement?.frame?.imagery_url
                );
                const resultUp = Boolean(
                  board?.result?.photo || board?.result?.service
                );
                if (frameUp || resultUp) return null;
                const grid = (board?.services ?? []).filter(
                  (row) => row?.service && row?.photo
                );
                const activeService =
                  board?.active_service ?? board?.showcase?.service;
                if (grid.length > 0) {
                  return (
                    <div
                      style={{
                        marginTop: 12,
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 10,
                      }}
                    >
                      {grid.map((row) => {
                        const isActive = row.service === activeService;
                        return (
                          <div
                            key={row.service}
                            style={{
                              borderRadius: 12,
                              overflow: "hidden",
                              background: "rgba(6,18,10,0.55)",
                              border: isActive
                                ? "3px solid #d4a017"
                                : "1px solid rgba(212,160,23,0.35)",
                              boxShadow: isActive
                                ? "0 0 0 2px rgba(212,160,23,0.45), 0 6px 18px rgba(0,0,0,0.45)"
                                : "none",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={row.photo}
                              alt={
                                lang === "es" ? row.nameEs : row.nameEn
                              }
                              style={{
                                width: "100%",
                                display: "block",
                                aspectRatio: "4 / 3",
                                objectFit: "cover",
                              }}
                            />
                            <div style={{ padding: "8px 10px 10px" }}>
                              <div
                                style={{
                                  fontSize: 15,
                                  fontWeight: 900,
                                  color: isActive ? "#ffd43b" : "#ffffff",
                                }}
                              >
                                {lang === "es" ? row.nameEs : row.nameEn}
                              </div>
                              <div
                                style={{
                                  fontSize: 12.5,
                                  lineHeight: 1.45,
                                  color: "#cfe3d2",
                                  marginTop: 3,
                                }}
                              >
                                {lang === "es" ? row.offerEs : row.offerEn}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                }
                /* Fallback for a snapshot without the grid (older
                   worker): the single presented service, as before. */
                if (board?.showcase?.service && board?.showcase?.photo) {
                  return (
                    <div style={{ marginTop: 12 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={board.showcase.photo}
                        alt={
                          lang === "es"
                            ? board.showcase.nameEs
                            : board.showcase.nameEn
                        }
                        style={{
                          width: "100%",
                          display: "block",
                          borderRadius: 12,
                          border: "1px solid rgba(212,160,23,0.5)",
                        }}
                      />
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 900,
                          marginTop: 8,
                        }}
                      >
                        {lang === "es"
                          ? board.showcase.nameEs
                          : board.showcase.nameEn}
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
              {board?.measuring && (
                <p style={{ fontWeight: 800, color: "#ffd43b" }}>
                  {t.measuring}
                </p>
              )}
              {/* No-parcel (international) path: the worker publishes the
                  satellite frame and waits — the caller confirms the lot
                  outline with the same YES / NO taps used everywhere else
                  (YES sends through sendText; the brain re-measures with
                  frame_confirmed=true; NO falls back to an on-site
                  estimate). Rendering only; no new wiring. */}
              {(board?.measurement?.status ===
                "awaiting_frame_confirmation" ||
                board?.stage === "confirming_frame") &&
                board?.measurement?.frame?.imagery_url && (
                  <div style={{ marginTop: 12 }}>
                    <div
                      style={{
                        fontSize: 12,
                        color: GOLD_LIGHT,
                        fontWeight: 800,
                        letterSpacing: 1.4,
                      }}
                    >
                      {t.frameTitle}
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={board.measurement.frame.imagery_url}
                      alt={t.frameTitle}
                      style={{
                        width: "100%",
                        display: "block",
                        marginTop: 8,
                        borderRadius: 12,
                        border: "1px solid rgba(212,160,23,0.5)",
                      }}
                    />
                    <p
                      style={{
                        color: "#f2f7f2",
                        fontWeight: 600,
                        marginBottom: 0,
                      }}
                    >
                      {t.framePrompt}
                    </p>
                  </div>
                )}
              {board?.measurement?.sqft != null && (
                <div style={{ marginTop: 12 }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: GOLD_LIGHT,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                    }}
                  >
                    {t.lawnSize}
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 900 }}>
                    {board.measurement.sqft.toLocaleString()}{" "}
                    <span style={{ fontSize: 15 }}>{t.sqft}</span>
                  </div>
                  {board.measurement.verify_on_site && (
                    <div style={{ color: "#ffd43b", fontWeight: 600 }}>
                      {t.verify}
                    </div>
                  )}
                </div>
              )}
              {board?.measurement?.status === "failed" &&
                board.measurement.note && (
                  <p style={{ color: "#ffd43b" }}>{board.measurement.note}</p>
                )}
              {board?.quote && (
                <div style={{ marginTop: 14 }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: GOLD_LIGHT,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                    }}
                  >
                    {t.price}
                  </div>
                  <div>
                    {board.quote.service_label} — {board.quote.plan_label}
                  </div>
                  <div>
                    {board.quote.sqft?.toLocaleString()} {t.sqft} →{" "}
                    {board.quote.area_charge}
                  </div>
                  {board.quote.minimum_applied && (
                    <div style={{ color: "#ffd43b" }}>{t.minimum}</div>
                  )}
                  <div style={{ fontSize: 26, fontWeight: 900, marginTop: 4 }}>
                    {t.total}: {board.quote.total}
                  </div>
                </div>
              )}
              {board?.recap && board.recap.length > 0 && (
                <pre
                  style={{
                    whiteSpace: "pre-wrap",
                    background: "rgba(4,12,7,0.7)",
                    border: "1px solid rgba(212,160,23,0.35)",
                    borderRadius: 12,
                    padding: 12,
                    marginTop: 14,
                    fontSize: 14,
                  }}
                >
                  {board.recap.join("\n")}
                </pre>
              )}
              {board?.booked && (
                <p
                  style={{
                    fontWeight: 900,
                    color: "#b7e4c7",
                    fontSize: 17,
                    marginTop: 12,
                  }}
                >
                  {t.booked}
                </p>
              )}
            </aside>
          </section>
        </div>
      )}

      {phase === "ended" && (
        <section
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              ...glassPanel,
              padding: "30px 34px",
              textAlign: "center",
              maxWidth: 480,
              width: "100%",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: CREAM,
                borderRadius: 14,
                padding: "8px 16px 4px",
                marginBottom: 18,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/monte-alegre-logo.png"
                alt="Monte Alegre Landscaping and Hardscaping"
                style={{ height: 74, width: "auto", display: "block" }}
              />
            </div>
            <div
              style={{
                fontWeight: 900,
                fontSize: 24,
                color: "#fff",
                marginBottom: 18,
              }}
            >
              MONTE ALEGRE <span style={goldText}>CALL</span>
            </div>
            <button
              onClick={() => {
                // The payment bought one call; a new call pays again.
                paidSessionIdRef.current = null;
                setPaidSessionId(null);
                autoStartedRef.current = false;
                setPhase("idle");
              }}
              style={{
                background:
                  "linear-gradient(180deg, #3cb54f 0%, #228636 60%, #1a6b2b 100%)",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.25)",
                borderRadius: 14,
                padding: "15px 26px",
                fontSize: 18,
                fontWeight: 900,
                cursor: "pointer",
                width: "100%",
                boxShadow: "0 14px 30px rgba(24,110,44,0.5)",
              }}
            >
              {t.payStart}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
