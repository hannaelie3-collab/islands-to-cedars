import React from 'react';
import {renderToString,renderToStaticMarkup} from 'react-dom/server';
import {createStaticHandler,createStaticRouter,StaticRouterProvider} from 'react-router-dom';
import {QueryClient,dehydrate} from '@tanstack/react-query';
import {routes} from './routes';
import AppProviders from './providers/AppProviders';
import {getCatalog} from './api/catalog';
const handler=createStaticHandler(routes);
export async function render(request,identity=null,catalog=getCatalog){
 const context=await handler.query(request);if(context instanceof Response)return context;
 const client=new QueryClient({defaultOptions:{queries:{staleTime:60000}}});
 const path=new URL(request.url).pathname;
 const keys=path.startsWith('/shop')?['products']:['/menu','/booking'].includes(path)?['cuisines']:[];
 await Promise.all(keys.map(key=>client.prefetchQuery({queryKey:[key],queryFn:()=>catalog(key)})));
 const queryState=dehydrate(client);
 const router=createStaticRouter(handler.dataRoutes,context);
 const title=context.matches.at(-1)?.route.handle?.title||'Islands to Cedars';
 const state=JSON.stringify({identity,queryState}).replace(/</g,'\\u003c');
 const html=renderToString(<AppProviders client={client} identity={identity} queryState={queryState}><StaticRouterProvider router={router} context={context}/></AppProviders>);
 client.clear();
 return {html,head:renderToStaticMarkup(<title>{title}</title>)+`<script type="application/json" id="itc-state">${state}</script>`,status:context.statusCode};
}
