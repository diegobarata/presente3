"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import FireworksCanvas from "./FireworksCanvas";
import RinseCanvas from "./RinseCanvas";
import styles from "./VoucherExperience.module.css";

type Stage = "intro" | "rinse" | "celebrate" | "reveal";

const BEFORE_PHOTO = "/images/foto-antes.jpg";
const AFTER_PHOTO = "/images/foto-depois.jpg";

export default function VoucherExperience() {
  const [stage, setStage] = useState<Stage>("intro");
  const [rinseProgress, setRinseProgress] = useState(0);
  const [isWashing, setIsWashing] = useState(false);

  const beforeLayerRef = useRef<HTMLDivElement | null>(null);
  const celebrateEnteredAtRef = useRef<number>(0);

  // Preload both photos immediately on mount so transitions are instant on mobile
  useEffect(() => {
    const img1 = new window.Image();
    img1.src = BEFORE_PHOTO;
    const img2 = new window.Image();
    img2.src = AFTER_PHOTO;
  }, []);

  const handleStart = () => {
    setRinseProgress(0);
    setIsWashing(false);
    setStage("rinse");
  };

  const handleWashingStart = useCallback(() => {
    setIsWashing(true);
  }, []);

  const handleWashWaveMove = useCallback((waveRatio: number) => {
    if (beforeLayerRef.current) {
      const pct = Math.max(0, Math.min(100, waveRatio * 100));
      beforeLayerRef.current.style.clipPath = `inset(${pct.toFixed(2)}% 0 0 0)`;
    }
  }, []);

  const handleRinseComplete = useCallback(() => {
    celebrateEnteredAtRef.current = performance.now();
    setStage("celebrate");
  }, []);

  const handleCelebrateClick = () => {
    if (performance.now() - celebrateEnteredAtRef.current < 450) return;
    setStage("reveal");
  };

  const handleReplay = () => {
    setRinseProgress(0);
    setIsWashing(false);
    setStage("intro");
  };

  return (
    <main
      className={`${styles.page} ${
        stage === "celebrate" ? styles.celebrateInteractive : ""
      }`}
      onClick={stage === "celebrate" ? handleCelebrateClick : undefined}
    >
      <FireworksCanvas active={stage === "celebrate"} />

      {stage === "intro" ? (
        <section className={styles.introCard} aria-label="Resgate do presente">
          <div className={styles.emblem} aria-hidden="true">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3l1.9 4.7L18.5 9.5l-4.6 1.8L12 16l-1.9-4.7L5.5 9.5l4.6-1.8L12 3z" />
              <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" />
            </svg>
          </div>

          <p className={styles.eyebrow}>Voucher Especial</p>
          <h1 className={styles.introTitle}>Um presente especial para você</h1>
          <p className={styles.introSubtitle}>
            Toque abaixo para abrir a surpresa e resgatar o seu presente.
          </p>

          <div className={styles.divider} aria-hidden="true">
            <span className={styles.dividerLine} />
            <span className={styles.dividerDiamond} />
            <span className={styles.dividerLine} />
          </div>

          <button
            id="btn-resgatar"
            type="button"
            className={styles.primaryButton}
            onClick={handleStart}
          >
            <span>Resgatar presente</span>
          </button>
        </section>
      ) : (
        <section
          className={styles.experienceWrap}
          aria-live="polite"
          aria-label="Experiência do voucher"
        >
          <div
            className={`${styles.photoFrame} ${
              stage === "reveal" ? styles.photoFrameReveal : ""
            }`}
          >
            {/* Second photo underneath: revealed smoothly by the cascading water rinse */}
            <div className={`${styles.photoLayer} ${styles.afterLayer}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AFTER_PHOTO}
                alt="Selfie engraçada mostrando a língua após limpar o rosto"
                className={`${styles.photoImg} ${
                  stage === "celebrate" ? styles.afterPhotoSettled : ""
                }`}
              />
            </div>

            {/* First photo on top during rinse stage; washed away top-to-bottom */}
            {stage === "rinse" && (
              <div
                ref={beforeLayerRef}
                className={`${styles.photoLayer} ${styles.beforeLayer}`}
                style={{ clipPath: "inset(0% 0 0 0)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BEFORE_PHOTO}
                  alt="Foto com máscara branca no rosto segurando um pastel"
                  className={styles.photoImg}
                />
              </div>
            )}

            {/* Stage 2: Interactive foam scrub + water rinse canvas */}
            {stage === "rinse" && (
              <>
                <RinseCanvas
                  active={stage === "rinse"}
                  onProgressChange={setRinseProgress}
                  onWashingStart={handleWashingStart}
                  onWashWaveMove={handleWashWaveMove}
                  onRinseComplete={handleRinseComplete}
                />

                <div
                  className={`${styles.rinseOverlay} ${
                    isWashing ? styles.rinseOverlayHidden : ""
                  }`}
                >
                  <div className={styles.rinseTopPrompt}>
                    <h1 id="titulo-limpe-rosto" className={styles.rinseHeading}>
                      Limpe o rosto
                    </h1>
                  </div>

                  <div className={styles.rinseBottomCue}>
                    <div
                      className={`${styles.swipeHint} ${
                        rinseProgress > 0.12 ? styles.swipeHintFaded : ""
                      }`}
                    >
                      <span className={styles.swipeIcon} aria-hidden="true">
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M5 12h14" />
                          <path d="M9 8l-4 4 4 4" />
                          <path d="M15 8l4 4-4 4" />
                        </svg>
                      </span>
                      <span>Passe o dedo de um lado para o outro</span>
                    </div>

                    <div
                      className={styles.progressTrack}
                      role="progressbar"
                      aria-label="Progresso da limpeza"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(rinseProgress * 100)}
                    >
                      <div
                        className={styles.progressFill}
                        style={{ width: `${Math.round(rinseProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isWashing && (
                  <div className={styles.washingBadge}>Enxaguando...</div>
                )}
              </>
            )}

            {/* Stage 3: Congratulations message overlaid on the second photo */}
            {stage === "celebrate" && (
              <div
                id="overlay-parabens"
                className={styles.celebrateOverlay}
                role="button"
                tabIndex={0}
                aria-label="Parabéns, você ganhou um voucher de limpeza de pele. Toque para continuar."
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleCelebrateClick();
                  }
                }}
              >
                <div className={styles.celebrateCard}>
                  <h1 className={styles.celebrateHeading}>Parabéns!</h1>
                  <p className={styles.celebrateMessage}>
                    Você ganhou um voucher de limpeza de pele
                  </p>
                  <span className={styles.tapHint}>
                    Toque na tela para continuar
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Stage 4: Clean photo above, final message below */}
          {stage === "reveal" && (
            <>
              <div id="mensagem-final" className={styles.revealCaption}>
                <div className={styles.revealOrnament} aria-hidden="true">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="8" width="18" height="4" rx="1" />
                    <path d="M12 8v13" />
                    <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
                    <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
                  </svg>
                </div>
                <h1 className={styles.revealText}>Olhe no fundo da caixa</h1>
              </div>

              <button
                id="btn-recomecar"
                type="button"
                className={styles.replayButton}
                onClick={handleReplay}
              >
                Ver novamente
              </button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
