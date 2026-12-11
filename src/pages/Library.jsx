import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { searchDspace } from '../dspace';

function HighlightedText({ text, query }) {
  if (!text || !query.trim()) return text;
  const terms = query.trim().split(/\s+/).filter(Boolean).map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return text;
  const parts = text.split(new RegExp(`(${terms.join('|')})`, 'ig'));
  return parts.map((part, index) => terms.some((term) => new RegExp(`^${term}$`, 'i').test(part))
    ? <mark key={index}>{part}</mark>
    : part);
}

export default function Library() {
  const initialSearch = '';
  const [query, setQuery] = useState(initialSearch);
  const [submittedQuery, setSubmittedQuery] = useState(initialSearch);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ totalPages: 1, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    searchDspace(submittedQuery, page)
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setPageInfo(result.page);
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submittedQuery, page]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(0);
    setSubmittedQuery(query.trim());
  }

  function openLocalPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file to read temporarily.');
      return;
    }
    setError('');
    navigate('/read-local', { state: { file } });
  }

  return (
    <div className="page-container">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow light">ARAI DIGITAL PUBLISHING</p>
          <h1>Knowledge, ready<br /><em>to turn a page.</em></h1>
          <p>Search DSpace publications and open PDFs in an immersive, page turning flipbook.</p>
          <div className="hero-actions">
            <a className="hero-cta" href="#collection">Search publications <span aria-hidden="true">→</span></a>
            <label className="hero-local-upload">Read a local PDF <span aria-hidden="true">＋</span><input type="file" accept="application/pdf,.pdf" onChange={openLocalPdf} /></label>
            {/* <span className="hero-stat"><b>DSpace 9.3</b><span>repository connected by REST</span></span> */}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-book"><div className="book-spine"></div><div className="book-face"><span>ARAI</span><b>KNOWLEDGE<br />COLLECTION</b><small>Digital Publications</small></div></div>
          <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
        </div>
      </section>

      <section className="collection-section" id="collection">
        <div className="section-heading">
          <div><p className="eyebrow">AUTOMOTIVE RESEARCH ASSOCIATION OF INDIA</p><h2>Find a publication</h2><p className="muted">Search by title, author, or keyword, then open a PDF as a flipbook.</p></div>
          <form className="search-wrap" onSubmit={submitSearch} role="search">
            <div className="search-input-wrap">
              <span aria-hidden="true">⌕</span>
              <input className="search" aria-label="Search DSpace publications" placeholder="Search publications" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query && <button type="button" className="search-clear" onClick={() => { setQuery(''); setPage(0); setSubmittedQuery(''); }} aria-label="Clear search">×</button>}
            </div>
            <button type="submit" className="primary search-submit" disabled={loading}>Search</button>
          </form>
        </div>

        {error && <div className="alert error">{error}</div>}
        {loading && <div className="collection-loading" role="status"><span className="spinner-light"></span><span>Searching the DSpace repository</span></div>}
        {!loading && !error && items.length === 0 && <div className="empty-state"><span aria-hidden="true">⌕</span><h3>{submittedQuery ? 'No matching publications' : 'No DSpace items found'}</h3><p className="muted">{submittedQuery ? 'Try a shorter title or another keyword.' : 'The repository returned no searchable items. Check that items have been deposited and are discoverable.'}</p></div>}

        {!loading && !error && items.length > 0 && <>
          <p className="all-books-count">{pageInfo.totalElements ?? items.length} {pageInfo.totalElements === 1 ? 'publication' : 'publications'} found</p>
          <div className="search-results">
            {items.map((item) => <article className="search-result" key={item.uuid}>
              <Link to={`/read/${item.uuid}`} className="result-thumbnail" aria-label={`Open ${item.title}`}>
                {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" onLoad={(event) => event.currentTarget.parentElement.classList.add('has-thumbnail')} onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
                <span className="result-cover-kicker">ARAI · DIGITAL LIBRARY</span>
                <b className="result-cover-title">{item.title}</b>
                <span className="result-cover-author">{item.authors[0] || 'DSpace publication'}</span>
              </Link>
              <div className="result-content">
                <p className="result-type">Item type: <b>{item.itemType}</b></p>
                <h3><Link to={`/read/${item.uuid}`}><HighlightedText text={item.title} query={submittedQuery} /></Link></h3>
                {(item.publisher.length > 0 || item.date.length > 0 || item.authors.length > 0) && <p className="result-metadata">{[item.publisher.join('; '), item.date.join('; '), item.authors.join('; ')].filter(Boolean).join(' · ')}</p>}
              </div>
            </article>)}
          </div>
          {(pageInfo.totalPages || 1) > 1 && <nav className="library-pagination" aria-label="Search result pages">
            <button type="button" className="secondary small-button" onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={page === 0}>Previous</button>
            <span>Page {page + 1} of {pageInfo.totalPages}</span>
            <button type="button" className="secondary small-button" onClick={() => setPage((current) => Math.min(pageInfo.totalPages - 1, current + 1))} disabled={page + 1 >= pageInfo.totalPages}>Next</button>
          </nav>}
        </>}
      </section>
    </div>
  );
}
