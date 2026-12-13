export async function getCatalog(key){const r=await fetch('/api/v1/catalog/'+key);if(!r.ok)throw new Error('Catalog unavailable');return r.json();}
