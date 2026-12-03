import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { GAME_COMPONENTS } from '../games';
import { GAME_BY_ID } from '../games/catalog';
import { LoadingScreen } from '../components/Effects';
import NotFound from './NotFound';

export default function GamePage() {
  const { id = '' } = useParams();
  const C = GAME_COMPONENTS[id];
  if (!C || !GAME_BY_ID[id]) return <NotFound />;
  return (
    <Suspense fallback={<LoadingScreen label={`Loading ${GAME_BY_ID[id].name}`} />}>
      <C key={id} id={id} />
    </Suspense>
  );
}
