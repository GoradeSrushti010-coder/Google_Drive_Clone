import { Link } from 'react-router-dom';

export default function NotFound({ message = "We couldn't find that page." }) {
  return (
    <div className="empty">
      <h2>Not available</h2>
      <p>{message}</p>
      <Link className="btn filled" to="/drive">Go to My Drive</Link>
    </div>
  );
}
