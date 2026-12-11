const DSPACE_API = "http://localhost:8080/server/api";

export const dspaceEndpoints = {
  communities: `${DSPACE_API}/core/communities`,
  collections: `${DSPACE_API}/core/collections`,
  searchItems: `${DSPACE_API}/discover/search/objects?query=*&dsoType=item`,
  itemDetails: (itemUUID) => `${DSPACE_API}/core/items/${itemUUID}`,
  itemBundles: (itemUUID) => `${DSPACE_API}/core/items/${itemUUID}/bundles`,
  bundleBitstreams: (bundleUUID) => `${DSPACE_API}/core/bundles/${bundleUUID}/bitstreams`,
  pdfContent: (bitstreamUUID) => `${DSPACE_API}/core/bitstreams/${bitstreamUUID}/content`
};

function requestUrl(url) {
  // Keep localhost REST requests same-origin in Vite. Production deployments
  // can serve this client behind a reverse proxy at the same /dspace-api path.
  if (import.meta.env.DEV) return url.replace(`${DSPACE_API}`, '/dspace-api');
  return url;
}

async function getJson(url) {
  let response;
  try {
    response = await fetch(requestUrl(url), { headers: { Accept: 'application/hal+json, application/json' } });
  } catch {
    throw new Error('Could not reach DSpace at http://localhost:8080/server. Check that DSpace is running and restart the Vite dev server.');
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error('The requested item or PDF was not found in DSpace.');
    if (response.status === 401 || response.status === 403) throw new Error('This DSpace item or PDF is restricted.');
    throw new Error(`DSpace request failed (${response.status}).`);
  }
  return response.json();
}

function embeddedValues(data, keys) {
  for (const key of keys) {
    if (Array.isArray(data?._embedded?.[key])) return data._embedded[key];
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

export async function searchDspace(query, page = 0, size = 12) {
  const url = new URL(dspaceEndpoints.searchItems);
  url.searchParams.set('query', query.trim() || '*');
  url.searchParams.set('dsoType', 'item');
  url.searchParams.set('page', String(page));
  url.searchParams.set('size', String(size));
  const data = await getJson(url.toString());
  // DSpace 9.3 returns this relation as `searchResult` (singular).
  const results = data?._embedded?.searchResult || data?._embedded?.searchResults;
  const objects = embeddedValues(results, ['objects']).length
    ? embeddedValues(results, ['objects'])
    : embeddedValues(data, ['objects']);
  return {
    items: (await Promise.all(objects.map(async (result) => {
      const item = result?._embedded?.indexableObject || result;
      const linkedItem = result?._links?.indexableObject?.href || '';
      const uuid = item.uuid || linkedItem.match(/\/core\/items\/([^/?]+)/)?.[1];
      if (!uuid) return null;
      // Discover results often include only a title. Fetch item metadata so
      // author, publisher, date, and abstract can appear in each result.
      let detail = item;
      if (!item.metadata) {
        try { detail = await getJson(dspaceEndpoints.itemDetails(encodeURIComponent(uuid))); }
        catch { /* Keep the search result usable when an item's metadata is restricted. */ }
      }
      const metadata = detail.metadata || item.metadata || {};
      const thumbnail = detail._links?.thumbnail?.href || item._links?.thumbnail?.href || '';
      const values = (key) => (metadata[key] || []).map((entry) => entry.value).filter(Boolean);
      const title = detail.name || item.name || values('dc.title')[0] || 'Untitled item';
      return {
        uuid,
        title,
        thumbnailUrl: thumbnail ? requestUrl(thumbnail) : '',
        metadata,
        authors: [...values('dc.contributor.author'), ...values('dc.creator')],
        publisher: values('dc.publisher'),
        date: values('dc.date.issued'),
        description: [...values('dc.description.abstract'), ...values('dc.description')][0] || '',
        itemType: detail.type || item.type || 'Item'
      };
    }))).filter(Boolean),
    page: results?.page || { number: page, totalPages: 1, totalElements: objects.length }
  };
}

export async function getDspaceItemPdf(itemUUID) {
  const item = await getJson(dspaceEndpoints.itemDetails(encodeURIComponent(itemUUID)));
  const bundlesResponse = await getJson(dspaceEndpoints.itemBundles(encodeURIComponent(itemUUID)));
  const bundles = embeddedValues(bundlesResponse, ['bundles']);
  const originals = bundles.filter((bundle) => bundle.name === 'ORIGINAL');

  for (const bundle of originals) {
    const bitstreamsResponse = await getJson(dspaceEndpoints.bundleBitstreams(encodeURIComponent(bundle.uuid)));
    const bitstreams = embeddedValues(bitstreamsResponse, ['bitstreams']);
    const pdf = bitstreams.find((bitstream) => /\.pdf$/i.test(bitstream.name || '') || bitstream.format?.mimetype === 'application/pdf');
    if (pdf?.uuid) {
      return {
        title: item.metadata?.['dc.title']?.[0]?.value || item.name || 'DSpace publication',
        author: item.metadata?.['dc.contributor.author']?.map((entry) => entry.value).filter(Boolean).join(', ') || '',
        pdfUrl: requestUrl(dspaceEndpoints.pdfContent(encodeURIComponent(pdf.uuid)))
      };
    }
  }

  throw new Error('No PDF file was found in this item’s ORIGINAL bundle.');
}
