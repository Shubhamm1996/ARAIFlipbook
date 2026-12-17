import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PdfFlipbook from '../components/PdfFlipbook.jsx';
import ShareDialog from '../components/ShareDialog.jsx';

const defaultSettings = { name: 'publication.pdf', title: '', subtitle: '', shareUrl: '' };

export default function Editor() {
  const { id } = useParams();
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [showShare, setShowShare] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/pdfs/${encodeURIComponent(id)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('This PDF could not be found.');
        return response.json();
      })
      .then((data) => { if (active) setSettings({ ...defaultSettings, ...data, title: data.title || data.name?.replace(/\.pdf$/i, '') || '' }); })
      .catch((requestError) => { if (active) { setError(requestError.message); setLoadFailed(true); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const update = (field, value) => setSettings((current) => ({ ...current, [field]: value }));

  const save = useCallback(async () => {
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/pdfs/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: settings.title, subtitle: settings.subtitle })
      });
      if (!response.ok) throw new Error('Could not save flipbook settings.');
      const saved = await response.json();
      setSettings((current) => ({ ...current, ...saved }));
      return saved;
    } catch (saveError) {
      setError(saveError.message);
      return null;
    } finally {
      setSaving(false);
    }
  }, [id, settings.title, settings.subtitle]);

  async function openShare() {
    const saved = await save();
    if (saved) setShowShare(true);
  }

  return (
    <div className="editor-page">
      <div className="editor-topline">
        <Link to="/" className="back-link">← Back</Link>
        <span className="editor-filename">{settings.name}</span>
      </div>
      {error && <div className="alert error editor-error" role="alert">{error}</div>}
      {loading ? <div className="editor-loading">Preparing your flipbook…</div> : !loadFailed && <div className="editor-layout">
        <aside className="editor-sidebar">
          <div className="editor-form-section">
            <h2>Titles <span>(Optional)</span></h2>
            <label className="editor-field"><span>Title</span><input value={settings.title} onChange={(event) => update('title', event.target.value)} placeholder="Title" maxLength={160} /></label>
            <label className="editor-field"><span>Subtitle</span><input value={settings.subtitle} onChange={(event) => update('subtitle', event.target.value)} placeholder="Subtitle" maxLength={240} /></label>
          </div>

          <div className="editor-actions">
            <button type="button" className="editor-outline-button" onClick={save} disabled={saving}><span aria-hidden="true">✓</span> {saving ? 'Saving…' : 'Save changes'}</button>
            <button type="button" className="editor-outline-button" onClick={openShare} disabled={saving}><span aria-hidden="true">↗</span> Share flipbook</button>
          </div>
          <div className="editor-info"><span aria-hidden="true">ⓘ</span><p>Anyone with the reader link on your local network can view this publication.</p></div>
        </aside>

        <section className="editor-preview" aria-label="Flipbook preview">
          <div className="editor-preview-heading"><span>LIVE PREVIEW</span><span>Changes appear here</span></div>
          <PdfFlipbook pdfUrl={`/api/pdfs/${encodeURIComponent(id)}/content`} fileName={settings.name} fitContainer />
        </section>
      </div>}
      {showShare && <ShareDialog url={settings.shareUrl || `${window.location.origin}/shared/${id}`} onClose={() => setShowShare(false)} />}
    </div>
  );
}
