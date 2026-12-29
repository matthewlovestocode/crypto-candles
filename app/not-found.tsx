import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <h1>There’s no game here</h1>
      <p className="intro">It may have been deleted. You can find other games on the start screen.</p>
      <p className="account">
        <Link href="/">Go to the start screen</Link>
      </p>
    </main>
  );
}
