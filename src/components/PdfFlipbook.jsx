
import { forwardRef, useEffect, useRef, useState } from 'react';
import HTMLFlipBook from 'react-pageflip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const FlipPage = forwardRef(function FlipPage(
  { image, number, cover = false },
  ref
) {
  return (
    <div
      ref={ref}
      className={`pdf-page ${cover ? 'pdf-cover' : ''}`}
      data-page-number={number}
    >
      <div className="pdf-inner">
        <img src={image} alt={`PDF page ${number}`} draggable="false" />
        <span className="page-number">{number}</span>
      </div>
    </div>
  );
});

export default function PdfFlipbook({ pdfUrl, fileName = 'publication.pdf', shareable = false, showSoundControl = false, fitContainer = false, fitFullscreenOnly = false }) {
  const bookRef = useRef(null);
  const readerRef = useRef(null);
  const audioContextRef = useRef(null);

  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [current, setCurrent] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [mobile, setMobile] = useState(window.innerWidth < 760);
  const [shareCopied, setShareCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [size, setSize] = useState({
    width: 440,
    height: 590
  });

  function unlockPageTurnAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioContextRef.current) audioContextRef.current = new AudioContextClass();
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
  }

  function playPageTurnSound() {
    if (!soundEnabled) return;
    unlockPageTurnAudio();
    const context = audioContextRef.current;
    if (!context) return;

    const play = () => {
      const duration = 0.2;
      const frameCount = Math.floor(context.sampleRate * duration);
      const buffer = context.createBuffer(1, frameCount, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < frameCount; index += 1) {
        const fade = 1 - index / frameCount;
        samples[index] = (Math.random() * 2 - 1) * fade * fade;
      }

      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const volume = context.createGain();
      const start = context.currentTime;
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, start);
      filter.Q.setValueAtTime(0.85, start);
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.linearRampToValueAtTime(0.32, start + 0.025);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(volume);
      volume.connect(context.destination);
      source.start(start);
      source.stop(start + duration);
    };

    if (context.state === 'running') play();
    else context.resume().then(play).catch(() => {});
  }

  useEffect(() => () => {
    audioContextRef.current?.close().catch(() => {});
  }, []);

  // Zoom changes the page dimensions directly, so the flipbook stays in layout.
  useEffect(() => {
    const update = () => {
      const isMobile = window.innerWidth < 760;
      const fitToStage = fitContainer && (!fitFullscreenOnly || fullscreen);
      const stageWidth = fitToStage && readerRef.current ? readerRef.current.clientWidth : window.innerWidth;
      const stageHeight = fitToStage && readerRef.current ? readerRef.current.clientHeight : window.innerHeight;
      // Reserve the space used by the reader card and viewport padding too,
      // so portrait pages fit without creating horizontal page scroll.
      const horizontalPadding = fullscreen ? (isMobile ? 20 : 48) : fitToStage ? (isMobile ? 32 : 96) : (isMobile ? 106 : 136);
      const availableWidth = stageWidth - horizontalPadding;
      const available = fullscreen
        ? availableWidth
        : fitToStage ? availableWidth : Math.min(availableWidth, 1100);
      const fullscreenBaseLimit = fullscreen
        ? Math.floor((stageHeight - (isMobile ? 150 : 130)) / 1.34)
        : fitToStage ? Math.floor((stageHeight - (isMobile ? 150 : 130)) / 1.34) : Infinity;
      const baseWidth = isMobile
        ? (fullscreen ? available : Math.min(available, 430))
        : (fullscreen ? available / 2 : Math.min(available / 2, 480));
      const fittedBaseWidth = Math.min(baseWidth, fullscreenBaseLimit);
      const pageWidth = Math.max(120, Math.min(available, Math.floor(fittedBaseWidth * zoom)));

      setMobile(isMobile);
      setSize({
        width: pageWidth,
        height: Math.floor(pageWidth * 1.34)
      });
    };

    update();
    window.addEventListener('resize', update);
    const observer = readerRef.current && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(update)
      : null;
    if (observer && readerRef.current) observer.observe(readerRef.current);

    return () => {
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [zoom, fullscreen, fitContainer, fitFullscreenOnly]);

  // Render complete PDF before initializing flipbook
  useEffect(() => {
    let cancelled = false;
    let loadingTask;

    async function renderPdf() {
      setLoading(true);
      setError('');
      setPages([]);
      setCurrent(0);

      try {
        loadingTask = pdfjsLib.getDocument({
          url: pdfUrl,
          withCredentials: false
        });

        const pdf = await loadingTask.promise;

        if (cancelled) return;

        if (pdf.numPages > 1000) {
          throw new Error(
            'This reader currently supports PDFs up to 1,000 pages.'
          );
        }

        const renderedPages = [];

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) return;

          const page = await pdf.getPage(i);
          const base = page.getViewport({ scale: 1 });

          const scale = Math.min(1.45, 1000 / base.width);
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d', {
            alpha: false
          });

          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          await page.render({
            canvasContext: context,
            viewport
          }).promise;

          renderedPages.push(canvas.toDataURL('image/jpeg', 0.88));

          page.cleanup();
        }

        if (!cancelled) {
          setPages(renderedPages);
          setLoading(false);
        }

        await pdf.destroy();

      } catch (e) {
        if (!cancelled) {
          setError(e.message || 'Unable to render this PDF.');
          setLoading(false);
        }
      }
    }

    renderPdf();

    return () => {
      cancelled = true;
      loadingTask?.destroy();
    };
  }, [pdfUrl]);

  const pageCount = pages.length;
  const api = () => bookRef.current?.pageFlip?.();

  function goTo(page) {
    api()?.flip(page);
    setCurrent(page);
  }

  function zoomBy(delta) {
    setZoom(v =>
      Math.min(2, Math.max(0.7, +(v + delta).toFixed(2)))
    );
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      readerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }

  async function shareBook() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: fileName, url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2000);
      } else {
        window.prompt('Copy this flipbook link to share it:', url);
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') window.prompt('Copy this flipbook link to share it:', url);
    }
  }

  const step = Math.max(1, Math.ceil(pageCount / 12));
  const thumbs = pages
    .map((img, index) => ({ img, index }))
    .filter(({ index }) =>
      index === 0 || index === pageCount - 1 || index % step === 0
    );

  useEffect(() => {
    const handler = () => {
      setFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handler);

    return () =>
      document.removeEventListener('fullscreenchange', handler);
  }, []);

  return (
    <div
      className={`reader-stage ${fullscreen ? 'is-fullscreen' : ''}`}
      ref={readerRef}
      onPointerDownCapture={unlockPageTurnAudio}
    >
      <div className="reader-toolbar">
        <div className="reader-toolbar-group">
          <button
            title="Previous page"
            aria-label="Previous page"
            onClick={() => api()?.flipPrev()}
            disabled={!pageCount || current <= 0}
          >
            ‹
          </button>

          <span className="page-counter" aria-live="polite">
            {pageCount ? `${current + 1} / ${pageCount}` : '— / —'}
          </span>

          <button
            title="Next page"
            aria-label="Next page"
            onClick={() => api()?.flipNext()}
            disabled={!pageCount || current >= pageCount - 1}
          >
            ›
          </button>
        </div>

        <div className="reader-toolbar-group zoom-controls" aria-label="Zoom controls">
          <button className="zoom-minus" title="Zoom out" aria-label="Zoom out" onClick={() => zoomBy(-0.1)}>−</button>
          <button
            className="zoom-value zoom-reset"
            title="Click to reset zoom"
            aria-label="Reset zoom to 100 percent"
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button className="zoom-plus" title="Zoom in" aria-label="Zoom in" onClick={() => zoomBy(0.1)}>＋</button>
          <button className="fullscreen-toggle" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} aria-pressed={fullscreen} title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
            {fullscreen ? '⊡' : '⛶'}
          </button>
        </div>
        {showSoundControl && <div className="reader-toolbar-group sound-control-group"><button type="button" onClick={() => setSoundEnabled((enabled) => !enabled)} aria-label={soundEnabled ? 'Turn page sound off' : 'Turn page sound on'} aria-pressed={!soundEnabled} title={soundEnabled ? 'Turn page sound off' : 'Turn page sound on'}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path className={soundEnabled ? 'sound-waves-on' : 'sound-waves-off'} d="M16 9a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12" />{!soundEnabled && <path d="m17 9 5 6m0-6-5 6" />}</svg>
        </button></div>}

        <div className="reader-toolbar-group">
          {shareable && <button className="reader-share" onClick={shareBook} aria-label="Share flipbook" title="Share flipbook">
            <span aria-hidden="true">↗</span> {shareCopied ? 'Copied' : 'Share'}
          </button>}
          <a
            className="reader-download"
            href={shareable ? `${pdfUrl}?download=1` : pdfUrl}
            download={fileName}
            aria-label="Download PDF"
            title="Download PDF"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 18v3h14v-3" /></svg>
            <span className="reader-download-label">Download PDF</span>
          </a>
        </div>
      </div>

      <div
        className={`flipbook-viewport ${zoom > 1 ? 'is-zoomed' : ''}`}
        style={{ minHeight: fullscreen ? '0px' : `${Math.max(440, size.height + 70)}px` }}
      >
        {loading && (
          <div className="reader-message">
            <div className="spinner"></div>
            <b>Preparing your book</b>
            <span>Rendering PDF pages…</span>
          </div>
        )}

        {error && (
          <div className="reader-message error-message">
            <b>Could not open this PDF</b>
            <span>{error}</span>
          </div>
        )}

        {!loading && pageCount > 0 && (
          <div className="flipbook-scale">
            <HTMLFlipBook
              key={`${pdfUrl}-${size.width}-${mobile}`}
              ref={bookRef}
              width={size.width}
              height={size.height}
              size="fixed"
              maxShadowOpacity={0.42}
              showCover={true}
              mobileScrollSupport={!mobile}
              usePortrait={mobile}
              drawShadow={true}
              flippingTime={mobile ? 520 : 850}
              swipeDistance={mobile ? 35 : 70}
              clickEventForward={false}
              startPage={Math.min(current, pageCount - 1)}
              onFlip={e => {
                setCurrent(e.data);
                playPageTurnSound();
              }}
              className="pdf-flipbook"
            >
              {pages.map((image, i) => (
                <FlipPage
                  key={`${pdfUrl}-${i}`}
                  image={image}
                  number={i + 1}
                  cover={i === 0 || i === pages.length - 1}
                />
              ))}
            </HTMLFlipBook>
          </div>
        )}
      </div>

      {pageCount > 0 && (
        <div className="reader-bottom">
          <input
            aria-label="Page navigation"
            type="range"
            min="0"
            max={pageCount - 1}
            value={Math.min(current, pageCount - 1)}
            onChange={e => goTo(Number(e.target.value))}
          />
          <span>Page {current + 1} of {pageCount}</span>
        </div>
      )}

      {pageCount > 0 && (
        <div className="thumbnail-strip">
          {thumbs.map(({ img, index }) => (
            <button
              key={index}
              className={current === index ? 'active' : ''}
              onClick={() => goTo(index)}
            >
              <img src={img} alt={`Page ${index + 1}`} />
              <span>{index + 1}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
