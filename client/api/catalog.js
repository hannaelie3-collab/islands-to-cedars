import * as catalog from '../mocks/catalog.js';
export const getCatalog=async key=>catalog[key]??[];
