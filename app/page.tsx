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
    end: "Terminar la llamada",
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

  return (
    <main
      style={{
        maxWidth: 1180,
        margin: "0 auto",
        padding: "20px 16px 40px",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: "1 1 auto" }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 0.4,
              color: "#b7e4c7",
            }}
          >
            MONTE ALEGRE LANDSCAPING AND HARDSCAPING{" "}
            <span
              style={{
                background: "#d4a017",
                color: "#1a1405",
                borderRadius: 6,
                padding: "2px 8px",
                fontSize: 13,
                verticalAlign: "middle",
              }}
            >
              {t.demo}
            </span>
          </div>
          <div style={{ color: "#cfe3d2", marginTop: 4 }}>{t.tagline}</div>
        </div>
        <div role="group" aria-label="Language">
          {(["en", "es"] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              disabled={inCall}
              style={{
                marginLeft: 6,
                padding: "6px 12px",
                borderRadius: 999,
                border: "1px solid #2f5d3a",
                background: lang === l ? "#2f9e44" : "transparent",
                color: "#f2f7f2",
                cursor: inCall ? "default" : "pointer",
                fontWeight: 700,
              }}
            >
              {l === "en" ? "EN" : "ES"}
            </button>
          ))}
        </div>
      </header>

      {!inCall && phase !== "ended" && (
        <section
          style={{
            display: "flex",
            gap: 20,
            marginTop: 22,
            flexWrap: "wrap",
            alignItems: "stretch",
          }}
        >
          {/* Rosa poster — Naydu's approved host image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/rosa.webp"
            alt="Rosa — Monte Alegre host"
            style={{
              width: 300,
              maxWidth: "100%",
              borderRadius: 16,
              objectFit: "cover",
              border: "2px solid #2f5d3a",
            }}
          />
          <div
            style={{
              flex: "1 1 320px",
              background: "#12301d",
              border: "1px solid #2f5d3a",
              borderRadius: 16,
              padding: 20,
            }}
          >
            <p style={{ marginTop: 0 }}>{t.cameraNote}</p>
            {paused === null ? (
              <p>…</p>
            ) : paused ? (
              <p style={{ fontWeight: 700, color: "#ffd43b" }}>{t.comingSoon}</p>
            ) : (
              <button
                onClick={startCall}
                style={{
                  background: "#2f9e44",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 10,
                  padding: "12px 22px",
                  fontSize: 17,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {t.start}
              </button>
            )}
            {message && (
              <p style={{ color: "#ffa8a8", fontWeight: 600 }}>{message}</p>
            )}
          </div>
        </section>
      )}

      {inCall && (
        <section
          style={{
            display: "flex",
            gap: 16,
            marginTop: 22,
            flexWrap: "wrap",
            alignItems: "flex-start",
          }}
        >
          <div style={{ flex: "3 1 420px", minWidth: 300 }}>
            <div
              style={{
                position: "relative",
                background: "#000",
                borderRadius: 16,
                overflow: "hidden",
                aspectRatio: "16 / 10",
                border: "2px solid #2f5d3a",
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
                <div style={{ position: "relative", height: "100%" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/rosa.webp"
                    alt="Rosa — Monte Alegre host"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      opacity: 0.85,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: 12,
                      bottom: 12,
                      background: "rgba(0,0,0,0.65)",
                      padding: "4px 10px",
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
                  borderRadius: 10,
                  border: "2px solid #b7e4c7",
                  background: "#111",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 12,
                  top: 12,
                  background: "rgba(0,0,0,0.65)",
                  padding: "4px 10px",
                  borderRadius: 8,
                  fontWeight: 700,
                }}
              >
                {t.sofia}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: 10,
                marginTop: 12,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <button
                onClick={() => void sendText("YES")}
                disabled={phase !== "live"}
                style={{
                  background: "#2f9e44",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "12px 26px",
                  fontSize: 18,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {t.yes}
              </button>
              <button
                onClick={() => void sendText("NO")}
                disabled={phase !== "live"}
                style={{
                  background: "#c92a2a",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "12px 26px",
                  fontSize: 18,
                  fontWeight: 800,
                  cursor: "pointer",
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
                  padding: "11px 12px",
                  borderRadius: 10,
                  border: "1px solid #2f5d3a",
                  background: "#0d1f14",
                  color: "#f2f7f2",
                }}
              />
              <button
                onClick={() => {
                  void sendText(text);
                  setText("");
                }}
                disabled={phase !== "live"}
                style={{
                  background: "#1971c2",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "11px 18px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {t.send}
              </button>
              <button
                onClick={() => void endCall()}
                style={{
                  background: "transparent",
                  color: "#ffa8a8",
                  border: "1px solid #c92a2a",
                  borderRadius: 10,
                  padding: "11px 18px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {phase === "connecting" ? t.connecting : t.end}
              </button>
            </div>
          </div>

          <aside
            style={{
              flex: "2 1 300px",
              minWidth: 280,
              background: "#12301d",
              border: "1px solid #2f5d3a",
              borderRadius: 16,
              padding: 18,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 17, color: "#b7e4c7" }}>
              {t.board}
            </div>
            {!board && (
              <p style={{ color: "#cfe3d2" }}>{t.waiting}</p>
            )}
            {board?.address && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: "#95d5a5", fontWeight: 700 }}>
                  {t.address}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  {board.address}
                </div>
              </div>
            )}
            {board?.measuring && (
              <p style={{ fontWeight: 700, color: "#ffd43b" }}>
                {t.measuring}
              </p>
            )}
            {board?.measurement?.sqft != null && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: "#95d5a5", fontWeight: 700 }}>
                  {t.lawnSize}
                </div>
                <div style={{ fontSize: 26, fontWeight: 800 }}>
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
                <div style={{ fontSize: 12, color: "#95d5a5", fontWeight: 700 }}>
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
                <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>
                  {t.total}: {board.quote.total}
                </div>
              </div>
            )}
            {board?.recap && board.recap.length > 0 && (
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  background: "#0d1f14",
                  border: "1px solid #2f5d3a",
                  borderRadius: 10,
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
                  fontWeight: 800,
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
      )}

      {phase === "ended" && (
        <section style={{ marginTop: 24 }}>
          <button
            onClick={() => setPhase("idle")}
            style={{
              background: "#2f9e44",
              color: "#fff",
              border: "none",
              borderRadius: 10,
              padding: "12px 22px",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {t.start}
          </button>
        </section>
      )}
    </main>
  );
}
