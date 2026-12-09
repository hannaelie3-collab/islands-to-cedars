import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createStaticHandler,
  createStaticRouter,
  StaticRouterProvider,
} from 'react-router-dom';
import { routes } from './routes.jsx';

const { query, dataRoutes } = createStaticHandler(routes);

export async function render(request) {
  const context = await query(request);
  if (context instanceof Response) return context;

  const router = createStaticRouter(dataRoutes, context);
  const queryClient = new QueryClient();
  const title = context.matches.at(-1).route.handle.title;

  return {
    status: context.statusCode,
    head: renderToStaticMarkup(<title>{title}</title>),
    html: renderToString(
      <QueryClientProvider client={queryClient}>
        <StaticRouterProvider router={router} context={context} />
      </QueryClientProvider>,
    ),
  };
}
