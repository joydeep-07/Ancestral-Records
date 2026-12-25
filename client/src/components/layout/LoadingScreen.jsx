import Loading from '../common/Loading.jsx';

export default function LoadingScreen({ label = 'Opening Family Map…' }) {
  return <Loading variant="fullscreen" label={label} />;
}
