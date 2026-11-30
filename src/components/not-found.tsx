import { Link } from "@tanstack/react-router";

/** The club's 404: same room, a way back in. */
export function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 pb-8 sm:pt-16">
      <p className="kicker">404</p>
      <h1 className="page-title mt-3">Not on the shelf.</h1>
      <p className="mt-3 max-w-xl text-muted">That address is not in the club. The records, the articles and the files are.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className="hard-btn hard-btn-solid">
          Back to the club
        </Link>
        <Link to="/articles" className="hard-btn">
          Articles
        </Link>
      </div>
    </div>
  );
}
