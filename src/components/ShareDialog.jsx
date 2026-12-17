import { useEffect, useRef, useState } from 'react';

export default function ShareDialog({ url, onClose }) {
  const [copied, setCopied] = useState(false);
  const linkRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function copyLink() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        linkRef.current?.select();
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      linkRef.current?.select();
    }
  }

  return (
    <div className="share-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="share-dialog share-link-only" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title">
        <header className="share-dialog-header">
          <h2 id="share-dialog-title">Share flipbook</h2>
          <button type="button" className="share-dialog-close" onClick={onClose} aria-label="Close share dialog">×</button>
        </header>
        <div className="share-link-panel">
          <label htmlFor="reader-share-url">Reader link</label>
          <div className="share-url-control">
            <input id="reader-share-url" ref={linkRef} readOnly value={url} onFocus={(event) => event.target.select()} />
            <a href={url} target="_blank" rel="noreferrer" aria-label="Open reader link">↗</a>
            <button type="button" onClick={copyLink}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
          <p>This link is available to devices connected to the same network as the host computer.</p>
        </div>
      </section>
    </div>
  );
}
