export default function HowToRead() {
  return (
    <section className="guide">
      <svg viewBox="0 0 250 150" role="img" aria-label="A rising and a falling candle, labelled">
        <g className="up-shape">
          <rect x="59" y="10" width="2" height="130" />
          <rect x="48" y="40" width="24" height="70" />
        </g>
        <g className="down-shape">
          <rect x="179" y="10" width="2" height="130" />
          <rect x="168" y="40" width="24" height="70" />
        </g>
        <g>
          <text x="82" y="18">High</text>
          <text x="82" y="46">Close</text>
          <text x="82" y="114">Open</text>
          <text x="82" y="142">Low</text>
          <text x="202" y="18">High</text>
          <text x="202" y="46">Open</text>
          <text x="202" y="114">Close</text>
          <text x="202" y="142">Low</text>
        </g>
      </svg>
      <div>
        <h2>How to read a candle</h2>
        <p>
          Each candle covers one slice of time. The thick body runs between the opening and closing
          price: green means the price rose, red means it fell. The thin wicks reach to the highest
          and lowest prices in that time. The faint bars along the bottom show how much was traded.
        </p>
      </div>
    </section>
  );
}
