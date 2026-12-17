import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Library() {
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  function openLocalPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file.');
      return;
    }
    setError('');
    navigate('/read-local', { state: { file } });
  }

  async function uploadPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file.');
      return;
    }

    setError('');
    setUploading(true);
    try {
      const response = await fetch('/api/pdfs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(file.name) },
        body: file
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Upload failed (${response.status}).`);
      navigate(`/edit/${result.id}`);
    } catch (uploadError) {
      setError(uploadError.message || 'Could not upload this PDF.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="page-container upload-home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow light">ARAI DIGITAL PUBLISHING</p>
          <h1>Knowledge, ready<br /><em>to turn a page.</em></h1>
          <p>Open a PDF from your device and prepare it as an immersive, page turning flipbook.</p>
          <div className="hero-actions">
            <label className={`hero-local-upload ${uploading ? 'is-uploading' : ''}`}>
              {uploading ? 'Uploading PDF…' : 'Read a local PDF'} <span aria-hidden="true">＋</span>
              <input type="file" accept="application/pdf,.pdf" onChange={openLocalPdf} />
            </label>
          </div>
          {error && <div className="alert error upload-error" role="alert">{error}</div>}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-book"><div className="book-spine"></div><div className="book-face"><span>ARAI</span><b>KNOWLEDGE<br />COLLECTION</b><small>Digital Publications</small></div></div>
          <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
        </div>
      </section>
      <section className="collection-section local-library-section">
        {/* <div className="section-heading">
          <div><p className="eyebrow">SHARE ON YOUR NETWORK</p><h2>Create a shareable flipbook</h2><p className="muted">Upload a PDF to open the editor and create a reader link for other devices on your network.</p></div>
        </div> */}
        <div className="temporary-empty">
          <span className="temporary-empty-icon" aria-hidden="true">PDF</span>
          <h2>{uploading ? 'Preparing your flipbook…' : 'Upload a PDF to share'}</h2>
          {/* <p>The PDF is saved on this computer so readers on your network can open the link.</p> */}
          <label className="primary temporary-empty-button">
            {uploading ? 'Uploading…' : 'Upload a PDF'}
            <input type="file" accept="application/pdf,.pdf" onChange={uploadPdf} disabled={uploading} />
          </label>
        </div>
      </section>
    </div>
  );
}
