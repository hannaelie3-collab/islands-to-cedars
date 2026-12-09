import Home from './pages/home/index.jsx';
import About from './pages/about/index.jsx';
import NotFound from './pages/errors/not-found.jsx';

export const routes = [
  { id: 'home', path: '/', Component: Home, handle: { title: 'Islands to Cedars' } },
  { id: 'about', path: '/about', Component: About, handle: { title: 'About | Islands to Cedars' } },
  {
    id: 'not-found',
    path: '*',
    loader: () => new Response(null, { status: 404 }),
    Component: NotFound,
    handle: { title: 'Page not found | Islands to Cedars' },
  },
];
