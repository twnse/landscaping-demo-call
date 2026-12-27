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
 * Landing design: a full-bleed scene built on Naydu's approved art —
 * Garden Rosa (her kept image) fills the hero, and the final Monte
 * Alegre logo (flowers + red rose) sits in a cream plaque inside the
 * call card, directly above the Start button, where Naydu pointed:
 * "right there what it says start the demo call, put the logo."
 * Palette is pulled from the logo itself — warm cream, gold sun, warm
 * stone, a whisper of the rose; green is only an accent (her wordmark
 * green for the headline, the Start button). Type echoes her logo:
 * Playfair Display serif headlines, Manrope for the rest.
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
  },
  es: {
    tagline: "Cuidado del césped, medido en vivo por satélite — con precio en la llamada.",
    demo: "DEMOSTRACIÓN",
    comingSoon: "Muy pronto — las llamadas de demostración abren pronto.",
    start: "Iniciar la llamada de demostración",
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

const heroGoldText = {
  background:
    "linear-gradient(94deg, #8a5f00 0%, #c1920f 45%, #e9bc45 72%, #a87400 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
} as const;

const warmCard = {
  background:
    "linear-gradient(155deg, rgba(255,255,252,0.97) 0%, rgba(252,246,231,0.95) 58%, rgba(247,236,210,0.95) 100%)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  border: "1px solid rgba(178,141,52,0.55)",
  borderRadius: 24,
  boxShadow:
    "0 30px 60px rgba(101,72,14,0.25), 0 4px 14px rgba(101,72,14,0.12), inset 0 1px 0 rgba(255,255,255,0.95)",
} as const;

const DISPLAY_FONT =
  "var(--font-display), 'Playfair Display', Georgia, 'Times New Roman', serif";

export default function LandscapingDemoCallPage() {
  const [lang, setLang] = useState<Lang>("en");
  const [paused, setPaused] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<"idle" | "connecting" | "live" | "ended">(
    "idle"
  );
  const [message, setMessage] = useState("");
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
        body: JSON.stringify({ language: lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.participantToken || !data?.serverUrl) {
        setPhase("idle");
        setMessage(
          data?.errorCode === "landscaping_demo_paused" ? t.pausedMsg : t.failedMsg
        );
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
        }
      );
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current === room) {
          roomRef.current = null;
          setPhase("ended");
        }
      });
      await room.connect(data.serverUrl, data.participantToken);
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
                ? "1px solid rgba(12,74,42,0.65)"
                : "1px solid rgba(146,118,54,0.5)",
            background:
              lang === l
                ? "linear-gradient(180deg, #175c33, #0c4525)"
                : "rgba(255,253,247,0.85)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
            color: lang === l ? "#fdf6df" : "#57431c",
            cursor: inCall ? "default" : "pointer",
            fontWeight: 800,
            fontSize: 14,
            letterSpacing: 0.6,
            boxShadow:
              lang === l
                ? "0 6px 18px rgba(12,74,42,0.4)"
                : "0 4px 12px rgba(101,72,14,0.18)",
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
        background: `linear-gradient(180deg, ${GOLD_LIGHT}, ${GOLD})`,
        color: "#1a1405",
        borderRadius: 999,
        padding: "5px 14px",
        fontSize: 13,
        fontWeight: 900,
        letterSpacing: 1.6,
        boxShadow: "0 6px 18px rgba(212,160,23,0.4)",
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
          min-height: 100vh;
          background:
            radial-gradient(900px 520px at 8% -10%, rgba(245,197,66,0.38) 0%, rgba(245,197,66,0) 55%),
            radial-gradient(760px 560px at 28% 115%, rgba(201,42,42,0.10) 0%, rgba(201,42,42,0) 55%),
            radial-gradient(700px 500px at 95% 110%, rgba(212,160,23,0.20) 0%, rgba(212,160,23,0) 55%),
            linear-gradient(155deg, #fdf8ec 0%, #f7ecd2 52%, #f0dfba 100%);
          overflow: hidden;
        }
        .ma-hero-art {
          position: relative;
          flex: 1 1 46%;
          min-height: 100vh;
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
            linear-gradient(90deg, #f3e7cb 0%, rgba(243,231,203,0.45) 6%, rgba(243,231,203,0) 22%),
            linear-gradient(0deg, rgba(5,15,8,0.35) 0%, rgba(5,15,8,0) 20%),
            linear-gradient(180deg, rgba(5,15,8,0.28) 0%, rgba(5,15,8,0) 15%);
        }
        .ma-hero-content {
          flex: 1 1 54%;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 104px clamp(22px, 4.5vw, 64px) 56px clamp(22px, 5vw, 72px);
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
          padding: 24px clamp(20px, 4.5vw, 60px);
        }
        @media (max-width: 880px) {
          .ma-hero { flex-direction: column; }
          .ma-hero-art { order: -1; flex: none; width: 100%; height: 78vh; min-height: 0; }
          .ma-hero-art img.ma-scene { object-position: 50% 20%; }
          .ma-hero-art .ma-art-shade {
            background:
              linear-gradient(0deg, #f3e7cb 0%, rgba(243,231,203,0) 26%),
              linear-gradient(180deg, rgba(5,15,8,0.40) 0%, rgba(5,15,8,0) 26%);
          }
          .ma-hero-content { padding: 30px 22px 48px; }
        }
      `}</style>
      {!inCall && phase !== "ended" && (
        <section className="ma-hero">
          <div className="ma-topbar">
            {demoPill}
            {langToggle}
          </div>

          <div className="ma-hero-content">
            <div style={{ maxWidth: 660 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 36,
                    height: 2,
                    background:
                      "linear-gradient(90deg, #c1920f, rgba(193,146,15,0))",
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
                  fontSize: "clamp(50px, 6.6vw, 92px)",
                  fontWeight: 700,
                  lineHeight: 1.04,
                  letterSpacing: "0.01em",
                  color: INK_GREEN,
                }}
              >
                MONTE ALEGRE
                <br />
                <span style={{ ...heroGoldText, letterSpacing: "0.13em" }}>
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
                  marginTop: 24,
                  maxWidth: 300,
                }}
              >
                <span
                  style={{
                    flex: "1 1 auto",
                    height: 1,
                    background:
                      "linear-gradient(90deg, rgba(178,141,52,0), rgba(178,141,52,0.75))",
                  }}
                />
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background:
                      "radial-gradient(circle at 35% 32%, #e85d6a, #b3273a 72%)",
                    boxShadow: "0 1px 5px rgba(179,39,58,0.5)",
                    flex: "0 0 auto",
                  }}
                />
                <span
                  style={{
                    flex: "1 1 auto",
                    height: 1,
                    background:
                      "linear-gradient(90deg, rgba(178,141,52,0.75), rgba(178,141,52,0))",
                  }}
                />
              </div>
              <p
                style={{
                  margin: "20px 0 0",
                  fontSize: "clamp(18px, 2vw, 22.5px)",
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
                  ...warmCard,
                  marginTop: 32,
                  padding: "24px 26px",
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
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      background:
                        "radial-gradient(circle at 35% 35%, #ff8a8a, #c92a2a 70%)",
                      boxShadow: "0 0 0 3px rgba(201,42,42,0.22)",
                    }}
                  />
                  {t.cameraNote}
                </p>
                {/* Final logo — flowers + red rose — on its cream plaque,
                    right above the Start button, where Naydu pointed */}
                <div
                  style={{
                    textAlign: "center",
                    marginTop: 22,
                  }}
                >
                  <div
                    style={{
                      display: "inline-block",
                      background: CREAM,
                      borderRadius: 18,
                      padding: "8px 16px 4px",
                      boxShadow:
                        "0 12px 26px rgba(101,72,14,0.22), 0 0 0 1px rgba(212,160,23,0.55)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/monte-alegre-logo.png"
                      alt="Monte Alegre Landscaping and Hardscaping"
                      style={{ height: 118, width: "auto", display: "block" }}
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
                  <button
                    onClick={startCall}
                    style={{
                      marginTop: 20,
                      width: "100%",
                      background:
                        "linear-gradient(180deg, #35a852 0%, #1e7a3c 55%, #146032 100%)",
                      color: "#ffffff",
                      border: "1px solid rgba(20,96,50,0.55)",
                      borderRadius: 14,
                      padding: "17px 26px",
                      fontSize: 20,
                      fontWeight: 900,
                      letterSpacing: 0.4,
                      cursor: "pointer",
                      boxShadow:
                        "0 16px 32px rgba(20,96,50,0.38), inset 0 1px 0 rgba(255,255,255,0.35)",
                      textShadow: "0 1px 3px rgba(0,0,0,0.35)",
                    }}
                  >
                    {t.start}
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
              {board?.measuring && (
                <p style={{ fontWeight: 800, color: "#ffd43b" }}>
                  {t.measuring}
                </p>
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
              onClick={() => setPhase("idle")}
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
              {t.start}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
