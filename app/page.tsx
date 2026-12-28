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
import { SATELLITE_THUMB } from "../lib/satellite-thumb";

/**
 * MONTE ALEGRE LANDSCAPING AND HARDSCAPING — demo call page.
 *
 * Rosa (video, left) + the job board (right): the address, the live
 * satellite measurement, the square footage and the demo price appear on
 * the board as the call runs (snapshots on topic
 * "landscaping-demo.call-state.v1"). YES/NO are click-only: the buttons
 * send on the data topic "monte.button" (payload "YES" / "NO"), a
 * channel typed text can never reach — free text goes through lk.chat
 * and is never a yes/no answer. Calls are PAUSED until Naydu opens them:
 * the token route fails closed and this page shows its Coming Soon state.
 *
 * Landing design (Naydu's own redesign, Dec 27 — built to her
 * approved mock): one screen. Cream panel on the left — DEMO pill,
 * the final logo mark + wordmark with the EN/ES toggle, the serif
 * headline, the three call features beside the satellite
 * thumbnail, the camera note, and the $5.99 price card whose
 * button is the pay-and-start gate. Garden Rosa full height on
 * the right (shirt logo in frame), LIVE badge, her name chip, and
 * the visitor's camera-preview inset at the seam. Type echoes her
 * logo: Playfair Display serif headlines, Manrope for the rest.
 *
 * Purpose (Naydu, Dec 27): this page does NOT sell landscaping
 * services. It is a working DEMO of the platform — Live Video Sales
 * Host — with Monte Alegre as the example business. Her one-screen
 * design carries that itself: the three features name what the
 * host does on the call, and nothing on the page offers a service
 * area — the platform is worldwide.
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
    material?: string | null;
    nameEn?: string;
    nameEs?: string;
    photo?: string;
  } | null;
  /* The materials picker (worker snapshot field, published only
     while Rosa is in the materials step; null/absent otherwise):
     the material options for the chosen service, each with its
     photo — the caller taps one and the pick goes back on the
     "monte.pick" data topic. Yields to the frame confirmation, the
     calendar, and the result block; takes the board over the
     services grid while it is up. */
  materials?: {
    service?: string | null;
    options?: Array<{
      key?: string;
      nameEn?: string;
      nameEs?: string;
      photo?: string;
    }>;
  } | null;
  /* The live booking calendar (worker snapshot field, published
     only while Rosa awaits the caller's pick; null/absent once the
     pick is made and the booking is published). Demo slot inventory
     behind it — the UI and the pick are real. */
  calendar?: {
    days?: Array<{
      date?: string;
      labelEn?: string;
      labelEs?: string;
      slots?: Array<{
        time?: string;
        available?: boolean;
      }>;
    }>;
  } | null;
  /* The booked slot, when the worker publishes it with the booking
     confirmation — rendered next to the BOOKED line. */
  booking?: {
    date?: string;
    time?: string;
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
    volume: "Volume",
    pickDayTime: "PICK YOUR DAY AND TIME",
    pickMaterial: "CHOOSE YOUR MATERIAL",
    pausedMsg: "Demo calls are paused right now.",
    failedMsg: "The call could not be started. Please try again.",
    headline: "MONTE ALEGRE LIVE AI CALL",
    heroSub:
      "Lawn care & hardscaping, measured live from satellite — priced on the call.",
    feat1: "Live Satellite Yard Measurement",
    feat2: "Real-Time Hardscaping & Lawn Estimating",
    feat3: "Instant Price & Project Booking",
    satCaption: "Live Satellite Mapping Enabled",
    priceCardTitle: "Demo Test Call: $5.99",
    priceCardSub: "15 Minutes with Rosa • Live AI Consultation",
    payButton: "PAY $5.99 — START DEMO CALL",
    liveBadge: "LIVE",
    rosaChip: "Rosa • AI Landscaping Estimator",
    camLabel: "Your Camera (ON)",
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
    volume: "Volumen",
    pickDayTime: "ELIJA SU DÍA Y HORA",
    pickMaterial: "ELIJA SU MATERIAL",
    pausedMsg: "Las llamadas de demostración están en pausa ahora.",
    failedMsg: "La llamada no pudo iniciar. Inténtelo de nuevo.",
    headline: "MONTE ALEGRE LLAMADA CON IA EN VIVO",
    heroSub:
      "Cuidado del césped y hardscaping, medido en vivo por satélite — con precio en la llamada.",
    feat1: "Medición del jardín en vivo por satélite",
    feat2: "Estimación de hardscaping y césped en tiempo real",
    feat3: "Precio y reserva del proyecto al instante",
    satCaption: "Mapeo satelital en vivo activado",
    priceCardTitle: "Llamada de prueba demo: $5.99",
    priceCardSub: "15 minutos con Rosa • Consulta en vivo con IA",
    payButton: "PAGAR $5.99 — INICIAR LA LLAMADA DEMO",
    liveBadge: "EN VIVO",
    rosaChip: "Rosa • Estimadora de paisajismo con IA",
    camLabel: "Su cámara (ENCENDIDA)",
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
  // Rosa's voice volume (0–100, slider in the in-call controls). The
  // ref mirrors the state so the track-attach handlers — written once
  // per call, outside React's render cycle — always apply the CURRENT
  // value to whatever element Rosa's audio is (re)attached to.
  const [volume, setVolume] = useState(100);
  const volumeRef = useRef(100);
  const hostAudioElRef = useRef<HTMLMediaElement | null>(null);
  const t = COPY[lang];

  const applyVolume = useCallback((pct: number) => {
    volumeRef.current = pct;
    const v = pct / 100;
    if (hostVideoRef.current) hostVideoRef.current.volume = v;
    if (hostAudioElRef.current) hostAudioElRef.current.volume = v;
  }, []);

  // Demo song (Naydu's file, added Dec 28, 2026): plays ONCE at the
  // start of the call, hard-capped at 3 seconds in the playback code —
  // the file itself is never trimmed. It lives on its own element,
  // separate from Rosa's tracks, so it cannot touch her audio attach
  // or the volume slider, and every failure is swallowed so the song
  // can never break a call.
  const songRef = useRef<HTMLAudioElement | null>(null);
  const songTimerRef = useRef<number | null>(null);

  const stopIntroSong = useCallback(() => {
    if (songTimerRef.current !== null) {
      window.clearTimeout(songTimerRef.current);
      songTimerRef.current = null;
    }
    if (songRef.current) {
      try {
        songRef.current.pause();
      } catch {
        /* already stopped */
      }
    }
  }, []);

  const playIntroSong = useCallback(() => {
    try {
      let el = songRef.current;
      if (!el) {
        el = new Audio("/monte-alegre-song.mp3");
        el.preload = "auto";
        songRef.current = el;
      }
      el.currentTime = 0;
      void el.play().catch(() => {});
      if (songTimerRef.current !== null) {
        window.clearTimeout(songTimerRef.current);
      }
      songTimerRef.current = window.setTimeout(() => {
        songTimerRef.current = null;
        try {
          el.pause();
        } catch {
          /* already stopped */
        }
      }, 3000);
    } catch {
      /* the song is decoration; never break the call */
    }
  }, []);

  // Preload the song so it can start the instant the call connects.
  useEffect(() => {
    if (!songRef.current) {
      const el = new Audio("/monte-alegre-song.mp3");
      el.preload = "auto";
      songRef.current = el;
    }
  }, []);

  useEffect(() => {
    fetch("/api/get-express-token", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setPaused(Boolean(j?.paused)))
      .catch(() => setPaused(true));
  }, []);

  const endCall = useCallback(async () => {
    stopIntroSong();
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
  }, [stopIntroSong]);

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
          if (participant.identity.startsWith("lemonslice-")) {
            // Rosa's picture AND her voice attach to the ONE host
            // element. The client's attach() adds each track to the
            // element's single MediaStream, so mouth and voice play
            // off one clock. (Before, her audio went to a SEPARATE
            // hidden element on its own clock and the two drifted —
            // voice out of sync with her mouth.) Either track may
            // arrive first: attach() merges into the same stream,
            // and the element un-mutes itself once an audio track
            // is in it. The current volume is (re)applied on every
            // attach, so a mid-call re-attach keeps the slider value.
            if (hostVideoRef.current) {
              track.attach(hostVideoRef.current);
              hostVideoRef.current.volume = volumeRef.current / 100;
              if (track.kind === Track.Kind.Video) setHostVideo(true);
              return;
            }
            // Host element not mounted yet: fall through so an audio
            // track is never left unattached (an unattached audio
            // track plays nothing — the original mute-Rosa bug).
          }
          if (track.kind === Track.Kind.Audio) {
            // Any other participant's voice: hidden element, as
            // before — attached, volume applied, registered so the
            // volume slider reaches it too.
            const el = track.attach();
            el.style.display = "none";
            el.volume = volumeRef.current / 100;
            hostAudioElRef.current = el;
            document.body.appendChild(el);
          }
        }
      );
      room.on(
        RoomEvent.TrackUnsubscribed,
        (
          track: RemoteTrack,
          _pub: RemoteTrackPublication,
          participant: RemoteParticipant
        ) => {
          if (participant?.identity?.startsWith("lemonslice-")) {
            // Off the shared host stream; detachTrack() keeps the
            // remaining track playing on the same element.
            track.detach();
            if (track.kind === Track.Kind.Video) setHostVideo(false);
            return;
          }
          if (track.kind === Track.Kind.Audio) {
            track.detach().forEach((el) => el.remove());
            if (
              hostAudioElRef.current &&
              !document.body.contains(hostAudioElRef.current)
            ) {
              hostAudioElRef.current = null;
            }
          }
        }
      );
      room.on(RoomEvent.Disconnected, () => {
        stopIntroSong();
        if (roomRef.current === room) {
          roomRef.current = null;
          setPhase("ended");
        }
      });
      await room.connect(data.serverUrl, data.participantToken);
      await room.startAudio().catch(() => {});
      // The call has started: the demo song plays now, once, 3s max.
      playIntroSong();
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
  }, [lang, t, playIntroSong, stopIntroSong]);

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

  // YES/NO are CLICK-ONLY (Naydu's standing rule, from the Boley
  // call): the buttons send on a dedicated data topic the type box
  // can never reach, so a typed "yes"/"no" in lk.chat is never an
  // answer — free typing is for name/address only. Contract with the
  // brain: data topic "monte.button", payload exactly "YES" or "NO".
  const sendButtonAnswer = useCallback(async (answer: "YES" | "NO") => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(answer),
        { reliable: true, topic: "monte.button" }
      );
    } catch {
      /* the host may have ended the call */
    }
  }, []);

  // Calendar pick: same data-packet mechanism as the YES/NO buttons.
  // Contract with the brain: topic "monte.pick", payload a JSON
  // string {"type":"slot","date":"YYYY-MM-DD","time":"9:00 AM"} —
  // the tapped slot is the slot that gets booked.
  const sendSlotPick = useCallback(async (date: string, time: string) => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({ type: "slot", date, time })),
        { reliable: true, topic: "monte.pick" }
      );
    } catch {
      /* the host may have ended the call */
    }
  }, []);

  // Material pick: same data topic and mechanism as the calendar
  // pick. Contract with the brain: topic "monte.pick", payload a
  // JSON string {"type":"material","service":"<service>",
  // "material":"<key>"} — the tapped card is the material Rosa
  // prices and shows the finished look for.
  const sendMaterialPick = useCallback(
    async (service: string, material: string) => {
      const room = roomRef.current;
      if (!room) return;
      try {
        await room.localParticipant.publishData(
          new TextEncoder().encode(
            JSON.stringify({ type: "material", service, material })
          ),
          { reliable: true, topic: "monte.pick" }
        );
      } catch {
        /* the host may have ended the call */
      }
    },
    []
  );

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

  /* Landing-only pieces for Naydu's redesign: the gold DEMO pill and
     the segmented EN/ES toggle from her mock (the in-call header keeps
     the original pill/toggle), plus the small gold glyphs she drew. */
  const landingPill = (
    <span
      style={{
        background: "linear-gradient(180deg, #eec95c, #c1920f)",
        color: "#241a02",
        borderRadius: 999,
        padding: "5px 15px",
        fontSize: 12.5,
        fontWeight: 900,
        letterSpacing: 1.8,
        boxShadow: "0 2px 6px rgba(120,90,10,0.35)",
        whiteSpace: "nowrap",
      }}
    >
      {t.demo}
    </span>
  );

  const landingToggle = (
    <div className="ma-toggle" role="group" aria-label="Language">
      {(["en", "es"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          disabled={inCall}
          className={lang === l ? "ma-on" : undefined}
        >
          {l === "en" ? "EN" : "ES"}
        </button>
      ))}
    </div>
  );

  const iconMeasure = (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );

  const iconClock = (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.2 2" />
    </svg>
  );

  const iconLink = (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10 13.5a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 1 0-6.4-6.4l-1.7 1.7" />
      <path d="M14 10.5a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 1 0 6.4 6.4l1.7-1.7" />
    </svg>
  );

  const iconCamera = (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="6" width="13" height="12" rx="2.5" />
      <path d="M15 10.5 22 7v10l-7-3.5" />
    </svg>
  );

  const iconPhone = (
    <svg
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 16.9v2.6a2 2 0 0 1-2.2 2 19.5 19.5 0 0 1-8.6-3.1 19 19 0 0 1-5.8-5.8A19.5 19.5 0 0 1 1.3 4.2 2 2 0 0 1 3.3 2h2.6a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L7.1 9.7a16 16 0 0 0 5.8 5.8l1.1-1.05a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7a2 2 0 0 1 1.7 2.2Z" />
    </svg>
  );

  const iconVideoGold = (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden>
      <rect x="2" y="6" width="13" height="12" rx="2.5" />
      <path d="M15 10.5 22 7v10l-7-3.5z" />
    </svg>
  );

  const iconBars = (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden>
      <rect x="3" y="9" width="2.6" height="6" rx="1.3" />
      <rect x="8.2" y="5" width="2.6" height="14" rx="1.3" />
      <rect x="13.4" y="8" width="2.6" height="8" rx="1.3" />
      <rect x="18.6" y="11" width="2.6" height="4" rx="1.3" />
    </svg>
  );

  const iconCameraSm = (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden>
      <rect x="2" y="6" width="13" height="12" rx="2.5" />
      <path d="M15 10.5 22 7v10l-7-3.5z" />
    </svg>
  );

  const camFigure = (
    <svg
      viewBox="0 0 80 62"
      width="62"
      height="48"
      fill="#7d7460"
      aria-hidden
      style={{ display: "block" }}
    >
      <circle cx="40" cy="22" r="11" />
      <path d="M14 62c2.5-13.5 12.5-20 26-20s23.5 6.5 26 20z" />
    </svg>
  );

  return (
    <main>
      <style>{`
        /* ---- Landing (Naydu's redesign, Dec 27): one screen. Cream
           panel left, Garden Rosa full height right. ---- */
        .ma-hero {
          position: relative;
          display: flex;
          height: 100vh;
          height: 100svh;
          background: #faf5e9;
          overflow: hidden;
        }
        .ma-panel {
          flex: 0 0 55%;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 20px clamp(24px, 3.6vw, 52px) 24px clamp(26px, 4.2vw, 60px);
          box-sizing: border-box;
          min-width: 0;
        }
        .ma-brand-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-top: 14px;
        }
        .ma-brand {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
        }
        .ma-markbox {
          position: relative;
          flex: 0 0 auto;
          width: 82px;
          height: 62px;
          overflow: hidden;
        }
        .ma-mark {
          position: absolute;
          width: 101px;
          max-width: none;
          left: -9.4px;
          top: -3.1px;
          display: block;
          mix-blend-mode: multiply;
        }
        .ma-wordmark {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-weight: 700;
          font-size: 27px;
          letter-spacing: 2.5px;
          color: #0c4a2a;
          line-height: 1.05;
          white-space: nowrap;
        }
        .ma-wordsub {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 3.4px;
          color: #0c4a2a;
          margin-top: 3px;
          white-space: nowrap;
        }
        .ma-toggle {
          display: flex;
          align-items: center;
          background: #fffdf4;
          border: 1px solid #ddd2b2;
          border-radius: 10px;
          padding: 3px;
          gap: 2px;
          box-shadow: 0 1px 3px rgba(80,64,20,0.12);
          flex: 0 0 auto;
        }
        .ma-toggle button {
          border: 1px solid transparent;
          background: transparent;
          padding: 5px 14px;
          border-radius: 7px;
          font-weight: 800;
          font-size: 13.5px;
          letter-spacing: 0.8px;
          color: #0c4a2a;
          cursor: pointer;
          font-family: inherit;
        }
        .ma-toggle button.ma-on {
          background: #ffffff;
          border-color: #e3d9ba;
          box-shadow: 0 1px 4px rgba(80,64,20,0.18);
        }
        .ma-toggle button:disabled { cursor: default; }
        .ma-divider {
          height: 1px;
          background: #e0d5b6;
          margin: 16px 0 2px;
        }
        .ma-h1 {
          font-family: var(--font-display), 'Playfair Display', Georgia, serif;
          font-size: clamp(28px, 2.95vw, 41px);
          font-weight: 700;
          color: #0c4a2a;
          line-height: 1.08;
          letter-spacing: 0.01em;
          margin: 8px 0 0;
        }
        .ma-subpill {
          display: inline-block;
          background: #ece1c2;
          color: #4c4430;
          font-size: clamp(13.5px, 1.25vw, 15.5px);
          font-weight: 600;
          padding: 8px 16px;
          border-radius: 999px;
          margin-top: 14px;
        }
        .ma-feat-row {
          display: flex;
          gap: 20px;
          align-items: flex-start;
        }
        .ma-feats {
          list-style: none;
          margin: 6px 0 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 17px;
          flex: 1 1 auto;
          min-width: 0;
        }
        .ma-feats li {
          display: flex;
          align-items: center;
          gap: 13px;
          font-size: clamp(15px, 1.45vw, 17.5px);
          font-weight: 600;
          color: #333b2f;
        }
        .ma-feat-ic {
          flex: 0 0 auto;
          width: 24px;
          height: 24px;
          color: #b8860b;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .ma-feat-dollar {
          font-family: var(--font-display), Georgia, serif;
          font-size: 23px;
          font-weight: 700;
          color: #b8860b;
          line-height: 1;
        }
        .ma-sat {
          margin: 0;
          position: relative;
          flex: 0 0 auto;
          width: clamp(180px, 17.5vw, 232px);
          border-radius: 12px;
          overflow: hidden;
          border: 2px solid #ffffff;
          box-shadow: 0 8px 22px rgba(60,50,15,0.25);
        }
        .ma-sat img {
          display: block;
          width: 100%;
          aspect-ratio: 208 / 118;
          object-fit: cover;
        }
        .ma-sat figcaption {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 14px 10px 7px;
          background: linear-gradient(180deg, rgba(8,20,10,0) 0%, rgba(8,20,10,0.88) 45%);
          color: #ffffff;
          font-size: 12px;
          font-weight: 600;
        }
        .ma-link-ic {
          color: #7bd88f;
          flex: 0 0 auto;
          display: inline-flex;
        }
        .ma-note {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          background: #f4edd7;
          border: 1px solid #e3d7b4;
          border-radius: 12px;
          padding: 14px 18px;
        }
        .ma-note p {
          margin: 0;
          font-size: 15.5px;
          line-height: 1.5;
          font-weight: 500;
          color: #3f463a;
        }
        .ma-note-ic {
          flex: 0 0 auto;
          color: #39412f;
          margin-top: 2px;
          display: inline-flex;
        }
        .ma-price {
          background: #fffef9;
          border: 1px solid #ece2c4;
          border-radius: 16px;
          box-shadow: 0 12px 32px rgba(90,70,20,0.13);
          padding: 18px 20px 20px;
        }
        .ma-price-head {
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .ma-phone-box {
          flex: 0 0 auto;
          width: 46px;
          height: 46px;
          border-radius: 11px;
          background: #e3efe0;
          color: #1d5c38;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .ma-price-title {
          font-size: 17.5px;
          font-weight: 800;
          color: #20261e;
        }
        .ma-price-sub {
          font-size: 14px;
          color: #68705f;
          margin-top: 2px;
          font-weight: 500;
        }
        .ma-pay-btn {
          margin-top: 16px;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: linear-gradient(180deg, #1f7040 0%, #14452a 100%);
          color: #ffffff;
          border: 1px solid #0d3520;
          border-radius: 11px;
          padding: 15px 20px;
          font-size: clamp(15px, 1.5vw, 17.5px);
          font-weight: 800;
          letter-spacing: 0.5px;
          cursor: pointer;
          box-shadow: inset 0 0 0 1px rgba(233,188,69,0.45), 0 4px 12px rgba(12,60,30,0.3);
          font-family: inherit;
        }
        .ma-pay-btn:disabled { cursor: default; opacity: 0.75; }
        .ma-btn-ic {
          color: #e9bc45;
          display: inline-flex;
          flex: 0 0 auto;
        }
        .ma-art {
          position: relative;
          flex: 1 1 45%;
          min-width: 0;
        }
        .ma-art img.ma-scene {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 50% 16%;
          display: block;
        }
        .ma-live {
          position: absolute;
          top: 16px;
          left: 16px;
          z-index: 4;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(12,14,12,0.55);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          padding: 6px 13px;
          border-radius: 8px;
          color: #ffffff;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 1.4px;
        }
        .ma-live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ff3b30;
          box-shadow: 0 0 0 3px rgba(255,59,48,0.3);
          flex: 0 0 auto;
        }
        .ma-rosa-chip {
          position: absolute;
          left: 16px;
          bottom: 16px;
          z-index: 4;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          background: rgba(12,14,12,0.55);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          padding: 8px 14px;
          border-radius: 8px;
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 600;
        }
        .ma-cam {
          position: absolute;
          z-index: 5;
          left: -142px;
          bottom: 16px;
          width: 130px;
          border-radius: 11px;
          overflow: hidden;
          border: 2px solid rgba(255,255,255,0.92);
          box-shadow: 0 12px 28px rgba(20,25,15,0.35);
          background: #ddd5bd;
        }
        .ma-cam-view {
          height: 86px;
          background:
            radial-gradient(90px 60px at 30% 20%, #f2ecda 0%, rgba(242,236,218,0) 60%),
            linear-gradient(160deg, #e6dfc9 0%, #cfc5a5 70%, #bfb28c 100%);
          display: flex;
          align-items: flex-end;
          justify-content: center;
        }
        .ma-cam-label {
          background: #14532d;
          color: #ffffff;
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0;
          padding: 4px 6px;
          display: flex;
          align-items: center;
          gap: 5px;
          line-height: 1.25;
        }
        .ma-cam-ic {
          color: #7bd88f;
          display: inline-flex;
          flex: 0 0 auto;
        }
        @media (max-width: 880px) {
          .ma-hero { flex-direction: column; height: auto; overflow: visible; }
          .ma-art { order: -1; flex: none; width: 100%; height: 54vh; min-height: 330px; }
          .ma-art img.ma-scene { object-position: 50% 22%; }
          .ma-panel { flex: none; padding: 22px 20px 40px; gap: 22px; }
          .ma-cam { left: auto; right: 12px; bottom: 12px; }
          .ma-feat-row { flex-wrap: wrap; }
          .ma-wordmark { font-size: 23px; letter-spacing: 1.8px; }
          .ma-wordsub { letter-spacing: 2.6px; }
          .ma-markbox { width: 68px; height: 52px; }
          .ma-mark { width: 84px; left: -7.9px; top: -2.6px; }
        }
      `}</style>
      {!inCall && phase !== "ended" && (
        <section className="ma-hero">
          <div className="ma-panel">
            <div>
              <div style={{ display: "flex" }}>{landingPill}</div>
              <div className="ma-brand-row">
                <div className="ma-brand">
                  {/* Her final logo, framed to the mark alone (the
                      icon region of the full logo art) beside the
                      wordmark, as in her design. */}
                  <span className="ma-markbox">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="ma-mark"
                      src="/monte-alegre-logo.png"
                      alt="Monte Alegre Landscaping and Hardscaping"
                    />
                  </span>
                  <div>
                    <div className="ma-wordmark">MONTE ALEGRE</div>
                    <div className="ma-wordsub">
                      LANDSCAPING &amp; HARDSCAPING
                    </div>
                  </div>
                </div>
                {landingToggle}
              </div>
              <div className="ma-divider" />
            </div>

            <div>
              <h1 className="ma-h1">{t.headline}</h1>
              <span className="ma-subpill">{t.heroSub}</span>
            </div>

            <div className="ma-feat-row">
              <ul className="ma-feats">
                <li>
                  <span className="ma-feat-ic">{iconMeasure}</span>
                  <span>{t.feat1}</span>
                </li>
                <li>
                  <span className="ma-feat-ic">{iconClock}</span>
                  <span>{t.feat2}</span>
                </li>
                <li>
                  <span className="ma-feat-ic">
                    <span className="ma-feat-dollar">$</span>
                  </span>
                  <span>{t.feat3}</span>
                </li>
              </ul>
              <figure className="ma-sat">
                {/* Aerial still from her design, parcel outline and all;
                    the caption bar is live text so it switches language. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={SATELLITE_THUMB} alt="" />
                <figcaption>
                  <span className="ma-link-ic">{iconLink}</span>
                  {t.satCaption}
                </figcaption>
              </figure>
            </div>

            <div className="ma-note">
              <span className="ma-note-ic">{iconCamera}</span>
              <p>{t.cameraNote}</p>
            </div>

            <div className="ma-price">
              <div className="ma-price-head">
                <span className="ma-phone-box">{iconPhone}</span>
                <div>
                  <div className="ma-price-title">{t.priceCardTitle}</div>
                  <div className="ma-price-sub">{t.priceCardSub}</div>
                </div>
              </div>
              {paused === null ? (
                <p
                  style={{
                    margin: "14px 0 0",
                    color: "#7a6a4d",
                    fontWeight: 700,
                  }}
                >
                  …
                </p>
              ) : paused ? (
                <p
                  style={{
                    margin: "16px 0 0",
                    fontWeight: 900,
                    fontSize: 21,
                    letterSpacing: 0.3,
                    color: BRONZE,
                  }}
                >
                  {t.comingSoon}
                </p>
              ) : (
                <button
                  className="ma-pay-btn"
                  onClick={paidSessionId ? startCall : startCheckout}
                  disabled={payBusy !== null}
                >
                  {!payBusy && !paidSessionId && (
                    <span className="ma-btn-ic">{iconVideoGold}</span>
                  )}
                  {payBusy === "checkout"
                    ? t.openingCheckout
                    : payBusy === "verify"
                      ? t.verifying
                      : paidSessionId
                        ? t.start
                        : t.payButton}
                </button>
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

          {/* Garden Rosa, full height — her kept art, as-is. The crop
              keeps her face AND the shirt logo in frame. */}
          <div className="ma-art">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="ma-scene"
              src="/rosa-garden.png"
              alt="Rosa — Monte Alegre host"
            />
            <span className="ma-live">
              <span className="ma-live-dot" />
              {t.liveBadge}
            </span>
            <span className="ma-rosa-chip">
              {iconBars}
              {t.rosaChip}
            </span>
            {/* The visitor's own camera preview, as drawn in her design —
                a neutral placeholder; the real self-view takes this spot
                once the call starts. */}
            <div className="ma-cam" aria-hidden>
              <div className="ma-cam-view">{camFigure}</div>
              <div className="ma-cam-label">
                <span className="ma-cam-ic">{iconCameraSm}</span>
                {t.camLabel}
              </div>
            </div>
          </div>
        </section>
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
                  // Host frame capped at 480px wide (~300px tall at
                  // 16:10) so Rosa stays near her native stream size;
                  // 100% keeps it inside the column on small screens.
                  width: "min(480px, 100%)",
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
                  onClick={() => void sendButtonAnswer("YES")}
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
                  onClick={() => void sendButtonAnswer("NO")}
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
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "#f2f7f2",
                    fontWeight: 800,
                    fontSize: 14,
                    letterSpacing: 0.4,
                  }}
                >
                  {t.volume}
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={volume}
                    aria-label={t.volume}
                    disabled={phase !== "live"}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      applyVolume(v);
                    }}
                    style={{ width: 110, accentColor: "#d4a017" }}
                  />
                </label>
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
                  satellite-frame confirmation, the calendar, the
                  result block and the materials picker take the board
                  when they are up, so the grid yields to them and
                  returns after. */}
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
                const calendarUp = Boolean(
                  board?.calendar?.days && board.calendar.days.length > 0
                );
                const materialsUp = Boolean(
                  board?.materials?.service &&
                    (board?.materials?.options ?? []).some(
                      (o) => o?.key && o?.photo
                    )
                );
                if (frameUp || resultUp || calendarUp || materialsUp)
                  return null;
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
              {/* Materials result — the finished look: once the caller
                  has picked a service and a material, the worker
                  publishes board.result and the finished-work photo
                  goes BIG here (the services grid above has already
                  yielded to it). board.result.photo is rendered
                  EXACTLY as the worker published it — no path
                  remapping — e.g. installation publishes
                  /result-installation-sod_planting.jpg,
                  /result-installation-stone_pavers.jpg or
                  /result-installation-planting_stone_mix.jpg.
                  Suppressed only while the satellite-frame
                  confirmation is genuinely up (same condition that
                  renders it below) — the installation flow has no
                  measurement, so nothing suppresses it there. */}
              {(() => {
                const frameUp = Boolean(
                  (board?.measurement?.status ===
                    "awaiting_frame_confirmation" ||
                    board?.stage === "confirming_frame") &&
                    board?.measurement?.frame?.imagery_url
                );
                const calendarUp = Boolean(
                  board?.calendar?.days && board.calendar.days.length > 0
                );
                if (frameUp || calendarUp || !board?.result?.photo)
                  return null;
                const resultName =
                  lang === "es" ? board.result.nameEs : board.result.nameEn;
                return (
                  <div style={{ marginTop: 12 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={board.result.photo}
                      alt={resultName || board.result.service || ""}
                      style={{
                        width: "100%",
                        display: "block",
                        borderRadius: 12,
                        border: "3px solid #d4a017",
                        boxShadow:
                          "0 0 0 2px rgba(212,160,23,0.45), 0 6px 18px rgba(0,0,0,0.45)",
                      }}
                    />
                    {resultName && (
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 900,
                          marginTop: 8,
                          color: "#ffd43b",
                        }}
                      >
                        {resultName}
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* Materials picker: while Rosa is in the materials
                  step the worker publishes board.materials — the
                  material options for the chosen service, each a
                  photo card with its name under it. The caller taps
                  a card and the pick goes back on the "monte.pick"
                  topic ({"type":"material",...}), same channel as
                  the calendar pick. Priority: the frame
                  confirmation, the calendar and the result block
                  take the board over this picker — when the result
                  fires, the finished picture takes the board — and
                  this picker takes the board over the services
                  grid (which has already yielded above). */}
              {(() => {
                const frameUp = Boolean(
                  (board?.measurement?.status ===
                    "awaiting_frame_confirmation" ||
                    board?.stage === "confirming_frame") &&
                    board?.measurement?.frame?.imagery_url
                );
                const calendarUp = Boolean(
                  board?.calendar?.days && board.calendar.days.length > 0
                );
                const resultUp = Boolean(
                  board?.result?.photo || board?.result?.service
                );
                if (frameUp || calendarUp || resultUp) return null;
                const service = board?.materials?.service;
                const options = (board?.materials?.options ?? []).filter(
                  (o) => o?.key && o?.photo
                );
                if (!service || options.length === 0) return null;
                return (
                  <div style={{ marginTop: 12 }}>
                    <div
                      style={{
                        fontSize: 13,
                        color: GOLD_LIGHT,
                        fontWeight: 800,
                        letterSpacing: 1.4,
                      }}
                    >
                      {t.pickMaterial}
                    </div>
                    <div
                      style={{
                        marginTop: 10,
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 10,
                      }}
                    >
                      {options.map((option) => {
                        const name =
                          lang === "es" ? option.nameEs : option.nameEn;
                        return (
                          <button
                            key={option.key}
                            onClick={() =>
                              option.key &&
                              void sendMaterialPick(service, option.key)
                            }
                            style={{
                              padding: 0,
                              textAlign: "left",
                              font: "inherit",
                              cursor: "pointer",
                              borderRadius: 12,
                              overflow: "hidden",
                              background: "rgba(6,18,10,0.55)",
                              border: "1px solid rgba(212,160,23,0.35)",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={option.photo}
                              alt={name || option.key || ""}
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
                                  color: "#ffffff",
                                }}
                              >
                                {name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              {/* Live booking calendar: while the worker publishes
                  board.calendar, the caller SEES the days and taps a
                  slot — the tapped slot is what gets booked. Focus
                  block like the frame confirmation and the result:
                  it takes the board while up (the grid above has
                  yielded) and disappears once the brain clears it
                  and publishes the booking. Unavailable slots are
                  greyed and not tappable. */}
              {(() => {
                const frameUp = Boolean(
                  (board?.measurement?.status ===
                    "awaiting_frame_confirmation" ||
                    board?.stage === "confirming_frame") &&
                    board?.measurement?.frame?.imagery_url
                );
                const days = (board?.calendar?.days ?? []).filter(
                  (d) => d?.date && d?.slots && d.slots.length > 0
                );
                if (frameUp || days.length === 0) return null;
                return (
                  <div style={{ marginTop: 12 }}>
                    <div
                      style={{
                        fontSize: 13,
                        color: GOLD_LIGHT,
                        fontWeight: 800,
                        letterSpacing: 1.4,
                      }}
                    >
                      {t.pickDayTime}
                    </div>
                    {days.map((day) => (
                      <div key={day.date} style={{ marginTop: 12 }}>
                        <div
                          style={{
                            fontSize: 16,
                            fontWeight: 900,
                            color: "#ffffff",
                          }}
                        >
                          {lang === "es" ? day.labelEs : day.labelEn}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            marginTop: 8,
                          }}
                        >
                          {(day.slots ?? []).map((slot) => {
                            const available = slot.available !== false;
                            return (
                              <button
                                key={`${day.date}-${slot.time}`}
                                disabled={!available}
                                onClick={() =>
                                  available &&
                                  day.date &&
                                  slot.time &&
                                  void sendSlotPick(day.date, slot.time)
                                }
                                style={{
                                  padding: "9px 14px",
                                  borderRadius: 999,
                                  border: available
                                    ? "1px solid rgba(255,255,255,0.22)"
                                    : "1px solid rgba(255,255,255,0.08)",
                                  background: available
                                    ? "linear-gradient(180deg, #3cb54f, #1f7a33)"
                                    : "rgba(120,120,120,0.25)",
                                  color: available ? "#fff" : "#9a9a9a",
                                  fontWeight: 800,
                                  fontSize: 14,
                                  cursor: available
                                    ? "pointer"
                                    : "not-allowed",
                                  textDecoration: available
                                    ? "none"
                                    : "line-through",
                                }}
                              >
                                {slot.time}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
              {board?.measuring && (
                <p style={{ fontWeight: 800, color: "#ffd43b" }}>
                  {t.measuring}
                </p>
              )}
              {/* No-parcel (international) path: the worker publishes the
                  satellite frame and waits — the caller confirms the lot
                  outline with the same YES / NO taps used everywhere else
                  (the taps send on the "monte.button" data topic; the
                  brain re-measures with frame_confirmed=true; NO falls
                  back to an on-site estimate). Rendering only. */}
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
                  {(board.booking?.date || board.booking?.time) && (
                    <>
                      <br />
                      {board.booking?.date}
                      {board.booking?.date && board.booking?.time
                        ? " — "
                        : ""}
                      {board.booking?.time}
                    </>
                  )}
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
