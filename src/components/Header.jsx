
import { CloudSun, LocateFixed, LoaderCircle } from "lucide-react";
import "./Header.css";
function Header({ onLocate, locating }) {
  return (
    <header className="top-header">
      <div className="brand">
        <div className="brand-icon">
          <CloudSun size={48} />
        </div>

        <div>
          <h1>Weather <span>Pro</span></h1>
          <p>Know the weather. Plan better.</p>
        </div>
      </div>

      <button
        className="gps-button"
        onClick={onLocate}
        disabled={locating}
      >
        {locating ? (
          <LoaderCircle className="spin" size={19} />
        ) : (
          <LocateFixed size={19} />
        )}
        {locating ? "Detecting..." : "Use My Location"}
      </button>
    </header>
  );
}

export default Header;
