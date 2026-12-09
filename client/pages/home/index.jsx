import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <main>
      <h1>Islands to Cedars</h1>
      <Link to="/about">About</Link>
    </main>
  );
}
